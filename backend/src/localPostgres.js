import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: join(root, '.env') });

const password = process.env.POSTGRES_PASSWORD;
const user = process.env.POSTGRES_USER || 'edcrm';
const database = process.env.POSTGRES_DB || 'edcrm';
const port = Number(process.env.POSTGRES_PORT || 5433);
const databaseDir = join(root, '.local-pg');

if (!password) {
  console.error('Set POSTGRES_PASSWORD in .env before starting the local database.');
  process.exit(1);
}

const postgres = new EmbeddedPostgres({
  databaseDir,
  user,
  password,
  port,
  persistent: true,
});

if (!existsSync(join(databaseDir, 'PG_VERSION'))) {
  await postgres.initialise();
}

await postgres.start();

try {
  await postgres.createDatabase(database);
} catch (error) {
  const message = String(error?.message || error);
  if (!/already exists/i.test(message)) throw error;
}

console.log(`Local Postgres is listening on ${port}, database ${database}`);

const shutdown = async () => {
  await postgres.stop();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
