import assert from 'node:assert/strict';
import test from 'node:test';
import { withAuthContext } from './context.js';

const testDsn = process.env.PORTAL_AUTH_TEST_DSN;
if (testDsn) {
  if (Buffer.byteLength(process.env.APP_AUTH_CONTEXT_SECRET || '', 'utf8') < 32) {
    throw new Error('APP_AUTH_CONTEXT_SECRET is required for the local integration test.');
  }
  const parsedDsn = new URL(testDsn);
  if (
    !['127.0.0.1', 'localhost', '::1'].includes(parsedDsn.hostname)
    || parsedDsn.pathname !== '/identity_tenant_test'
  ) {
    throw new Error('PORTAL_AUTH_TEST_DSN must target local identity_tenant_test.');
  }
}
process.env.PORTAL_DATABASE_URL = testDsn || 'postgresql://test:test@127.0.0.1:1/test';
process.env.POSTGRES_ALLOW_INSECURE_LOCAL = 'true';
process.env.NODE_ENV = 'test';
process.env.PORTAL_DB_POOL_MAX = '1';
process.env.PORTAL_POSTGRES_SSLMODE = 'disable';
process.env.POSTGRES_SSLMODE = 'disable';
const { pool } = await import('../db.js');

test('pool transactions cannot retain a previous actor or tenant', {
  skip: !testDsn,
}, async () => {
  try {
    const first = await withAuthContext(
      {
        actorId: '6a18462c-69fd-4ee9-9371-8c3ce1738145',
        tenantId: 'e3572183-54a5-4c0b-aac3-6ddde93d25a1',
      },
      () => pool.query(
        'SELECT app_auth.current_actor_id()::text AS actor, app_auth.current_tenant_id()::text AS tenant',
      ),
    );
    assert.deepEqual(first.rows[0], {
      actor: '6a18462c-69fd-4ee9-9371-8c3ce1738145',
      tenant: 'e3572183-54a5-4c0b-aac3-6ddde93d25a1',
    });

    const second = await withAuthContext(
      {
        actorId: '6a8f3aa8-81e6-41f0-bf71-006b89fd1a2c',
        tenantId: '8624ef89-4660-49d5-9a14-71d3a68a3ca0',
      },
      () => pool.query(
        'SELECT app_auth.current_actor_id()::text AS actor, app_auth.current_tenant_id()::text AS tenant',
      ),
    );
    assert.deepEqual(second.rows[0], {
      actor: '6a8f3aa8-81e6-41f0-bf71-006b89fd1a2c',
      tenant: '8624ef89-4660-49d5-9a14-71d3a68a3ca0',
    });

    const unscoped = await pool.query(
      'SELECT app_auth.current_actor_id()::text AS actor, app_auth.current_tenant_id()::text AS tenant',
    );
    assert.deepEqual(unscoped.rows[0], { actor: null, tenant: null });
  } finally {
    await pool.end();
  }
});
