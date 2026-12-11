import { randomUUID } from 'node:crypto';
import { HttpError } from './http.js';
import { PrivacyReleaseBlocked } from './privacy-boundary.js';

const codes = new Set(['08001', '08006', '22023', '22P02', '23502', '23503', '23505', '23514', '28000', '42501']);

export function logFailure(event, error) {
  const errorId = randomUUID();
  const code = typeof error?.code === 'string' && codes.has(error.code) ? error.code : 'other';
  console.error(`${event} error_id=${errorId} code=${code}`);
  return errorId;
}

export function portalErrorHandler(err, _req, res, _next) {
  if (err instanceof PrivacyReleaseBlocked) return res.status(503).json({ error: err.message });
  if (err.code === '22P02') return res.status(400).json({ error: 'Invalid id' });
  if (err.code === '23514') return res.status(400).json({ error: 'Value is not allowed' });
  if (err.code === '23505') return res.status(409).json({ error: 'That value is already in use' });
  if (err.code === '23503') return res.status(400).json({ error: 'A related record was not found' });
  if (err.code === '23502') return res.status(400).json({ error: 'A required value is missing' });
  if (err instanceof HttpError && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: 'Invalid request' });
  }
  const errorId = logFailure('Portal request failed', err);
  const status = Number.isInteger(err.status) && err.status >= 500 && err.status <= 599 ? err.status : 500;
  return res.status(status).json({ error: 'Server error', errorId });
}

export function credentialErrorHandler(error, _req, res, _next) {
  if (error.code === '23505' && error.constraint === 'students_portal_email_idx') {
    return res.status(409).json({ code: 'email_taken' });
  }
  if (error.code === '23505' && error.constraint === 'students_username_idx') {
    return res.status(409).json({ code: 'username_taken' });
  }
  if (error.status === 400 || error.code === '23514' || error.code === '22P02') {
    return res.status(400).json({ error: 'Invalid request' });
  }
  const errorId = logFailure('Credential service operation failed', error);
  return res.status(503).json({ error: 'Credential service unavailable', errorId });
}
