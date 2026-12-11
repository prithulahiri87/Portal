import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { signDatabaseActor, signPortalSession } from './database-signature.js';

const ACTOR_ID = '6a18462c-69fd-4ee9-9371-8c3ce1738145';

test('signs the canonical actor and issued-at timestamp', () => {
  const previousSecret = process.env.APP_AUTH_CONTEXT_SECRET;
  process.env.APP_AUTH_CONTEXT_SECRET = 'synthetic-pg17-context-signing-key-never-deploy';
  try {
    const issuedAt = 1_798_742_400;
    const signed = signDatabaseActor(ACTOR_ID.toUpperCase(), issuedAt);
    const expected = createHmac(
      'sha256',
      process.env.APP_AUTH_CONTEXT_SECRET,
    ).update(`v1|${ACTOR_ID}|${issuedAt}`, 'ascii').digest('hex');
    assert.deepEqual(signed, { issuedAt, signature: expected });
  } finally {
    if (previousSecret === undefined) delete process.env.APP_AUTH_CONTEXT_SECRET;
    else process.env.APP_AUTH_CONTEXT_SECRET = previousSecret;
  }
});

test('fails closed without a sufficiently long context secret', () => {
  const previousSecret = process.env.APP_AUTH_CONTEXT_SECRET;
  process.env.APP_AUTH_CONTEXT_SECRET = 'too-short';
  try {
    assert.throws(
      () => signDatabaseActor(ACTOR_ID),
      /APP_AUTH_CONTEXT_SECRET must contain at least 32 bytes/,
    );
    assert.throws(
      () => signPortalSession(ACTOR_ID, 'a'.repeat(64)),
      /APP_AUTH_CONTEXT_SECRET must contain at least 32 bytes/,
    );
  } finally {
    if (previousSecret === undefined) delete process.env.APP_AUTH_CONTEXT_SECRET;
    else process.env.APP_AUTH_CONTEXT_SECRET = previousSecret;
  }
});

test('session proof binds the student, token hash and issuance time', () => {
  const previousSecret = process.env.APP_AUTH_CONTEXT_SECRET;
  process.env.APP_AUTH_CONTEXT_SECRET = 'synthetic-pg17-context-signing-key-never-deploy';
  try {
    const issuedAt = 1_798_742_400;
    const hash = 'a'.repeat(64);
    const expected = createHmac('sha256', process.env.APP_AUTH_CONTEXT_SECRET)
      .update(`portal-session-v1|${ACTOR_ID}|${hash}|${issuedAt}`, 'ascii')
      .digest('hex');
    assert.deepEqual(signPortalSession(ACTOR_ID.toUpperCase(), hash, issuedAt), {
      issuedAt,
      signature: expected,
    });
    assert.notEqual(signPortalSession(ACTOR_ID, 'b'.repeat(64), issuedAt).signature, expected);
  } finally {
    if (previousSecret === undefined) delete process.env.APP_AUTH_CONTEXT_SECRET;
    else process.env.APP_AUTH_CONTEXT_SECRET = previousSecret;
  }
});
