import { Router } from 'express';
import { beginAuthenticatedTransaction, pool } from '../db.js';
import { blankToNull, HttpError, requireEnum, wrap } from '../lib/http.js';
import { mapLine, mapQuote } from '../lib/map.js';
import { META } from '../lib/meta.js';
import { lineTotal, money, recalculateQuote } from '../lib/money.js';

const router = Router();

const SELECT = `
  SELECT q.*, o.name AS opportunity_name
  FROM quotes q
  JOIN opportunities o ON o.id = q.opportunity_id
`;

async function withTx(context, fn) {
  const client = await pool.connect();
  try {
    await beginAuthenticatedTransaction(client, context);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function quoteById(id) {
  const { rows } = await pool.query(`${SELECT} WHERE q.id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Quote not found');
  const lines = await pool.query('SELECT * FROM quote_line_items WHERE quote_id = $1 ORDER BY line_number', [id]);
  return { ...mapQuote(rows[0]), lineItems: lines.rows.map(mapLine) };
}

async function insertLine(client, quoteId, body) {
  const productName = blankToNull(body.productName);
  if (!productName) throw new HttpError(400, 'productName is required');
  const total = lineTotal(body.quantity, body.unitPrice, body.discountPercent ?? 0);
  const next = await client.query('SELECT COALESCE(MAX(line_number), 0) + 1 AS n FROM quote_line_items WHERE quote_id = $1', [quoteId]);
  const lineNumber = body.lineNumber || next.rows[0].n;
  await client.query(
    `INSERT INTO quote_line_items
      (quote_id, line_number, product_name, description, quantity, unit_price, discount_percent, line_total)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [quoteId, lineNumber, productName, blankToNull(body.description), Number(body.quantity), Number(body.unitPrice), Number(body.discountPercent ?? 0), total],
  );
}

async function acceptEffects(client, quoteId) {
  const quote = await client.query('SELECT opportunity_id, total, status FROM quotes WHERE id = $1', [quoteId]);
  if (!quote.rows[0]) throw new HttpError(404, 'Quote not found');
  if (quote.rows[0].status !== 'Accepted') return;
  await client.query(
    `UPDATE opportunities SET
      amount = $2,
      stage = CASE WHEN stage IN ('Enrolled', 'Lost') THEN stage ELSE 'Commitment' END,
      probability = CASE WHEN stage IN ('Enrolled', 'Lost') THEN probability ELSE 80 END
     WHERE id = $1`,
    [quote.rows[0].opportunity_id, quote.rows[0].total],
  );
}

router.get('/', wrap(async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.opportunityId) {
    params.push(req.query.opportunityId);
    where.push(`q.opportunity_id = $${params.length}`);
  }
  if (req.query.status) {
    params.push(requireEnum(req.query.status, META.quoteStatuses, 'status'));
    where.push(`q.status = $${params.length}`);
  }
  const { rows } = await pool.query(
    `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY q.quote_number DESC`,
    params,
  );
  res.json(rows.map(mapQuote));
}));

router.get('/:id', wrap(async (req, res) => {
  res.json(await quoteById(req.params.id));
}));

router.post('/', wrap(async (req, res) => {
  const body = req.body ?? {};
  const name = blankToNull(body.name);
  if (!name) throw new HttpError(400, 'name is required');
  if (!body.opportunityId) throw new HttpError(400, 'opportunityId is required');
  const status = requireEnum(body.status || 'Draft', META.quoteStatuses, 'status');
  const discount = money(body.discountAmount ?? 0, 'discountAmount');
  const tax = money(body.taxAmount ?? 0, 'taxAmount');
  if (discount < 0 || tax < 0) throw new HttpError(400, 'discount and tax cannot be negative');

  const id = await withTx(req.authContext, async (client) => {
    const opp = await client.query('SELECT id FROM opportunities WHERE id = $1', [body.opportunityId]);
    if (!opp.rows[0]) throw new HttpError(400, 'opportunityId does not match an opportunity');
    const number = await client.query(`SELECT 'Q-' || nextval('quote_number_seq') AS quote_number`);
    const inserted = await client.query(
      `INSERT INTO quotes (opportunity_id, quote_number, name, status, expiration_date, discount_amount, tax_amount, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [body.opportunityId, number.rows[0].quote_number, name, status, blankToNull(body.expirationDate), discount, tax, blankToNull(body.notes)],
    );
    const quoteId = inserted.rows[0].id;
    for (const line of body.lineItems || []) await insertLine(client, quoteId, line);
    await recalculateQuote(client, quoteId);
    await acceptEffects(client, quoteId);
    return quoteId;
  });
  res.status(201).json(await quoteById(id));
}));

router.patch('/:id', wrap(async (req, res) => {
  const body = req.body ?? {};
  await withTx(req.authContext, async (client) => {
    const current = await client.query('SELECT * FROM quotes WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!current.rows[0]) throw new HttpError(404, 'Quote not found');
    const row = current.rows[0];
    const name = body.name === undefined ? row.name : blankToNull(body.name);
    if (!name) throw new HttpError(400, 'name is required');
    const status = body.status === undefined ? row.status : requireEnum(body.status, META.quoteStatuses, 'status');
    const discount = body.discountAmount === undefined ? Number(row.discount_amount) : money(body.discountAmount, 'discountAmount');
    const tax = body.taxAmount === undefined ? Number(row.tax_amount) : money(body.taxAmount, 'taxAmount');
    if (discount < 0 || tax < 0) throw new HttpError(400, 'discount and tax cannot be negative');
    await client.query(
      `UPDATE quotes SET name=$2, status=$3, expiration_date=$4, discount_amount=$5, tax_amount=$6, notes=$7 WHERE id=$1`,
      [
        req.params.id,
        name,
        status,
        body.expirationDate === undefined ? row.expiration_date : blankToNull(body.expirationDate),
        discount,
        tax,
        body.notes === undefined ? row.notes : blankToNull(body.notes),
      ],
    );
    await recalculateQuote(client, req.params.id);
    await acceptEffects(client, req.params.id);
  });
  res.json(await quoteById(req.params.id));
}));

router.delete('/:id', wrap(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM quotes WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Quote not found');
  res.status(204).end();
}));

router.post('/:id/line-items', wrap(async (req, res) => {
  await withTx(req.authContext, async (client) => {
    const quote = await client.query('SELECT id FROM quotes WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!quote.rows[0]) throw new HttpError(404, 'Quote not found');
    await insertLine(client, req.params.id, req.body ?? {});
    await recalculateQuote(client, req.params.id);
  });
  res.status(201).json(await quoteById(req.params.id));
}));

router.patch('/:id/line-items/:lineId', wrap(async (req, res) => {
  const body = req.body ?? {};
  await withTx(req.authContext, async (client) => {
    const current = await client.query('SELECT * FROM quote_line_items WHERE id = $1 AND quote_id = $2 FOR UPDATE', [req.params.lineId, req.params.id]);
    if (!current.rows[0]) throw new HttpError(404, 'Line item not found');
    const row = current.rows[0];
    const productName = body.productName === undefined ? row.product_name : blankToNull(body.productName);
    if (!productName) throw new HttpError(400, 'productName is required');
    const quantity = body.quantity === undefined ? row.quantity : body.quantity;
    const unitPrice = body.unitPrice === undefined ? row.unit_price : body.unitPrice;
    const discountPercent = body.discountPercent === undefined ? row.discount_percent : body.discountPercent;
    const total = lineTotal(quantity, unitPrice, discountPercent);
    await client.query(
      `UPDATE quote_line_items SET product_name=$3, description=$4, quantity=$5, unit_price=$6, discount_percent=$7, line_total=$8
       WHERE id=$1 AND quote_id=$2`,
      [
        req.params.lineId,
        req.params.id,
        productName,
        body.description === undefined ? row.description : blankToNull(body.description),
        Number(quantity),
        Number(unitPrice),
        Number(discountPercent),
        total,
      ],
    );
    await recalculateQuote(client, req.params.id);
  });
  res.json(await quoteById(req.params.id));
}));

router.delete('/:id/line-items/:lineId', wrap(async (req, res) => {
  await withTx(req.authContext, async (client) => {
    const { rowCount } = await client.query('DELETE FROM quote_line_items WHERE id = $1 AND quote_id = $2', [req.params.lineId, req.params.id]);
    if (!rowCount) throw new HttpError(404, 'Line item not found');
    await recalculateQuote(client, req.params.id);
  });
  res.json(await quoteById(req.params.id));
}));

export default router;
