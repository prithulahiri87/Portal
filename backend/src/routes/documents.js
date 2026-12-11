import { Router } from 'express';
import { pool } from '../db.js';
import { blankToNull, HttpError, requireEnum, wrap } from '../lib/http.js';
import { mapDocument } from '../lib/map.js';
import { META } from '../lib/meta.js';

const router = Router();

router.get('/', wrap(async (req, res) => {
  const relatedType = req.query.relatedType;
  const relatedId = req.query.relatedId;
  if (!relatedType || !relatedId) throw new HttpError(400, 'relatedType and relatedId are required');
  requireEnum(relatedType, META.documentTypes, 'relatedType');
  const { rows } = await pool.query(
    'SELECT * FROM documents WHERE related_type = $1 AND related_id = $2 ORDER BY created_at DESC',
    [relatedType, relatedId],
  );
  res.json(rows.map(mapDocument));
}));

router.post('/', wrap(async (req, res) => {
  const body = req.body ?? {};
  const fileName = blankToNull(body.fileName);
  const lakeUri = blankToNull(body.lakeUri);
  if (!fileName || !lakeUri) throw new HttpError(400, 'fileName and lakeUri are required');
  if (!body.relatedId) throw new HttpError(400, 'relatedId is required');
  const relatedType = requireEnum(body.relatedType, META.documentTypes, 'relatedType');
  const classification = requireEnum(body.classification, META.classifications, 'classification');
  if (!String(lakeUri).startsWith('lake://')) throw new HttpError(400, 'lakeUri must start with lake://');
  const { rows } = await pool.query(
    `INSERT INTO documents (related_type, related_id, file_name, content_type, lake_uri, classification)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [relatedType, body.relatedId, fileName, blankToNull(body.contentType), lakeUri, classification],
  );
  res.status(201).json(mapDocument(rows[0]));
}));

router.delete('/:id', wrap(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM documents WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Document not found');
  res.status(204).end();
}));

export default router;
