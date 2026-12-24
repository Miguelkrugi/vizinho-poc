import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';
import { q } from './db.js';
import ocorrencias from './routes/ocorrencias.js';
import consumos from './routes/consumos.js';
import admin from './routes/admin.js';

const app = express();
app.use(express.json());

// Autenticação simplificada da PoC: a app envia o id do utilizador escolhido no ecrã de entrada.
app.use('/api', async (req, res, next) => {
  const id = Number(req.get('x-user-id'));
  if (id) {
    const [u] = await q('SELECT id, nome, papel, fracao_id, condominio_id FROM utilizador WHERE id = $1', [id]);
    req.user = u;
  }
  next();
});

app.get('/api/utilizadores', async (_req, res) => {
  res.json(await q(`SELECT u.id, u.nome, u.papel, f.designacao AS fracao
                    FROM utilizador u LEFT JOIN fracao f ON f.id = u.fracao_id
                    WHERE u.id IN (1,2,3) ORDER BY u.id`));
});

// Data da app: data_demo fica preenchida quando a demonstração corre num dia fixo
app.get('/api/config', async (_req, res) => {
  const [c] = await q('SELECT app_agora() AS agora, (SELECT data_demo::text FROM app_config) AS data_demo');
  res.json(c);
});

app.get('/api/fontes', async (_req, res) => res.json(await q('SELECT * FROM fonte_dados ORDER BY utilidade')));

// Restantes rotas exigem utilizador
app.use('/api', (req, res, next) => (req.user ? next() : res.status(401).json({ erro: 'Escolhe um utilizador.' })));

app.get('/api/eu', (req, res) => res.json(req.user));

app.get('/api/notificacoes', async (req, res) => {
  res.json(await q('SELECT * FROM notificacao WHERE utilizador_id = $1 ORDER BY criada_em DESC', [req.user.id]));
});
app.post('/api/notificacoes/:id/lida', async (req, res) => {
  await q('UPDATE notificacao SET lida = true WHERE id = $1 AND utilizador_id = $2', [req.params.id, req.user.id]);
  res.json({ ok: true });
});

app.use('/api/ocorrencias', ocorrencias);
app.use('/api/consumos', consumos);
app.use('/api/admin', admin);

app.use('/api', (err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ erro: 'Erro no servidor.' });
});

// Em produção, o mesmo servidor entrega a app React compilada
const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(join(dist, 'index.html')));
} else {
  app.get('/', (_req, res) => res.send('Isto é só a API. Em desenvolvimento, corre <code>npm run dev:client</code> e abre <a href="http://localhost:5173">http://localhost:5173</a>.'));
}

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Vizinho a correr em http://localhost:${port}`));
