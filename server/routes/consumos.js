import { Router } from 'express';
import { q } from '../db.js';

const r = Router();
const UNIDADE = { agua: 'L', luz: 'kWh', gas: 'kWh' };
const TZ = `'Europe/Lisbon'`;
const DIAS_ZONA = 90; // janela usada para calcular a zona de consumo normal

const valida = (u) => (UNIDADE[u] ? u : null);
const r1 = (x) => (x == null ? null : Math.round(Number(x) * 10) / 10);

// Totais diários (dia local de Lisboa)
const DIARIO = `
  SELECT (inicio AT TIME ZONE ${TZ})::date AS dia, sum(valor) AS total
  FROM leitura_consumo WHERE fracao_id = $1 AND utilidade = $2
  GROUP BY 1`;

async function zonaDiaria(fracao, util, antesDe) {
  const [z] = await q(`
    WITH d AS (${DIARIO})
    SELECT percentile_cont(0.1) WITHIN GROUP (ORDER BY total) AS min,
           percentile_cont(0.9) WITHIN GROUP (ORDER BY total) AS max,
           count(*)::int AS n
    FROM d WHERE dia < $3::date AND dia >= $3::date - ${DIAS_ZONA}`, [fracao, util, antesDe]);
  return z.n ? { min: r1(z.min), max: r1(z.max), dias: z.n } : null;
}

async function semana(fracao, util) {
  const [{ hoje, seg }] = await q(`SELECT (app_agora() AT TIME ZONE ${TZ})::date::text AS hoje,
                                          date_trunc('week', app_agora() AT TIME ZONE ${TZ})::date::text AS seg`);
  const linhas = await q(`
    WITH d AS (${DIARIO}), s AS (SELECT generate_series(0, 6) AS i)
    SELECT ($3::date + i)::text AS dia,
           (SELECT total FROM d WHERE d.dia = $3::date + i AND d.dia < $4::date) AS atual,
           (SELECT total FROM d WHERE d.dia = $3::date + i - 7) AS anterior
    FROM s ORDER BY i`, [fracao, util, seg, hoje]);
  const dias = linhas.map(l => ({ dia: l.dia, atual: r1(l.atual), anterior: r1(l.anterior) }));
  // variação: dias já completos desta semana vs os mesmos dias da semana passada
  const comp = dias.filter(d => d.atual != null && d.anterior != null);
  const sa = comp.reduce((s, d) => s + d.atual, 0), sb = comp.reduce((s, d) => s + d.anterior, 0);
  const variacao = sb ? Math.round(((sa - sb) / sb) * 100) : null;
  return { utilidade: util, unidade: UNIDADE[util], hoje, dias, variacao, soma_atual: r1(sa), soma_anterior: r1(sb), zona: await zonaDiaria(fracao, util, seg) };
}

// Resumo para o Início: uma linha por utilidade com dados
r.get('/resumo', async (req, res) => {
  if (!req.user.fracao_id) return res.json([]);
  const tem = await q('SELECT DISTINCT utilidade FROM leitura_consumo WHERE fracao_id = $1', [req.user.fracao_id]);
  const ordem = ['agua', 'luz', 'gas'].filter(u => tem.some(t => t.utilidade === u));
  res.json(await Promise.all(ordem.map(async u => {
    const s = await semana(req.user.fracao_id, u);
    return { utilidade: u, unidade: s.unidade, variacao: s.variacao, atual: s.soma_atual, anterior: s.soma_anterior };
  })));
});

// Comparação semanal (ecrã 08)
r.get('/semana', async (req, res) => {
  const u = valida(req.query.utilidade);
  if (!u) return res.status(400).json({ erro: 'Utilidade inválida.' });
  if (!req.user.fracao_id) return res.json({ utilidade: u, unidade: UNIDADE[u], dias: [], zona: null });
  res.json(await semana(req.user.fracao_id, u));
});

// Detalhe de um dia por hora, com a zona normal de cada hora (ecrã 09) e aviso (ecrã 10)
r.get('/dia', async (req, res) => {
  const u = valida(req.query.utilidade), dia = String(req.query.data || '');
  if (!u || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return res.status(400).json({ erro: 'Parâmetros inválidos.' });
  const f = req.user.fracao_id;
  if (!f) return res.json({ utilidade: u, unidade: UNIDADE[u], dia, horas: [] });
  const horas = await q(`
    WITH h AS (
      SELECT (inicio AT TIME ZONE ${TZ})::date AS dia, extract(hour FROM inicio AT TIME ZONE ${TZ})::int AS hora, sum(valor) AS v
      FROM leitura_consumo WHERE fracao_id = $1 AND utilidade = $2
        AND inicio >= ($3::date - ${DIAS_ZONA}) AT TIME ZONE ${TZ} AND inicio < ($3::date + 1) AT TIME ZONE ${TZ}
      GROUP BY 1, 2),
    banda AS (
      SELECT hora, percentile_cont(0.1) WITHIN GROUP (ORDER BY v) AS min, percentile_cont(0.9) WITHIN GROUP (ORDER BY v) AS max
      FROM h WHERE dia < $3::date GROUP BY hora)
    SELECT g.hora, (SELECT v FROM h WHERE h.dia = $3::date AND h.hora = g.hora) AS valor, b.min, b.max
    FROM generate_series(0, 23) AS g(hora) LEFT JOIN banda b ON b.hora = g.hora ORDER BY g.hora`, [f, u, dia]);
  // Linha do mês: totais dos 30 dias que terminam no dia escolhido (dias sem leitura ficam a null)
  const mes = await q(`
    WITH d AS (${DIARIO})
    SELECT ($3::date - i)::text AS dia, (SELECT total FROM d WHERE d.dia = $3::date - i) AS total
    FROM generate_series(29, 0, -1) AS g(i)`, [f, u, dia]);
  const lista = horas.map(h => ({ hora: h.hora, valor: r1(h.valor), min: r1(h.min), max: r1(h.max) }));
  const comValor = lista.filter(h => h.valor != null);
  const total = comValor.length ? r1(comValor.reduce((s, h) => s + h.valor, 0)) : null;
  const zona = await zonaDiaria(f, u, dia);
  const pico = comValor.reduce((m, h) => (m && m.valor >= h.valor ? m : h), null);
  res.json({
    utilidade: u, unidade: UNIDADE[u], dia, horas: lista, mes: mes.map(m => ({ dia: m.dia, total: r1(m.total) })), total, zona,
    acima_do_normal: total != null && zona != null && total > zona.max,
    pico,
  });
});

export default r;
