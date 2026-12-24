// Cria as tabelas, carrega o conteúdo de demonstração e, se existir, os consumos reais.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pool } from '../db.js';

const dbDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'db');
const files = ['schema.sql', 'seed.sql', 'consumos.sql', 'avisos.sql'];

for (const f of files) {
  const p = join(dbDir, f);
  if (!existsSync(p)) { console.log(`- ${f} não existe (ignorado)`); continue; }
  await pool.query(readFileSync(p, 'utf8'));
  console.log(`✔ ${f}`);
}
await pool.end();
console.log('Base de dados pronta.');
