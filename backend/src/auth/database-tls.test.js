import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rootCertificates } from 'node:tls';
import test from 'node:test';
import pg from 'pg';
import { databaseTlsConfiguration } from '../database-tls.js';
import { poolConfiguration } from '../dbConfig.js';

test('requires verified TLS except for explicitly opted-in local development', () => {
  const local = { PORTAL_DATABASE_URL: 'postgresql://test@127.0.0.1/test' };
  assert.throws(() => poolConfiguration(local), /verify-full/);
  assert.doesNotThrow(() => poolConfiguration({ ...local, POSTGRES_ALLOW_INSECURE_LOCAL: 'true' }));
  assert.throws(() => poolConfiguration({
    ...local, POSTGRES_ALLOW_INSECURE_LOCAL: 'true', NODE_ENV: 'production',
  }), /verify-full/);
  assert.throws(() => poolConfiguration({
    ...local, PORTAL_DATABASE_URL: 'postgresql://test@db.example.test/test',
    POSTGRES_ALLOW_INSECURE_LOCAL: 'true',
  }), /verify-full/);
  assert.throws(() => poolConfiguration({
    ...local, POSTGRES_ALLOW_INSECURE_LOCAL: 'true',
    PORTAL_DATABASE_URL: 'postgresql://test@127.0.0.1/test?host=db.example.test',
  }), /unsupported/);
  assert.throws(() => poolConfiguration({
    ...local, POSTGRES_ALLOW_INSECURE_LOCAL: 'true',
    PORTAL_DATABASE_URL: 'postgresql:///test',
  }), /specify a host/);
});

test('rejects invalid CAs and TLS options that could override the verified configuration', () => {
  const dir = mkdtempSync(join(tmpdir(), 'portal-tls-'));
  try {
    const ca = join(dir, 'ca.crt');
    writeFileSync(ca, 'invalid certificate');
    const env = {
      NODE_ENV: 'production', PORTAL_DATABASE_URL: 'postgresql://test@db.example.test/test',
      PORTAL_POSTGRES_SSLMODE: 'verify-full', PORTAL_POSTGRES_SSLROOTCERT: ca,
    };
    assert.throws(() => poolConfiguration(env), /missing or invalid/);
    writeFileSync(ca, rootCertificates[0]);
    for (const option of ['ssl=false', 'sslcert=other.crt', 'sslkey=other.key', 'host=other.test', 'user=other']) {
      assert.throws(() => poolConfiguration({
        ...env, PORTAL_DATABASE_URL: `${env.PORTAL_DATABASE_URL}?${option}`,
      }), /unsupported/);
    }
    const config = poolConfiguration({
      ...env,
      PORTAL_DATABASE_URL: `${env.PORTAL_DATABASE_URL}?sslmode=no-verify&uselibpqcompat=true`,
    });
    assert.equal(config.ssl.rejectUnauthorized, true);
    assert.equal(new URL(config.connectionString).searchParams.has('sslmode'), false);
    assert.equal(new URL(config.connectionString).searchParams.has('uselibpqcompat'), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const port = process.env.TEST_POSTGRES_TLS_PORT;
const ca = process.env.TEST_POSTGRES_TLS_CA;
test('Portal and credential connections verify a real local PostgreSQL certificate and hostname', {
  skip: !port || !ca,
}, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'portal-tls-connection-'));
  const wrongCa = join(dir, 'wrong.crt');
  writeFileSync(wrongCa, rootCertificates[0]);
  try {
    for (const service of ['Portal', 'Credential']) {
      async function connect(host, rootCert) {
        const url = new URL(`postgresql://postgres@${host}:${port}/legacy_rls_test?sslmode=verify-full`);
        const ssl = databaseTlsConfiguration(url, {
          mode: 'verify-full', rootCert, env: { NODE_ENV: 'production' }, label: service,
        });
        const client = new pg.Client({ connectionString: url.toString(), ssl });
        try {
          await client.connect();
          return (await client.query('SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()')).rows[0].ssl;
        } finally {
          await client.end();
        }
      }
      assert.equal(await connect('localhost', ca), true);
      await assert.rejects(connect('127.0.0.1', ca), /certificate|IP|altname/i);
      await assert.rejects(connect('localhost', wrongCa), /certificate|self.signed/i);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
