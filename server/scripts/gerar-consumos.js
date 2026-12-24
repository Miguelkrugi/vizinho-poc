// Gera db/consumos.sql a partir de data/raw (ver obter-dados.js).
// Corre-se com: npm run dados:gerar
//
// O que se faz aos dados (e mais nada):
//  1. contadores acumulados -> consumo por hora (diferença entre leituras seguidas, atribuída à hora da segunda)
//  2. unidades: m³ -> L, Wh -> kWh
//  3. água = contador da água fria + contador da água quente (são contadores separados)
//  4. UTC -> hora local da casa, para os picos ficarem à hora a que aconteceram
//  5. datas deslocadas um número inteiro de semanas (mantém o dia da semana e a época do ano)
// Horas de gás sem sinal do sensor ficam sem leitura (não são zero). Dias com mais de 2 horas assim são omitidos.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, inflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = join(raiz, 'data', 'raw');
const CASA_AGUA_LUZ = 7;    // hihAigua: installation_7
const CASA_GAS = 62;       // IDEAL: apartamento, 2 residentes
const FRACAO = 7;           // 3.º Esq., Sofia
const INICIO = '2026-09-14', FIM = '2027-02-28'; // 90 dias de zona normal antes de dezembro, até depois da entrega
const MAX_HORAS_SEM_SINAL = 2;

// Deslocamentos em dias (múltiplos de 7). O ano de 2025 do hihAigua serve o inverno em duas partes:
// até 30 dez. 2026 usa set.–dez. 2025; a partir de 31 dez. usa jan.–fev. 2025.
const TROCA = '2026-12-31';
const deslocHih = (dia) => (dia < TROCA ? 364 : 728);
const deslocGas = () => 3654; // set. 2016–fev. 2017 (o inverno seguinte tem muitos dias com o sistema IDEAL em baixo)

const DIA = 86400000;
const somaDias = (iso, n) => new Date(Date.parse(iso) + n * DIA).toISOString().slice(0, 10);

function lerDoZip(caminho, nome) {
  const b = readFileSync(caminho);
  const fim = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  for (let i = b.readUInt32LE(fim + 16); b.readUInt32LE(i) === 0x02014b50;) {
    const n = b.readUInt16LE(i + 28);
    if (b.toString('utf8', i + 46, i + 46 + n) === nome) {
      const p = b.readUInt32LE(i + 42), ini = p + 30 + b.readUInt16LE(p + 26) + b.readUInt16LE(p + 28);
      const d = b.subarray(ini, ini + b.readUInt32LE(i + 20));
      return b.readUInt16LE(i + 10) === 8 ? inflateRawSync(d) : d;
    }
    i += 46 + n + b.readUInt16LE(i + 30) + b.readUInt16LE(i + 32);
  }
  throw new Error(`${nome} não está em ${caminho}`);
}

// Hora local 'AAAA-MM-DD HH' com memória por hora UTC (o Intl é lento)
function relogio(fuso) {
  const f = new Intl.DateTimeFormat('sv-SE', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const memo = new Map();
  return (ms) => {
    const h = Math.floor(ms / 3600000);
    if (!memo.has(h)) memo.set(h, f.format(h * 3600000).slice(0, 13));
    return memo.get(h);
  };
}

const junta = (m, k, v) => m.set(k, (m.get(k) || 0) + v);

// ---------- hihAigua ----------
const pasta = `hihAigua_dataset/installation_${CASA_AGUA_LUZ}/`;
const zip = join(RAW, 'hihAigua_dataset.zip');
const tipo = new Map(lerDoZip(zip, pasta + 'devs.csv').toString().trim().split(/\r?\n/).slice(1).map(l => { const c = l.split(','); return [c[0], c[3]]; }));
const series = { water: [], hotWater: [], electricity: [] };
for (const l of lerDoZip(zip, pasta + 'ts.csv').toString().split('\n').slice(1)) {
  const [id, chave, ts, , valor] = l.split(',');
  const t = tipo.get(id);
  if (series[t] && chave === (t === 'electricity' ? 'energy' : 'volume') && valor?.trim()) series[t].push([Number(ts), Number(valor)]);
}
const madrid = relogio('Europe/Madrid');
function porHora(leituras, fator) {
  const m = new Map();
  leituras.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < leituras.length; i++) {
    const d = leituras[i][1] - leituras[i - 1][1];
    if (d < 0) throw new Error('contador a recuar');
    junta(m, madrid(leituras[i][0]), d * fator);
  }
  return m;
}
const agua = porHora(series.water, 1000);
for (const [k, v] of porHora(series.hotWater, 1000)) junta(agua, k, v);
const luz = porHora(series.electricity, 1 / 1000);

// ---------- IDEAL ----------
const linhas = (f) => gunzipSync(readFileSync(f)).toString().trim().split(/\r?\n/).map(l => { const [t, v] = l.split(','); return [Date.parse(t.replace(' ', 'T') + 'Z'), Number(v)]; });
const londres = relogio('Europe/London');
const gas = new Map(), sinal = new Set();
for (const [ms, p] of linhas(join(RAW, `ideal_propagacao_home${CASA_GAS}.csv.gz`))) {
  if (p > 0) { sinal.add(londres(ms)); junta(gas, londres(ms), 0); }
}
const ficheiro = readdirSync(join(RAW, 'ideal_gas')).find(f => f.startsWith(`home${CASA_GAS}_`));
for (const [ms, wh] of linhas(join(RAW, 'ideal_gas', ficheiro))) junta(gas, londres(ms), wh / 1000);

// ---------- SQL ----------
const linhasSql = [], resumo = {};
for (const [util, mapa, desloc] of [['agua', agua, deslocHih], ['luz', luz, deslocHih], ['gas', gas, deslocGas]]) {
  const r = resumo[util] = { dias: 0, omitidos: [], horas_sem_leitura: 0, total: 0 };
  for (let dia = INICIO; dia <= FIM; dia = somaDias(dia, 1)) {
    const orig = somaDias(dia, -desloc(dia));
    const v = Array.from({ length: 24 }, (_, h) => mapa.get(`${orig} ${String(h).padStart(2, '0')}`));
    const falta = v.filter(x => x == null).length;
    if (falta > MAX_HORAS_SEM_SINAL) { r.omitidos.push(dia); continue; }
    r.dias++; r.horas_sem_leitura += falta; r.total += v.reduce((s, x) => s + (x ?? 0), 0);
    linhasSql.push(`  ('${util}','${dia}','{${v.map(x => (x == null ? 'NULL' : String(Math.round(x * 1000) / 1000))).join(',')}}')`);
  }
}
writeFileSync(join(raiz, 'db', 'consumos.sql'), `-- Vizinho · leituras reais de consumo da fração ${FRACAO} (Sofia)
-- Ficheiro gerado por server/scripts/gerar-consumos.js. Não editar à mão.
--
-- Água e luz: hihAigua dataset, casa ${CASA_AGUA_LUZ} (Graupera-Serra et al., 2026), https://doi.org/10.5281/zenodo.21704780, CC BY 4.0
-- Gás: IDEAL Household Energy Dataset, casa ${CASA_GAS} (Goddard et al., 2021), https://doi.org/10.7488/ds/2836, CC BY 4.0
-- Alterações: agregação por hora; m³ -> L e Wh -> kWh; água = fria + quente; UTC -> hora local; datas deslocadas em semanas
-- inteiras (água e luz: +364 dias até 30 dez. 2026 e +728 a partir de 31 dez.; gás: +3654 dias). Horas sem sinal: sem leitura.
-- Cada linha é um dia com 24 valores (0h a 23h, hora de Lisboa). Água em L, luz e gás em kWh.

BEGIN;
DELETE FROM leitura_consumo WHERE fracao_id = ${FRACAO};
INSERT INTO leitura_consumo (fracao_id, utilidade, inicio, valor)
SELECT ${FRACAO}, d.utilidade, (d.dia::timestamp + make_interval(hours => (h.n - 1)::int)) AT TIME ZONE 'Europe/Lisbon', h.valor
FROM (VALUES
${linhasSql.join(',\n')}
) AS d(utilidade, dia, horas)
CROSS JOIN LATERAL unnest(d.horas::numeric[]) WITH ORDINALITY AS h(valor, n)
WHERE h.valor IS NOT NULL;
COMMIT;
`);
for (const [u, r] of Object.entries(resumo)) console.log(u, `${r.dias} dias, média ${(r.total / r.dias).toFixed(1)}/dia, ${r.horas_sem_leitura} h sem leitura, dias omitidos: ${r.omitidos.join(' ') || 'nenhum'}`);
