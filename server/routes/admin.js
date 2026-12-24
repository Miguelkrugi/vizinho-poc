import { Router } from 'express';
import { pool, q } from '../db.js';

const r = Router();
r.use((req, res, next) => (req.user.papel === 'administrador' ? next() : res.status(403).json({ erro: 'Só para administradores.' })));

export const ESTADOS = {
  reportada: 'Reportada',
  em_analise: 'Em análise',
  em_resolucao: 'Em resolução',
  resolvida: 'Resolvida',
};

// Caixa única de ocorrências (ecrã 15): inclui quantas parecem repetidas (mesma categoria, ativas)
r.get('/ocorrencias', async (req, res) => {
  res.json(await q(`
    SELECT o.id, o.numero, o.categoria, o.local, o.titulo, o.estado, o.criada_em, u.nome AS autor,
           (SELECT count(*)::int FROM ocorrencia_afetado a WHERE a.ocorrencia_id = o.id) AS afetados,
           (SELECT count(*)::int FROM ocorrencia x
             WHERE x.condominio_id = o.condominio_id AND x.id <> o.id AND x.junta_a IS NULL
               AND x.categoria = o.categoria AND x.estado <> 'resolvida') AS semelhantes
    FROM ocorrencia o JOIN utilizador u ON u.id = o.autor_id
    WHERE o.condominio_id = $1 AND o.junta_a IS NULL
    ORDER BY (o.estado = 'resolvida'), o.criada_em DESC`, [req.user.condominio_id]));
});

// Juntar pedido repetido noutro (os afetados e o autor passam para o destino)
r.post('/ocorrencias/:id/juntar', async (req, res) => {
  const origem = Number(req.params.id), destino = Number(req.body?.destino_id);
  if (!destino || destino === origem) return res.status(400).json({ erro: 'Escolhe a ocorrência de destino.' });
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('UPDATE ocorrencia SET junta_a = $1, atualizada_em = now() WHERE id = $2', [destino, origem]);
    await c.query(`INSERT INTO ocorrencia_afetado (ocorrencia_id, utilizador_id)
                   SELECT $1, utilizador_id FROM ocorrencia_afetado WHERE ocorrencia_id = $2
                   UNION SELECT $1, autor_id FROM ocorrencia WHERE id = $2
                   ON CONFLICT DO NOTHING`, [destino, origem]);
    await c.query(`INSERT INTO ocorrencia_historico (ocorrencia_id, estado, mensagem, autor_id)
                   SELECT $1, estado, 'Pedido ' || (SELECT numero FROM ocorrencia WHERE id = $2) || ' junto a este.', $3
                   FROM ocorrencia WHERE id = $1`, [destino, origem, req.user.id]);
    await c.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
});

// Atualizar: estado primeiro, depois mensagem; notifica autor e afetados (ecrã 16)
r.post('/ocorrencias/:id/estado', async (req, res) => {
  const { estado, mensagem = '' } = req.body || {};
  if (!ESTADOS[estado]) return res.status(400).json({ erro: 'Estado inválido.' });
  const id = Number(req.params.id);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const { rows: [o] } = await c.query(
      'UPDATE ocorrencia SET estado = $1, atualizada_em = now() WHERE id = $2 RETURNING titulo', [estado, id]);
    await c.query('INSERT INTO ocorrencia_historico (ocorrencia_id, estado, mensagem, autor_id) VALUES ($1,$2,$3,$4)',
      [id, estado, mensagem, req.user.id]);
    const { rowCount } = await c.query(`
      INSERT INTO notificacao (utilizador_id, ocorrencia_id, tipo, titulo, texto)
      SELECT DISTINCT d.uid, $1::int, 'estado', $2::text, $3::text FROM (
        SELECT autor_id AS uid FROM ocorrencia WHERE id = $1 OR junta_a = $1
        UNION SELECT utilizador_id FROM ocorrencia_afetado WHERE ocorrencia_id = $1) d`,
      [id, `${o.titulo} · ${ESTADOS[estado]}`, mensagem || `O estado passou para ${ESTADOS[estado]}.`]);
    await c.query('COMMIT');
    res.json({ ok: true, notificados: rowCount });
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
});

export default r;
