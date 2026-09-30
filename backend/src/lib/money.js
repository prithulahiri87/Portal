import { HttpError } from './http.js';

export function lineTotal(quantity, unitPrice, discountPercent = 0) {
  const qty = Number(quantity);
  const price = Number(unitPrice);
  const discount = Number(discountPercent ?? 0);
  if (!Number.isFinite(qty) || qty <= 0) throw new HttpError(400, 'Quantity must be greater than zero');
  if (!Number.isFinite(price)) throw new HttpError(400, 'Unit price must be a number');
  if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
    throw new HttpError(400, 'Discount percent must be between 0 and 100');
  }
  return Math.round(qty * price * (1 - discount / 100) * 100) / 100;
}

export function money(value, label = 'Amount') {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new HttpError(400, `${label} must be a number`);
  return Math.round(n * 100) / 100;
}

export async function recalculateQuote(client, quoteId) {
  const lines = await client.query('SELECT COALESCE(SUM(line_total), 0) AS subtotal FROM quote_line_items WHERE quote_id = $1', [quoteId]);
  const header = await client.query('SELECT discount_amount, tax_amount FROM quotes WHERE id = $1', [quoteId]);
  if (!header.rows[0]) throw new HttpError(404, 'Quote not found');
  const subtotal = Math.round(Number(lines.rows[0].subtotal) * 100) / 100;
  const discount = Number(header.rows[0].discount_amount);
  const tax = Number(header.rows[0].tax_amount);
  const total = Math.round((subtotal - discount + tax) * 100) / 100;
  if (total < 0) throw new HttpError(400, 'Quote total cannot be negative. Reduce the scholarship or discount.');
  await client.query('UPDATE quotes SET subtotal = $2, total = $3 WHERE id = $1', [quoteId, subtotal, total]);
  return { subtotal, discount, tax, total };
}
