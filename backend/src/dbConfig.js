import { databaseTlsConfiguration } from './database-tls.js';

export function connectionString(env = process.env) {
  const runtimeUser = env.PORTAL_POSTGRES_USER?.trim();
  const usesRuntimeCredentials = Boolean(runtimeUser);
  let connection = env.PORTAL_DATABASE_URL;
  if (!connection && !usesRuntimeCredentials) connection = env.DATABASE_URL;

  if (!connection) {
    const user = runtimeUser || env.POSTGRES_USER || env.USER || 'edcrm';
    const database = env.PORTAL_POSTGRES_DB || env.POSTGRES_DB || 'edcrm';
    const host = env.PORTAL_POSTGRES_HOST || env.POSTGRES_HOST || '127.0.0.1';
    const port = env.PORTAL_POSTGRES_PORT || env.POSTGRES_PORT || '5432';
    const password = usesRuntimeCredentials
      ? env.PORTAL_POSTGRES_PASSWORD
      : env.POSTGRES_PASSWORD;
    const auth = password
      ? `${encodeURIComponent(user)}:${encodeURIComponent(password)}`
      : encodeURIComponent(user);
    connection = `postgresql://${auth}@${host}:${port}/${database}`;
  }

  let url;
  try {
    url = new URL(connection);
  } catch {
    throw new Error('Portal database connection configuration is invalid.');
  }
  const sslmode = (
    env.PORTAL_POSTGRES_SSLMODE || env.POSTGRES_SSLMODE || url.searchParams.get('sslmode') || ''
  ).trim();
  const sslrootcert = (
    env.PORTAL_POSTGRES_SSLROOTCERT
    || env.POSTGRES_SSLROOTCERT
    || url.searchParams.get('sslrootcert')
    || ''
  ).trim();
  if (url.hostname.toLowerCase().endsWith('.pooler.supabase.com')) {
    if (!decodeURIComponent(url.username).startsWith('portal_app_login.')) {
      throw new Error('Supabase Session pooler connections require the dedicated Portal runtime role.');
    }
    if (!url.password) {
      throw new Error('Set PORTAL_POSTGRES_PASSWORD for the Portal runtime role.');
    }
    if (sslmode !== 'verify-full' || !sslrootcert) {
      throw new Error('Supabase Session pooler connections require verify-full and POSTGRES_SSLROOTCERT.');
    }
  }
  if (sslmode || sslrootcert) {
    if (sslmode) url.searchParams.set('sslmode', sslmode);
    if (sslrootcert) url.searchParams.set('sslrootcert', sslrootcert);
    connection = url.toString();
  }
  databaseTlsConfiguration(new URL(connection), { mode: sslmode, rootCert: sslrootcert, env, label: 'Portal' });
  return connection;
}

export function poolConfiguration(env = process.env) {
  const url = new URL(connectionString(env));
  const ssl = databaseTlsConfiguration(url, {
    mode: url.searchParams.get('sslmode'),
    rootCert: url.searchParams.get('sslrootcert'),
    env,
    label: 'Portal',
  });
  return { connectionString: url.toString(), ...(ssl ? { ssl } : {}) };
}

export function poolSettings(env = process.env) {
  const connectTimeoutSeconds = Number(
    env.PORTAL_POSTGRES_CONNECT_TIMEOUT || env.POSTGRES_CONNECT_TIMEOUT || 10,
  );
  const max = Number(env.PORTAL_DB_POOL_MAX || 5);
  if (!Number.isInteger(connectTimeoutSeconds) || connectTimeoutSeconds <= 0) {
    throw new Error('PORTAL_POSTGRES_CONNECT_TIMEOUT must be a positive integer.');
  }
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error('PORTAL_DB_POOL_MAX must be a positive integer.');
  }
  return { connectionTimeoutMillis: connectTimeoutSeconds * 1000, max };
}
