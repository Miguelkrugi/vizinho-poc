import { api } from '../api.js';
import { useDados, ir, UTILIDADES, tempoRelativo } from '../util.js';
import { Topo, ChipEstado } from '../components/base.jsx';

// Ecrã 01 · Início, com atalho "Reportar problema" (alteração da secção 7)
export default function Inicio({ utilizador }) {
  const ocs = useDados(() => api('/ocorrencias'), []);
  const resumo = useDados(() => api('/consumos/resumo'), []);
  const ativas = (ocs.dados || []).filter(o => o.estado !== 'resolvida');

  return (
    <>
      <Topo titulo={`Olá, ${utilizador.nome}`} />
      <div className="conteudo">
        <button className="botao" style={{ marginBottom: 16 }} onClick={() => ir('/reportar')}>
          <span aria-hidden="true" style={{ fontSize: 20 }}>+</span> Reportar problema
        </button>

        <button className="cartao cartao-link" onClick={() => ir('/ocorrencias')}>
          <h2>Ocorrências do prédio</h2>
          <div className="sub" style={{ marginBottom: 10 }}>
            {ocs.dados ? `${ativas.length} ${ativas.length === 1 ? 'ativa' : 'ativas'}` : 'A carregar…'}
          </div>
          {ativas.slice(0, 2).map(o => (
            <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderTop: '1px solid #EEF0F1' }}>
              <span style={{ fontSize: 14 }}>{o.titulo}</span>
              <ChipEstado estado={o.estado} />
            </div>
          ))}
          <span className="ligacao">Ver todas ›</span>
        </button>

        <button className="cartao cartao-link" onClick={() => ir('/consumos')}>
          <h2>Os meus consumos</h2>
          <div className="sub" style={{ marginBottom: 6 }}>Esta semana face à semana passada</div>
          {resumo.dados?.length === 0 && <div className="sub">Ainda não há leituras para a tua fração.</div>}
          {(resumo.dados || []).map(r => (
            <div key={r.utilidade} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 14 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <i style={{ width: 10, height: 10, borderRadius: 3, background: UTILIDADES[r.utilidade].cor, display: 'inline-block' }} />
                {UTILIDADES[r.utilidade].nome}
              </span>
              {r.variacao == null ? <span className="sub">—</span> : (
                <span className={r.variacao > 0 ? 'var-sobe' : 'var-desce'}>
                  {r.variacao > 0 ? '▲' : '▼'} {Math.abs(r.variacao)}%
                </span>
              )}
            </div>
          ))}
        </button>

        {ocs.dados && ativas[0] && (
          <p className="fonte">Última atualização no prédio {tempoRelativo(ativas[0].atualizada_em)}.</p>
        )}
      </div>
    </>
  );
}
