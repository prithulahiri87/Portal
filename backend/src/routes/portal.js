import { createHash, randomBytes } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { blankToNull, HttpError, wrap } from '../lib/http.js';
import { mapStudent, studentColumns } from '../lib/map.js';
import { readPhoto } from '../lib/photo.js';
import { credentialRequest } from '../auth/credential-client.js';
import { signPortalSession } from '../auth/database-signature.js';
import { requestChataiChat } from '../auth/portal-chat-bridge.js';
import { logFailure } from '../lib/safe-errors.js';

const router = Router();
const COOKIE = 'portal_session';
const SESSION_SECONDS = 60 * 60 * 8;
const attempts = new Map();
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
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`);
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
    'SELECT portal_auth.lookup_session_student($1) AS student',
    [tokenHash(token)],
  );
  return rows[0]?.student ? mapStudent(rows[0].student) : null;
}

async function classBoard(db, gradeLevel, boardCode) {
  const code = String(boardCode || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{2,16}$/.test(code)) throw new HttpError(400, 'Choose a board');
  const grade = String(gradeLevel || '');
  if (!['7', '8', '9', '10'].includes(grade)) throw new HttpError(400, 'Choose class 7, 8, 9, or 10');
  const found = await db.query(
    `SELECT sc.id AS school_class_id, b.id AS board_id, b.code,
            COALESCE(NULLIF(b.short_name, ''), b.code) AS label
     FROM school_classes AS sc
     JOIN boards AS b ON b.id = sc.board_id
     WHERE sc.grade = $1 AND b.code = $2`,
    [Number(grade), code],
  );
  if (!found.rows[0]) throw new HttpError(400, 'Choose a board');
  return found.rows[0];
}

async function createSession(studentId, db = pool) {
  const token = randomBytes(32).toString('base64url');
  const hash = tokenHash(token);
  const { issuedAt, signature } = signPortalSession(studentId, hash);
  await db.query(
    'SELECT portal_auth.create_session($1, $2, $3, $4)',
    [studentId, hash, issuedAt, signature],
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
  const [blocks, courses, classes] = await Promise.all([
    pool.query('SELECT * FROM portal_blocks ORDER BY section, sort_order, title'),
    pool.query(`SELECT * FROM courses WHERE published = true AND popular = true ORDER BY sort_order, title`),
    pool.query(
      `SELECT grade, verb, summary, annual_hours
       FROM school_classes
       WHERE board_id = (SELECT id FROM boards WHERE code = 'CBSE')
       ORDER BY grade`,
    ),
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
    classes: classes.rows.map((row) => ({
      grade: row.grade,
      verb: row.verb,
      summary: row.summary,
      annualHours: row.annual_hours,
    })),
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

router.get('/me/photo', wrap(async (req, res) => {
  const student = await sessionStudent(req);
  if (!student) throw new HttpError(401, 'Log in to view your picture');
  const { rows } = await pool.query(
    'SELECT photo, photo_content_type FROM students WHERE id = $1',
    [student.id],
  );
  if (!rows[0]?.photo) throw new HttpError(404, 'No picture saved');
  res.set('Cache-Control', 'private, max-age=300');
  res.set('X-Content-Type-Options', 'nosniff');
  res.type(rows[0].photo_content_type);
  res.send(rows[0].photo);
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

router.post('/chat', wrap(async (req, res) => {
  const student = await sessionStudent(req);
  if (!student) throw new HttpError(401, 'Log in to chat');
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new HttpError(400, 'A chat request is required');
  }
  if (req.body.stream !== undefined && typeof req.body.stream !== 'boolean') {
    throw new HttpError(400, 'stream must be a boolean');
  }
  if (req.body.stream) {
    throw new HttpError(422, 'Streaming chat responses are not supported by this endpoint');
  }
  if (Buffer.byteLength(JSON.stringify(req.body), 'utf8') > 1_000_000) {
    throw new HttpError(413, 'Chat request is too large');
  }

  const token = readCookie(req, COOKIE);
  let upstream;
  try {
    upstream = await requestChataiChat({
      body: req.body,
      portalSessionToken: token,
      tenantId: student.accountId,
      internalUrl: process.env.CHATAI_INTERNAL_URL || '',
    });
  } catch (error) {
    logFailure('Portal-to-Chatai request failed', error);
    throw new HttpError(503, 'Chat service is unavailable');
  }

  if (!upstream.ok) {
    await upstream.body?.cancel();
    const status = [400, 401, 403, 413, 422, 503].includes(upstream.status)
      ? upstream.status
      : 502;
    throw new HttpError(status, status === 401 || status === 403
      ? 'Chat access is not authorized'
      : 'Chat service is unavailable');
  }
  if (!upstream.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    await upstream.body?.cancel();
    throw new HttpError(502, 'Chat service returned an invalid response');
  }

  let result;
  try {
    const text = await upstream.text();
    if (Buffer.byteLength(text, 'utf8') > 1_000_000) {
      throw new Error('Chat response exceeds the permitted size.');
    }
    result = JSON.parse(text);
    if (!result || typeof result !== 'object' || Array.isArray(result)) {
      throw new Error('Chat service returned an invalid response object.');
    }
  } catch (error) {
    logFailure('Chatai response validation failed', error);
    throw new HttpError(502, 'Chat service returned an invalid response');
  }
  res.set('Cache-Control', 'no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  res.json(result);
}));

router.patch('/me', wrap(async (req, res) => {
  const student = await sessionStudent(req);
  if (!student) throw new HttpError(401, 'Log in to edit your profile');
  const body = req.body ?? {};
  const firstName = requireText(body.firstName, 'firstName', 80);
  const lastName = requireText(body.lastName, 'lastName', 80);
  const email = requireEmail(body.email);
  const phone = blankToNull(body.phone);
  if (phone && String(phone).length > 40) throw new HttpError(400, 'phone is too long');
  const username = blankToNull(body.username);
  if (!username || !/^[A-Za-z0-9._-]{3,40}$/.test(username)) {
    throw new HttpError(400, 'username must be 3 to 40 letters, numbers, dots, or hyphens');
  }
  const learnerType = blankToNull(body.learnerType);
  if (!learnerType || !['Student', 'Parent', 'Teacher'].includes(learnerType)) {
    throw new HttpError(400, 'Choose a learner type');
  }
  const gradeLevel = String(blankToNull(body.grade) || '');
  if (!['7', '8', '9', '10'].includes(gradeLevel)) throw new HttpError(400, 'Choose class 7, 8, 9, or 10');

  const stored = await pool.query('SELECT account_id FROM students WHERE id = $1', [student.id]);
  if (!stored.rows[0]) throw new HttpError(401, 'Log in to edit your profile');
  const nextPassword = String(body.password || '');
  if (nextPassword) {
    requirePassword(nextPassword);
    if (!/[A-Za-z]/.test(nextPassword) || !/\d/.test(nextPassword)) {
      throw new HttpError(400, 'password must include a letter and a number');
    }
  }
  const photo = readPhoto(body);

  if (nextPassword) {
    const placement = await classBoard(pool, gradeLevel, body.board);
    const token = readCookie(req, COOKIE);
    const result = await credentialRequest('change-profile-password', {
      studentId: student.id, tokenHash: tokenHash(token), firstName, lastName, email,
      phone, username, learnerType, gradeLevel, password: nextPassword,
      currentPassword: String(body.currentPassword || ''),
      boardId: placement.board_id, schoolClassId: placement.school_class_id,
      photoAction: photo ? 'replace' : body.removePhoto === true ? 'remove' : 'keep',
      photoBase64: photo?.bytes.toString('base64') || null,
      photoContentType: photo?.type || null,
    });
    if (result.verified !== true) {
      if (result.verified === false) throw new HttpError(401, 'Current password is incorrect');
      throw new HttpError(503, 'Credential service returned an invalid response');
    }
    const updated = await sessionStudent(req);
    if (!updated) throw new HttpError(401, 'Log in to edit your profile');
    res.set('Cache-Control', 'no-store');
    return res.json({ student: updated });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const placement = await classBoard(client, gradeLevel, body.board);
    const params = [student.id, firstName, lastName, email, phone, username, learnerType, gradeLevel, placement.board_id, placement.school_class_id];
    let photoSql = '';
    if (photo) {
      params.push(photo.bytes, photo.type);
      photoSql = `, photo = $${params.length - 1}, photo_content_type = $${params.length}`;
    } else if (body.removePhoto === true) {
      photoSql = ', photo = NULL, photo_content_type = NULL';
    }
    await client.query(
      `UPDATE students
       SET first_name = $2, last_name = $3, email = $4, phone = $5, username = $6,
           learner_type = $7, grade_level = $8,
           board_id = $9, school_class_id = $10${photoSql}
       WHERE id = $1`,
      params,
    );
    await client.query('UPDATE accounts SET name = $2 WHERE id = $1', [stored.rows[0].account_id, `${firstName} ${lastName}`]);
    await client.query(
      `UPDATE contacts
       SET first_name = $2, last_name = $3, email = $4, phone = $5
       WHERE account_id = $1 AND is_primary = true`,
      [stored.rows[0].account_id, firstName, lastName, email, phone],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505' && error.constraint === 'students_portal_email_idx') {
      throw new HttpError(409, 'An account with this email already exists');
    }
    if (error.code === '23505' && error.constraint === 'students_username_idx') {
      throw new HttpError(409, 'That username is already taken');
    }
    throw error;
  } finally {
    client.release();
  }

  const { rows } = await pool.query(
    `SELECT ${studentColumns('s')}, a.name AS account_name, b.code AS board_code
     FROM students s
     JOIN accounts a ON a.id = s.account_id
     LEFT JOIN boards b ON b.id = s.board_id
     WHERE s.id = $1`,
    [student.id],
  );
  res.set('Cache-Control', 'no-store');
  res.json({ student: mapStudent(rows[0]) });
}));

router.post('/register', wrap(async (req, res) => {
  limitAttempts(req);
  const body = req.body ?? {};
  if (body.accountId != null) {
    throw new HttpError(403, 'Registration cannot join an existing family');
  }
  const firstName = requireText(body.firstName, 'firstName', 80);
  const lastName = requireText(body.lastName, 'lastName', 80);
  const email = requireEmail(body.email);
  const password = requirePassword(body.password);
  const phone = blankToNull(body.phone);
  if (phone && String(phone).length > 40) throw new HttpError(400, 'phone is too long');
  const username = blankToNull(body.username);
  if (username && !/^[A-Za-z0-9._-]{3,40}$/.test(username)) {
    throw new HttpError(400, 'username must be 3 to 40 letters, numbers, dots, or hyphens');
  }
  const learnerType = blankToNull(body.learnerType);
  if (learnerType && !['Student', 'Parent', 'Teacher'].includes(learnerType)) {
    throw new HttpError(400, 'Choose a learner type');
  }
  const gradeLevel = String(blankToNull(body.grade) || '');
  if (!['7', '8', '9', '10'].includes(gradeLevel)) {
    throw new HttpError(400, 'Choose class 7, 8, 9, or 10');
  }
  const courseSlug = blankToNull(body.courseSlug);
  const photo = readPhoto(body);

  const placement = await classBoard(pool, gradeLevel, body.board);
  const taken = await pool.query('SELECT portal_auth.email_is_registered($1) AS taken', [email]);
  if (taken.rows[0]?.taken) throw new HttpError(409, 'An account with this email already exists');
  let course = null;
  if (courseSlug) {
    const found = await pool.query(
      'SELECT id, title FROM courses WHERE slug = $1 AND published = true', [courseSlug],
    );
    course = found.rows[0] || null;
  }
  const token = randomBytes(32).toString('base64url');
  const hash = tokenHash(token);
  const result = await credentialRequest('register', {
    firstName, lastName, email, phone, password, learnerType, username, gradeLevel,
    programName: course?.title || `${placement.label} Class ${gradeLevel}`,
    boardId: placement.board_id, schoolClassId: placement.school_class_id,
    courseId: course?.id || null, tokenHash: hash,
    photoBase64: photo?.bytes.toString('base64') || null,
    photoContentType: photo?.type || null,
  });
  if (typeof result.studentId !== 'string') throw new HttpError(503, 'Credential service returned an invalid response');
  const { rows } = await pool.query('SELECT portal_auth.lookup_session_student($1) AS student', [hash]);
  if (!rows[0]?.student || rows[0].student.id !== result.studentId) {
    throw new HttpError(503, 'Registered student session is unavailable');
  }
  setSessionCookie(res, token);
  res.set('Cache-Control', 'no-store');
  res.status(201).json({ student: mapStudent(rows[0].student) });
}));

router.post('/login', wrap(async (req, res) => {
  limitAttempts(req);
  const loginId = String(req.body?.email || req.body?.username || '').trim();
  if (loginId.length < 3 || loginId.length > 120) throw new HttpError(400, 'Enter your email or user ID');
  const password = requirePassword(req.body?.password);
  const byEmail = loginId.includes('@');
  const result = await credentialRequest('verify', { loginId: loginId.toLowerCase(), byEmail, password });
  if (result.studentId === null) throw new HttpError(401, 'Invalid email or password');
  if (typeof result.studentId !== 'string') throw new HttpError(503, 'Credential service returned an invalid response');
  await pool.query('SELECT portal_auth.delete_expired_sessions()');
  const token = await createSession(result.studentId);
  const { rows } = await pool.query('SELECT portal_auth.lookup_session_student($1) AS student', [tokenHash(token)]);
  if (!rows[0]?.student || rows[0].student.id !== result.studentId) {
    throw new HttpError(503, 'Student session is unavailable');
  }
  setSessionCookie(res, token);
  res.set('Cache-Control', 'no-store');
  res.json({ student: mapStudent(rows[0].student) });
}));

router.post('/logout', wrap(async (req, res) => {
  const token = readCookie(req, COOKIE);
  if (token) await pool.query('SELECT portal_auth.delete_session($1)', [tokenHash(token)]);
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

router.get('/boards', wrap(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT code, name, COALESCE(NULLIF(short_name, ''), code) AS label
     FROM boards
     ORDER BY code`,
  );
  res.set('Cache-Control', 'no-store');
  res.json({ boards: rows });
}));

router.get('/classes/:grade', wrap(async (req, res) => {
  const grade = Number(req.params.grade);
  if (![7, 8, 9, 10].includes(grade)) throw new HttpError(404, 'Class not found');
  const student = await sessionStudent(req);
  const assigned = student
    ? await pool.query(
      `SELECT b.code
       FROM students AS s
       JOIN boards AS b ON b.id = s.board_id
       WHERE s.id = $1`,
      [student.id],
    )
    : { rows: [] };
  const studentBoard = assigned.rows[0]?.code || null;
  const { rows } = await pool.query(
    `SELECT sc.id AS class_id, sc.grade, sc.verb, sc.summary, sc.goal, sc.final_project, sc.annual_hours,
            b.code AS board_code, b.name AS board_name,
            COALESCE(NULLIF(b.short_name, ''), b.code) AS board_label,
            s.name AS subject_name,
            m.id AS module_id, m.sequence_no, m.title, m.topics, m.outcome, m.activity, m.hours_label, m.assessment, m.track,
            progress.status AS progress_status, progress.score,
            teacher.first_name AS teacher_first, teacher.last_name AS teacher_last, teacher.teacher_number
     FROM school_classes AS sc
     JOIN boards AS b ON b.id = sc.board_id
     JOIN class_modules AS link ON link.class_id = sc.id
     JOIN learning_modules AS m ON m.id = link.module_id
     JOIN subjects AS s ON s.id = m.subject_id
     LEFT JOIN student_progress AS progress
       ON progress.module_id = m.id AND progress.student_id = $2
     LEFT JOIN student_teachers AS match
       ON match.student_id = $2 AND match.class_id = sc.id AND match.subject_id = s.id
     LEFT JOIN teachers AS teacher ON teacher.id = match.teacher_id
     WHERE sc.grade = $1
       AND ($3::text IS NULL OR b.code = $3)
     ORDER BY b.code, CASE s.name WHEN 'Computer Science' THEN 0 ELSE 1 END, m.track, m.sequence_no`,
    [grade, student?.id || null, studentBoard],
  );
  if (!rows.length) throw new HttpError(404, 'Class not found');
  const moduleIds = [...new Set(rows.map((row) => row.module_id))];
  const lessonRows = await pool.query(
    `SELECT id, module_id, kind, sequence_no, title, details
     FROM module_lessons
     WHERE module_id = ANY($1::uuid[])
     ORDER BY sequence_no`,
    [moduleIds],
  );
  const lessonsByModule = new Map();
  for (const lesson of lessonRows.rows) {
    const list = lessonsByModule.get(lesson.module_id) || [];
    list.push(lesson);
    lessonsByModule.set(lesson.module_id, list);
  }
  const boards = [];
  for (const row of rows) {
    let board = boards.find((item) => item.code === row.board_code);
    if (!board) {
      board = {
        code: row.board_code,
        name: row.board_name,
        label: row.board_label,
        classId: row.class_id,
        goal: row.goal,
        finalProject: row.final_project,
        annualHours: row.annual_hours,
        subjects: [],
      };
      boards.push(board);
    }
    let subject = board.subjects.find((item) => item.name === row.subject_name);
    if (!subject) {
      subject = {
        name: row.subject_name,
        teacher: row.teacher_first ? {
          name: `${row.teacher_first} ${row.teacher_last}`,
          teacherNumber: row.teacher_number,
        } : null,
        modules: [],
      };
      board.subjects.push(subject);
    }
    const parts = lessonsByModule.get(row.module_id) || [];
    const lab = parts.find((item) => item.kind === 'lab');
    subject.modules.push({
      id: row.module_id,
      sequenceNo: row.sequence_no,
      title: row.title,
      topics: row.topics,
      outcome: row.outcome,
      activity: row.activity,
      hours: row.hours_label,
      assessment: row.assessment,
      lessons: parts.filter((item) => item.kind === 'lesson').map((item) => ({
        id: item.id,
        title: item.title,
        details: item.details,
      })),
      lab: lab ? { title: lab.title, details: lab.details } : null,
      track: row.track,
      status: row.progress_status,
      score: row.score,
    });
  }
  const enrolled = student
    ? await pool.query(
      `SELECT b.code
       FROM students AS s
       JOIN school_classes AS sc ON sc.id = s.school_class_id
       JOIN boards AS b ON b.id = sc.board_id
       WHERE s.id = $1 AND sc.grade = $2`,
      [student.id, grade],
    )
    : { rows: [] };
  res.set('Cache-Control', 'no-store');
  res.json({
    grade,
    verb: rows[0].verb,
    summary: rows[0].summary,
    enrolledBoard: enrolled.rows[0]?.code || null,
    studentBoard,
    boards,
  });
}));

router.post('/classes/:grade/enroll', wrap(async (req, res) => {
  const student = await sessionStudent(req);
  if (!student) throw new HttpError(401, 'Log in to enroll');
  const grade = Number(req.params.grade);
  const boardCode = requireText(req.body?.boardCode, 'boardCode', 16).toUpperCase();
  if (![7, 8, 9, 10].includes(grade) || !/^[A-Z0-9]{2,16}$/.test(boardCode)) {
    throw new HttpError(400, 'Choose Class 7, 8, 9, or 10 and a board');
  }
  const schoolClass = await pool.query(
    `SELECT sc.id, b.id AS board_id, COALESCE(NULLIF(b.short_name, ''), b.code) AS label
     FROM school_classes AS sc
     JOIN boards AS b ON b.id = sc.board_id
     WHERE sc.grade = $1 AND b.code = $2`,
    [grade, boardCode],
  );
  if (!schoolClass.rows[0]) throw new HttpError(404, 'Class not found');
  const { id: classId, board_id: boardId } = schoolClass.rows[0];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'UPDATE students SET board_id = $2, school_class_id = $3, program_name = $4 WHERE id = $1',
      [student.id, boardId, classId, `${schoolClass.rows[0].label} Class ${grade}`],
    );
    await client.query(
      `INSERT INTO student_progress (student_id, class_id, module_id)
       SELECT $1, $2, link.module_id
       FROM class_modules AS link
       WHERE link.class_id = $2
       ON CONFLICT (student_id, module_id) DO NOTHING`,
      [student.id, classId],
    );
    await client.query(
      `INSERT INTO student_teachers (student_id, class_id, subject_id, teacher_id)
       SELECT $1, $2, subject.id, expert.teacher_id
       FROM subjects AS subject
       JOIN teacher_expertise AS expert ON expert.subject_id = subject.id
       WHERE subject.board_id = $3
       ON CONFLICT (student_id, class_id, subject_id) DO NOTHING`,
      [student.id, classId, boardId],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  res.set('Cache-Control', 'no-store');
  res.status(201).json({ enrolled: true, grade, boardCode });
}));

export default router;
