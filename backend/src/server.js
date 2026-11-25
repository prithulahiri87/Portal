import cors from 'cors';
import express from 'express';
import { pool } from './db.js';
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

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '4mb' }));

app.get('/', (_req, res) => {
  res.redirect(302, 'http://localhost:5173/');
});
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'atrium-crm' });
});
app.get('/api/meta', (_req, res) => {
  res.json(META);
});
app.use('/api/accounts', accounts);
app.use('/api/contacts', contacts);
app.use('/api/leads', leads);
app.use('/api/opportunities', opportunities);
app.use('/api/quotes', quotes);
app.use('/api/students', students);
app.use('/api/teachers', teachers);
app.use('/api/assignments', assignments);
app.use('/api/portal', portal);
app.use('/api/catalog', catalog);
app.use('/api/records', records);
app.use('/api/admin', admin);
app.use('/api/documents', documents);
app.use('/api/dashboard', dashboard);
app.use('/api/export', snapshot);

app.use((err, _req, res, _next) => {
  if (err.code === '22P02') return res.status(400).json({ error: 'Invalid id' });
  if (err.code === '23514') return res.status(400).json({ error: 'Value is not allowed' });
  if (err.code === '23505') return res.status(409).json({ error: 'That value is already in use' });
  if (err.code === '23503') return res.status(400).json({ error: 'A related record was not found' });
  if (err.code === '23502') return res.status(400).json({ error: 'A required value is missing' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Server error' : err.message });
});

const port = Number(process.env.PORT || 4000);

ensureDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`Atrium CRM API listening on ${port}`);
    });
  })
  .catch((err) => {
    console.error('Database setup failed');
    console.error(err.message);
    pool.end();
    process.exit(1);
  });
