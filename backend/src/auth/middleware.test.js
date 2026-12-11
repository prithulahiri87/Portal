import assert from 'node:assert/strict';
import test from 'node:test';
import { currentAuthContext } from './context.js';

process.env.PORTAL_DATABASE_URL ||= 'postgresql://test:test@127.0.0.1:1/test';
process.env.POSTGRES_ALLOW_INSECURE_LOCAL = 'true';
process.env.NODE_ENV = 'test';
const { createSupabaseAuthentication, requirePermission } = await import('./middleware.js');

const userId = '6a18462c-69fd-4ee9-9371-8c3ce1738145';
const tenantId = 'e3572183-54a5-4c0b-aac3-6ddde93d25a1';

function responseStub() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('requires a bearer token and binds the resolved tenant context', async () => {
  let resolvedSelection;
  const authenticate = createSupabaseAuthentication({
    verifierFactory: () => ({ verify: async () => ({ sub: userId, aal: 'aal2' }) }),
    contextResolver: async (_sub, requestedTenant) => {
      resolvedSelection = requestedTenant;
      return {
        actor_id: userId,
        tenant_id: tenantId,
        roles: ['school_admin'],
        permissions: ['tenant.students.read'],
        identities: [],
        is_platform_admin: false,
      };
    },
  });

  const unauthenticated = {
    get: () => undefined,
    app: { locals: {} },
  };
  const unauthorizedResponse = responseStub();
  await authenticate(unauthenticated, unauthorizedResponse, () => assert.fail('next called'));
  assert.equal(unauthorizedResponse.statusCode, 401);

  const req = {
    get(name) {
      return {
        authorization: 'Bearer test-token',
        'x-tenant-id': tenantId,
      }[name.toLowerCase()];
    },
    app: { locals: { tokenVerifier: { verify: async () => ({ sub: userId, aal: 'aal2' }) } } },
  };
  const res = responseStub();
  let nextCalled = false;
  await authenticate(req, res, () => {
    nextCalled = true;
    assert.equal(currentAuthContext(), req.authContext);
  });
  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
  assert.equal(resolvedSelection, tenantId);
  assert.equal(req.authContext.actorId, userId);

  const permissionResponse = responseStub();
  requirePermission('tenant.students.read')(req, permissionResponse, () => {
    permissionResponse.allowed = true;
  });
  assert.equal(permissionResponse.allowed, true);

  req.authClaims = { aal: 'aal1' };
  const mfaResponse = responseStub();
  requirePermission('platform.crm.access')(req, mfaResponse, () => assert.fail('next called'));
  assert.equal(mfaResponse.statusCode, 403);
});

test('denies a school actor without the requested permission', () => {
  const req = { authContext: { hasPermission: () => false } };
  const res = responseStub();
  requirePermission('platform.crm.access')(req, res, () => assert.fail('next called'));
  assert.equal(res.statusCode, 403);
});
