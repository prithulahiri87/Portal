import { actorFromRecord } from './context.js';
import { resolveAuthContext, withAuthContext } from '../db.js';
import { SupabaseTokenVerifier, TokenVerificationError } from './supabase.js';

export function createSupabaseAuthentication({
  verifierFactory = () => SupabaseTokenVerifier.fromEnvironment(),
  contextResolver = resolveAuthContext,
} = {}) {
  let cachedVerifier = null;
  return async function authenticateSupabase(req, res, next) {
    const authorization = req.get('authorization') || '';
    const match = /^Bearer\s+(\S+)$/i.exec(authorization);
    if (!match) return res.status(401).json({ error: 'Bearer authentication is required' });

    try {
      const verifier = req.app.locals.tokenVerifier
        || cachedVerifier
        || (cachedVerifier = verifierFactory());
      const claims = await verifier.verify(match[1]);
      const requestedTenant = req.get('x-tenant-id')?.trim() || null;
      const record = await contextResolver(claims.sub, requestedTenant);
      req.authContext = actorFromRecord(record);
      req.authClaims = claims;
      return withAuthContext(req.authContext, next);
    } catch (error) {
      if (error instanceof TokenVerificationError) {
        return res.status(401).json({ error: 'Bearer token is invalid or expired' });
      }
      if (error?.code === '42501' || error?.code === '22023' || error?.code === '28000') {
        return res.status(403).json({ error: 'The requested identity or tenant is not authorized' });
      }
      console.error('Portal authentication context resolution failed');
      return res.status(503).json({ error: 'Authentication service is unavailable' });
    }
  };
}

export function requirePermission(permission) {
  return function authorizePermission(req, res, next) {
    if (!req.authContext) return res.status(401).json({ error: 'Authenticated actor context is required' });
    if (!req.authContext.hasPermission(permission)) {
      return res.status(403).json({ error: 'The requested operation is not authorized' });
    }
    if (permission === 'platform.crm.access' && req.authClaims?.aal !== 'aal2') {
      return res.status(403).json({ error: 'Administrator MFA verification is required' });
    }
    return next();
  };
}
