import { HttpError } from '../lib/http.js';

export async function credentialRequest(operation, body) {
  const token = process.env.PORTAL_CREDENTIAL_SERVICE_TOKEN || '';
  let url;
  try {
    url = new URL(process.env.PORTAL_CREDENTIAL_SERVICE_URL || '');
  } catch {
    throw new HttpError(503, 'Credential service is unavailable');
  }
  if (
    url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || !url.port
    || url.username || url.password || url.pathname !== '/' || url.search || url.hash
    || !/^[A-Za-z0-9_-]{43}$/.test(token)
  ) {
    throw new HttpError(503, 'Credential service is unavailable');
  }
  let response;
  try {
    response = await fetch(new URL(operation, url), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw new HttpError(503, 'Credential service is unavailable');
  }
  if (response.status === 409) {
    let conflict;
    try {
      conflict = await response.json();
    } catch {
      throw new HttpError(503, 'Credential service returned an invalid response');
    }
    if (conflict?.code === 'email_taken') throw new HttpError(409, 'An account with this email already exists');
    if (conflict?.code === 'username_taken') throw new HttpError(409, 'That username is already taken');
    throw new HttpError(503, 'Credential service returned an invalid response');
  }
  if (response.status === 400) throw new HttpError(400, 'Credential operation was invalid');
  if (!response.ok) throw new HttpError(503, 'Credential service is unavailable');
  let result;
  try {
    result = await response.json();
  } catch {
    throw new HttpError(503, 'Credential service returned an invalid response');
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new HttpError(503, 'Credential service returned an invalid response');
  }
  return result;
}
