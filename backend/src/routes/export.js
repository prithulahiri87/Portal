import { Router } from 'express';
import { pool } from '../db.js';
import { wrap } from '../lib/http.js';
import { mapAccount, mapContact, mapLead, mapLine, mapOpportunity, mapQuote, mapStudent, studentColumns } from '../lib/map.js';
import { requirePrivacyRelease } from '../lib/privacy-boundary.js';

const router = Router();

router.get('/snapshot', wrap(async (_req, res) => {
  requirePrivacyRelease();
  const [accounts, contacts, leads, opportunities, quotes, lines, students] = await Promise.all([
    pool.query('SELECT * FROM accounts ORDER BY name'),
    pool.query(`SELECT c.*, a.name AS account_name FROM contacts c JOIN accounts a ON a.id = c.account_id ORDER BY c.last_name`),
    pool.query('SELECT * FROM leads ORDER BY created_at'),
    pool.query(`
      SELECT o.*, a.name AS account_name,
        CASE WHEN c.id IS NULL THEN NULL ELSE c.first_name || ' ' || c.last_name END AS primary_contact_name
      FROM opportunities o
      JOIN accounts a ON a.id = o.account_id
      LEFT JOIN contacts c ON c.id = o.primary_contact_id
      ORDER BY o.name`),
    pool.query(`SELECT q.*, o.name AS opportunity_name FROM quotes q JOIN opportunities o ON o.id = q.opportunity_id ORDER BY q.quote_number`),
    pool.query('SELECT * FROM quote_line_items ORDER BY quote_id, line_number'),
    pool.query(`SELECT ${studentColumns('s')}, a.name AS account_name FROM students s JOIN accounts a ON a.id = s.account_id ORDER BY s.last_name`),
  ]);
  const linesByQuote = new Map();
  for (const line of lines.rows) {
    const list = linesByQuote.get(line.quote_id) || [];
    list.push(mapLine(line));
    linesByQuote.set(line.quote_id, list);
  }
  res.json({
    exportedAt: new Date().toISOString(),
    sourceSystem: 'atrium-crm',
    accounts: accounts.rows.map(mapAccount),
    contacts: contacts.rows.map(mapContact),
    leads: leads.rows.map(mapLead),
    opportunities: opportunities.rows.map(mapOpportunity),
    quotes: quotes.rows.map((row) => ({ ...mapQuote(row), lineItems: linesByQuote.get(row.id) || [] })),
    students: students.rows.map(mapStudent),
  });
}));

export default router;
