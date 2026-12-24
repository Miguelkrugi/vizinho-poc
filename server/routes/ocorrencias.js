import { Router } from 'express';
import { pool, q } from '../db.js';

const r = Router();

const LISTA = `
  SELECT o.id, o.numero, o.categoria, o.local, o.titulo, o.estado, o.criada_em, o.atualizada_em,
         (SELECT count(*)::int FROM ocorrencia_afetado a WHERE a.ocorrencia_id = o.id) AS afetados,
         EXISTS (SELECT 1 FROM ocorrencia_afetado a WHERE a.ocorrencia_id = o.id AND a.utilizador_id = $2) AS me_afeta,
         (o.autor_id = $2 OR EXISTS (SELECT 1 FROM ocorrencia j WHERE j.junta_a = o.id AND j.autor_id = $2)) AS minha
  FROM ocorrencia o
  WHERE o.condominio_id = $1 AND o.junta_a IS NULL`;

// Lista do prédio (ecrã 02). Ativas primeiro, mais recentes primeiro.
r.get('/', async (req, res) => {
  res.json(await q(`${LISTA}
    ORDER BY (o.estado = 'resolvida'), o.atualizada_em DESC`, [req.user.condominio_id, req.user.id]));
});

// Ocorrências semelhantes antes de criar uma nova (ecrã 04)
r.get('/semelhantes', async (req, res) => {
  res.json(await q(`${LISTA} AND o.estado <> 'resolvida' AND o.categoria = $3
    ORDER BY o.atualizada_em DESC LIMIT 3`, [req.user.condominio_id, req.user.id, req.query.categoria || '']));
});

// Detalhe + histórico (ecrã 03)
r.get('/:id', async (req, res) => {
  const [o] = await q(`${LISTA} AND o.id = $3`, [req.user.condominio_id, req.user.id, req.params.id]);
  if (!o) return res.status(404).json({ erro: 'Ocorrência não encontrada.' });
  const [extra] = await q('SELECT descricao FROM ocorrencia WHERE id = $1', [o.id]);
  const historico = await q(`SELECT h.estado, h.mensagem, h.criado_em, u.nome AS autor, u.papel
                             FROM ocorrencia_historico h LEFT JOIN utilizador u ON u.id = h.autor_id
                             WHERE h.ocorrencia_id = $1 ORDER BY h.criado_em DESC`, [o.id]);
  res.json({ ...o, ...extra, historico });
});

// "Também me afeta" (liga/desliga)
r.post('/:id/afeta', async (req, res) => {
  const del = await q('DELETE FROM ocorrencia_afetado WHERE ocorrencia_id = $1 AND utilizador_id = $2 RETURNING 1',
    [req.params.id, req.user.id]);
  if (!del.length) {
    await q('INSERT INTO ocorrencia_afetado (ocorrencia_id, utilizador_id) VALUES ($1, $2)', [req.params.id, req.user.id]);
  }
  const [{ afetados }] = await q('SELECT count(*)::int AS afetados FROM ocorrencia_afetado WHERE ocorrencia_id = $1', [req.params.id]);
  res.json({ me_afeta: !del.length, afetados });
});

// Reportar (ecrãs 04–06). Devolve o n.º do pedido.
r.post('/', async (req, res) => {
  const { categoria, local, titulo, descricao = '', mostrar_nome = true } = req.body || {};
  if (!categoria || !local || !titulo) return res.status(400).json({ erro: 'Preenche categoria, local e título.' });
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const { rows: [{ n }] } = await c.query(
      `SELECT coalesce(max(substring(numero from 4)::int), 0) + 1 AS n FROM ocorrencia WHERE condominio_id = $1`,
      [req.user.condominio_id]);
    const numero = `OC-${String(n).padStart(4, '0')}`;
    const { rows: [o] } = await c.query(
      `INSERT INTO ocorrencia (condominio_id, numero, autor_id, categoria, local, titulo, descricao, mostrar_nome)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, numero, estado`,
      [req.user.condominio_id, numero, req.user.id, categoria, local, titulo, descricao, mostrar_nome !== false]);
    await c.query(`INSERT INTO ocorrencia_historico (ocorrencia_id, estado, mensagem, autor_id) VALUES ($1,'reportada','Pedido criado.',$2)`,
      [o.id, req.user.id]);
    await c.query('COMMIT');
    res.status(201).json(o);
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
});

export default r;
