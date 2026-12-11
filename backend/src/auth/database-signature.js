import { createHmac } from 'node:crypto';

function signPayload(payload) {
  const secret = process.env.APP_AUTH_CONTEXT_SECRET || '';
  if (Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('APP_AUTH_CONTEXT_SECRET must contain at least 32 bytes.');
  }
  return createHmac('sha256', secret).update(payload, 'ascii').digest('hex');
}

export function signDatabaseActor(actorId, issuedAt = Math.floor(Date.now() / 1000)) {
  const canonicalActorId = String(actorId).toLowerCase();
  const payload = `v1|${canonicalActorId}|${issuedAt}`;
  const signature = signPayload(payload);
  return { issuedAt, signature };
}

export function signPortalSession(studentId, tokenHash, issuedAt = Math.floor(Date.now() / 1000)) {
  const payload = `portal-session-v1|${String(studentId).toLowerCase()}|${tokenHash}|${issuedAt}`;
  const signature = signPayload(payload);
  return { issuedAt, signature };
}
