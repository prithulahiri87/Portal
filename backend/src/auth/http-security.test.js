import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { configureHttpSecurity } from './http-security.js';

async function withServer(env, run) {
  const app = express();
  configureHttpSecurity(app, env);
  let changes = 0;
  app.get('/profile', (req, res) => res.json({ authenticated: req.get('Cookie') === 'portal_session=synthetic', changes }));
  app.post('/profile', (req, res) => {
    if (req.get('Cookie') !== 'portal_session=synthetic') return res.sendStatus(401);
    changes += 1;
    return res.json({ changes });
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test('allows only exact trusted origins and protects cookie-authenticated writes', async () => {
  await withServer({ PORTAL_TRUSTED_ORIGINS: 'https://portal.example.test' }, async (base) => {
    const cookie = 'portal_session=synthetic';
    const allowed = await fetch(`${base}/profile`, { headers: { Origin: 'https://portal.example.test', Cookie: cookie } });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://portal.example.test');
    assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true');
    assert.deepEqual(await allowed.json(), { authenticated: true, changes: 0 });

    for (const origin of ['https://evil.example.test', 'https://portal.example.test.evil.test', 'null']) {
      const denied = await fetch(`${base}/profile`, { headers: { Origin: origin, Cookie: cookie } });
      assert.equal(denied.status, 403);
      assert.equal(denied.headers.get('access-control-allow-origin'), null);
      const deniedWrite = await fetch(`${base}/profile`, {
        method: 'POST', headers: { Origin: origin, Cookie: cookie, 'X-Portal-Request': '1' },
      });
      assert.equal(deniedWrite.status, 403);
    }

    const headers = { 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'x-portal-request' };
    const preflight = await fetch(`${base}/profile`, {
      method: 'OPTIONS', headers: { ...headers, Origin: 'https://portal.example.test' },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://portal.example.test');
    assert.match(preflight.headers.get('access-control-allow-headers'), /x-portal-request/i);
    const deniedPreflight = await fetch(`${base}/profile`, {
      method: 'OPTIONS', headers: { ...headers, Origin: 'https://evil.example.test' },
    });
    assert.equal(deniedPreflight.status, 403);
    assert.equal(deniedPreflight.headers.get('access-control-allow-origin'), null);

    const noOrigin = await fetch(`${base}/profile`, { method: 'POST', headers: { Cookie: cookie } });
    assert.equal(noOrigin.status, 403);
    const allowedWrite = await fetch(`${base}/profile`, {
      method: 'POST', headers: { Origin: 'https://portal.example.test', Cookie: cookie },
    });
    assert.deepEqual(await allowedWrite.json(), { changes: 1 });
    const clientWrite = await fetch(`${base}/profile`, {
      method: 'POST', headers: { Cookie: cookie, 'X-Portal-Request': '1' },
    });
    assert.deepEqual(await clientWrite.json(), { changes: 2 });
    assert.deepEqual(await (await fetch(`${base}/profile`, { headers: { Cookie: cookie } })).json(), {
      authenticated: true, changes: 2,
    });
  });
});

test('requires a valid HTTPS origin configuration in production', () => {
  for (const origins of [undefined, '', 'http://portal.example.test', 'https://portal.example.test/', 'null', 'https://portal.example.test,']) {
    assert.throws(() => configureHttpSecurity(express(), {
      NODE_ENV: 'production', PORTAL_TRUSTED_ORIGINS: origins,
    }), /PORTAL_TRUSTED_ORIGINS/);
  }
  assert.throws(() => configureHttpSecurity(express(), {
    NODE_ENV: 'production', PORTAL_TRUSTED_ORIGINS: 'https://portal.example.test',
    PORTAL_TRUSTED_PROXIES: 'loopback',
  }), /PORTAL_TRUSTED_PROXIES/);
});

test('requires HTTPS and only trusts forwarded protocol from configured proxy IPs', async () => {
  const production = { NODE_ENV: 'production', PORTAL_TRUSTED_ORIGINS: 'https://portal.example.test' };
  await withServer(production, async (base) => {
    assert.equal((await fetch(`${base}/profile`)).status, 400);
    assert.equal((await fetch(`${base}/profile`, { headers: { 'X-Forwarded-Proto': 'https' } })).status, 400);
  });
  await withServer({ ...production, PORTAL_TRUSTED_PROXIES: '127.0.0.1' }, async (base) => {
    assert.equal((await fetch(`${base}/profile`, { headers: { 'X-Forwarded-Proto': 'http' } })).status, 400);
    const response = await fetch(`${base}/profile`, {
      headers: { 'X-Forwarded-Proto': 'https', Origin: 'https://portal.example.test' },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://portal.example.test');
  });
});
