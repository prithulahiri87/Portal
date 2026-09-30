import { Router } from 'express';
import { pool } from '../db.js';
import { blankToNull, HttpError, requireEnum, wrap } from '../lib/http.js';
import { mapOpportunity } from '../lib/map.js';
import { META, STAGE_PROBABILITY } from '../lib/meta.js';

const router = Router();

const SELECT = `
  SELECT o.*, a.name AS account_name,
    CASE WHEN c.id IS NULL THEN NULL ELSE c.first_name || ' ' || c.last_name END AS primary_contact_name
  FROM opportunities o
  JOIN accounts a ON a.id = o.account_id
  LEFT JOIN contacts c ON c.id = o.primary_contact_id
`;

router.get('/', wrap(async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.accountId) {
    params.push(req.query.accountId);
    where.push(`o.account_id = $${params.length}`);
  }
  if (req.query.stage) {
    params.push(requireEnum(req.query.stage, META.stages, 'stage'));
    where.push(`o.stage = $${params.length}`);
  }
  if (req.query.q) {
    params.push(`%${String(req.query.q)}%`);
    where.push(`(o.name ILIKE $${params.length} OR COALESCE(o.program_name, '') ILIKE $${params.length} OR a.name ILIKE $${params.length})`);
  }
  const { rows } = await pool.query(
    `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY o.close_date NULLS LAST, o.name`,
    params,
  );
  res.json(rows.map(mapOpportunity));
}));

router.get('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(`${SELECT} WHERE o.id = $1`, [req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Opportunity not found');
  res.json(mapOpportunity(rows[0]));
}));

async function load(id) {
  const { rows } = await pool.query(`${SELECT} WHERE o.id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Opportunity not found');
  return rows[0];
}

router.post('/', wrap(async (req, res) => {
  const body = req.body ?? {};
  const name = blankToNull(body.name);
  if (!name) throw new HttpError(400, 'name is required');
  if (!body.accountId) throw new HttpError(400, 'accountId is required');
  const stage = requireEnum(body.stage || 'Inquiry', META.stages, 'stage');
  const amount = body.amount === undefined || body.amount === '' ? 0 : Number(body.amount);
  if (!Number.isFinite(amount) || amount < 0) throw new HttpError(400, 'amount must be zero or greater');
  const probability = body.probability === undefined || body.probability === ''
    ? STAGE_PROBABILITY[stage]
    : Number(body.probability);
  if (!Number.isInteger(probability) || probability < 0 || probability > 100) {
    throw new HttpError(400, 'probability must be a whole number from 0 to 100');
  }
  const account = await pool.query('SELECT id FROM accounts WHERE id = $1', [body.accountId]);
  if (!account.rows[0]) throw new HttpError(400, 'accountId does not match an account');
  if (body.primaryContactId) {
    const contact = await pool.query('SELECT id FROM contacts WHERE id = $1 AND account_id = $2', [body.primaryContactId, body.accountId]);
    if (!contact.rows[0]) throw new HttpError(400, 'primary contact must belong to the account');
  }
  const inserted = await pool.query(
    `INSERT INTO opportunities
      (account_id, primary_contact_id, name, stage, program_name, amount, probability, close_date, lead_source, description)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [
      body.accountId,
      body.primaryContactId || null,
      name,
      stage,
      blankToNull(body.programName),
      amount,
      probability,
      blankToNull(body.closeDate),
      body.leadSource ? requireEnum(body.leadSource, META.leadSources, 'leadSource') : null,
      blankToNull(body.description),
    ],
  );
  res.status(201).json(mapOpportunity(await load(inserted.rows[0].id)));
}));

router.patch('/:id', wrap(async (req, res) => {
  const body = req.body ?? {};
  const current = await pool.query('SELECT * FROM opportunities WHERE id = $1', [req.params.id]);
  if (!current.rows[0]) throw new HttpError(404, 'Opportunity not found');
  const row = current.rows[0];
  const accountId = body.accountId || row.account_id;
  const account = await pool.query('SELECT id FROM accounts WHERE id = $1', [accountId]);
  if (!account.rows[0]) throw new HttpError(400, 'accountId does not match an account');
  const name = body.name === undefined ? row.name : blankToNull(body.name);
  if (!name) throw new HttpError(400, 'name is required');
  const stage = body.stage === undefined ? row.stage : requireEnum(body.stage, META.stages, 'stage');
  const amount = body.amount === undefined ? Number(row.amount) : Number(body.amount);
  if (!Number.isFinite(amount) || amount < 0) throw new HttpError(400, 'amount must be zero or greater');
  const probability = body.probability === undefined
    ? (body.stage === undefined ? row.probability : STAGE_PROBABILITY[stage])
    : Number(body.probability);
  if (!Number.isInteger(probability) || probability < 0 || probability > 100) {
    throw new HttpError(400, 'probability must be a whole number from 0 to 100');
  }
  const contactId = body.primaryContactId === undefined ? row.primary_contact_id : (body.primaryContactId || null);
  if (contactId) {
    const contact = await pool.query('SELECT id FROM contacts WHERE id = $1 AND account_id = $2', [contactId, accountId]);
    if (!contact.rows[0]) throw new HttpError(400, 'primary contact must belong to the account');
  }
  await pool.query(
    `UPDATE opportunities SET account_id=$2, primary_contact_id=$3, name=$4, stage=$5, program_name=$6,
      amount=$7, probability=$8, close_date=$9, lead_source=$10, description=$11 WHERE id=$1`,
    [
      req.params.id,
      accountId,
      contactId,
      name,
      stage,
      body.programName === undefined ? row.program_name : blankToNull(body.programName),
      amount,
      probability,
      body.closeDate === undefined ? row.close_date : blankToNull(body.closeDate),
      body.leadSource === undefined ? row.lead_source : (body.leadSource ? requireEnum(body.leadSource, META.leadSources, 'leadSource') : null),
      body.description === undefined ? row.description : blankToNull(body.description),
    ],
  );
  res.json(mapOpportunity(await load(req.params.id)));
}));

router.delete('/:id', wrap(async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM opportunities WHERE id = $1', [req.params.id]);
    if (!rowCount) throw new HttpError(404, 'Opportunity not found');
    res.status(204).end();
  } catch (err) {
    if (err.code === '23503') throw new HttpError(409, 'Opportunity still has quotes');
    throw err;
  }
}));

export default router;
