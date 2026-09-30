import { Router } from 'express';
import { pool } from '../db.js';
import { blankToNull, HttpError, requireEnum, wrap } from '../lib/http.js';
import { mapAccount } from '../lib/map.js';
import { META } from '../lib/meta.js';

const router = Router();

router.get('/', wrap(async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.q) {
    params.push(`%${String(req.query.q)}%`);
    where.push(`(name ILIKE $${params.length} OR COALESCE(billing_city, '') ILIKE $${params.length})`);
  }
  if (req.query.status) {
    params.push(requireEnum(req.query.status, META.accountStatuses, 'status'));
    where.push(`status = $${params.length}`);
  }
  const { rows } = await pool.query(
    `SELECT * FROM accounts ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY name`,
    params,
  );
  res.json(rows.map(mapAccount));
}));

router.get('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM accounts WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Account not found');
  res.json(mapAccount(rows[0]));
}));

router.post('/', wrap(async (req, res) => {
  const body = req.body ?? {};
  const name = blankToNull(body.name);
  if (!name) throw new HttpError(400, 'name is required');
  const accountType = requireEnum(body.accountType, META.accountTypes, 'accountType');
  const status = requireEnum(body.status || 'Active', META.accountStatuses, 'status');
  const enrollment = body.annualEnrollment === '' || body.annualEnrollment === undefined || body.annualEnrollment === null
    ? null
    : Number(body.annualEnrollment);
  if (enrollment !== null && (!Number.isInteger(enrollment) || enrollment < 0)) {
    throw new HttpError(400, 'annualEnrollment must be a whole number');
  }
  const { rows } = await pool.query(
    `INSERT INTO accounts
      (name, account_type, website, phone, billing_city, billing_state, billing_country, annual_enrollment, status, description)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING *`,
    [name, accountType, blankToNull(body.website), blankToNull(body.phone), blankToNull(body.billingCity), blankToNull(body.billingState), blankToNull(body.billingCountry), enrollment, status, blankToNull(body.description)],
  );
  res.status(201).json(mapAccount(rows[0]));
}));

router.patch('/:id', wrap(async (req, res) => {
  const body = req.body ?? {};
  const current = await pool.query('SELECT * FROM accounts WHERE id = $1', [req.params.id]);
  if (!current.rows[0]) throw new HttpError(404, 'Account not found');
  const row = current.rows[0];
  const name = body.name === undefined ? row.name : blankToNull(body.name);
  if (!name) throw new HttpError(400, 'name is required');
  const accountType = body.accountType === undefined ? row.account_type : requireEnum(body.accountType, META.accountTypes, 'accountType');
  const status = body.status === undefined ? row.status : requireEnum(body.status, META.accountStatuses, 'status');
  let enrollment = row.annual_enrollment;
  if (body.annualEnrollment !== undefined) {
    enrollment = body.annualEnrollment === '' || body.annualEnrollment === null
      ? null
      : Number(body.annualEnrollment);
    if (enrollment !== null && (!Number.isInteger(enrollment) || enrollment < 0)) {
      throw new HttpError(400, 'annualEnrollment must be a whole number');
    }
  }
  const { rows } = await pool.query(
    `UPDATE accounts SET
      name = $2, account_type = $3, website = $4, phone = $5, billing_city = $6,
      billing_state = $7, billing_country = $8, annual_enrollment = $9, status = $10, description = $11
     WHERE id = $1 RETURNING *`,
    [
      req.params.id,
      name,
      accountType,
      body.website === undefined ? row.website : blankToNull(body.website),
      body.phone === undefined ? row.phone : blankToNull(body.phone),
      body.billingCity === undefined ? row.billing_city : blankToNull(body.billingCity),
      body.billingState === undefined ? row.billing_state : blankToNull(body.billingState),
      body.billingCountry === undefined ? row.billing_country : blankToNull(body.billingCountry),
      enrollment,
      status,
      body.description === undefined ? row.description : blankToNull(body.description),
    ],
  );
  res.json(mapAccount(rows[0]));
}));

router.delete('/:id', wrap(async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM accounts WHERE id = $1', [req.params.id]);
    if (!rowCount) throw new HttpError(404, 'Account not found');
    res.status(204).end();
  } catch (err) {
    if (err.code === '23503') throw new HttpError(409, 'Account still has contacts or opportunities');
    throw err;
  }
}));

export default router;
