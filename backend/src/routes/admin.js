import { Router } from 'express';
import { pool } from '../db.js';
import { HttpError, wrap } from '../lib/http.js';

const HIDDEN = new Set(['password_hash', 'token_hash', 'bytes', 'photo']);

function quoteIdent(name) {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(name)) throw new HttpError(404, 'Unknown table');
  return `"${name}"`;
}

function likePattern(value) {
  return `%${String(value).replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

async function publicTables() {
  const { rows } = await pool.query(
    `SELECT c.relname AS name
     FROM pg_class AS c
     JOIN pg_namespace AS n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r'
     ORDER BY c.relname`,
  );
  return rows.map((row) => row.name).filter((name) => /^[a-z][a-z0-9_]{0,62}$/.test(name));
}

async function visibleColumns(table) {
  const { rows } = await pool.query(
    `SELECT column_name AS name
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1
     ORDER BY ordinal_position`,
    [table],
  );
  return rows
    .map((row) => row.name)
    .filter((name) => /^[a-z][a-z0-9_]{0,62}$/.test(name) && !HIDDEN.has(name));
}

const router = Router();

router.get('/tables', wrap(async (_req, res) => {
  const names = await publicTables();
  const tables = [];
  for (const name of names) {
    const count = await pool.query(`SELECT count(*)::int AS rows FROM ${quoteIdent(name)}`);
    tables.push({
      name,
      label: name.replace(/_/g, ' '),
      rows: count.rows[0].rows,
    });
  }
  res.json(tables);
}));

router.get('/tables/:name', wrap(async (req, res) => {
  const names = await publicTables();
  const name = String(req.params.name || '');
  if (!names.includes(name)) throw new HttpError(404, 'Unknown table');
  const columns = await visibleColumns(name);
  const q = String(req.query.q || '').trim();
  const search = columns.length
    ? columns.map((column) => `COALESCE(${quoteIdent(column)}::text, '')`).join(` || ' ' || `)
    : `''`;
  const select = columns.length ? columns.map(quoteIdent).join(', ') : 'NULL AS empty';
  const { rows } = await pool.query(
    `SELECT ${select}
     FROM ${quoteIdent(name)}
     WHERE ($1 = '' OR (${search}) ILIKE $2 ESCAPE '\\')
     LIMIT 200`,
    [q, q ? likePattern(q) : '%'],
  );
  res.json({
    name,
    label: name.replace(/_/g, ' '),
    note: 'Password hashes, session tokens, and file bytes are not shown.',
    columns: columns.map((column) => ({ key: column, label: column.replace(/_/g, ' ') })),
    rows: columns.length ? rows : [],
  });
}));

export default router;
