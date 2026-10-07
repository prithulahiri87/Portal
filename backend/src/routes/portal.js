import { createHash, randomBytes } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { blankToNull, HttpError, wrap } from '../lib/http.js';
import { mapStudent } from '../lib/map.js';
import { hashPassword, verifyPassword } from '../lib/passwords.js';

const router = Router();
const COOKIE = 'portal_session';
const SESSION_SECONDS = 60 * 60 * 8;
const attempts = new Map();
let timingHash;

function timingPad() {
  if (!timingHash) timingHash = hashPassword(randomBytes(24).toString('base64url'));
  return timingHash;
}

function mediaUrl(id) {
  return id ? `/api/portal/media/${id}` : null;
}

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key !== name) continue;
    try {
      return decodeURIComponent(rest.join('='));
    } catch {
      return null;
    }
  }
  return null;
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_SECONDS}${secure}`);
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

function limitAttempts(req) {
  const key = req.ip || 'local';
  const now = Date.now();
  const recent = (attempts.get(key) || []).filter((time) => now - time < 15 * 60 * 1000);
  if (recent.length >= 10) throw new HttpError(429, 'Too many attempts. Try again later.');
  recent.push(now);
  attempts.set(key, recent);
}

function requireText(value, label, max) {
  const text = blankToNull(value);
  if (!text || text.length > max) throw new HttpError(400, `${label} is required`);
  return text;
}

function requireEmail(value) {
  const email = requireText(value, 'email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'email is invalid');
  return email;
}

function requirePassword(value) {
  const password = String(value || '');
  if (password.length < 8 || password.length > 128) throw new HttpError(400, 'password must be 8 to 128 characters');
  return password;
}

async function sessionStudent(req) {
  const token = readCookie(req, COOKIE);
  if (!token || token.length < 32) return null;
  const { rows } = await pool.query(
    `SELECT s.*, a.name AS account_name
     FROM portal_sessions ps
     JOIN students s ON s.id = ps.student_id
     JOIN accounts a ON a.id = s.account_id
     WHERE ps.token_hash = $1 AND ps.expires_at > now()`,
    [tokenHash(token)],
  );
  return rows[0] ? mapStudent(rows[0]) : null;
}

async function createSession(studentId) {
  const token = randomBytes(32).toString('base64url');
  await pool.query(
    `INSERT INTO portal_sessions (student_id, token_hash, expires_at)
     VALUES ($1, $2, now() + interval '8 hours')`,
    [studentId, tokenHash(token)],
  );
  return token;
}

function mapCourse(row, lessons = undefined) {
  return {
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
    artworkUrl: mediaUrl(row.artwork_media_id),
    artworkStyle: row.artwork_style,
    lessons,
  };
}

function mapBlock(row) {
  return {
    id: row.id,
    section: row.section,
    title: row.title,
    subtitle: row.subtitle,
    body: row.body,
    imageUrl: mediaUrl(row.media_id),
    linkSlug: row.link_slug,
    extra: row.extra || {},
  };
}

async function loadCourseBySlug(slug) {
  const { rows } = await pool.query(
    `SELECT * FROM courses WHERE slug = $1 AND published = true`,
    [slug],
  );
  return rows[0] || null;
}

router.get('/media/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT content_type, bytes FROM portal_media WHERE id = $1',
    [req.params.id],
  );
  if (!rows[0]) throw new HttpError(404, 'Image not found');
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  res.set('Cache-Control', 'public, max-age=3600');
  res.type(rows[0].content_type);
  res.send(rows[0].bytes);
}));

router.get('/home', wrap(async (_req, res) => {
  const [blocks, courses] = await Promise.all([
    pool.query('SELECT * FROM portal_blocks ORDER BY section, sort_order, title'),
    pool.query(`SELECT * FROM courses WHERE published = true AND popular = true ORDER BY sort_order, title`),
  ]);
  const grouped = {};
  for (const block of blocks.rows.map(mapBlock)) {
    if (!grouped[block.section]) grouped[block.section] = [];
    grouped[block.section].push(block);
  }
  res.set('Cache-Control', 'no-store');
  res.json({
    brand: grouped.brand?.[0] || null,
    hero: grouped.hero?.[0] || null,
    search: grouped.search?.[0] || null,
    about: grouped.about?.[0] || null,
    vision: grouped.vision?.[0] || null,
    featuresHeading: grouped.features_heading?.[0] || null,
    features: grouped.feature || [],
    storiesHeading: grouped.stories_heading?.[0] || null,
    stories: grouped.story || [],
    faqs: grouped.faq || [],
    categories: grouped.category || [],
    footer: grouped.footer?.[0] || null,
    footerLinks: grouped.footer_link || [],
    footerSocial: grouped.footer_social || [],
    popularCourses: courses.rows.map((row) => mapCourse(row)),
  });
}));

router.get('/courses', wrap(async (req, res) => {
  const params = [];
  const where = ['published = true'];
  const q = blankToNull(req.query.q);
  if (q) {
    if (q.length > 80) throw new HttpError(400, 'search is too long');
    params.push(`%${q}%`);
    where.push(`(title ILIKE $${params.length} OR summary ILIKE $${params.length} OR COALESCE(category_slug, '') ILIKE $${params.length})`);
  }
  const category = blankToNull(req.query.category);
  if (category) {
    if (!/^[a-z0-9-]{1,40}$/.test(category)) throw new HttpError(400, 'category is invalid');
    params.push(category);
    where.push(`category_slug = $${params.length}`);
  }
  const { rows } = await pool.query(
    `SELECT * FROM courses WHERE ${where.join(' AND ')} ORDER BY sort_order, title`,
    params,
  );
  res.set('Cache-Control', 'no-store');
  res.json(rows.map((row) => mapCourse(row)));
}));

router.get('/courses/:slug', wrap(async (req, res) => {
  const course = await loadCourseBySlug(req.params.slug);
  if (!course) throw new HttpError(404, 'Course not found');
  const lessons = await pool.query(
    `SELECT id, sort_order, title, body, media_id FROM course_lessons WHERE course_id = $1 ORDER BY sort_order`,
    [course.id],
  );
  const modules = await pool.query(
    `SELECT m.id, m.week_number, m.title, m.details,
            COALESCE(
              json_agg(
                json_build_object(
                  'id', f.id,
                  'fileName', f.file_name,
                  'contentType', f.content_type,
                  'imageUrl', CASE WHEN f.media_id IS NULL THEN NULL ELSE '/api/portal/media/' || f.media_id END
                )
                ORDER BY f.created_at
              ) FILTER (WHERE f.id IS NOT NULL),
              '[]'::json
            ) AS files
     FROM course_modules m
     LEFT JOIN course_module_files f ON f.module_id = m.id
     WHERE m.course_id = $1
     GROUP BY m.id
     ORDER BY m.week_number`,
    [course.id],
  );
  const student = await sessionStudent(req);
  let enrolled = false;
  let weeksCompleted = 0;
  let assignedTeacher = null;
  let studentAssignments = [];
  if (student) {
    const enrollment = await pool.query(
      `SELECT e.id, e.weeks_completed, e.status, t.first_name, t.last_name, t.teacher_number
       FROM enrollments e
       LEFT JOIN teachers t ON t.id = e.teacher_id
       WHERE e.student_id = $1 AND e.course_id = $2 AND e.status IN ('Enrolled', 'Completed')`,
      [student.id, course.id],
    );
    enrolled = Boolean(enrollment.rows[0]);
    weeksCompleted = enrollment.rows[0]?.weeks_completed ?? 0;
    if (enrollment.rows[0]?.first_name) {
      assignedTeacher = {
        name: `${enrollment.rows[0].first_name} ${enrollment.rows[0].last_name}`,
        teacherNumber: enrollment.rows[0].teacher_number,
      };
    }
    if (enrolled) {
      const work = await pool.query(
        `SELECT sa.id, sa.status, a.title, a.kind, a.after_week,
                COALESCE(
                  json_agg(json_build_object('id', q.id, 'sortOrder', q.sort_order, 'question', q.question) ORDER BY q.sort_order)
                  FILTER (WHERE q.id IS NOT NULL),
                  '[]'::json
                ) AS questions,
                COALESCE((
                  SELECT json_agg(json_build_object('sortOrder', ans.sort_order, 'question', ans.question, 'answer', ans.answer) ORDER BY ans.sort_order)
                  FROM student_assignment_answers AS ans
                  WHERE ans.student_assignment_id = sa.id
                ), '[]'::json) AS answers
         FROM student_assignments AS sa
         JOIN assignments AS a ON a.id = sa.assignment_id
         LEFT JOIN assignment_questions AS q ON q.assignment_id = a.id
         WHERE sa.student_id = $1 AND sa.course_id = $2
         GROUP BY sa.id, a.title, a.kind, a.after_week
         ORDER BY a.after_week, a.kind`,
        [student.id, course.id],
      );
      studentAssignments = work.rows.map((row) => ({
        id: row.id,
        status: row.status,
        title: row.title,
        kind: row.kind,
        afterWeek: row.after_week,
        questions: row.questions,
        answers: row.answers,
      }));
    }
  }
  res.set('Cache-Control', 'no-store');
  res.json({
    ...mapCourse(course, lessons.rows.map((lesson) => ({
      id: lesson.id,
      sortOrder: lesson.sort_order,
      title: lesson.title,
      body: lesson.body,
      imageUrl: mediaUrl(lesson.media_id),
    }))),
    enrolled,
    weeksCompleted,
    teacher: assignedTeacher,
    assignments: studentAssignments,
    modules: modules.rows.map((row) => ({
      id: row.id,
      weekNumber: row.week_number,
      title: row.title,
      details: row.details,
      files: row.files,
    })),
  });
}));

router.get('/me', wrap(async (req, res) => {
  const student = await sessionStudent(req);
  res.set('Cache-Control', 'no-store');
  if (!student) return res.json({ student: null });
  const { rows } = await pool.query(
    `SELECT c.slug, c.title FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     WHERE e.student_id = $1 AND e.status = 'Enrolled'
     ORDER BY e.created_at DESC`,
    [student.id],
  );
  res.json({ student, enrollments: rows });
}));

router.post('/register', wrap(async (req, res) => {
  limitAttempts(req);
  const body = req.body ?? {};
  const firstName = requireText(body.firstName, 'firstName', 80);
  const lastName = requireText(body.lastName, 'lastName', 80);
  const email = requireEmail(body.email);
  const password = requirePassword(body.password);
  const phone = blankToNull(body.phone);
  if (phone && String(phone).length > 40) throw new HttpError(400, 'phone is too long');
  const courseSlug = blankToNull(body.courseSlug);
  const passwordHash = await hashPassword(password);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const taken = await client.query(
      `SELECT id FROM students WHERE lower(email) = $1 AND password_hash IS NOT NULL`,
      [email],
    );
    if (taken.rows[0]) throw new HttpError(409, 'An account with this email already exists');

    let course = null;
    if (courseSlug) {
      const found = await client.query(
        `SELECT id, title FROM courses WHERE slug = $1 AND published = true`,
        [courseSlug],
      );
      course = found.rows[0] || null;
    }

    const account = await client.query(
      `INSERT INTO accounts (name, account_type, status) VALUES ($1, 'Family', 'Active') RETURNING id`,
      [`${firstName} ${lastName}`],
    );
    await client.query(
      `INSERT INTO contacts (account_id, first_name, last_name, email, phone, role, is_primary)
       VALUES ($1, $2, $3, $4, $5, 'Student', true)`,
      [account.rows[0].id, firstName, lastName, email, phone],
    );

    let studentId = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const studentNumber = `MTA-${randomBytes(4).toString('hex').toUpperCase()}`;
      try {
        const inserted = await client.query(
          `INSERT INTO students
            (account_id, first_name, last_name, email, phone, program_name, enrollment_status, student_number, password_hash)
           VALUES ($1,$2,$3,$4,$5,$6,'Applicant',$7,$8)
           RETURNING id`,
          [account.rows[0].id, firstName, lastName, email, phone, course?.title || null, studentNumber, passwordHash],
        );
        studentId = inserted.rows[0].id;
        break;
      } catch (error) {
        if (error.code !== '23505') throw error;
        if (error.constraint === 'students_portal_email_idx') {
          throw new HttpError(409, 'An account with this email already exists');
        }
      }
    }
    if (!studentId) throw new HttpError(500, 'Could not assign a student number');
    if (course) {
      const enrolled = await client.query(
        `INSERT INTO enrollments (student_id, course_id, teacher_id)
         VALUES ($1, $2, teacher_for_course($2))
         RETURNING id`,
        [studentId, course.id],
      );
      await client.query('SELECT issue_student_assignments($1)', [enrolled.rows[0].id]);
    }
    const token = randomBytes(32).toString('base64url');
    await client.query(
      `INSERT INTO portal_sessions (student_id, token_hash, expires_at)
       VALUES ($1, $2, now() + interval '8 hours')`,
      [studentId, tokenHash(token)],
    );
    await client.query('COMMIT');
    setSessionCookie(res, token);
    const { rows } = await pool.query(
      `SELECT s.*, a.name AS account_name FROM students s JOIN accounts a ON a.id = s.account_id WHERE s.id = $1`,
      [studentId],
    );
    res.set('Cache-Control', 'no-store');
    res.status(201).json({ student: mapStudent(rows[0]) });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}));

router.post('/login', wrap(async (req, res) => {
  limitAttempts(req);
  const email = requireEmail(req.body?.email);
  const password = requirePassword(req.body?.password);
  const { rows } = await pool.query(
    `SELECT s.*, a.name AS account_name
     FROM students s
     JOIN accounts a ON a.id = s.account_id
     WHERE lower(s.email) = $1 AND s.password_hash IS NOT NULL
     ORDER BY s.created_at DESC
     LIMIT 1`,
    [email],
  );
  const row = rows[0];
  const valid = await verifyPassword(password, row?.password_hash || await timingPad());
  if (!row || !valid) throw new HttpError(401, 'Invalid email or password');
  await pool.query('DELETE FROM portal_sessions WHERE expires_at < now()');
  const token = await createSession(row.id);
  setSessionCookie(res, token);
  res.set('Cache-Control', 'no-store');
  res.json({ student: mapStudent(row) });
}));

router.post('/logout', wrap(async (req, res) => {
  const token = readCookie(req, COOKIE);
  if (token) await pool.query('DELETE FROM portal_sessions WHERE token_hash = $1', [tokenHash(token)]);
  clearSessionCookie(res);
  res.status(204).end();
}));

router.post('/enroll', wrap(async (req, res) => {
  const student = await sessionStudent(req);
  if (!student) throw new HttpError(401, 'Log in to enroll');
  const courseSlug = requireText(req.body?.courseSlug, 'courseSlug', 80);
  const course = await loadCourseBySlug(courseSlug);
  if (!course) throw new HttpError(404, 'Course not found');
  const enrolled = await pool.query(
    `INSERT INTO enrollments (student_id, course_id, teacher_id)
     VALUES ($1, $2, teacher_for_course($2))
     ON CONFLICT (student_id, course_id) DO UPDATE
       SET status = CASE WHEN enrollments.status = 'Completed' THEN enrollments.status ELSE 'Enrolled' END,
           teacher_id = COALESCE(enrollments.teacher_id, EXCLUDED.teacher_id)
     RETURNING id`,
    [student.id, course.id],
  );
  await pool.query('SELECT issue_student_assignments($1)', [enrolled.rows[0].id]);
  await pool.query(
    `UPDATE students SET program_name = COALESCE(program_name, $2) WHERE id = $1`,
    [student.id, course.title],
  );
  res.set('Cache-Control', 'no-store');
  res.status(201).json({ enrolled: true, courseSlug: course.slug });
}));

router.post('/assignments/:id/submit', wrap(async (req, res) => {
  const student = await sessionStudent(req);
  if (!student) throw new HttpError(401, 'Log in to submit an assignment');
  const current = await pool.query(
    `SELECT sa.id, sa.status, sa.assignment_id
     FROM student_assignments sa
     WHERE sa.id = $1 AND sa.student_id = $2`,
    [req.params.id, student.id],
  );
  if (!current.rows[0]) throw new HttpError(404, 'Assignment not found');
  if (current.rows[0].status === 'Submitted') throw new HttpError(409, 'This assignment is already submitted');
  const questions = await pool.query(
    'SELECT id, sort_order, question FROM assignment_questions WHERE assignment_id = $1 ORDER BY sort_order',
    [current.rows[0].assignment_id],
  );
  const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
  const byQuestion = new Map(answers.map((item) => [item.questionId, blankToNull(item.answer)]));
  if (questions.rows.some((question) => !byQuestion.get(question.id))) {
    throw new HttpError(400, 'Answer every question before submitting');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const question of questions.rows) {
      await client.query(
        `INSERT INTO student_assignment_answers
          (student_assignment_id, question_id, sort_order, question, answer)
         VALUES ($1, $2, $3, $4, $5)`,
        [current.rows[0].id, question.id, question.sort_order, question.question, byQuestion.get(question.id)],
      );
    }
    await client.query(
      `UPDATE student_assignments SET status = 'Submitted', submitted_at = now() WHERE id = $1`,
      [current.rows[0].id],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  res.status(201).json({ submitted: true });
}));

export default router;
