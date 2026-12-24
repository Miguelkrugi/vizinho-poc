import { useState } from 'react';
import { UTILIDADES, num, diaCurto, dataCurta } from '../util.js';

// Escala "bonita" para o eixo: 0 até um máximo arredondado, com 3 divisões
function escala(max) {
  if (!max || max <= 0) return { topo: 1, passos: [0, 1] };
  const bruto = max / 3;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map(m => m * mag).find(p => p >= bruto);
  const topo = passo * Math.ceil(max / passo);
  const passos = [];
  for (let v = 0; v <= topo + 1e-9; v += passo) passos.push(Math.round(v * 1000) / 1000);
  return { topo, passos };
}

// Barra com cantos de 4px arredondados só no topo, assente na linha de base
function barra(x, y, w, h) {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

/* Ecrã 08 · comparação semanal. Semana atual na cor da utilidade, semana anterior a cinzento.
   Tocar num dia abre o detalhe desse dia. */
export function GraficoSemana({ dados, onDia }) {
  const [foco, setFoco] = useState(null);
  const W = 340, H = 200, M = { t: 22, r: 4, b: 26, l: 40 };
  const cor = UTILIDADES[dados.utilidade].cor;
  const max = Math.max(...dados.dias.flatMap(d => [d.atual ?? 0, d.anterior ?? 0]), dados.zona?.max ?? 0);
  const { topo, passos } = escala(max);
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const gw = iw / 7, bw = Math.min(16, (gw - 10) / 2);
  const y = v => M.t + ih - (v / topo) * ih;
  const ultimo = [...dados.dias].reverse().find(d => d.atual != null);

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
        aria-label={`Consumo diário de ${UTILIDADES[dados.utilidade].nome.toLowerCase()}, esta semana e semana passada`}>
        {passos.map(p => (
          <g key={p}>
            <line x1={M.l} x2={W - M.r} y1={y(p)} y2={y(p)} stroke="#E7EAEC" strokeWidth="1" />
            <text x={M.l - 6} y={y(p) + 4} textAnchor="end" fontSize="10" fill="var(--texto-sec)">{num(p)}</text>
          </g>
        ))}
        {dados.dias.map((d, i) => {
          const gx = M.l + i * gw, cx = gx + gw / 2;
          const acima = d.atual != null && dados.zona && d.atual > dados.zona.max;
          return (
            <g key={d.dia}>
              {d.anterior != null && <path d={barra(cx - bw - 1, y(d.anterior), bw, M.t + ih - y(d.anterior))} fill="var(--contexto)" />}
              {d.atual != null && <path d={barra(cx + 1, y(d.atual), bw, M.t + ih - y(d.atual))} fill={cor} />}
              {acima && <text x={cx + 1 + bw / 2} y={y(d.atual) - 4} textAnchor="middle" fontSize="10" fill="var(--alerta-graf)">▲</text>}
              {d === ultimo && !acima && (
                <text x={cx + 1 + bw / 2} y={y(d.atual) - 5} textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--texto)">{num(d.atual)}</text>
              )}
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill={foco === i ? 'var(--texto)' : 'var(--texto-sec)'}
                fontWeight={foco === i ? 600 : 400}>{diaCurto(d.dia)}</text>
              {/* alvo de toque maior do que as barras */}
              <rect x={gx} y={M.t - 16} width={gw} height={ih + 40} fill="transparent" style={{ cursor: d.atual != null || d.anterior != null ? 'pointer' : 'default' }}
                onMouseEnter={() => setFoco(i)} onMouseLeave={() => setFoco(null)}
                onClick={() => (d.atual != null ? onDia?.(d.dia) : setFoco(i))}
                tabIndex={d.atual != null ? 0 : -1} role={d.atual != null ? 'button' : undefined}
                aria-label={`${diaCurto(d.dia)}: esta semana ${num(d.atual)} ${dados.unidade}, semana passada ${num(d.anterior)} ${dados.unidade}`}
                onKeyDown={e => { if (e.key === 'Enter' && d.atual != null) onDia?.(d.dia); }} />
            </g>
          );
        })}
      </svg>
      {foco != null && (() => {
        const d = dados.dias[foco];
        const left = ((M.l + foco * gw + gw / 2) / W) * 100;
        return (
          <div className="dica" style={{ left: `${Math.min(Math.max(left, 22), 78)}%`, top: 6 }}>
            {diaCurto(d.dia)} {dataCurta(d.dia)} · esta semana {num(d.atual)} {dados.unidade} · anterior {num(d.anterior)} {dados.unidade}
          </div>
        );
      })()}
      <div className="legenda">
        <span><i style={{ background: cor }} />Esta semana</span>
        <span><i style={{ background: 'var(--contexto)' }} />Semana passada</span>
      </div>
    </div>
  );
}

/* Ecrã 09 · detalhe do dia por hora: linha sobre a zona de consumo normal de cada hora.
   Horas acima da zona marcadas com ▲ (cor de alerta só como marca, nunca como série). */
export function GraficoDia({ dados }) {
  const [foco, setFoco] = useState(null);
  const W = 340, H = 210, M = { t: 16, r: 8, b: 26, l: 40 };
  const cor = UTILIDADES[dados.utilidade].cor;
  const max = Math.max(...dados.horas.flatMap(h => [h.valor ?? 0, h.max ?? 0]));
  const { topo, passos } = escala(max);
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const x = h => M.l + (h / 23) * iw;
  const y = v => M.t + ih - (v / topo) * ih;
  const comBanda = dados.horas.filter(h => h.min != null);
  const banda = comBanda.length
    ? `M${comBanda.map(h => `${x(h.hora)},${y(h.max)}`).join(' L')} L${[...comBanda].reverse().map(h => `${x(h.hora)},${y(h.min)}`).join(' L')} Z`
    : '';
  const pts = dados.horas.filter(h => h.valor != null);
  const linha = pts.map((h, i) => `${i ? 'L' : 'M'}${x(h.hora)},${y(h.valor)}`).join(' ');

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Consumo por hora com a zona de consumo normal">
        {passos.map(p => (
          <g key={p}>
            <line x1={M.l} x2={W - M.r} y1={y(p)} y2={y(p)} stroke="#E7EAEC" />
            <text x={M.l - 6} y={y(p) + 4} textAnchor="end" fontSize="10" fill="var(--texto-sec)">{num(p)}</text>
          </g>
        ))}
        {banda && <path d={banda} fill="var(--primaria-clara)" />}
        {comBanda.length > 0 && <>
          <path d={`M${comBanda.map(h => `${x(h.hora)},${y(h.max)}`).join(' L')}`} fill="none" stroke="var(--primaria)" strokeWidth="1" strokeDasharray="3 3" />
          <path d={`M${comBanda.map(h => `${x(h.hora)},${y(h.min)}`).join(' L')}`} fill="none" stroke="var(--primaria)" strokeWidth="1" strokeDasharray="3 3" />
        </>}
        <path d={linha} fill="none" stroke={cor} strokeWidth="2" strokeLinejoin="round" />
        {pts.map(h => {
          const fora = h.max != null && h.valor > h.max;
          return (
            <g key={h.hora}>
              {fora && <>
                <circle cx={x(h.hora)} cy={y(h.valor)} r="4" fill={cor} stroke="#fff" strokeWidth="2" />
                <text x={x(h.hora)} y={y(h.valor) - 8} textAnchor="middle" fontSize="10" fill="var(--alerta-graf)">▲</text>
              </>}
            </g>
          );
        })}
        {[0, 6, 12, 18, 23].map(h => (
          <text key={h} x={x(h)} y={H - 8} textAnchor={h === 23 ? 'end' : 'middle'} fontSize="11" fill="var(--texto-sec)">{h}h</text>
        ))}
        {foco != null && <line x1={x(foco)} x2={x(foco)} y1={M.t} y2={M.t + ih} stroke="var(--texto-sec)" strokeWidth="1" />}
        <rect x={M.l} y={M.t} width={iw} height={ih} fill="transparent"
          onMouseMove={e => {
            const b = e.currentTarget.getBoundingClientRect();
            setFoco(Math.round(((e.clientX - b.left) / b.width) * 23));
          }}
          onTouchMove={e => {
            const b = e.currentTarget.getBoundingClientRect();
            setFoco(Math.max(0, Math.min(23, Math.round(((e.touches[0].clientX - b.left) / b.width) * 23))));
          }}
          onMouseLeave={() => setFoco(null)} />
      </svg>
      {foco != null && (() => {
        const h = dados.horas[foco];
        return (
          <div className="dica" style={{ left: `${Math.min(Math.max((x(foco) / W) * 100, 22), 78)}%`, top: 4 }}>
            {foco}h · {num(h.valor)} {dados.unidade}{h.min != null ? ` · normal ${num(h.min)}–${num(h.max)}` : ''}
          </div>
        );
      })()}
      <div className="legenda">
        <span><i style={{ background: cor, height: 3, borderRadius: 2 }} />Consumo</span>
        <span><i style={{ background: 'var(--primaria-clara)', border: '1px dashed var(--primaria)' }} />Zona de consumo normal</span>
        <span style={{ color: 'var(--alerta-texto)' }}>▲ acima do normal</span>
      </div>
    </div>
  );
}

/* Ecrã 09 · linha do mês: total de cada dia sobre a zona de consumo normal. O dia aberto fica marcado. */
export function GraficoMes({ dados }) {
  const [foco, setFoco] = useState(null);
  const W = 340, H = 190, M = { t: 24, r: 10, b: 24, l: 40 };
  const cor = UTILIDADES[dados.utilidade].cor;
  const { mes, zona, unidade } = dados, n = mes.length;
  const { topo, passos } = escala(Math.max(...mes.map(d => d.total ?? 0), zona?.max ?? 0));
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const x = i => M.l + (i / (n - 1)) * iw;
  const y = v => M.t + ih - (v / topo) * ih;
  // dias sem leitura interrompem a linha, em vez de a ligarem por cima da falha
  const linha = mes.map((d, i) => (d.total == null ? '' : `${i && mes[i - 1].total != null ? 'L' : 'M'}${x(i)},${y(d.total)}`)).join(' ');
  const ult = mes[n - 1], acima = zona && ult.total > zona.max;
  const tocar = (clientX, el) => {
    const b = el.getBoundingClientRect();
    setFoco(Math.max(0, Math.min(n - 1, Math.round(((clientX - b.left) / b.width) * (n - 1)))));
  };
  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Consumo por dia nos últimos 30 dias, com a zona de consumo normal">
        {zona && <rect x={M.l} width={iw} y={y(zona.max)} height={y(zona.min) - y(zona.max)} fill="var(--primaria-clara)" />}
        {passos.map(p => (
          <g key={p}>
            <line x1={M.l} x2={W - M.r} y1={y(p)} y2={y(p)} stroke="#E7EAEC" />
            <text x={M.l - 6} y={y(p) + 4} textAnchor="end" fontSize="10" fill="var(--texto-sec)">{num(p)}</text>
          </g>
        ))}
        {zona && [zona.min, zona.max].map(v => (
          <line key={v} x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="var(--primaria)" strokeDasharray="3 3" />
        ))}
        <path d={linha} fill="none" stroke={cor} strokeWidth="2" strokeLinejoin="round" />
        {ult.total != null && <circle cx={x(n - 1)} cy={y(ult.total)} r="4" fill={cor} stroke="#fff" strokeWidth="2" />}
        {ult.total != null && (
          <text x={W - M.r} y={14} textAnchor="end" fontSize="11" fontWeight="600" fill={acima ? 'var(--alerta-texto)' : 'var(--texto)'}>
            {num(ult.total)} {unidade}{acima ? ' ▲' : ''}
          </text>
        )}
        <text x={M.l} y={H - 6} fontSize="11" fill="var(--texto-sec)">{dataCurta(mes[0].dia)}</text>
        <text x={W - M.r} y={H - 6} textAnchor="end" fontSize="11" fill="var(--texto-sec)">{dataCurta(ult.dia)}</text>
        {foco != null && <line x1={x(foco)} x2={x(foco)} y1={M.t} y2={M.t + ih} stroke="var(--texto-sec)" />}
        <rect x={M.l} y={M.t} width={iw} height={ih} fill="transparent"
          onMouseMove={e => tocar(e.clientX, e.currentTarget)} onTouchStart={e => tocar(e.touches[0].clientX, e.currentTarget)}
          onTouchMove={e => tocar(e.touches[0].clientX, e.currentTarget)} onMouseLeave={() => setFoco(null)} />
      </svg>
      {foco != null && (
        <div className="dica" style={{ left: `${Math.min(Math.max((x(foco) / W) * 100, 20), 80)}%`, top: 6 }}>
          {dataCurta(mes[foco].dia)} · {mes[foco].total == null ? 'sem leitura' : `${num(mes[foco].total)} ${unidade}`}
        </div>
      )}
      <div className="legenda">
        <span><i style={{ background: cor, height: 3, borderRadius: 2 }} />Consumo por dia</span>
        {zona && <span><i style={{ background: 'var(--primaria-clara)', border: '1px dashed var(--primaria)' }} />Zona de consumo normal</span>}
      </div>
    </div>
  );
}

// "Ver dados": os mesmos valores do gráfico, numa tabela (secções 6.1 e 7.2)
export function VerDados({ legenda, colunas, linhas }) {
  return (
    <details className="ver-dados">
      <summary>Ver dados</summary>
      <table>
        <caption>{legenda}</caption>
        <thead><tr>{colunas.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{linhas.map(([a, ...r]) => <tr key={a}><th scope="row">{a}</th>{r.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
      </table>
    </details>
  );
}
