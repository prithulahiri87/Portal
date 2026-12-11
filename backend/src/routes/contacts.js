import { Router } from 'express';
import { beginAuthenticatedTransaction, pool } from '../db.js';
import { blankToNull, HttpError, requireEnum, wrap } from '../lib/http.js';
import { mapContact } from '../lib/map.js';
import { META } from '../lib/meta.js';

const router = Router();

const SELECT = `
  SELECT c.*, a.name AS account_name
  FROM contacts c
  JOIN accounts a ON a.id = c.account_id
`;

async function assertAccount(client, accountId) {
  const found = await client.query('SELECT id FROM accounts WHERE id = $1', [accountId]);
  if (!found.rows[0]) throw new HttpError(400, 'accountId does not match an account');
}

router.get('/', wrap(async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.accountId) {
    params.push(req.query.accountId);
    where.push(`c.account_id = $${params.length}`);
  }
  if (req.query.q) {
    params.push(`%${String(req.query.q)}%`);
    where.push(`(c.first_name ILIKE $${params.length} OR c.last_name ILIKE $${params.length} OR COALESCE(c.email, '') ILIKE $${params.length} OR a.name ILIKE $${params.length})`);
  }
  const { rows } = await pool.query(
    `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY c.last_name, c.first_name`,
    params,
  );
  res.json(rows.map(mapContact));
}));

router.get('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(`${SELECT} WHERE c.id = $1`, [req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Contact not found');
  res.json(mapContact(rows[0]));
}));

router.post('/', wrap(async (req, res) => {
  const body = req.body ?? {};
  const firstName = blankToNull(body.firstName);
  const lastName = blankToNull(body.lastName);
  if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
  if (!body.accountId) throw new HttpError(400, 'accountId is required');
  const role = requireEnum(body.role, META.contactRoles, 'role');
  const client = await pool.connect();
  try {
    await beginAuthenticatedTransaction(client, req.authContext);
    await assertAccount(client, body.accountId);
    if (body.isPrimary) {
      await client.query('UPDATE contacts SET is_primary = false WHERE account_id = $1', [body.accountId]);
    }
    const inserted = await client.query(
      `INSERT INTO contacts (account_id, first_name, last_name, email, phone, title, role, is_primary)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [body.accountId, firstName, lastName, blankToNull(body.email), blankToNull(body.phone), blankToNull(body.title), role, Boolean(body.isPrimary)],
    );
    await client.query('COMMIT');
    const { rows } = await pool.query(`${SELECT} WHERE c.id = $1`, [inserted.rows[0].id]);
    res.status(201).json(mapContact(rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

router.patch('/:id', wrap(async (req, res) => {
  const body = req.body ?? {};
  const client = await pool.connect();
  try {
    await beginAuthenticatedTransaction(client, req.authContext);
    const current = await client.query('SELECT * FROM contacts WHERE id = $1', [req.params.id]);
    if (!current.rows[0]) throw new HttpError(404, 'Contact not found');
    const row = current.rows[0];
    const accountId = body.accountId || row.account_id;
    await assertAccount(client, accountId);
    const firstName = body.firstName === undefined ? row.first_name : blankToNull(body.firstName);
    const lastName = body.lastName === undefined ? row.last_name : blankToNull(body.lastName);
    if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
    const role = body.role === undefined ? row.role : requireEnum(body.role, META.contactRoles, 'role');
    const isPrimary = body.isPrimary === undefined ? row.is_primary : Boolean(body.isPrimary);
    if (isPrimary) {
      await client.query('UPDATE contacts SET is_primary = false WHERE account_id = $1 AND id <> $2', [accountId, req.params.id]);
    }
    await client.query(
      `UPDATE contacts SET account_id = $2, first_name = $3, last_name = $4, email = $5, phone = $6, title = $7, role = $8, is_primary = $9
       WHERE id = $1`,
      [
        req.params.id,
        accountId,
        firstName,
        lastName,
        body.email === undefined ? row.email : blankToNull(body.email),
        body.phone === undefined ? row.phone : blankToNull(body.phone),
        body.title === undefined ? row.title : blankToNull(body.title),
        role,
        isPrimary,
      ],
    );
    await client.query('COMMIT');
    const { rows } = await pool.query(`${SELECT} WHERE c.id = $1`, [req.params.id]);
    res.json(mapContact(rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

router.delete('/:id', wrap(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM contacts WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Contact not found');
  res.status(204).end();
}));

export default router;
