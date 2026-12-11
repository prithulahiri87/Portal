import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { HttpError } from '../lib/http.js';
import { credentialErrorHandler, portalErrorHandler } from '../lib/safe-errors.js';
import { connectionString } from '../dbConfig.js';

const secrets = ['SYNTH_PASSWORD_234', 'SYNTH_HASH_234', 'SYNTH_SESSION_234',
  'SYNTH_API_KEY_234', 'SYNTH_DB_CREDENTIAL_234', 'SYNTH_STUDENT_234'];
const sensitive = secrets.join(' ');

test('Portal and credential error handlers do not expose error details', async () => {
  const original = console.error;
  const logs = [];
  console.error = (...args) => logs.push(args.join(' '));
  const app = express();
  app.get('/portal', (_req, _res, next) => {
    const error = new Error(sensitive);
    error.status = 503;
    error.code = '08006';
    next(error);
  });
  app.get('/credential', (_req, _res, next) => next(new Error(sensitive)));
  app.get('/validation', (_req, _res, next) => next(new HttpError(400, 'A field is required')));
  app.get('/invalid', (_req, _res, next) => {
    const error = new Error(sensitive);
    error.status = 400;
    next(error);
  });
  app.use('/credential', credentialErrorHandler);
  app.use(portalErrorHandler);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const portal = await fetch(`${base}/portal`);
    const credential = await fetch(`${base}/credential`);
    const validation = await fetch(`${base}/validation`);
    assert.equal(portal.status, 503);
    assert.equal(credential.status, 503);
    assert.equal((await validation.json()).error, 'A field is required');
    const invalid = await fetch(`${base}/invalid`);
    assert.deepEqual(await invalid.json(), { error: 'Invalid request' });
    const portalBody = await portal.json();
    const credentialBody = await credential.json();
    assert.ok(logs.some((entry) => entry.includes(portalBody.errorId) && entry.includes('08006')));
    assert.ok(logs.some((entry) => entry.includes(credentialBody.errorId)));
    for (const secret of secrets) {
      assert.equal(JSON.stringify([portalBody, credentialBody, logs]).includes(secret), false);
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    console.error = original;
  }
});

test('invalid database URLs do not expose credentials in startup errors', () => {
  assert.throws(
    () => connectionString({ PORTAL_DATABASE_URL: `postgresql://user:${sensitive}@host:invalid/db` }),
    (error) => !secrets.some((secret) => `${error.stack}`.includes(secret)),
  );
});
