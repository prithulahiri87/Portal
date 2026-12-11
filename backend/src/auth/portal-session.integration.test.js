import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';
import { signPortalSession } from './database-signature.js';

const testDsn = process.env.PORTAL_SESSION_TEST_DSN;
const testSecret = 'legacy-rls-local-test-signing-key-never-deploy';
if (testDsn) {
  const parsed = new URL(testDsn);
  if (
    !['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname)
    || parsed.pathname !== '/legacy_rls_test'
    || parsed.username !== 'postgres'
  ) {
    throw new Error('PORTAL_SESSION_TEST_DSN must target local legacy_rls_test as postgres.');
  }
}
const runtimeDsn = new URL(testDsn || 'postgresql://test:test@127.0.0.1:1/test');
runtimeDsn.username = 'portal_app_login';
runtimeDsn.password = '';
process.env.PORTAL_DATABASE_URL = runtimeDsn.toString();
process.env.POSTGRES_ALLOW_INSECURE_LOCAL = 'true';
process.env.NODE_ENV = 'test';
process.env.PORTAL_DB_POOL_MAX = '1';
process.env.PORTAL_POSTGRES_SSLMODE = 'disable';
process.env.POSTGRES_SSLMODE = 'disable';
const { pool, withPortalSessionTokenHash } = await import('../db.js');

test('pooled Portal connections isolate active, revoked and expired student sessions', {
  skip: !testDsn,
}, async () => {
  const admin = new pg.Client({ connectionString: testDsn });
  let accountId;
  const previousSecret = process.env.APP_AUTH_CONTEXT_SECRET;
  process.env.APP_AUTH_CONTEXT_SECRET = testSecret;
  await admin.connect();
  try {
    const key = await admin.query(
      "SELECT key_id, encode(secret, 'hex') AS secret FROM app_auth.context_signing_keys WHERE status = 'active'",
    );
    if (key.rows.length === 0) {
      await admin.query(
        "INSERT INTO app_auth.context_signing_keys (key_id, secret, status) VALUES ('legacy-rls-test', $1, 'active')",
        [Buffer.from(testSecret)],
      );
    } else {
      assert.equal(key.rows[0].key_id, 'legacy-rls-test');
      assert.equal(key.rows[0].secret, Buffer.from(testSecret).toString('hex'));
    }
    const account = await admin.query(
      "INSERT INTO public.accounts (name, account_type) VALUES ('Synthetic session test', 'Family') RETURNING id",
    );
    accountId = account.rows[0].id;
    const students = await admin.query(
      `INSERT INTO public.students
        (account_id, first_name, last_name, enrollment_status, student_number, password_hash)
       VALUES ($1, 'Session', 'One', 'Enrolled', $2, 'synthetic-hash'),
              ($1, 'Session', 'Two', 'Enrolled', $3, 'synthetic-hash')
       RETURNING id`,
      [accountId, randomBytes(16).toString('hex'), randomBytes(16).toString('hex')],
    );
    const [studentA, studentB] = students.rows.map((row) => row.id);
    const hashes = Array.from({ length: 3 }, () => (
      createHash('sha256').update(randomBytes(32)).digest('hex')
    ));
    await admin.query(
      `INSERT INTO public.portal_sessions (student_id, token_hash, expires_at)
       VALUES ($1, $2, now() + interval '1 hour'),
              ($3, $4, now() + interval '1 hour'),
              ($1, $5, now() - interval '1 minute')`,
      [studentA, hashes[0], studentB, hashes[1], hashes[2]],
    );

    async function currentStudent(hash) {
      const { rows } = await withPortalSessionTokenHash(hash, () => pool.query(
        'SELECT current_user, portal_auth.current_student_id()::text AS student',
      ));
      assert.equal(rows[0].current_user, 'portal_app_login');
      return rows[0].student;
    }

    assert.equal(await currentStudent(hashes[0]), studentA);
    assert.equal(await currentStudent(hashes[1]), studentB);
    assert.equal(await currentStudent(hashes[2]), null);
    const newHash = createHash('sha256').update(randomBytes(32)).digest('hex');
    const { issuedAt, signature } = signPortalSession(studentA, newHash);
    await pool.query(
      'SELECT portal_auth.create_session($1, $2, $3, $4)',
      [studentA, newHash, issuedAt, signature],
    );
    assert.equal(await currentStudent(newHash), studentA);
    const unscoped = await pool.query('SELECT portal_auth.current_student_id() AS student');
    assert.equal(unscoped.rows[0].student, null);

    await withPortalSessionTokenHash(hashes[0], async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query(
          'SELECT portal_auth.current_student_id()::text AS student',
        );
        assert.equal(rows[0].student, studentA);
        await client.query('SELECT portal_auth.delete_session($1)', [hashes[0]]);
        const revoked = await client.query('SELECT portal_auth.current_student_id() AS student');
        assert.equal(revoked.rows[0].student, null);
        await client.query('COMMIT');
      } finally {
        client.release();
      }
    });
    assert.equal(await currentStudent(hashes[0]), null);
    assert.equal(await currentStudent(hashes[1]), studentB);
    assert.equal((await pool.query(
      'SELECT portal_auth.current_student_id() AS student',
    )).rows[0].student, null);
  } finally {
    await pool.end();
    try {
      if (accountId) {
        await admin.query(
          'DELETE FROM public.portal_sessions WHERE student_id IN (SELECT id FROM public.students WHERE account_id = $1)',
          [accountId],
        );
        await admin.query('DELETE FROM public.students WHERE account_id = $1', [accountId]);
        await admin.query('DELETE FROM public.accounts WHERE id = $1', [accountId]);
      }
    } finally {
      await admin.end();
      if (previousSecret === undefined) delete process.env.APP_AUTH_CONTEXT_SECRET;
      else process.env.APP_AUTH_CONTEXT_SECRET = previousSecret;
    }
  }
});
