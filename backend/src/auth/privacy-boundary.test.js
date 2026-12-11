import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import pg from 'pg';
import { portalErrorHandler } from '../lib/safe-errors.js';

process.env.PORTAL_DATABASE_URL = 'postgresql://synthetic@127.0.0.1/synthetic';
process.env.PORTAL_POSTGRES_SSLMODE = '';
process.env.POSTGRES_SSLMODE = '';
process.env.PORTAL_POSTGRES_SSLROOTCERT = '';
process.env.POSTGRES_SSLROOTCERT = '';
process.env.POSTGRES_ALLOW_INSECURE_LOCAL = 'true';
process.env.NODE_ENV = 'test';
process.env.APP_ENV = 'test';

const { default: exportRouter } = await import('../routes/export.js');
const { default: studentRouter } = await import('../routes/students.js');
const { requirePermission } = await import('./middleware.js');

test('snapshot is denied before database access while authorized student access remains available', async (t) => {
  let queries = 0;
  t.mock.method(pg.Pool.prototype, 'query', async () => {
    queries += 1;
    return { rows: [{ id: 'synthetic-id', first_name: 'Synthetic', last_name: 'Student' }] };
  });
  t.mock.method(pg.Pool.prototype, 'connect', () => {
    throw new Error('Unexpected database connection');
  });
  const app = express();
  app.use((req, _res, next) => {
    req.authContext = { hasPermission: (permission) => permission === 'platform.crm.access' };
    req.authClaims = { aal: 'aal2' };
    next();
  });
  app.use('/export', requirePermission('platform.crm.access'), exportRouter);
  app.use('/students', requirePermission('platform.crm.access'), studentRouter);
  app.use(portalErrorHandler);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const snapshot = await fetch(`${base}/export/snapshot`);
    assert.equal(snapshot.status, 503);
    assert.deepEqual(await snapshot.json(), {
      error: 'Bulk export is disabled pending privacy validation and approval.',
    });
    assert.equal(queries, 0);

    const students = await fetch(`${base}/students`);
    assert.equal(students.status, 200);
    const body = await students.json();
    assert.equal(body[0].id, 'synthetic-id');
    assert.equal(body[0].firstName, 'Synthetic');
    assert.equal(queries, 1);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test('lake export script exits before either outbound fetch', () => {
  const script = new URL('../../../scripts/export-to-lake.js', import.meta.url).href;
  const code = `
    globalThis.fetch = () => { console.error('UNEXPECTED_FETCH'); process.exit(89); };
    await import(process.argv[1]);
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', code, script], {
    encoding: 'utf8',
    env: { ...process.env, CRM_URL: 'http://example.invalid', LAKE_URL: 'http://example.invalid' },
  });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /Bulk export is disabled pending privacy validation and approval/);
  assert.doesNotMatch(result.stderr, /UNEXPECTED_FETCH/);
});
