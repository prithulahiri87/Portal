import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { credentialRequest } from './credential-client.js';

test('credential requests reject non-loopback endpoints and fail closed', async () => {
  const previousUrl = process.env.PORTAL_CREDENTIAL_SERVICE_URL;
  const previousToken = process.env.PORTAL_CREDENTIAL_SERVICE_TOKEN;
  process.env.PORTAL_CREDENTIAL_SERVICE_TOKEN = 'a'.repeat(43);
  try {
    for (const url of [
      'http://example.invalid:1234/',
      'http://127.0.0.1:1234/path',
      'https://127.0.0.1:1234/',
    ]) {
      process.env.PORTAL_CREDENTIAL_SERVICE_URL = url;
      await assert.rejects(credentialRequest('verify', { password: 'synthetic-password' }), { status: 503 });
    }

    const server = createServer((_req, res) => {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end('{"error":"unavailable"}');
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      process.env.PORTAL_CREDENTIAL_SERVICE_URL = `http://127.0.0.1:${server.address().port}/`;
      await assert.rejects(credentialRequest('verify', { password: 'synthetic-password' }), { status: 503 });
    } finally {
      await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    }
  } finally {
    if (previousUrl === undefined) delete process.env.PORTAL_CREDENTIAL_SERVICE_URL;
    else process.env.PORTAL_CREDENTIAL_SERVICE_URL = previousUrl;
    if (previousToken === undefined) delete process.env.PORTAL_CREDENTIAL_SERVICE_TOKEN;
    else process.env.PORTAL_CREDENTIAL_SERVICE_TOKEN = previousToken;
  }
});
