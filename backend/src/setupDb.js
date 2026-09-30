import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export async function ensureDatabase() {
  const schema = readFileSync(join(root, 'database', 'schema.sql'), 'utf8');
  const seed = readFileSync(join(root, 'database', 'seed.sql'), 'utf8');
  await pool.query(schema);
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM accounts');
  if (rows[0].n === 0) await pool.query(seed);
}
