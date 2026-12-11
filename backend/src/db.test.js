import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rootCertificates } from 'node:tls';
import { connectionString, poolConfiguration, poolSettings } from './dbConfig.js';

const tempDir = mkdtempSync(join(tmpdir(), 'portal-db-test-'));
const testCertificate = join(tempDir, 'root.crt');
try {
  writeFileSync(testCertificate, rootCertificates[0]);
  const poolerEnv = {
    PORTAL_POSTGRES_USER: 'portal_app_login.pdnfyzentahbiwgdjahc',
    PORTAL_POSTGRES_PASSWORD: 'runtime-password-placeholder',
    PORTAL_POSTGRES_HOST: 'aws-1-ap-south-1.pooler.supabase.com',
    PORTAL_POSTGRES_PORT: '5432',
    PORTAL_POSTGRES_DB: 'postgres',
    PORTAL_POSTGRES_SSLMODE: 'verify-full',
    PORTAL_POSTGRES_SSLROOTCERT: testCertificate,
    POSTGRES_USER: 'postgres.pdnfyzentahbiwgdjahc',
    POSTGRES_PASSWORD: 'admin-password-placeholder',
    DATABASE_URL: 'postgresql://postgres.pdnfyzentahbiwgdjahc:admin@pooler.invalid/postgres',
  };

  const url = new URL(connectionString(poolerEnv));
  assert.equal(decodeURIComponent(url.username), 'portal_app_login.pdnfyzentahbiwgdjahc');
  assert.equal(decodeURIComponent(url.password), 'runtime-password-placeholder');
  assert.equal(url.hostname, 'aws-1-ap-south-1.pooler.supabase.com');
  assert.equal(url.searchParams.get('sslmode'), 'verify-full');
  assert.equal(url.searchParams.get('sslrootcert'), testCertificate);
  const poolConfig = poolConfiguration(poolerEnv);
  assert.equal(poolConfig.ssl.rejectUnauthorized, true);
  assert.equal(poolConfig.ssl.ca.toString(), readFileSync(testCertificate, 'utf8'));
  const poolUrl = new URL(poolConfig.connectionString);
  assert.equal(poolUrl.searchParams.has('sslmode'), false);
  assert.equal(poolUrl.searchParams.has('sslrootcert'), false);
  assert.deepEqual(
    poolSettings({ PORTAL_POSTGRES_CONNECT_TIMEOUT: '10', PORTAL_DB_POOL_MAX: '5' }),
    { connectionTimeoutMillis: 10000, max: 5 },
  );

  assert.throws(
    () => connectionString({
      PORTAL_POSTGRES_USER: 'postgres.pdnfyzentahbiwgdjahc',
      PORTAL_POSTGRES_HOST: 'aws-1-ap-south-1.pooler.supabase.com',
      PORTAL_POSTGRES_SSLMODE: 'verify-full',
      PORTAL_POSTGRES_SSLROOTCERT: testCertificate,
    }),
    /dedicated Portal runtime role/,
  );

  assert.throws(
    () => connectionString({
      PORTAL_POSTGRES_USER: 'portal_app_login.pdnfyzentahbiwgdjahc',
      PORTAL_POSTGRES_PASSWORD: 'runtime-password-placeholder',
      PORTAL_POSTGRES_HOST: 'aws-1-ap-south-1.pooler.supabase.com',
      PORTAL_POSTGRES_SSLMODE: 'require',
      PORTAL_POSTGRES_SSLROOTCERT: testCertificate,
    }),
    /require verify-full/,
  );

  assert.throws(
    () => connectionString({
      PORTAL_POSTGRES_USER: 'portal_app_login.pdnfyzentahbiwgdjahc',
      PORTAL_POSTGRES_HOST: 'aws-1-ap-south-1.pooler.supabase.com',
      PORTAL_POSTGRES_SSLMODE: 'verify-full',
      PORTAL_POSTGRES_SSLROOTCERT: testCertificate,
      POSTGRES_PASSWORD: 'admin-password-placeholder',
    }),
    /PORTAL_POSTGRES_PASSWORD/,
  );
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}

console.log('Portal database config checks passed');
