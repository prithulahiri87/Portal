import { AsyncLocalStorage } from 'node:async_hooks';

const requestContext = new AsyncLocalStorage();

export function currentAuthContext() {
  return requestContext.getStore() ?? null;
}

export function withAuthContext(context, callback) {
  return requestContext.run(context, callback);
}

export function actorFromRecord(record) {
  if (!record || typeof record !== 'object' || !record.actor_id) {
    throw new Error('The authorization context resolver returned an invalid actor.');
  }
  return Object.freeze({
    actorId: String(record.actor_id),
    tenantId: record.tenant_id ? String(record.tenant_id) : null,
    roles: Object.freeze(Array.isArray(record.roles) ? [...record.roles] : []),
    permissions: Object.freeze(
      Array.isArray(record.permissions) ? [...record.permissions] : [],
    ),
    identities: Object.freeze(
      Array.isArray(record.identities) ? record.identities.map((item) => Object.freeze({ ...item })) : [],
    ),
    isPlatformAdmin: record.is_platform_admin === true,
    hasPermission(permission) {
      return this.isPlatformAdmin || this.permissions.includes(permission);
    },
    ownsTenant(tenantId) {
      return Boolean(
        tenantId && (this.isPlatformAdmin || this.tenantId === String(tenantId)),
      );
    },
    requireTenant(tenantId) {
      if (!this.ownsTenant(tenantId)) {
        throw new Error('The actor does not own the requested tenant resource.');
      }
    },
  });
}
