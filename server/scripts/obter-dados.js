// Descarrega para data/raw os datasets públicos usados em db/consumos.sql.
// Corre-se com: npm run dados:obter   (pode repetir-se: o que já existe não volta a ser descarregado)
//
// O zip dos sensores do IDEAL tem ~14,8 GB. Em vez de o descarregar inteiro, lê-se o índice do zip
// com pedidos HTTP parciais (Range) e tiram-se apenas os ficheiros de gás.
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import * as zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { basename, dirname, join } from 'node:path';

const RAW = process.env.DADOS_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'raw');
const ZENODO = process.env.ZENODO_BASE || 'https://zenodo.org/records/21704780/files';
const DATASHARE = process.env.DATASHARE_BASE || 'https://datashare.ed.ac.uk';
const LIMITE_GAS = 400 * 1024 * 1024; // travão: nunca descarregar mais do que isto em ficheiros de gás

const bitstream = (id) => [`${DATASHARE}/bitstreams/${id}/download`, `${DATASHARE}/server/api/core/bitstreams/${id}/content`];
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';

const FICHEIROS = [
  { nome: 'hihAigua_dataset.zip', urls: [`${ZENODO}/hihAigua_dataset.zip?download=1`], md5: '22ccb08edd1dd93bfc4749452cb37151' },
  { nome: 'hihAigua_processing_script.py', urls: [`${ZENODO}/processing_script.py?download=1`], md5: '11b59e70f34fc0cbe27b3caf061b315b' },
  { nome: 'ideal_documentation.zip', urls: bitstream('211b81e0-e1d2-4cda-bf9f-794e0f0a3cd7') },
  { nome: 'ideal_metadata_and_surveys.zip', urls: bitstream('1d0a6b9d-cc42-40a7-9f7b-43f28dd44bc5') },
  { nome: 'ideal_licenca', urls: bitstream('bf517e12-73a8-47e2-874f-4474ab200298') },
];
const SENSORES = bitstream('32316855-78ab-4279-8543-2992b12d322f');
const AUXILIAR = bitstream('2d181564-6f25-4312-b11d-c1b44ad97105'); // ~6 GB; só se tira a propagação do sensor da casa usada na app
const CASA_GAS = 62;

const md5 = (p) => createHash('md5').update(readFileSync(p)).digest('hex');
const ehZip = (b) => b.length >= 4 && b.readUInt32LE(0) === 0x04034b50;

async function descarregar({ nome, urls, md5: esperado }) {
  const destino = join(RAW, nome);
  if (existsSync(destino)) { console.log(`- ${nome} já existe`); return; }
  let ultimo;
  for (const url of urls) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const tmp = destino + '.parcial';
      await pipeline(Readable.fromWeb(r.body), createWriteStream(tmp));
      if (esperado && md5(tmp) !== esperado) throw new Error('md5 diferente do publicado');
      if (nome.endsWith('.zip') && !ehZip(readFileSync(tmp).subarray(0, 4))) throw new Error('a resposta não é um zip');
      renameSync(tmp, destino);
      console.log(`✔ ${nome} (${mb(statSync(destino).size)})`);
      return;
    } catch (e) { ultimo = e; }
  }
  throw ultimo;
}

// ---------- leitura parcial do zip remoto ----------
async function pedaco(url, inicio, fim) {
  for (let tentativa = 1; ; tentativa++) {
    try {
      const r = await fetch(url, { headers: { Range: `bytes=${inicio}-${fim}` } });
      if (r.status !== 206) { await r.body?.cancel(); throw Object.assign(new Error(`o servidor não aceitou o pedido parcial (HTTP ${r.status})`), { fatal: r.status === 200 }); }
      const b = Buffer.from(await r.arrayBuffer());
      return { b, total: Number(r.headers.get('content-range').split('/')[1]) };
    } catch (e) {
      if (e.fatal || tentativa === 4) throw e;
      await new Promise(ok => setTimeout(ok, 1000 * tentativa));
    }
  }
}

async function abrirZip(urls) {
  let ultimo;
  for (const url of urls) {
    try {
      const { b, total } = await pedaco(url, 0, 3);
      if (!ehZip(b)) throw new Error('a resposta não é um zip');
      return { url, total };
    } catch (e) { ultimo = e; }
  }
  throw ultimo;
}

async function indice({ url, total }) {
  const iniCauda = Math.max(0, total - 70000);
  const cauda = (await pedaco(url, iniCauda, total - 1)).b;
  const eocd = cauda.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (eocd < 0) throw new Error('índice do zip não encontrado');
  let tam = cauda.readUInt32LE(eocd + 12), pos = cauda.readUInt32LE(eocd + 16);
  const loc = eocd - 20;
  if (loc >= 0 && cauda.readUInt32LE(loc) === 0x07064b50) { // zip64 (ficheiros > 4 GB)
    const p = Number(cauda.readBigUInt64LE(loc + 8));
    const { b } = await pedaco(url, p, p + 55);
    tam = Number(b.readBigUInt64LE(40)); pos = Number(b.readBigUInt64LE(48));
  }
  const cd = (await pedaco(url, pos, pos + tam - 1)).b;
  const lista = [];
  for (let i = 0; i + 46 <= cd.length && cd.readUInt32LE(i) === 0x02014b50;) {
    const n = cd.readUInt16LE(i + 28), x = cd.readUInt16LE(i + 30), c = cd.readUInt16LE(i + 32);
    const e = { metodo: cd.readUInt16LE(i + 10), crc: cd.readUInt32LE(i + 16), comp: cd.readUInt32LE(i + 20),
      tamanho: cd.readUInt32LE(i + 24), pos: cd.readUInt32LE(i + 42), nome: cd.toString('utf8', i + 46, i + 46 + n) };
    for (let j = i + 46 + n; j < i + 46 + n + x;) { // campo extra zip64
      const id = cd.readUInt16LE(j), t = cd.readUInt16LE(j + 2);
      if (id === 1) {
        let k = j + 4;
        for (const campo of ['tamanho', 'comp', 'pos']) if (e[campo] === 0xffffffff) { e[campo] = Number(cd.readBigUInt64LE(k)); k += 8; }
      }
      j += 4 + t;
    }
    lista.push(e);
    i += 46 + n + x + c;
  }
  return lista;
}

async function extrair({ url }, e) {
  // cabeçalho local (30 bytes + nome + extra) e dados num só pedido, com folga para o extra
  const folga = 30 + Buffer.byteLength(e.nome) + 1024;
  const { b } = await pedaco(url, e.pos, e.pos + folga + e.comp - 1);
  const ini = 30 + b.readUInt16LE(26) + b.readUInt16LE(28);
  const dados = b.subarray(ini, ini + e.comp);
  const fora = e.metodo === 8 ? zlib.inflateRawSync(dados) : dados;
  if (fora.length !== e.tamanho || (zlib.crc32 && zlib.crc32(fora) !== e.crc)) throw new Error(`${e.nome}: ficheiro corrompido`);
  return fora;
}

async function gasIdeal() {
  const pasta = join(RAW, 'ideal_gas');
  mkdirSync(pasta, { recursive: true });
  const zip = await abrirZip(SENSORES);
  const lista = await indice(zip);
  writeFileSync(join(RAW, 'ideal_household_sensors_indice.txt'), lista.map(e => `${e.tamanho}\t${e.nome}`).join('\n'));
  const gas = lista.filter(e => /gas/i.test(basename(e.nome)) && /\.csv(\.gz)?$/i.test(e.nome));
  const soma = gas.reduce((s, e) => s + e.comp, 0);
  console.log(`  IDEAL: ${lista.length} ficheiros no zip, ${gas.length} de gás (${mb(soma)})`);
  if (!gas.length) throw new Error('nenhum ficheiro de gás no índice; ver data/raw/ideal_household_sensors_indice.txt');
  if (soma > LIMITE_GAS) throw new Error(`os ficheiros de gás somam ${mb(soma)}, acima do limite de ${mb(LIMITE_GAS)}`);
  let feitos = 0;
  const fila = [...gas];
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let e; (e = fila.shift());) {
      const destino = join(pasta, basename(e.nome));
      if (!existsSync(destino)) {
        const dados = await extrair(zip, e);
        writeFileSync(destino + '.parcial', dados);
        renameSync(destino + '.parcial', destino);
      }
      if (++feitos % 25 === 0 || feitos === gas.length) console.log(`  gás ${feitos}/${gas.length}`);
    }
  }));
  console.log('✔ ideal_gas');
}

// Percentagem de leituras recebidas por hora: distingue "não gastou gás" de "o sensor esteve sem sinal"
async function propagacaoGas() {
  const destino = join(RAW, `ideal_propagacao_home${CASA_GAS}.csv.gz`);
  if (existsSync(destino)) { console.log('- propagação do gás já existe'); return; }
  const zip = await abrirZip(AUXILIAR);
  const e = (await indice(zip)).find(x => x.nome.includes(`/propagation/home${CASA_GAS}_`) && x.nome.endsWith('_gas.csv.gz'));
  if (!e) throw new Error('ficheiro não encontrado no zip auxiliar');
  writeFileSync(destino, await extrair(zip, e));
  console.log('✔ propagação do gás');
}

mkdirSync(RAW, { recursive: true });
let falhas = 0;
for (const [nome, passo] of [...FICHEIROS.map(f => [f.nome, () => descarregar(f)]), ['gás do IDEAL', gasIdeal], ['propagação do gás', propagacaoGas]]) {
  try { await passo(); } catch (e) {
    falhas++;
    console.error(`✘ ${nome}: ${e.message}${e.cause ? ` (${e.cause.code || e.cause.message})` : ''}`);
  }
}
console.log(falhas ? `\n${falhas} passo(s) falharam. Podes repetir o comando: só descarrega o que falta.` : '\nTudo em data/raw.');
process.exitCode = falhas ? 1 : 0;
