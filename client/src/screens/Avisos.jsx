import { api } from '../api.js';
import { useDados, ir, tempoRelativo } from '../util.js';
import { Topo, Carregamento } from '../components/base.jsx';

// Ecrã 07 · notificações (lista dentro da app)
export default function Avisos({ onLidas }) {
  const estado = useDados(() => api('/notificacoes'), []);
  const abrir = async (n) => {
    if (!n.lida) { await api(`/notificacoes/${n.id}/lida`, { method: 'POST' }); onLidas?.(); }
    if (n.ocorrencia_id) ir(`/ocorrencias/${n.ocorrencia_id}`);
    else if (n.rota) ir(n.rota);
  };
  return (
    <>
      <Topo titulo="Avisos" />
      <div className="conteudo">
        <Carregamento estado={estado}>
          {(lista) => lista.length === 0 ? <p className="vazio">Sem avisos por agora.</p> : lista.map(n => (
            <button key={n.id} className="cartao cartao-link" onClick={() => abrir(n)}
              style={n.lida ? undefined : { borderLeft: '4px solid var(--primaria)' }}>
              <h2>{n.titulo}</h2>
              <div style={{ fontSize: 14, margin: '4px 0' }}>{n.texto}</div>
              <div className="sub">{tempoRelativo(n.criada_em)}{n.lida ? '' : ' · por ler'}</div>
            </button>
          ))}
        </Carregamento>
      </div>
    </>
  );
}
