import { createHash, createHmac, randomBytes } from 'node:crypto';

const CHAT_PATH = '/internal/portal/chat';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function bridgeConfiguration() {
  const keyId = process.env.PORTAL_CHAT_BRIDGE_KEY_ID || '';
  const secret = process.env.PORTAL_CHAT_BRIDGE_SECRET || '';
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(keyId)) {
    throw new Error('PORTAL_CHAT_BRIDGE_KEY_ID must be configured.');
  }
  if (Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('PORTAL_CHAT_BRIDGE_SECRET must contain at least 32 bytes.');
  }
  return { keyId, secret };
}

function signedPayload({ timestamp, nonce, sessionHash, tenantId, body }) {
  const bodyHash = createHash('sha256').update(body, 'utf8').digest('hex');
  return [
    'portal-chat-v1',
    'POST',
    CHAT_PATH,
    timestamp,
    nonce,
    sessionHash,
    tenantId,
    bodyHash,
  ].join('\n');
}

export function createPortalChatRequest({
  body,
  portalSessionToken,
  tenantId,
  now = Math.floor(Date.now() / 1000),
  nonce = randomBytes(32).toString('hex'),
}) {
  if (typeof portalSessionToken !== 'string' || portalSessionToken.length < 32) {
    throw new Error('A verified Portal session is required.');
  }
  const canonicalTenantId = String(tenantId || '').toLowerCase();
  if (!UUID_PATTERN.test(canonicalTenantId)) {
    throw new Error('A verified Portal tenant is required.');
  }
  if (!Number.isSafeInteger(now) || !/^[0-9a-f]{64}$/.test(nonce)) {
    throw new Error('Invalid Portal bridge request metadata.');
  }

  const { keyId, secret } = bridgeConfiguration();
  const sessionHash = createHash('sha256').update(portalSessionToken, 'utf8').digest('hex');
  const serializedBody = JSON.stringify(body);
  if (!serializedBody || Buffer.byteLength(serializedBody, 'utf8') > 1_000_000) {
    throw new Error('Portal chat request body is invalid or too large.');
  }
  const timestamp = String(now);
  const signature = createHmac('sha256', secret)
    .update(signedPayload({
      timestamp,
      nonce,
      sessionHash,
      tenantId: canonicalTenantId,
      body: serializedBody,
    }), 'utf8')
    .digest('hex');

  return {
    method: 'POST',
    path: CHAT_PATH,
    headers: {
      'Content-Type': 'application/json',
      'X-Portal-Key-Id': keyId,
      'X-Portal-Timestamp': timestamp,
      'X-Portal-Nonce': nonce,
      'X-Portal-Session-Hash': sessionHash,
      'X-Portal-Tenant-Id': canonicalTenantId,
      'X-Portal-Signature': signature,
    },
    body: serializedBody,
  };
}

export async function requestChataiChat({
  body,
  portalSessionToken,
  tenantId,
  internalUrl = process.env.CHATAI_INTERNAL_URL || '',
  fetchImplementation = fetch,
}) {
  let base;
  try {
    base = new URL(internalUrl);
  } catch {
    throw new Error('CHATAI_INTERNAL_URL must be configured.');
  }
  if (
    !['http:', 'https:'].includes(base.protocol)
    || base.username
    || base.password
    || base.search
    || base.hash
    || (process.env.NODE_ENV === 'production' && base.protocol !== 'https:')
  ) {
    throw new Error('CHATAI_INTERNAL_URL is not permitted.');
  }
  const signedRequest = createPortalChatRequest({
    body,
    portalSessionToken,
    tenantId,
  });
  const target = new URL(signedRequest.path, base);
  return fetchImplementation(target, {
    method: signedRequest.method,
    headers: signedRequest.headers,
    body: signedRequest.body,
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000),
  });
}
