import { api } from '../api.js';
import { useDados, ir, UTILIDADES, num, diaLongo, dataCurta, relogio } from '../util.js';
import { Topo, Carregamento } from '../components/base.jsx';
import { GraficoSemana, GraficoDia, GraficoMes, VerDados } from '../components/graficos.jsx';

function Segmentos({ atual, base }) {
  return (
    <div className="segmentos" role="group" aria-label="Utilidade">
      {Object.entries(UTILIDADES).map(([k, u]) => (
        <button key={k} aria-pressed={atual === k} onClick={() => ir(`${base}/${k}`)}>{u.nome}</button>
      ))}
    </div>
  );
}

const ARTIGO = { agua: 'água', luz: 'luz', gas: 'gás' };

// O título diz a conclusão do gráfico (regra da secção 6.1)
function conclusaoSemana(s) {
  const u = ARTIGO[s.utilidade];
  if (s.variacao == null) return `${UTILIDADES[s.utilidade].nome}: esta semana e a anterior`;
  if (s.soma_atual === 0) return `Esta semana ainda não gastaste ${u}`;
  if (s.variacao === 0) return `Estás a gastar o mesmo que na semana passada`;
  return `Gastaste ${Math.abs(s.variacao)}% ${s.variacao > 0 ? 'mais' : 'menos'} ${u} do que na semana passada`;
}

const O_QUE_FAZER = {
  agua: ['Verifica autoclismos e torneiras.', 'Fecha todas as torneiras e vê se o contador continua a rodar.', 'Se continuar, chama um canalizador.'],
  luz: ['Vê se ficou algum aparelho ligado, como um aquecedor ou o termoacumulador.', 'Compara as horas com ▲ com o que tinhas ligado.', 'Se não encontrares a causa, fala com um eletricista.'],
  gas: ['Vê se o aquecimento ou o esquentador esteve ligado mais tempo.', 'Se cheirar a gás, fecha a válvula, abre as janelas, sai de casa e liga para o piquete de gás.', 'Se não encontrares a causa, pede uma inspeção.'],
};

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
                  <h2>{conclusaoSemana(s)}</h2>
                  <div className="sub" style={{ marginBottom: 8 }}>
                    {num(s.soma_atual)} {s.unidade} até ontem · {num(s.soma_anterior)} {s.unidade} nos mesmos dias da semana passada
                  </div>
                  <GraficoSemana dados={s} onDia={(dia) => ir(`/consumos/${utilidade}/dia/${dia}`)} />
                  <p className="sub" style={{ margin: 0 }}>Toca numa barra para ver esse dia.</p>
                  <VerDados key={utilidade} legenda="Consumo por dia" colunas={['Dia', `Esta semana (${s.unidade})`, `Anterior (${s.unidade})`]}
                    linhas={s.dias.map(d => [diaLongo(d.dia), num(d.atual), num(d.anterior)])} />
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
                  </span>
                </div>
              )}
              <div className="cartao">
                <h2>{d.zona && d.total > d.zona.max ? `Gastaste acima do normal: ${num(d.total)} ${d.unidade}`
                  : d.zona && d.total < d.zona.min ? `Gastaste abaixo do normal: ${num(d.total)} ${d.unidade}`
                  : `Gastaste ${num(d.total)} ${d.unidade}${d.zona ? ', dentro do normal' : ''}`}</h2>
                <div className="sub" style={{ marginBottom: 8 }}>{diaLongo(d.dia)}, {dataCurta(d.dia)}{d.zona && ` · zona normal ${num(d.zona.min)}–${num(d.zona.max)} ${d.unidade} por dia`}</div>
                <GraficoMes dados={d} />
                <VerDados key={utilidade} legenda="Consumo dos últimos 30 dias" colunas={['Dia', `Consumo (${d.unidade})`]}
                  linhas={d.mes.map(m => [dataCurta(m.dia), num(m.total)])} />
              </div>
              {d.total > 0 && (
                <div className="cartao">
                  <h2>Pico às {d.pico.hora}h, com {num(d.pico.valor)} {d.unidade}</h2>
                  <div className="sub" style={{ marginBottom: 8 }}>Consumo por hora neste dia</div>
                  <GraficoDia dados={d} />
                  <VerDados key={utilidade} legenda="Consumo por hora" colunas={['Hora', `Consumo (${d.unidade})`, 'Zona normal']}
                    linhas={d.horas.map(h => [`${h.hora}h`, num(h.valor), h.min == null ? '—' : `${num(h.min)}–${num(h.max)}`])} />
                </div>
              )}
              {d.acima_do_normal && (
                <div className="cartao">
                  <h2>O que fazer</h2>
                  <ol className="passos">{O_QUE_FAZER[utilidade].map(p => <li key={p}>{p}</li>)}</ol>
                </div>
              )}
              <p className="fonte">A zona normal usa os teus últimos 90 dias (entre os percentis 10 e 90).</p>
              <Fonte utilidade={utilidade} />
            </>
          )}
        </Carregamento>
      </div>
    </>
  );
}
