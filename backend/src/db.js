import dotenv from 'dotenv';
import pg from 'pg';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: join(root, '.env') });

function connectionString() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const user = process.env.POSTGRES_USER || process.env.USER || 'edcrm';
  const database = process.env.POSTGRES_DB || 'edcrm';
  const host = process.env.POSTGRES_HOST || '127.0.0.1';
  const port = process.env.POSTGRES_PORT || '5432';
  const password = process.env.POSTGRES_PASSWORD;
  const auth = password
    ? `${encodeURIComponent(user)}:${encodeURIComponent(password)}`
    : encodeURIComponent(user);
  return `postgresql://${auth}@${host}:${port}/${database}`;
}

const connection = connectionString();
if (!connection) {
  console.error('Set database connection values in .env. Do not put the password in source files.');
  process.exit(1);
}

export const pool = new pg.Pool({ connectionString: connection });
