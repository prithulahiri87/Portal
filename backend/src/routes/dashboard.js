import { Router } from 'express';
import { pool } from '../db.js';
import { wrap } from '../lib/http.js';
import { META } from '../lib/meta.js';

const router = Router();

router.get('/', wrap(async (_req, res) => {
  const [leads, pipeline, accounts, contacts, quotes, students] = await Promise.all([
    pool.query('SELECT status, COUNT(*)::int AS count FROM leads GROUP BY status'),
    pool.query('SELECT stage, COUNT(*)::int AS count, COALESCE(SUM(amount), 0) AS amount FROM opportunities GROUP BY stage'),
    pool.query('SELECT COUNT(*)::int AS count FROM accounts'),
    pool.query('SELECT COUNT(*)::int AS count FROM contacts'),
    pool.query(`SELECT COUNT(*)::int AS count FROM quotes WHERE status IN ('Draft', 'Presented')`),
    pool.query('SELECT COUNT(*)::int AS count FROM students'),
  ]);
  const leadMap = new Map(leads.rows.map((row) => [row.status, row.count]));
  const stageMap = new Map(pipeline.rows.map((row) => [row.stage, row]));
  res.json({
    currency: META.currency,
    accounts: accounts.rows[0].count,
    contacts: contacts.rows[0].count,
    students: students.rows[0].count,
    openQuotes: quotes.rows[0].count,
    leadsByStatus: META.leadStatuses.map((status) => ({ status, count: leadMap.get(status) || 0 })),
    pipeline: META.stages.map((stage) => ({
      stage,
      count: stageMap.get(stage)?.count || 0,
      amount: Number(stageMap.get(stage)?.amount || 0),
    })),
  });
}));

export default router;
