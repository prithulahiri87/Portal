import express from 'express';
import { createHash } from 'node:crypto';
import { pool, withPortalSessionTokenHash } from './db.js';
import { META } from './lib/meta.js';
import accounts from './routes/accounts.js';
import assignments from './routes/assignments.js';
import catalog from './routes/catalog.js';
import contacts from './routes/contacts.js';
import dashboard from './routes/dashboard.js';
import documents from './routes/documents.js';
import snapshot from './routes/export.js';
import leads from './routes/leads.js';
import opportunities from './routes/opportunities.js';
import portal from './routes/portal.js';
import quotes from './routes/quotes.js';
import records from './routes/records.js';
import admin from './routes/admin.js';
import students from './routes/students.js';
import teachers from './routes/teachers.js';
import { ensureDatabase } from './setupDb.js';
import { createSupabaseAuthentication, requirePermission } from './auth/middleware.js';
import { configureHttpSecurity } from './auth/http-security.js';
import { logFailure, portalErrorHandler } from './lib/safe-errors.js';

if (process.env.PORTAL_CREDENTIAL_DATABASE_URL) {
  throw new Error('Credential database settings must not be provided to the Portal process.');
}

const app = express();
const authenticate = createSupabaseAuthentication();
const platformCrmAccess = [authenticate, requirePermission('platform.crm.access')];
const primaryOrigin = configureHttpSecurity(app);
app.use(express.json({ limit: '4mb' }));
app.use((req, _res, next) => {
  const token = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('portal_session='))
    ?.slice('portal_session='.length);
  if (!token || token.length < 32 || token.length > 128) return next();
  let decoded;
  try {
    decoded = decodeURIComponent(token);
  } catch {
    return next();
  }
  const tokenHash = createHash('sha256').update(decoded).digest('hex');
  return withPortalSessionTokenHash(tokenHash, next);
});

app.get('/', (_req, res) => {
  res.redirect(302, process.env.NODE_ENV === 'production' ? `${primaryOrigin}/` : 'http://localhost:5173/');
});
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'atrium-crm' });
});
app.get('/api/meta', (_req, res) => {
  res.json(META);
});
app.use('/api/accounts', ...platformCrmAccess, accounts);
app.use('/api/contacts', ...platformCrmAccess, contacts);
app.use('/api/leads', ...platformCrmAccess, leads);
app.use('/api/opportunities', ...platformCrmAccess, opportunities);
app.use('/api/quotes', ...platformCrmAccess, quotes);
app.use('/api/students', ...platformCrmAccess, students);
app.use('/api/teachers', ...platformCrmAccess, teachers);
app.use('/api/assignments', ...platformCrmAccess, assignments);
app.use('/api/portal', portal);
app.use('/api/catalog', ...platformCrmAccess, catalog);
app.use('/api/records', ...platformCrmAccess, records);
app.use('/api/admin', ...platformCrmAccess, admin);
app.use('/api/documents', ...platformCrmAccess, documents);
app.use('/api/dashboard', ...platformCrmAccess, dashboard);
app.use('/api/export', ...platformCrmAccess, snapshot);

app.use(portalErrorHandler);

const port = Number(process.env.PORT || 4000);
const host = process.env.PORTAL_HOST || '127.0.0.1';

function listen() {
  app.listen(port, host, () => {
    console.log(`Atrium CRM API listening on ${host}:${port}`);
  });
}

if (process.env.PORTAL_DB_INIT_ON_STARTUP === 'true') {
  ensureDatabase()
    .then(listen)
    .catch((err) => {
      logFailure('Database setup failed', err);
      pool.end();
      process.exit(1);
    });
} else {
  console.log('Database setup skipped; run npm run db:setup only against an intended local development database.');
  listen();
}
