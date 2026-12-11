import assert from 'node:assert/strict';
import { createHmac, generateKeyPairSync, sign } from 'node:crypto';
import test from 'node:test';
import { actorFromRecord } from './context.js';
import { SupabaseTokenVerifier, TokenVerificationError } from './supabase.js';

const userId = 'a4c28fc9-5a35-46ca-8b48-4619a22b6c4e';
const tenantId = '38583a43-2524-4a56-8960-623d5f4989f5';
const issuer = 'https://identity.example.test/auth/v1';

function base64url(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function makeToken(claims, secret = 'local-test-secret', algorithm = 'HS256') {
  const header = base64url({ alg: algorithm, typ: 'JWT' });
  const payload = base64url(claims);
  const input = `${header}.${payload}`;
  const digest = algorithm === 'HS384' ? 'sha384' : 'sha256';
  const signature = createHmac(digest, secret).update(input).digest('base64url');
  return `${input}.${signature}`;
}

function claims(overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  return {
    sub: userId,
    iss: issuer,
    aud: 'authenticated',
    iat: now,
    exp: now + 300,
    ...overrides,
  };
}

test('validates issuer, audience, expiration, and legacy HS256 only when configured', async () => {
  const verifier = new SupabaseTokenVerifier({
    supabaseUrl: 'https://identity.example.test',
    legacyJwtSecret: 'local-test-secret',
  });
  assert.equal((await verifier.verify(makeToken(claims())))['sub'], userId);

  for (const token of [
    makeToken(claims({ iss: 'https://attacker.example.test' })),
    makeToken(claims({ aud: 'other' })),
    makeToken(claims({ exp: Math.floor(Date.now() / 1000) - 60 })),
    makeToken(claims({ sub: 'not-a-uuid' })),
    makeToken(claims(), 'local-test-secret', 'HS384'),
  ]) {
    await assert.rejects(() => verifier.verify(token), TokenVerificationError);
  }
});

test('validates ES256 against the current signing key after rotation', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });
  const jwk = publicKey.export({ format: 'jwk' });
  const verifier = new SupabaseTokenVerifier({
    supabaseUrl: 'https://identity.example.test',
    jwksLoader: async (_url, header) => {
      assert.equal(header.kid, 'rotated-key');
      return { ...jwk, kid: 'rotated-key', alg: 'ES256', use: 'sig' };
    },
  });
  const header = base64url({ alg: 'ES256', typ: 'JWT', kid: 'rotated-key' });
  const payload = base64url(claims());
  const input = `${header}.${payload}`;
  const signature = sign('sha256', Buffer.from(input), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');
  assert.equal((await verifier.verify(`${input}.${signature}`)).sub, userId);
});

test('actor context resolves permissions and refuses cross-tenant ownership', () => {
  const actor = actorFromRecord({
    actor_id: userId,
    tenant_id: tenantId,
    roles: ['school_admin'],
    permissions: ['tenant.students.read'],
    identities: [{ student_id: userId }],
    is_platform_admin: false,
  });
  assert.equal(actor.hasPermission('tenant.students.read'), true);
  assert.equal(actor.ownsTenant(tenantId), true);
  assert.equal(actor.ownsTenant(userId), false);
  assert.throws(() => actor.requireTenant(userId));
});
