import { Router } from 'express';
import { pool } from '../db.js';
import { blankToNull, HttpError, wrap } from '../lib/http.js';
import { decodeImagePayload } from '../lib/media.js';

const router = Router();

function text(value, label, max, required = true) {
  const cleaned = blankToNull(value);
  if (!cleaned && required) throw new HttpError(400, `${label} is required`);
  if (cleaned && String(cleaned).length > max) throw new HttpError(400, `${label} is too long`);
  return cleaned;
}

function money(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 10000000) throw new HttpError(400, 'priceInr is invalid');
  return Math.round(amount * 100) / 100;
}

function optionalInt(value, label) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 1000) throw new HttpError(400, `${label} is invalid`);
  return number;
}

function slugify(value) {
  const slug = String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  if (!slug) throw new HttpError(400, 'slug is invalid');
  return slug;
}

async function courseOr404(id) {
  const { rows } = await pool.query('SELECT id FROM courses WHERE id = $1', [id]);
  if (!rows[0]) throw new HttpError(404, 'Course not found');
}

router.get('/', wrap(async (_req, res) => {
  const [courses, lessons, blocks] = await Promise.all([
    pool.query('SELECT * FROM courses ORDER BY sort_order, title'),
    pool.query('SELECT * FROM course_lessons ORDER BY sort_order'),
    pool.query('SELECT id, section, sort_order, title, subtitle, body, media_id, link_slug, extra FROM portal_blocks ORDER BY section, sort_order'),
  ]);
  const byCourse = new Map();
  for (const lesson of lessons.rows) {
    const list = byCourse.get(lesson.course_id) || [];
    list.push({
      id: lesson.id,
      sortOrder: lesson.sort_order,
      title: lesson.title,
      body: lesson.body,
      mediaId: lesson.media_id,
    });
    byCourse.set(lesson.course_id, list);
  }
  res.json({
    courses: courses.rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      summary: row.summary,
      priceInr: Number(row.price_inr),
      rating: Number(row.rating),
      durationWeeks: row.duration_weeks,
      learnerLabel: row.learner_label,
      studyHours: row.study_hours,
      categorySlug: row.category_slug,
      popular: row.popular,
      sortOrder: row.sort_order,
      artworkMediaId: row.artwork_media_id,
      artworkStyle: row.artwork_style,
      published: row.published,
      lessons: byCourse.get(row.id) || [],
    })),
    blocks: blocks.rows.map((row) => ({
      id: row.id,
      section: row.section,
      sortOrder: row.sort_order,
      title: row.title,
      subtitle: row.subtitle,
      body: row.body,
      mediaId: row.media_id,
      linkSlug: row.link_slug,
      extra: row.extra || {},
    })),
  });
}));

router.post('/media', wrap(async (req, res) => {
  const image = decodeImagePayload(req.body ?? {});
  const { rows } = await pool.query(
    `INSERT INTO portal_media (file_name, content_type, bytes) VALUES ($1, $2, $3) RETURNING id`,
    [image.fileName, image.contentType, image.bytes],
  );
  res.status(201).json({ id: rows[0].id, url: `/api/portal/media/${rows[0].id}` });
}));

router.post('/courses', wrap(async (req, res) => {
  const body = req.body ?? {};
  const title = text(body.title, 'title', 160);
  const slug = slugify(body.slug || title);
  const { rows } = await pool.query(
    `INSERT INTO courses (slug, title, summary, price_inr, category_slug, popular, published, artwork_style)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'cover')
     RETURNING id`,
    [
      slug,
      title,
      text(body.summary, 'summary', 600),
      money(body.priceInr ?? 0),
      text(body.categorySlug, 'categorySlug', 40, false),
      Boolean(body.popular),
      body.published !== false,
    ],
  );
  res.status(201).json({ id: rows[0].id });
}));

router.patch('/courses/:id', wrap(async (req, res) => {
  await courseOr404(req.params.id);
  const body = req.body ?? {};
  const current = await pool.query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
  const row = current.rows[0];
  const artworkStyle = body.artworkStyle === undefined ? row.artwork_style : body.artworkStyle;
  if (!['cover', 'python'].includes(artworkStyle)) throw new HttpError(400, 'artworkStyle is invalid');
  await pool.query(
    `UPDATE courses SET slug=$2, title=$3, summary=$4, price_inr=$5, rating=$6, duration_weeks=$7,
      learner_label=$8, study_hours=$9, category_slug=$10, popular=$11, sort_order=$12,
      artwork_media_id=$13, artwork_style=$14, published=$15
     WHERE id=$1`,
    [
      req.params.id,
      slugify(body.slug === undefined ? row.slug : body.slug),
      text(body.title === undefined ? row.title : body.title, 'title', 160),
      text(body.summary === undefined ? row.summary : body.summary, 'summary', 600),
      money(body.priceInr === undefined ? row.price_inr : body.priceInr),
      body.rating === undefined ? row.rating : Math.min(5, Math.max(0, Number(body.rating) || 0)),
      optionalInt(body.durationWeeks === undefined ? row.duration_weeks : body.durationWeeks, 'durationWeeks'),
      text(body.learnerLabel === undefined ? row.learner_label : body.learnerLabel, 'learnerLabel', 40, false),
      optionalInt(body.studyHours === undefined ? row.study_hours : body.studyHours, 'studyHours'),
      text(body.categorySlug === undefined ? row.category_slug : body.categorySlug, 'categorySlug', 40, false),
      body.popular === undefined ? row.popular : Boolean(body.popular),
      body.sortOrder === undefined ? row.sort_order : optionalInt(body.sortOrder, 'sortOrder') || 0,
      body.artworkMediaId === undefined ? row.artwork_media_id : blankToNull(body.artworkMediaId),
      artworkStyle,
      body.published === undefined ? row.published : Boolean(body.published),
    ],
  );
  res.json({ ok: true });
}));

router.post('/courses/:id/lessons', wrap(async (req, res) => {
  await courseOr404(req.params.id);
  const title = text(req.body?.title, 'title', 200);
  const body = text(req.body?.body, 'body', 8000);
  const next = await pool.query(
    'SELECT COALESCE(MAX(sort_order), 0)::int AS n FROM course_lessons WHERE course_id = $1',
    [req.params.id],
  );
  const { rows } = await pool.query(
    `INSERT INTO course_lessons (course_id, sort_order, title, body) VALUES ($1, $2, $3, $4) RETURNING id`,
    [req.params.id, next.rows[0].n + 1, title, body],
  );
  res.status(201).json({ id: rows[0].id });
}));

router.patch('/lessons/:id', wrap(async (req, res) => {
  const current = await pool.query('SELECT * FROM course_lessons WHERE id = $1', [req.params.id]);
  if (!current.rows[0]) throw new HttpError(404, 'Lesson not found');
  const row = current.rows[0];
  await pool.query(
    `UPDATE course_lessons SET title=$2, body=$3, media_id=$4 WHERE id=$1`,
    [
      req.params.id,
      text(req.body?.title === undefined ? row.title : req.body.title, 'title', 200),
      text(req.body?.body === undefined ? row.body : req.body.body, 'body', 8000),
      req.body?.mediaId === undefined ? row.media_id : blankToNull(req.body.mediaId),
    ],
  );
  res.json({ ok: true });
}));

router.delete('/lessons/:id', wrap(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM course_lessons WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Lesson not found');
  res.status(204).end();
}));

router.patch('/blocks/:id', wrap(async (req, res) => {
  const current = await pool.query('SELECT * FROM portal_blocks WHERE id = $1', [req.params.id]);
  if (!current.rows[0]) throw new HttpError(404, 'Content block not found');
  const row = current.rows[0];
  const body = req.body ?? {};
  await pool.query(
    `UPDATE portal_blocks SET title=$2, subtitle=$3, body=$4, media_id=$5, link_slug=$6 WHERE id=$1`,
    [
      req.params.id,
      text(body.title === undefined ? row.title : body.title, 'title', 240, false),
      text(body.subtitle === undefined ? row.subtitle : body.subtitle, 'subtitle', 240, false),
      text(body.body === undefined ? row.body : body.body, 'body', 8000, false),
      body.mediaId === undefined ? row.media_id : blankToNull(body.mediaId),
      text(body.linkSlug === undefined ? row.link_slug : body.linkSlug, 'linkSlug', 80, false),
    ],
  );
  res.json({ ok: true });
}));

export default router;
