import pg from 'pg';

try { process.loadEnvFile(); } catch { /* sem .env (ex.: Render usa variáveis de ambiente) */ }

if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL. Copia .env.example para .env e preenche.');
  process.exit(1);
}

const ssl = /sslmode=require|neon\.tech/.test(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : false;

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl });

export const q = (text, params) => pool.query(text, params).then(r => r.rows);
