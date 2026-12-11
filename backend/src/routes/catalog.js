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

router.get('/course-catalog', wrap(async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.q) {
    params.push(`%${String(req.query.q)}%`);
    where.push(`(title ILIKE $${params.length} OR slug ILIKE $${params.length} OR COALESCE(category_slug, '') ILIKE $${params.length})`);
  }
  const { rows } = await pool.query(
    `SELECT * FROM course_catalog ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY sort_order, title`,
    params,
  );
  res.json(rows.map((row) => ({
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
    published: row.published,
    lessonCount: row.lesson_count,
    moduleCount: row.module_count,
    updatedAt: row.updated_at,
  })));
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

function mapModule(row, files) {
  return {
    id: row.id,
    courseId: row.course_id,
    weekNumber: row.week_number,
    title: row.title,
    details: row.details,
    files,
  };
}

function mapModuleFile(row) {
  return {
    id: row.id,
    fileName: row.file_name,
    contentType: row.content_type,
    lakeUri: row.lake_uri,
    mediaId: row.media_id,
    imageUrl: row.media_id ? `/api/portal/media/${row.media_id}` : null,
  };
}

async function modulesForCourse(courseId) {
  const modules = await pool.query(
    'SELECT * FROM course_modules WHERE course_id = $1 ORDER BY week_number',
    [courseId],
  );
  if (!modules.rows.length) return [];
  const files = await pool.query(
    `SELECT * FROM course_module_files WHERE module_id = ANY($1::uuid[]) ORDER BY created_at`,
    [modules.rows.map((row) => row.id)],
  );
  const byModule = new Map();
  for (const file of files.rows) {
    const list = byModule.get(file.module_id) || [];
    list.push(mapModuleFile(file));
    byModule.set(file.module_id, list);
  }
  return modules.rows.map((row) => mapModule(row, byModule.get(row.id) || []));
}

router.get('/courses/:id/modules', wrap(async (req, res) => {
  await courseOr404(req.params.id);
  res.json(await modulesForCourse(req.params.id));
}));

router.post('/courses/:id/modules', wrap(async (req, res) => {
  await courseOr404(req.params.id);
  const weekNumber = optionalInt(req.body?.weekNumber, 'weekNumber');
  if (!weekNumber) throw new HttpError(400, 'weekNumber is required');
  const inserted = await pool.query(
    `INSERT INTO course_modules (course_id, week_number, title, details)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [
      req.params.id,
      weekNumber,
      text(req.body?.title, 'title', 200),
      text(req.body?.details, 'details', 8000),
    ],
  );
  const modules = await modulesForCourse(req.params.id);
  res.status(201).json(modules.find((module) => module.id === inserted.rows[0].id));
}));

router.patch('/modules/:id', wrap(async (req, res) => {
  const current = await pool.query('SELECT * FROM course_modules WHERE id = $1', [req.params.id]);
  if (!current.rows[0]) throw new HttpError(404, 'Course module not found');
  const row = current.rows[0];
  const body = req.body ?? {};
  await pool.query(
    `UPDATE course_modules SET week_number = $2, title = $3, details = $4 WHERE id = $1`,
    [
      req.params.id,
      body.weekNumber === undefined ? row.week_number : optionalInt(body.weekNumber, 'weekNumber'),
      text(body.title === undefined ? row.title : body.title, 'title', 200),
      text(body.details === undefined ? row.details : body.details, 'details', 8000),
    ],
  );
  const modules = await modulesForCourse(row.course_id);
  res.json(modules.find((module) => module.id === row.id));
}));

router.post('/modules/:id/files', wrap(async (req, res) => {
  const current = await pool.query('SELECT id FROM course_modules WHERE id = $1', [req.params.id]);
  if (!current.rows[0]) throw new HttpError(404, 'Course module not found');
  const fileName = text(req.body?.fileName, 'fileName', 240);
  const lakeUri = blankToNull(req.body?.lakeUri);
  const mediaId = blankToNull(req.body?.mediaId);
  if (!lakeUri && !mediaId) throw new HttpError(400, 'lakeUri or mediaId is required');
  if (lakeUri && !String(lakeUri).startsWith('lake://')) throw new HttpError(400, 'lakeUri must start with lake://');
  const inserted = await pool.query(
    `INSERT INTO course_module_files (module_id, file_name, content_type, lake_uri, media_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [req.params.id, fileName, blankToNull(req.body?.contentType), lakeUri, mediaId],
  );
  res.status(201).json(mapModuleFile(inserted.rows[0]));
}));

router.delete('/module-files/:id', wrap(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM course_module_files WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Module file not found');
  res.status(204).end();
}));

export default router;
