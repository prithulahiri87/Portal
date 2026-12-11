import { X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { checkServerIdentity, createSecureContext } from 'node:tls';

export function databaseTlsConfiguration(url, { mode, rootCert, env, label }) {
  if ((url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') || !url.hostname) {
    throw new Error(`${label} database URL must use PostgreSQL and specify a host.`);
  }
  if (['host', 'user', 'password', 'ssl', 'sslcert', 'sslkey'].some((key) => url.searchParams.has(key))
      || ['sslmode', 'sslrootcert'].some((key) => url.searchParams.getAll(key).length > 1)) {
    throw new Error(`${label} database URL contains unsupported or duplicate connection options.`);
  }
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const loopback = host === 'localhost' || host === '::1'
    || (isIP(host) === 4 && host.startsWith('127.'));
  const allowLocal = loopback && env.POSTGRES_ALLOW_INSECURE_LOCAL === 'true'
    && env.NODE_ENV?.trim().toLowerCase() !== 'production'
    && env.APP_ENV?.trim().toLowerCase() !== 'production';
  if (mode !== 'verify-full') {
    if (!allowLocal) throw new Error(`${label} database connections require sslmode=verify-full.`);
    return null;
  }
  if (!rootCert) throw new Error(`${label} database connections require a root CA certificate.`);
  let ca;
  try {
    ca = readFileSync(rootCert);
    const certificates = ca.toString('utf8').match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g);
    if (!certificates?.length) throw new Error('No certificates');
    for (const certificate of certificates) new X509Certificate(certificate);
    createSecureContext({ ca });
  } catch {
    throw new Error(`${label} database root CA certificate is missing or invalid.`);
  }
  for (const key of ['sslmode', 'sslrootcert', 'uselibpqcompat']) url.searchParams.delete(key);
  return {
    ca,
    rejectUnauthorized: true,
    checkServerIdentity: (_hostname, certificate) => checkServerIdentity(host, certificate),
  };
}
