import { useState } from 'react';
import { api } from '../api.js';
import { useDados, ir, tempoRelativo, ESTADOS } from '../util.js';
import { Topo, ChipEstado, Carregamento } from '../components/base.jsx';

const ORDEM = Object.keys(ESTADOS);

function Afetados({ n }) {
  return <span>{n} {n === 1 ? 'vizinho afetado' : 'vizinhos afetados'}</span>;
}

const FILTROS = {
  abertas: { nome: 'Abertas', passa: o => o.estado !== 'resolvida' },
  minhas: { nome: 'Minhas', passa: o => o.minha || o.me_afeta },
  resolvidas: { nome: 'Resolvidas', passa: o => o.estado === 'resolvida' },
};
const semAcentos = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Ecrã 02 · lista das ocorrências do prédio, com o botão de reportar sempre visível
export function ListaOcorrencias() {
  const estado = useDados(() => api('/ocorrencias'), []);
  const [filtro, setFiltro] = useState('abertas');
  const [texto, setTexto] = useState('');
  return (
    <>
      <Topo titulo="Ocorrências" />
      <div className="conteudo">
        <input className="pesquisa" type="search" aria-label="Procurar ocorrência" placeholder="Procurar ocorrência"
          value={texto} onChange={e => setTexto(e.target.value)} />
        <Carregamento estado={estado}>
          {(lista) => {
            const visiveis = lista.filter(FILTROS[filtro].passa).filter(o => semAcentos(`${o.titulo} ${o.local}`).includes(semAcentos(texto.trim())));
            return (
              <>
                <div className="pilulas" role="group" aria-label="Filtrar">
                  {Object.entries(FILTROS).map(([k, f]) => (
                    <button key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{f.nome} ({lista.filter(f.passa).length})</button>
                  ))}
                </div>
                {visiveis.length === 0 && <p className="vazio">Nenhuma ocorrência {texto.trim() ? 'com esse nome' : 'aqui'}.</p>}
                {visiveis.map(o => (
                  <button key={o.id} className="cartao cartao-link" onClick={() => ir(`/ocorrencias/${o.id}`)}>
                    <h2>{o.titulo}</h2>
                    <div className="sub">{o.local} · {tempoRelativo(o.criada_em)}</div>
                    <div className="linha-oc"><div className="meta">
                      <ChipEstado estado={o.estado} />
                      <Afetados n={o.afetados} />
                      {o.minha ? <span className="marca">✓ Reportaste</span> : o.me_afeta && <span className="marca">✓ Também te afeta</span>}
                    </div></div>
                  </button>
                ))}
              </>
            );
          }}
        </Carregamento>
      </div>
      <div className="rodape"><button className="botao" onClick={() => ir('/reportar')}>+ Reportar problema</button></div>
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
                  {ORDEM.slice(ORDEM.indexOf(o.estado) + 1).reverse().map(e => (
                    <li key={e} className="por-fazer">○ {ESTADOS[e].nome} <span className="data">· por acontecer</span></li>
                  ))}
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
