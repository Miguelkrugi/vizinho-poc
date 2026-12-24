import { useState } from 'react';
import { api } from '../api.js';
import { useDados, ir, tempoRelativo } from '../util.js';
import { Topo, ChipEstado, Carregamento } from '../components/base.jsx';

function Afetados({ n }) {
  return <span>{n} {n === 1 ? 'vizinho afetado' : 'vizinhos afetados'}</span>;
}

// Ecrã 02 · lista das ocorrências do prédio
export function ListaOcorrencias() {
  const estado = useDados(() => api('/ocorrencias'), []);
  return (
    <>
      <Topo titulo="Ocorrências do prédio" />
      <div className="conteudo">
        <button className="botao secundario" style={{ marginBottom: 12 }} onClick={() => ir('/reportar')}>+ Reportar problema</button>
        <Carregamento estado={estado}>
          {(lista) => lista.map(o => (
            <button key={o.id} className="cartao cartao-link" onClick={() => ir(`/ocorrencias/${o.id}`)}>
              <div className="linha-oc">
                <div style={{ flex: 1 }}>
                  <h2>{o.titulo}</h2>
                  <div className="sub">{o.local} · {tempoRelativo(o.atualizada_em)}</div>
                  <div className="meta">
                    <ChipEstado estado={o.estado} />
                    <Afetados n={o.afetados} />
                    {o.me_afeta && <span style={{ color: 'var(--primaria)', fontWeight: 600 }}>✓ Também te afeta</span>}
                  </div>
                </div>
                <span aria-hidden="true" style={{ color: 'var(--contexto)', fontSize: 20 }}>›</span>
              </div>
            </button>
          ))}
        </Carregamento>
      </div>
    </>
  );
}

// Ecrã 03 · detalhe com histórico e "Também me afeta"
export function DetalheOcorrencia({ id }) {
  const estado = useDados(() => api(`/ocorrencias/${id}`), [id]);
  const [aEnviar, setAEnviar] = useState(false);

  const alternar = async () => {
    setAEnviar(true);
    try { await api(`/ocorrencias/${id}/afeta`, { method: 'POST' }); estado.recarregar(); }
    finally { setAEnviar(false); }
  };

  return (
    <>
      <Topo titulo="Ocorrência" comVoltar />
      <div className="conteudo">
        <Carregamento estado={estado}>
          {(o) => (
            <>
              <div className="cartao">
                <div className="sub">{o.numero} · {o.local}</div>
                <h2 style={{ fontSize: 19, margin: '4px 0 8px' }}>{o.titulo}</h2>
                <ChipEstado estado={o.estado} />
                {o.descricao && <p style={{ fontSize: 14, lineHeight: 1.5, margin: '12px 0 0' }}>{o.descricao}</p>}
              </div>

              {!o.minha && o.estado !== 'resolvida' && (
                <div className="cartao">
                  <button className="botao secundario" aria-pressed={o.me_afeta} disabled={aEnviar} onClick={alternar}>
                    {o.me_afeta ? '✓ Também me afeta' : 'Também me afeta'}
                  </button>
                  <p className="sub" style={{ textAlign: 'center', margin: '8px 0 0' }}>
                    <Afetados n={o.afetados} />. {o.me_afeta ? 'Vais receber as atualizações.' : 'Carrega para receberes as atualizações.'}
                  </p>
                </div>
              )}

              <div className="cartao">
                <h2 style={{ marginBottom: 8 }}>Histórico</h2>
                <ul className="lista-hist">
                  {o.historico.map((h, i) => (
                    <li key={i}>
                      <div>
                        <ChipEstado estado={h.estado} />
                        {h.mensagem && <div style={{ fontSize: 14, margin: '4px 0' }}>{h.mensagem}</div>}
                        <div className="data">
                          {new Date(h.criado_em).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          {h.papel === 'administrador' ? ' · Administração' : ''}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </Carregamento>
      </div>
    </>
  );
}
