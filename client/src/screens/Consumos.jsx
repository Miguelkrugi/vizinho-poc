import { api } from '../api.js';
import { useDados, ir, UTILIDADES, num, diaLongo, dataCurta, relogio } from '../util.js';
import { Topo, Carregamento } from '../components/base.jsx';
import { GraficoSemana, GraficoDia } from '../components/graficos.jsx';

function Segmentos({ atual, base }) {
  return (
    <div className="segmentos" role="group" aria-label="Utilidade">
      {Object.entries(UTILIDADES).map(([k, u]) => (
        <button key={k} aria-pressed={atual === k} onClick={() => ir(`${base}/${k}`)}>{u.nome}</button>
      ))}
    </div>
  );
}

function Fonte({ utilidade }) {
  const fontes = useDados(() => api('/fontes'), []);
  const f = fontes.dados?.find(x => x.utilidade === utilidade);
  if (!f) return null;
  return (
    <p className="fonte">
      Dados reais: <a href={f.url} target="_blank" rel="noreferrer">{f.nome}</a> ({f.licenca}). {f.notas}
      {relogio.dataDemo && ` Demonstração fixa no dia ${dataCurta(relogio.dataDemo)}.`}
    </p>
  );
}

// Ecrã 08 · os meus consumos (comparação semanal + aviso)
export function Consumos({ utilidade = 'agua' }) {
  const estado = useDados(() => api(`/consumos/semana?utilidade=${utilidade}`), [utilidade]);
  return (
    <>
      <Topo titulo="Os meus consumos" />
      <div className="conteudo">
        <Segmentos atual={utilidade} base="/consumos" />
        <Carregamento estado={estado}>
          {(s) => {
            const temDados = s.dias.some(d => d.atual != null || d.anterior != null);
            if (!temDados) return <p className="vazio">Ainda não há leituras de {UTILIDADES[utilidade].nome.toLowerCase()} para a tua fração.</p>;
            const ultimo = [...s.dias].reverse().find(d => d.atual != null);
            const acima = ultimo && s.zona && ultimo.atual > s.zona.max;
            return (
              <>
                {acima && (
                  <button className="aviso" style={{ border: 0, width: '100%', textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => ir(`/consumos/${utilidade}/dia/${ultimo.dia}`)}>
                    <span className="icone" aria-hidden="true">▲</span>
                    <span>
                      <strong>Consumo acima do normal</strong>
                      {diaLongo(ultimo.dia)}: {num(ultimo.atual)} {s.unidade} (normal {num(s.zona.min)}–{num(s.zona.max)} {s.unidade}). Ver detalhe ›
                    </span>
                  </button>
                )}
                <div className="cartao">
                  <h2>Esta semana vs. semana passada</h2>
                  <div className="sub" style={{ marginBottom: 8 }}>
                    {s.variacao == null ? 'Por dia, em ' + s.unidade : (
                      <>Até agora, <span className={s.variacao > 0 ? 'var-sobe' : 'var-desce'}>
                        {s.variacao > 0 ? '▲' : '▼'} {Math.abs(s.variacao)}%</span> face aos mesmos dias da semana passada ({s.unidade})</>
                    )}
                  </div>
                  <GraficoSemana dados={s} onDia={(dia) => ir(`/consumos/${utilidade}/dia/${dia}`)} />
                  {ultimo && (
                    <button className="ligacao" onClick={() => ir(`/consumos/${utilidade}/dia/${ultimo.dia}`)}>Ver por dia e hora ›</button>
                  )}
                </div>
                <Fonte utilidade={utilidade} />
              </>
            );
          }}
        </Carregamento>
      </div>
    </>
  );
}

// Ecrãs 09–10 · detalhe do dia com zona de consumo normal e aviso
export function ConsumoDia({ utilidade, dia }) {
  const estado = useDados(() => api(`/consumos/dia?utilidade=${utilidade}&data=${dia}`), [utilidade, dia]);
  return (
    <>
      <Topo titulo={`${UTILIDADES[utilidade].nome} · ${diaLongo(dia)}`} comVoltar />
      <div className="conteudo">
        <Carregamento estado={estado}>
          {(d) => d.total == null ? <p className="vazio">Sem leituras neste dia.</p> : (
            <>
              {d.acima_do_normal && (
                <div className="aviso" role="status">
                  <span className="icone" aria-hidden="true">▲</span>
                  <span>
                    <strong>Consumo acima do normal</strong>
                    Gastaste {num(d.total)} {d.unidade}; o normal para ti é {num(d.zona.min)}–{num(d.zona.max)} {d.unidade}.
                    {utilidade === 'agua' && ' Se ninguém usou mais água, verifica autoclismos e torneiras.'}
                  </span>
                </div>
              )}
              <div className="cartao">
                <div className="sub">{diaLongo(d.dia)}, {dataCurta(d.dia)}</div>
                <h2 style={{ fontSize: 24, margin: '2px 0' }}>{num(d.total)} {d.unidade}</h2>
                {d.zona && <div className="sub" style={{ marginBottom: 10 }}>Zona de consumo normal: {num(d.zona.min)}–{num(d.zona.max)} {d.unidade} por dia</div>}
                <GraficoDia dados={d} />
                {d.pico && <p className="sub" style={{ margin: '6px 0 0' }}>Hora de maior consumo: {d.pico.hora}h ({num(d.pico.valor)} {d.unidade}).</p>}
              </div>
              <p className="fonte">A zona normal usa os teus últimos 90 dias (entre os percentis 10 e 90).</p>
              <Fonte utilidade={utilidade} />
            </>
          )}
        </Carregamento>
      </div>
    </>
  );
}
