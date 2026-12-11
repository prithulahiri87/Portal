import cors from 'cors';
import { isIP } from 'node:net';

const developmentOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];

export function configureHttpSecurity(app, env = process.env) {
  const production = env.NODE_ENV === 'production';
  const configuredOrigins = env.PORTAL_TRUSTED_ORIGINS?.trim();
  if (production && !configuredOrigins) {
    throw new Error('PORTAL_TRUSTED_ORIGINS is required in production.');
  }
  const origins = configuredOrigins ? configuredOrigins.split(',').map((value) => value.trim()) : developmentOrigins;
  for (const origin of origins) {
    let url;
    try {
      url = new URL(origin);
    } catch {
      throw new Error('PORTAL_TRUSTED_ORIGINS must contain exact HTTP origins.');
    }
    if (url.origin !== origin || !['http:', 'https:'].includes(url.protocol)
      || (production && url.protocol !== 'https:')) {
      throw new Error('PORTAL_TRUSTED_ORIGINS must contain exact HTTP origins, using HTTPS in production.');
    }
  }
  const trustedOrigins = new Set(origins);
  const proxies = env.PORTAL_TRUSTED_PROXIES?.trim();
  if (proxies) {
    const addresses = proxies.split(',').map((value) => value.trim());
    if (addresses.some((address) => !isIP(address))) {
      throw new Error('PORTAL_TRUSTED_PROXIES must contain exact IP addresses.');
    }
    app.set('trust proxy', addresses);
  }

  app.use((req, res, next) => {
    if (production && !req.secure) {
      return res.status(400).json({ error: 'HTTPS is required' });
    }
    res.vary('Origin');
    const origin = req.get('Origin');
    if (origin && !trustedOrigins.has(origin)) {
      return res.status(403).json({ error: 'Origin is not allowed' });
    }
    const safeMethod = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    const hasSessionCookie = (req.headers.cookie || '').split(';')
      .some((part) => part.trim().startsWith('portal_session='));
    if (!safeMethod && hasSessionCookie && !origin && req.get('X-Portal-Request') !== '1') {
      return res.status(403).json({ error: 'Origin or X-Portal-Request header is required' });
    }
    return next();
  });
  app.use(cors({ origin: (origin, callback) => callback(null, !origin || trustedOrigins.has(origin)), credentials: true }));
  return origins[0];
}
