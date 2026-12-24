import { api } from '../api.js';
import { useDados, ir, UTILIDADES, num } from '../util.js';
import { Topo, ChipEstado } from '../components/base.jsx';

// Barras curtas da mesma utilidade: esta semana (cor) e semana passada (cinzento), à escala da maior das duas
function ParBarras({ r }) {
  const max = Math.max(r.atual, r.anterior) || 1;
  const largura = (v) => `${(v / max) * 100}%`;
  return (
    <span className="par-barras" role="img" aria-label={`Esta semana ${num(r.atual)} ${r.unidade}, semana passada ${num(r.anterior)} ${r.unidade}`}>
      <i style={{ width: largura(r.anterior), background: 'var(--contexto)' }} />
      <i style={{ width: largura(r.atual), background: UTILIDADES[r.utilidade].cor }} />
    </span>
  );
}

function Variacao({ r }) {
  if (r.atual === 0 && r.anterior > 0) return <span className="sub">sem consumo</span>;
  if (r.variacao == null) return <span className="sub">—</span>;
  if (r.variacao === 0) return <span className="sub">= 0%</span>;
  return <span className={r.variacao > 0 ? 'var-sobe' : 'var-desce'}>{r.variacao > 0 ? '▲ +' : '▼ −'}{Math.abs(r.variacao)}%</span>;
}

// Ecrã 01 · Início: resumo dos consumos, ocorrências com atalho "Reportar problema" (secção 6.2.3) e último aviso
export default function Inicio({ utilizador }) {
  const ocs = useDados(() => api('/ocorrencias'), []);
  const resumo = useDados(() => api('/consumos/resumo'), []);
  const avisos = useDados(() => api('/notificacoes'), []);
  const ativas = (ocs.dados || []).filter(o => o.estado !== 'resolvida');
  const consumos = resumo.dados || [];
  const sobe = consumos.filter(r => r.variacao > 0).sort((a, b) => b.variacao - a.variacao)[0];
  const ultimo = avisos.dados?.[0];

  return (
    <>
      <Topo titulo={`Olá, ${utilizador.nome}`} />
      <div className="conteudo">
        <p className="contexto">Edifício Aurora{utilizador.fracao ? ` · ${utilizador.fracao}` : ''}</p>

        {consumos.length > 0 && (
          <button className="cartao cartao-link" onClick={() => ir('/consumos')}>
            <h2>Consumos esta semana</h2>
            <div className="sub" style={{ marginBottom: 6 }}>vs. os mesmos dias da semana passada</div>
            {consumos.map(r => (
              <div key={r.utilidade} className="linha-resumo">
                <span>{UTILIDADES[r.utilidade].nome}</span>
                <ParBarras r={r} />
                <Variacao r={r} />
              </div>
            ))}
            <div className="legenda" style={{ marginTop: 8 }}>
              <span><i className="cores3" />Esta semana</span>
              <span><i style={{ background: 'var(--contexto)' }} />Semana passada</span>
            </div>
            <span className="ligacao">{sobe ? `${UTILIDADES[sobe.utilidade].nome}: foi o que mais subiu · ` : ''}Ver consumos ›</span>
          </button>
        )}

        <div className="cartao">
          <button className="cartao-zona" onClick={() => ir('/ocorrencias')}>
            <h2>Ocorrências no prédio</h2>
            <div className="sub" style={{ marginBottom: 8 }}>
              {ocs.dados ? `${ativas.length} ${ativas.length === 1 ? 'aberta' : 'abertas'}` : ocs.erro ? 'Não foi possível carregar.' : 'A carregar…'}
            </div>
            {ativas.slice(0, 2).map(o => (
              <div key={o.id} className="linha-oc-curta"><span>{o.titulo}</span><ChipEstado estado={o.estado} /></div>
            ))}
            <span className="ligacao">Ver todas ›</span>
          </button>
          <button className="botao" style={{ marginTop: 6 }} onClick={() => ir('/reportar')}>
            <span aria-hidden="true" style={{ fontSize: 20 }}>+</span> Reportar problema
          </button>
        </div>

        {ultimo && (
          <button className="cartao cartao-link" onClick={() => ir('/avisos')}>
            <h2>Último aviso</h2>
            <div className="sub">{ultimo.titulo} ›</div>
          </button>
        )}

        {/* Só no telemóvel: no computador, o botão está ao lado da moldura */}
        <button className="ligacao so-telemovel" onClick={() => ir('/sair')}>Trocar de utilizador (demonstração)</button>
      </div>
    </>
  );
}
