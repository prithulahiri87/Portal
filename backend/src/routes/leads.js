import { Router } from 'express';
import { beginAuthenticatedTransaction, pool } from '../db.js';
import { blankToNull, HttpError, requireEnum, wrap } from '../lib/http.js';
import { mapContact, mapLead, mapOpportunity, mapAccount } from '../lib/map.js';
import { META, STAGE_PROBABILITY } from '../lib/meta.js';

const router = Router();

router.get('/', wrap(async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.status) {
    params.push(requireEnum(req.query.status, META.leadStatuses, 'status'));
    where.push(`status = $${params.length}`);
  }
  if (req.query.q) {
    params.push(`%${String(req.query.q)}%`);
    where.push(`(first_name ILIKE $${params.length} OR last_name ILIKE $${params.length} OR COALESCE(email, '') ILIKE $${params.length} OR COALESCE(organization, '') ILIKE $${params.length} OR COALESCE(program_interest, '') ILIKE $${params.length})`);
  }
  const { rows } = await pool.query(
    `SELECT * FROM leads ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC`,
    params,
  );
  res.json(rows.map(mapLead));
}));

router.get('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM leads WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Lead not found');
  res.json(mapLead(rows[0]));
}));

router.post('/', wrap(async (req, res) => {
  const body = req.body ?? {};
  const firstName = blankToNull(body.firstName);
  const lastName = blankToNull(body.lastName);
  if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
  const status = requireEnum(body.status || 'New', META.leadStatuses.filter((s) => s !== 'Converted'), 'status');
  const { rows } = await pool.query(
    `INSERT INTO leads (first_name, last_name, email, phone, organization, program_interest, lead_source, status, rating, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [
      firstName,
      lastName,
      blankToNull(body.email),
      blankToNull(body.phone),
      blankToNull(body.organization),
      blankToNull(body.programInterest),
      requireEnum(body.leadSource, META.leadSources, 'leadSource'),
      status,
      requireEnum(body.rating || 'Warm', META.ratings, 'rating'),
      blankToNull(body.notes),
    ],
  );
  res.status(201).json(mapLead(rows[0]));
}));

router.patch('/:id', wrap(async (req, res) => {
  const body = req.body ?? {};
  const current = await pool.query('SELECT * FROM leads WHERE id = $1', [req.params.id]);
  if (!current.rows[0]) throw new HttpError(404, 'Lead not found');
  const row = current.rows[0];
  if (row.status === 'Converted' && body.status && body.status !== 'Converted') {
    throw new HttpError(409, 'Converted leads stay converted');
  }
  let status = row.status;
  if (body.status !== undefined && !(row.status === 'Converted' && body.status === 'Converted')) {
    if (body.status === 'Converted' || row.status === 'Converted') {
      throw new HttpError(400, 'Use the convert action to convert a lead');
    }
    status = requireEnum(body.status, META.leadStatuses.filter((s) => s !== 'Converted'), 'status');
  }
  const firstName = body.firstName === undefined ? row.first_name : blankToNull(body.firstName);
  const lastName = body.lastName === undefined ? row.last_name : blankToNull(body.lastName);
  if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
  const { rows } = await pool.query(
    `UPDATE leads SET first_name=$2, last_name=$3, email=$4, phone=$5, organization=$6, program_interest=$7,
      lead_source=$8, status=$9, rating=$10, notes=$11 WHERE id=$1 RETURNING *`,
    [
      req.params.id,
      firstName,
      lastName,
      body.email === undefined ? row.email : blankToNull(body.email),
      body.phone === undefined ? row.phone : blankToNull(body.phone),
      body.organization === undefined ? row.organization : blankToNull(body.organization),
      body.programInterest === undefined ? row.program_interest : blankToNull(body.programInterest),
      body.leadSource === undefined ? row.lead_source : requireEnum(body.leadSource, META.leadSources, 'leadSource'),
      status,
      body.rating === undefined ? row.rating : requireEnum(body.rating, META.ratings, 'rating'),
      body.notes === undefined ? row.notes : blankToNull(body.notes),
    ],
  );
  res.json(mapLead(rows[0]));
}));

router.delete('/:id', wrap(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM leads WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Lead not found');
  res.status(204).end();
}));

router.post('/:id/convert', wrap(async (req, res) => {
  const body = req.body ?? {};
  const client = await pool.connect();
  try {
    await beginAuthenticatedTransaction(client, req.authContext);
    const found = await client.query('SELECT * FROM leads WHERE id = $1 FOR UPDATE', [req.params.id]);
    const lead = found.rows[0];
    if (!lead) throw new HttpError(404, 'Lead not found');
    if (lead.status === 'Converted') throw new HttpError(409, 'Lead is already converted');
    if (lead.status === 'Unqualified') throw new HttpError(409, 'Unqualified leads are not converted');

    let accountId = body.accountId || null;
    if (body.createAccount !== false && !accountId) {
      const accountName = blankToNull(body.accountName) || lead.organization || `${lead.first_name} ${lead.last_name}`;
      const accountType = requireEnum(body.accountType || 'Family', META.accountTypes, 'accountType');
      const created = await client.query(
        `INSERT INTO accounts (name, account_type, phone, status) VALUES ($1,$2,$3,'Active') RETURNING *`,
        [accountName, accountType, lead.phone],
      );
      accountId = created.rows[0].id;
    }
    if (!accountId) throw new HttpError(400, 'accountId is required when createAccount is false');
    const account = await client.query('SELECT * FROM accounts WHERE id = $1', [accountId]);
    if (!account.rows[0]) throw new HttpError(400, 'accountId does not match an account');

    const primary = await client.query('SELECT 1 FROM contacts WHERE account_id = $1 AND is_primary LIMIT 1', [accountId]);
    const contactInsert = await client.query(
      `INSERT INTO contacts (account_id, first_name, last_name, email, phone, role, is_primary)
       VALUES ($1,$2,$3,$4,$5,'Student',$6) RETURNING *`,
      [accountId, lead.first_name, lead.last_name, lead.email, lead.phone, primary.rowCount === 0],
    );
    const contact = contactInsert.rows[0];

    const stage = requireEnum(body.stage || 'Inquiry', META.stages.filter((s) => s !== 'Lost'), 'stage');
    const program = blankToNull(body.programName) || lead.program_interest;
    const name = blankToNull(body.opportunityName) || `${lead.first_name} ${lead.last_name} — ${program || 'Enrollment'}`;
    const amount = body.amount === undefined || body.amount === '' ? 0 : Number(body.amount);
    if (!Number.isFinite(amount) || amount < 0) throw new HttpError(400, 'amount must be zero or greater');
    const closeDate = blankToNull(body.closeDate);
    const opportunityInsert = await client.query(
      `INSERT INTO opportunities
        (account_id, primary_contact_id, name, stage, program_name, amount, probability, close_date, lead_source, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [accountId, contact.id, name, stage, program, amount, STAGE_PROBABILITY[stage], closeDate, lead.lead_source, lead.notes],
    );

    const updated = await client.query(
      `UPDATE leads SET status = 'Converted', converted_account_id = $2, converted_contact_id = $3,
        converted_opportunity_id = $4, converted_at = now() WHERE id = $1 RETURNING *`,
      [lead.id, accountId, contact.id, opportunityInsert.rows[0].id],
    );
    const savedAccount = account.rows[0];
    const payload = {
      lead: mapLead(updated.rows[0]),
      account: mapAccount(savedAccount),
      contact: mapContact({ ...contact, account_name: savedAccount.name }),
      opportunity: mapOpportunity({
        ...opportunityInsert.rows[0],
        account_name: savedAccount.name,
        primary_contact_name: `${contact.first_name} ${contact.last_name}`,
      }),
    };
    await client.query('COMMIT');
    res.status(201).json(payload);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

export default router;
