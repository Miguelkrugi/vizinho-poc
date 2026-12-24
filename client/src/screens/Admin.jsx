import { useState } from 'react';
import { api } from '../api.js';
import { useDados, ir, tempoRelativo, ESTADOS } from '../util.js';
import { Topo, ChipEstado, IconeEstado, Carregamento } from '../components/base.jsx';

const FILTROS = {
  novas: { nome: 'Por tratar', passa: o => ['reportada', 'em_analise'].includes(o.estado) },
  curso: { nome: 'Em resolução', passa: o => o.estado === 'em_resolucao' },
  resolvidas: { nome: 'Resolvidas', passa: o => o.estado === 'resolvida' },
};

// Pedidos ativos da mesma categoria e do mesmo local parecem ser o mesmo problema ("Outro" não conta)
function gruposParecidos(lista) {
  const g = {};
  lista.filter(o => o.estado !== 'resolvida' && o.categoria !== 'outro').forEach(o => { (g[`${o.categoria}|${o.local}`] ??= []).push(o); });
  return Object.values(g).filter(x => x.length > 1).map(x => x.sort((a, b) => new Date(a.criada_em) - new Date(b.criada_em)));
}

// Ecrã 15 · caixa única de ocorrências
export default function Admin() {
  const estado = useDados(() => api('/admin/ocorrencias'), []);
  const [filtro, setFiltro] = useState('novas');
  const [aJuntar, setAJuntar] = useState(false);
  const [resultado, setResultado] = useState(null);

  // junta os mais recentes ao primeiro pedido, que mantém o número e o histórico
  const juntar = async ([destino, ...resto]) => {
    setAJuntar(true); setResultado(null);
    try {
      for (const o of resto) await api(`/admin/ocorrencias/${o.id}/juntar`, { method: 'POST', body: { destino_id: destino.id } });
      setResultado({ ok: true, texto: `Pedidos juntos em "${destino.titulo}" (${destino.numero}).` });
    } catch (e) { setResultado({ ok: false, texto: `Não foi possível juntar. ${e.message}` }); }
    finally { setAJuntar(false); estado.recarregar(); }
  };
  return (
    <>
      <Topo titulo="Gestão de ocorrências" />
      <div className="conteudo">
        <Carregamento estado={estado}>
          {(lista) => (
            <>
              <p className="contexto">Vista de administrador</p>
              <div className="pilulas" role="group" aria-label="Filtrar">
                {Object.entries(FILTROS).map(([k, f]) => (
                  <button key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{f.nome} ({lista.filter(f.passa).length})</button>
                ))}
              </div>
              {resultado && <p className={resultado.ok ? 'sucesso' : 'erro'} role={resultado.ok ? 'status' : 'alert'}>{resultado.ok && '✓ '}{resultado.texto}</p>}
              {filtro !== 'resolvidas' && gruposParecidos(lista).map(g => (
                <section key={g[0].id} className="parecidas">
                  <h2 className="pergunta">⚠ {g.length} pedidos parecem ser o mesmo problema</h2>
                  <p className="sub-pergunta">{g.map(o => `"${o.titulo}"`).join(' e ')} · {g[0].local}</p>
                  <button className="botao secundario" disabled={aJuntar} onClick={() => juntar(g)}>Juntar numa só ocorrência</button>
                </section>
              ))}
              {!lista.some(FILTROS[filtro].passa) && <p className="vazio">Nenhuma ocorrência aqui.</p>}
              {lista.filter(FILTROS[filtro].passa).map(o => (
                <button key={o.id} className="cartao cartao-link" onClick={() => ir(`/admin/ocorrencias/${o.id}`)}>
                  <div className="sub">{o.numero} · {o.autor} · {tempoRelativo(o.criada_em)}</div>
                  <h2 style={{ margin: '4px 0 6px' }}>{o.titulo}</h2>
                  <div className="linha-oc"><div className="meta" style={{ marginTop: 0 }}>
                    <ChipEstado estado={o.estado} />
                    <span>{o.afetados} {o.afetados === 1 ? 'afetado' : 'afetados'}</span>
                  </div></div>
                </button>
              ))}
            </>
          )}
        </Carregamento>
      </div>
    </>
  );
}

// Mensagens propostas: o administrador pode enviar assim ou editar
const PROPOSTAS = {
  em_analise: 'Recebemos o pedido e estamos a verificar o que se passa.',
  em_resolucao: 'O técnico está agendado para…',
  resolvida: 'O problema foi resolvido. Se voltar a acontecer, reporta de novo na app.',
};
const incompleta = (m) => /(…|\.\.\.)\s*$/.test(m);
const pessoas = (n) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;

// Ecrã 16 · atualizar: primeiro o estado, depois a mensagem proposta
export function AtualizarOcorrencia({ id }) {
  const dados = useDados(() => api(`/admin/ocorrencias/${id}`), [id]);
  const [novo, setNovo] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [aEnviar, setAEnviar] = useState(false);
  const [resultado, setResultado] = useState(null); // { ok, texto }

  const escolher = (e) => {
    // só troca a mensagem se ainda for a proposta (não apaga o que foi escrito)
    if (!mensagem || mensagem === PROPOSTAS[novo]) setMensagem(PROPOSTAS[e]);
    setNovo(e); setResultado(null);
  };
  const executar = async (fn) => {
    setAEnviar(true); setResultado(null);
    try { setResultado({ ok: true, texto: await fn() }); dados.recarregar(); }
    catch (e) { setResultado({ ok: false, texto: `Não foi possível guardar. ${e.message}` }); }
    finally { setAEnviar(false); }
  };
  const juntar = (s) => executar(async () => {
    await api(`/admin/ocorrencias/${s.id}/juntar`, { method: 'POST', body: { destino_id: Number(id) } });
    return `${s.numero} junto a este pedido.`;
  });
  const atualizar = () => executar(async () => {
    const r = await api(`/admin/ocorrencias/${id}/estado`, { method: 'POST', body: { estado: novo, mensagem: mensagem.trim() } });
    setNovo(''); setMensagem('');
    return `Estado atualizado. ${r.notificados === 1 ? '1 pessoa notificada' : `${r.notificados} pessoas notificadas`}.`;
  });

  return (
    <>
      <Topo titulo="Atualizar ocorrência" comVoltar />
      <div className="conteudo">
        <Carregamento estado={dados}>
          {(o) => (
            <>
              <div className="cartao">
                <div className="sub">{o.numero} · {o.autor} · {tempoRelativo(o.criada_em)}</div>
                <h2 style={{ fontSize: 19, margin: '4px 0 8px' }}>{o.titulo}</h2>
                <ChipEstado estado={o.estado} />
                {o.descricao && <p style={{ fontSize: 14, lineHeight: 1.5, margin: '12px 0 0' }}>{o.descricao}</p>}
              </div>

              {resultado && <p className={resultado.ok ? 'sucesso' : 'erro'} role={resultado.ok ? 'status' : 'alert'}>{resultado.ok && '✓ '}{resultado.texto}</p>}

              {o.estado !== 'resolvida' && o.semelhantes.map(s => (
                <div key={s.id} className="cartao">
                  <div className="sub" style={{ color: 'var(--alerta-texto)' }}>⚠ Pedido parecido · {s.numero} · {s.autor}</div>
                  <h2 style={{ margin: '4px 0' }}>{s.titulo}</h2>
                  {s.descricao && <div className="sub" style={{ marginBottom: 10 }}>{s.descricao}</div>}
                  <button className="botao secundario" disabled={aEnviar} onClick={() => juntar(s)}>Juntar a este pedido</button>
                </div>
              ))}

              <div className="cartao">
                <h2 id="q-estado" style={{ marginBottom: 8 }}>Estado</h2>
                <div className="lista-estados" role="group" aria-labelledby="q-estado">
                  {Object.keys(PROPOSTAS).map(e => (
                    <button key={e} aria-pressed={novo === e} onClick={() => escolher(e)}>
                      <IconeEstado estado={e} />{ESTADOS[e].nome}
                      {o.estado === e && <span className="sub" style={{ marginLeft: 'auto' }}>atual</span>}
                    </button>
                  ))}
                </div>
                {novo && (
                  <>
                    <label className="campo" style={{ marginTop: 14 }}>Mensagem aos moradores (podes editar)
                      <textarea rows={3} maxLength={300} value={mensagem} onChange={e => setMensagem(e.target.value)} />
                    </label>
                    <p className="sub-pergunta" style={{ margin: '0 0 12px' }}>
                      {incompleta(mensagem) ? 'Completa a mensagem com o dia e a hora.' : `${pessoas(o.a_notificar)} ${o.a_notificar === 1 ? 'vai ser notificada' : 'vão ser notificadas'}.`}
                    </p>
                    <button className="botao" disabled={aEnviar || !mensagem.trim() || incompleta(mensagem)} onClick={atualizar}>
                      {aEnviar ? 'A guardar…' : 'Guardar e notificar'}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </Carregamento>
      </div>
    </>
  );
}
