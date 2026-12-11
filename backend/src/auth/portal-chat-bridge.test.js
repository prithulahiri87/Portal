import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import test from 'node:test';
import { createPortalChatRequest, requestChataiChat } from './portal-chat-bridge.js';

const SESSION_TOKEN = 'synthetic-portal-session-token-that-is-not-real';
const TENANT_ID = '75e2aa65-86a3-4298-a4f8-90e367fed31f';

test('creates a signed server request without placing session credentials in the path', () => {
  const previousKeyId = process.env.PORTAL_CHAT_BRIDGE_KEY_ID;
  const previousSecret = process.env.PORTAL_CHAT_BRIDGE_SECRET;
  process.env.PORTAL_CHAT_BRIDGE_KEY_ID = 'local-test-key';
  process.env.PORTAL_CHAT_BRIDGE_SECRET = 'synthetic-only-portal-chat-bridge-key';
  try {
    const request = createPortalChatRequest({
      body: { message: 'What is a loop?', history: [] },
      portalSessionToken: SESSION_TOKEN,
      tenantId: TENANT_ID,
      now: 1_798_742_400,
      nonce: 'a'.repeat(64),
    });
    const sessionHash = createHash('sha256').update(SESSION_TOKEN).digest('hex');
    const bodyHash = createHash('sha256').update(request.body).digest('hex');
    const canonical = [
      'portal-chat-v1',
      'POST',
      '/internal/portal/chat',
      '1798742400',
      'a'.repeat(64),
      sessionHash,
      TENANT_ID,
      bodyHash,
    ].join('\n');
    const expected = createHmac('sha256', process.env.PORTAL_CHAT_BRIDGE_SECRET)
      .update(canonical)
      .digest('hex');

    assert.equal(request.path, '/internal/portal/chat');
    assert.equal(request.method, 'POST');
    assert.equal(request.headers['X-Portal-Signature'], expected);
    assert.equal(request.headers['X-Portal-Session-Hash'], sessionHash);
    assert.equal(request.path.includes(SESSION_TOKEN), false);
    assert.equal(request.path.includes(sessionHash), false);
    assert.equal(request.body.includes(SESSION_TOKEN), false);
    assert.equal(request.body.includes(sessionHash), false);
  } finally {
    if (previousKeyId === undefined) delete process.env.PORTAL_CHAT_BRIDGE_KEY_ID;
    else process.env.PORTAL_CHAT_BRIDGE_KEY_ID = previousKeyId;
    if (previousSecret === undefined) delete process.env.PORTAL_CHAT_BRIDGE_SECRET;
    else process.env.PORTAL_CHAT_BRIDGE_SECRET = previousSecret;
  }
});

test('fails closed when bridge configuration or verified session scope is missing', () => {
  const previousKeyId = process.env.PORTAL_CHAT_BRIDGE_KEY_ID;
  const previousSecret = process.env.PORTAL_CHAT_BRIDGE_SECRET;
  try {
    delete process.env.PORTAL_CHAT_BRIDGE_KEY_ID;
    process.env.PORTAL_CHAT_BRIDGE_SECRET = 'synthetic-only-portal-chat-bridge-key';
    assert.throws(() => createPortalChatRequest({
      body: { message: 'test' },
      portalSessionToken: SESSION_TOKEN,
      tenantId: TENANT_ID,
    }), /PORTAL_CHAT_BRIDGE_KEY_ID/);

    process.env.PORTAL_CHAT_BRIDGE_KEY_ID = 'local-test-key';
    assert.throws(() => createPortalChatRequest({
      body: { message: 'test' },
      portalSessionToken: 'short',
      tenantId: TENANT_ID,
    }), /verified Portal session/);
    assert.throws(() => createPortalChatRequest({
      body: { message: 'test' },
      portalSessionToken: SESSION_TOKEN,
      tenantId: 'not-a-tenant',
    }), /verified Portal tenant/);
  } finally {
    if (previousKeyId === undefined) delete process.env.PORTAL_CHAT_BRIDGE_KEY_ID;
    else process.env.PORTAL_CHAT_BRIDGE_KEY_ID = previousKeyId;
    if (previousSecret === undefined) delete process.env.PORTAL_CHAT_BRIDGE_SECRET;
    else process.env.PORTAL_CHAT_BRIDGE_SECRET = previousSecret;
  }
});

test('forwards a signed request to the configured Chatai URL without URL credentials', async () => {
  const previousKeyId = process.env.PORTAL_CHAT_BRIDGE_KEY_ID;
  const previousSecret = process.env.PORTAL_CHAT_BRIDGE_SECRET;
  const previousEnvironment = process.env.NODE_ENV;
  process.env.PORTAL_CHAT_BRIDGE_KEY_ID = 'local-test-key';
  process.env.PORTAL_CHAT_BRIDGE_SECRET = 'synthetic-only-portal-chat-bridge-key';
  delete process.env.NODE_ENV;
  try {
    let captured;
    await requestChataiChat({
      body: { message: 'Synthetic question' },
      portalSessionToken: SESSION_TOKEN,
      tenantId: TENANT_ID,
      internalUrl: 'http://localhost:9000',
      fetchImplementation: async (url, options) => {
        captured = { url: String(url), options };
        return { ok: true };
      },
    });
    const sessionHash = createHash('sha256').update(SESSION_TOKEN).digest('hex');
    assert.equal(captured.url, 'http://localhost:9000/internal/portal/chat');
    assert.equal(captured.url.includes(SESSION_TOKEN), false);
    assert.equal(captured.url.includes(sessionHash), false);
    assert.equal(captured.options.headers['X-Portal-Session-Hash'], sessionHash);
    assert.equal(captured.options.body.includes(SESSION_TOKEN), false);
    assert.equal(captured.options.redirect, 'error');
    assert.equal(captured.options.cache, 'no-store');
  } finally {
    if (previousKeyId === undefined) delete process.env.PORTAL_CHAT_BRIDGE_KEY_ID;
    else process.env.PORTAL_CHAT_BRIDGE_KEY_ID = previousKeyId;
    if (previousSecret === undefined) delete process.env.PORTAL_CHAT_BRIDGE_SECRET;
    else process.env.PORTAL_CHAT_BRIDGE_SECRET = previousSecret;
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});

test('requires HTTPS for production Chatai requests', async () => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    await assert.rejects(requestChataiChat({
      body: { message: 'Synthetic question' },
      portalSessionToken: SESSION_TOKEN,
      tenantId: TENANT_ID,
      internalUrl: 'http://localhost:9000',
      fetchImplementation: async () => {
        throw new Error('Production HTTP request should not be sent.');
      },
    }), /CHATAI_INTERNAL_URL is not permitted/);
  } finally {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});
