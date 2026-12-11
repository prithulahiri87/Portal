import { createHash, randomBytes } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';

// Each entry is a fixed query. The request never chooses the SQL text.
// Session tokens, password hashes, and media bytes are not selected.
const TABLES = {
  enrollments: {
    label: 'Enrollments',
    note: 'Each row links one student to one course.',
    columns: [
      ['student', 'Student'],
      ['studentNumber', 'Number'],
      ['course', 'Course'],
      ['status', 'Status'],
      ['weeksCompleted', 'Weeks completed'],
      ['teacher', 'Teacher'],
      ['createdAt', 'Created'],
    ],
    sql: `
      SELECT e.id AS id,
             s.first_name || ' ' || s.last_name AS "student",
             s.student_number AS "studentNumber",
             c.title AS "course",
             e.status AS "status",
             e.weeks_completed AS "weeksCompleted",
             CASE WHEN t.id IS NULL THEN NULL ELSE t.first_name || ' ' || t.last_name END AS "teacher",
             e.created_at AS "createdAt"
      FROM enrollments AS e
      JOIN students AS s ON s.id = e.student_id
      JOIN courses AS c ON c.id = e.course_id
      LEFT JOIN teachers AS t ON t.id = e.teacher_id
      WHERE ($1 = '' OR concat_ws(' ', s.first_name, s.last_name, s.student_number, c.title, e.status, t.first_name, t.last_name) ILIKE $2 ESCAPE '\\')
      ORDER BY e.created_at DESC
      LIMIT 500`,
  },
  'quote-lines': {
    label: 'Quote lines',
    note: 'Line items stored on each quote.',
    columns: [
      ['quoteNumber', 'Quote'],
      ['quoteName', 'Name'],
      ['lineNumber', 'Line'],
      ['productName', 'Product'],
      ['quantity', 'Qty'],
      ['unitPrice', 'Unit price'],
      ['lineTotal', 'Line total'],
    ],
    sql: `
      SELECT line.id AS id,
             q.quote_number AS "quoteNumber",
             q.name AS "quoteName",
             line.line_number AS "lineNumber",
             line.product_name AS "productName",
             line.quantity AS "quantity",
             line.unit_price AS "unitPrice",
             line.line_total AS "lineTotal"
      FROM quote_line_items AS line
      JOIN quotes AS q ON q.id = line.quote_id
      WHERE ($1 = '' OR concat_ws(' ', q.quote_number, q.name, line.product_name, line.description) ILIKE $2 ESCAPE '\\')
      ORDER BY q.quote_number, line.line_number
      LIMIT 500`,
  },
  documents: {
    label: 'Documents',
    note: 'File names and lake addresses. The file bytes stay in EduLake.',
    columns: [
      ['fileName', 'File'],
      ['relatedType', 'Related to'],
      ['classification', 'Classification'],
      ['lakeUri', 'Lake address'],
      ['createdAt', 'Created'],
    ],
    sql: `
      SELECT id AS id,
             file_name AS "fileName",
             related_type AS "relatedType",
             classification AS "classification",
             lake_uri AS "lakeUri",
             created_at AS "createdAt"
      FROM documents
      WHERE ($1 = '' OR concat_ws(' ', file_name, related_type, classification, lake_uri) ILIKE $2 ESCAPE '\\')
      ORDER BY created_at DESC
      LIMIT 500`,
  },
  lessons: {
    label: 'Lessons',
    note: 'Lesson text stored for each course.',
    columns: [
      ['course', 'Course'],
      ['sortOrder', 'Order'],
      ['title', 'Title'],
      ['body', 'Body'],
    ],
    sql: `
      SELECT lesson.id AS id,
             c.title AS "course",
             lesson.sort_order AS "sortOrder",
             lesson.title AS "title",
             lesson.body AS "body"
      FROM course_lessons AS lesson
      JOIN courses AS c ON c.id = lesson.course_id
      WHERE ($1 = '' OR concat_ws(' ', c.title, lesson.title, lesson.body) ILIKE $2 ESCAPE '\\')
      ORDER BY c.title, lesson.sort_order
      LIMIT 500`,
  },
  modules: {
    label: 'Modules',
    note: 'One week module for each week of a course.',
    columns: [
      ['course', 'Course'],
      ['weekNumber', 'Week'],
      ['title', 'Title'],
      ['details', 'Details'],
    ],
    sql: `
      SELECT module.id AS id,
             c.title AS "course",
             module.week_number AS "weekNumber",
             module.title AS "title",
             module.details AS "details"
      FROM course_modules AS module
      JOIN courses AS c ON c.id = module.course_id
      WHERE ($1 = '' OR concat_ws(' ', c.title, module.title, module.details) ILIKE $2 ESCAPE '\\')
      ORDER BY c.title, module.week_number
      LIMIT 500`,
  },
  'module-files': {
    label: 'Module files',
    note: 'Files attached to a week module. Bytes stay in the lake or in portal media.',
    columns: [
      ['course', 'Course'],
      ['weekNumber', 'Week'],
      ['fileName', 'File'],
      ['contentType', 'Type'],
      ['location', 'Location'],
    ],
    sql: `
      SELECT file.id AS id,
             c.title AS "course",
             module.week_number AS "weekNumber",
             file.file_name AS "fileName",
             file.content_type AS "contentType",
             COALESCE(file.lake_uri, media.file_name) AS "location"
      FROM course_module_files AS file
      JOIN course_modules AS module ON module.id = file.module_id
      JOIN courses AS c ON c.id = module.course_id
      LEFT JOIN portal_media AS media ON media.id = file.media_id
      WHERE ($1 = '' OR concat_ws(' ', c.title, file.file_name, file.content_type, file.lake_uri, media.file_name) ILIKE $2 ESCAPE '\\')
      ORDER BY c.title, module.week_number, file.file_name
      LIMIT 500`,
  },
  questions: {
    label: 'Questions',
    note: 'Questions written on each course assignment.',
    columns: [
      ['course', 'Course'],
      ['assignment', 'Assignment'],
      ['kind', 'Kind'],
      ['afterWeek', 'After week'],
      ['sortOrder', 'Order'],
      ['question', 'Question'],
    ],
    sql: `
      SELECT question.id AS id,
             c.title AS "course",
             assignment.title AS "assignment",
             assignment.kind AS "kind",
             assignment.after_week AS "afterWeek",
             question.sort_order AS "sortOrder",
             question.question AS "question"
      FROM assignment_questions AS question
      JOIN assignments AS assignment ON assignment.id = question.assignment_id
      JOIN courses AS c ON c.id = assignment.course_id
      WHERE ($1 = '' OR concat_ws(' ', c.title, assignment.title, assignment.kind, question.question) ILIKE $2 ESCAPE '\\')
      ORDER BY c.title, assignment.after_week, question.sort_order
      LIMIT 500`,
  },
  'student-work': {
    label: 'Student work',
    note: 'Which assignment has been given to which student.',
    columns: [
      ['student', 'Student'],
      ['course', 'Course'],
      ['assignment', 'Assignment'],
      ['status', 'Status'],
      ['assignedAt', 'Assigned'],
      ['submittedAt', 'Submitted'],
    ],
    sql: `
      SELECT work.id AS id,
             s.first_name || ' ' || s.last_name AS "student",
             c.title AS "course",
             assignment.title AS "assignment",
             work.status AS "status",
             work.assigned_at AS "assignedAt",
             work.submitted_at AS "submittedAt"
      FROM student_assignments AS work
      JOIN students AS s ON s.id = work.student_id
      JOIN courses AS c ON c.id = work.course_id
      JOIN assignments AS assignment ON assignment.id = work.assignment_id
      WHERE ($1 = '' OR concat_ws(' ', s.first_name, s.last_name, c.title, assignment.title, work.status) ILIKE $2 ESCAPE '\\')
      ORDER BY work.assigned_at DESC
      LIMIT 500`,
  },
  answers: {
    label: 'Answers',
    note: 'The question and the student answer are stored together.',
    columns: [
      ['student', 'Student'],
      ['course', 'Course'],
      ['assignment', 'Assignment'],
      ['sortOrder', 'Order'],
      ['question', 'Question'],
      ['answer', 'Answer'],
    ],
    sql: `
      SELECT answer.id AS id,
             s.first_name || ' ' || s.last_name AS "student",
             c.title AS "course",
             assignment.title AS "assignment",
             answer.sort_order AS "sortOrder",
             answer.question AS "question",
             answer.answer AS "answer"
      FROM student_assignment_answers AS answer
      JOIN student_assignments AS work ON work.id = answer.student_assignment_id
      JOIN students AS s ON s.id = work.student_id
      JOIN courses AS c ON c.id = work.course_id
      JOIN assignments AS assignment ON assignment.id = work.assignment_id
      WHERE ($1 = '' OR concat_ws(' ', s.first_name, s.last_name, c.title, assignment.title, answer.question, answer.answer) ILIKE $2 ESCAPE '\\')
      ORDER BY s.last_name, c.title, answer.sort_order
      LIMIT 500`,
  },
  'portal-pages': {
    label: 'Portal pages',
    note: 'Home page blocks stored in portal_blocks.',
    columns: [
      ['section', 'Section'],
      ['sortOrder', 'Order'],
      ['title', 'Title'],
      ['subtitle', 'Subtitle'],
      ['body', 'Body'],
    ],
    sql: `
      SELECT id AS id,
             section AS "section",
             sort_order AS "sortOrder",
             title AS "title",
             subtitle AS "subtitle",
             body AS "body"
      FROM portal_blocks
      WHERE ($1 = '' OR concat_ws(' ', section, title, subtitle, body) ILIKE $2 ESCAPE '\\')
      ORDER BY section, sort_order
      LIMIT 500`,
  },
  media: {
    label: 'Media',
    note: 'Image names stored in portal_media. The image bytes are not listed here.',
    columns: [
      ['fileName', 'File'],
      ['contentType', 'Type'],
      ['bytes', 'Bytes'],
      ['createdAt', 'Created'],
    ],
    sql: `
      SELECT id AS id,
             file_name AS "fileName",
             content_type AS "contentType",
             octet_length(bytes) AS "bytes",
             created_at AS "createdAt"
      FROM portal_media
      WHERE ($1 = '' OR concat_ws(' ', file_name, content_type) ILIKE $2 ESCAPE '\\')
      ORDER BY created_at DESC
      LIMIT 500`,
  },
  sessions: {
    label: 'Sessions',
    note: 'Who is signed in, and when the sign-in expires. The session token is not listed.',
    columns: [
      ['student', 'Student'],
      ['studentNumber', 'Number'],
      ['expiresAt', 'Expires'],
      ['createdAt', 'Created'],
    ],
    sql: `
      SELECT session.id AS id,
             s.first_name || ' ' || s.last_name AS "student",
             s.student_number AS "studentNumber",
             session.expires_at AS "expiresAt",
             session.created_at AS "createdAt"
      FROM portal_sessions AS session
      JOIN students AS s ON s.id = session.student_id
      WHERE ($1 = '' OR concat_ws(' ', s.first_name, s.last_name, s.student_number) ILIKE $2 ESCAPE '\\')
      ORDER BY session.created_at DESC
      LIMIT 500`,
  },
  boards: {
    label: 'Boards',
    note: 'CBSE, ICSE, and West Bengal.',
    columns: [['code', 'Code'], ['name', 'Name'], ['short_name', 'Label']],
    sql: `
      SELECT id AS id, code AS "code", name AS "name", short_name AS "short_name"
      FROM boards
      WHERE ($1 = '' OR concat_ws(' ', code, name) ILIKE $2 ESCAPE '\\')
      ORDER BY code
      LIMIT 500`,
  },
  subjects: {
    label: 'Subjects',
    note: 'Computer Science and Artificial Intelligence on each board.',
    columns: [['board', 'Board'], ['name', 'Subject']],
    sql: `
      SELECT s.id AS id, b.code AS "board", s.name AS "name"
      FROM subjects AS s
      JOIN boards AS b ON b.id = s.board_id
      WHERE ($1 = '' OR concat_ws(' ', b.code, s.name) ILIKE $2 ESCAPE '\\')
      ORDER BY b.code, s.name
      LIMIT 500`,
  },
  'learning-modules': {
    label: 'Learning modules',
    note: 'Computer Science and Artificial Intelligence modules for each board.',
    columns: [
      ['board', 'Board'],
      ['subject', 'Subject'],
      ['sequenceNo', 'Order'],
      ['title', 'Title'],
      ['track', 'Track'],
      ['topics', 'Topics'],
      ['outcome', 'Outcome'],
    ],
    sql: `
      SELECT m.id AS id, b.code AS "board", s.name AS "subject", m.sequence_no AS "sequenceNo",
             m.title AS "title", m.track AS "track", m.topics AS "topics", m.outcome AS "outcome"
      FROM learning_modules AS m
      JOIN boards AS b ON b.id = m.board_id
      JOIN subjects AS s ON s.id = m.subject_id
      WHERE ($1 = '' OR concat_ws(' ', b.code, s.name, m.title, m.topics, m.outcome, m.track) ILIKE $2 ESCAPE '\\')
      ORDER BY b.code, s.name, m.track, m.sequence_no
      LIMIT 500`,
  },
  'school-classes': {
    label: 'School classes',
    note: 'Class 7 to Class 10 on each board.',
    columns: [
      ['board', 'Board'],
      ['name', 'Class'],
      ['verb', 'Verb'],
      ['summary', 'Summary'],
      ['annualHours', 'Hours'],
    ],
    sql: `
      SELECT sc.id AS id, b.code AS "board", sc.name AS "name", sc.verb AS "verb", sc.summary AS "summary", sc.annual_hours AS "annualHours"
      FROM school_classes AS sc
      JOIN boards AS b ON b.id = sc.board_id
      WHERE ($1 = '' OR concat_ws(' ', b.code, sc.name, sc.verb, sc.summary) ILIKE $2 ESCAPE '\\')
      ORDER BY sc.grade, b.code
      LIMIT 500`,
  },
  'class-modules': {
    label: 'Class modules',
    note: 'Which module is taught in which class.',
    columns: [['board', 'Board'], ['className', 'Class'], ['subject', 'Subject'], ['title', 'Module']],
    sql: `
      SELECT link.id AS id, b.code AS "board", sc.name AS "className", s.name AS "subject", m.title AS "title"
      FROM class_modules AS link
      JOIN school_classes AS sc ON sc.id = link.class_id
      JOIN boards AS b ON b.id = sc.board_id
      JOIN learning_modules AS m ON m.id = link.module_id
      JOIN subjects AS s ON s.id = m.subject_id
      WHERE ($1 = '' OR concat_ws(' ', b.code, sc.name, s.name, m.title) ILIKE $2 ESCAPE '\\')
      ORDER BY sc.grade, b.code, s.name, m.sequence_no
      LIMIT 500`,
  },
  progress: {
    label: 'Progress',
    note: 'Module progress for each student. Score is empty until it is recorded.',
    columns: [
      ['student', 'Student'],
      ['className', 'Class'],
      ['module', 'Module'],
      ['status', 'Status'],
      ['score', 'Score'],
    ],
    sql: `
      SELECT progress.id AS id,
             s.first_name || ' ' || s.last_name AS "student",
             sc.name || ' ' || b.code AS "className",
             m.title AS "module",
             progress.status AS "status",
             progress.score AS "score"
      FROM student_progress AS progress
      JOIN students AS s ON s.id = progress.student_id
      JOIN school_classes AS sc ON sc.id = progress.class_id
      JOIN boards AS b ON b.id = sc.board_id
      JOIN learning_modules AS m ON m.id = progress.module_id
      WHERE ($1 = '' OR concat_ws(' ', s.first_name, s.last_name, sc.name, b.code, m.title, progress.status) ILIKE $2 ESCAPE '\\')
      ORDER BY s.last_name, sc.grade, m.sequence_no
      LIMIT 500`,
  },
  expertise: {
    label: 'Teacher expertise',
    note: 'Which teacher covers Computer Science or Artificial Intelligence.',
    columns: [['teacher', 'Teacher'], ['board', 'Board'], ['subject', 'Subject']],
    sql: `
      SELECT expert.id AS id, t.first_name || ' ' || t.last_name AS "teacher", b.code AS "board", s.name AS "subject"
      FROM teacher_expertise AS expert
      JOIN teachers AS t ON t.id = expert.teacher_id
      JOIN subjects AS s ON s.id = expert.subject_id
      JOIN boards AS b ON b.id = s.board_id
      WHERE ($1 = '' OR concat_ws(' ', t.first_name, t.last_name, b.code, s.name) ILIKE $2 ESCAPE '\\')
      ORDER BY b.code, s.name
      LIMIT 500`,
  },
  'student-teachers': {
    label: 'Student teachers',
    note: 'The teacher matched to a student for a class and subject.',
    columns: [['student', 'Student'], ['className', 'Class'], ['subject', 'Subject'], ['teacher', 'Teacher']],
    sql: `
      SELECT match.id AS id,
             s.first_name || ' ' || s.last_name AS "student",
             sc.name || ' ' || b.code AS "className",
             subject.name AS "subject",
             t.first_name || ' ' || t.last_name AS "teacher"
      FROM student_teachers AS match
      JOIN students AS s ON s.id = match.student_id
      JOIN school_classes AS sc ON sc.id = match.class_id
      JOIN boards AS b ON b.id = sc.board_id
      JOIN subjects AS subject ON subject.id = match.subject_id
      JOIN teachers AS t ON t.id = match.teacher_id
      WHERE ($1 = '' OR concat_ws(' ', s.first_name, s.last_name, sc.name, b.code, subject.name, t.first_name, t.last_name) ILIKE $2 ESCAPE '\\')
      ORDER BY s.last_name, sc.grade
      LIMIT 500`,
  },
};

// Writable columns are fixed here. The request cannot choose a table or a column.
// Password hashes, session tokens, and file bytes are not accepted.
const WRITES = {
  enrollments: {
    table: 'enrollments',
    fields: [
      ['student_id', 'Student id', true],
      ['course_id', 'Course id', true],
      ['status', 'Status'],
      ['weeks_completed', 'Weeks completed', 'number'],
      ['teacher_id', 'Teacher id'],
    ],
  },
  'quote-lines': {
    table: 'quote_line_items',
    fields: [
      ['quote_id', 'Quote id', true],
      ['line_number', 'Line number', 'number', true],
      ['product_name', 'Product', true],
      ['description', 'Description'],
      ['quantity', 'Quantity', 'number', true],
      ['unit_price', 'Unit price', 'number', true],
      ['discount_percent', 'Discount percent', 'number'],
    ],
  },
  documents: {
    table: 'documents',
    fields: [
      ['related_type', 'Related type', true],
      ['related_id', 'Related id', true],
      ['file_name', 'File name', true],
      ['content_type', 'Content type'],
      ['lake_uri', 'Lake uri', true],
      ['classification', 'Classification', true],
    ],
  },
  lessons: {
    table: 'course_lessons',
    fields: [
      ['course_id', 'Course id', true],
      ['sort_order', 'Order', 'number', true],
      ['title', 'Title', true],
      ['body', 'Body', true],
      ['media_id', 'Media id'],
    ],
  },
  modules: {
    table: 'course_modules',
    fields: [
      ['course_id', 'Course id', true],
      ['week_number', 'Week', 'number', true],
      ['title', 'Title', true],
      ['details', 'Details', true],
    ],
  },
  'module-files': {
    table: 'course_module_files',
    fields: [
      ['module_id', 'Module id', true],
      ['file_name', 'File name', true],
      ['content_type', 'Content type'],
      ['lake_uri', 'Lake uri'],
      ['media_id', 'Media id'],
    ],
  },
  questions: {
    table: 'assignment_questions',
    fields: [
      ['assignment_id', 'Assignment id', true],
      ['sort_order', 'Order', 'number', true],
      ['question', 'Question', true],
    ],
  },
  'student-work': {
    table: 'student_assignments',
    fields: [
      ['student_id', 'Student id', true],
      ['course_id', 'Course id', true],
      ['assignment_id', 'Assignment id', true],
      ['enrollment_id', 'Enrollment id'],
      ['status', 'Status'],
    ],
  },
  answers: {
    table: 'student_assignment_answers',
    fields: [
      ['student_assignment_id', 'Student work id', true],
      ['question_id', 'Question id'],
      ['sort_order', 'Order', 'number', true],
      ['question', 'Question', true],
      ['answer', 'Answer', true],
    ],
  },
  'portal-pages': {
    table: 'portal_blocks',
    fields: [
      ['section', 'Section', true],
      ['sort_order', 'Order', 'number'],
      ['title', 'Title'],
      ['subtitle', 'Subtitle'],
      ['body', 'Body'],
      ['link_slug', 'Link slug'],
    ],
  },
  media: {
    table: 'portal_media',
    fields: [
      ['file_name', 'File name', true],
      ['content_type', 'Content type', true],
    ],
  },
  sessions: {
    table: 'portal_sessions',
    fields: [
      ['student_id', 'Student id', true],
      ['expires_at', 'Expires', true],
    ],
  },
  boards: {
    table: 'boards',
    fields: [
      ['code', 'Code', true],
      ['name', 'Name', true],
      ['short_name', 'Label'],
    ],
  },
  subjects: {
    table: 'subjects',
    fields: [
      ['board_id', 'Board id', true],
      ['name', 'Subject', true],
    ],
  },
  'learning-modules': {
    table: 'learning_modules',
    fields: [
      ['subject_id', 'Subject id', true],
      ['board_id', 'Board id', true],
      ['title', 'Title', true],
      ['sequence_no', 'Order', 'number', true],
      ['topics', 'Topics'],
      ['outcome', 'Outcome'],
      ['activity', 'Activity'],
      ['track', 'Track'],
    ],
  },
  'school-classes': {
    table: 'school_classes',
    fields: [
      ['board_id', 'Board id', true],
      ['name', 'Name', true],
      ['grade', 'Grade', 'number', true],
      ['verb', 'Verb', true],
      ['summary', 'Summary', true],
      ['goal', 'Goal'],
      ['final_project', 'Final project'],
      ['annual_hours', 'Annual hours'],
    ],
  },
  'class-modules': {
    table: 'class_modules',
    fields: [
      ['class_id', 'Class id', true],
      ['module_id', 'Module id', true],
    ],
  },
  progress: {
    table: 'student_progress',
    fields: [
      ['student_id', 'Student id', true],
      ['class_id', 'Class id', true],
      ['module_id', 'Module id', true],
      ['status', 'Status'],
      ['score', 'Score', 'number'],
    ],
  },
  expertise: {
    table: 'teacher_expertise',
    fields: [
      ['teacher_id', 'Teacher id', true],
      ['subject_id', 'Subject id', true],
    ],
  },
  'student-teachers': {
    table: 'student_teachers',
    fields: [
      ['student_id', 'Student id', true],
      ['class_id', 'Class id', true],
      ['subject_id', 'Subject id', true],
      ['teacher_id', 'Teacher id', true],
    ],
  },
};

function likePattern(value) {
  return `%${String(value).replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function quoteIdent(name) {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(name)) throw fail(500, 'Invalid column');
  return `"${name}"`;
}

function fieldList(spec) {
  return spec.fields.map(([name, label, typeOrRequired, maybeRequired]) => {
    const type = typeOrRequired === 'number' ? 'number' : 'text';
    const required = typeOrRequired === true || maybeRequired === true;
    return { name, label, type, required };
  });
}

function readValues(spec, body, { partial }) {
  const source = body && typeof body === 'object' ? body : {};
  const values = {};
  for (const field of fieldList(spec)) {
    if (!Object.prototype.hasOwnProperty.call(source, field.name)) {
      if (!partial && field.required) throw fail(400, `${field.label} is required`);
      continue;
    }
    let value = source[field.name];
    if (typeof value === 'string') value = value.trim();
    if (value === '' || value === undefined) value = null;
    if (field.type === 'number' && value !== null) {
      value = Number(value);
      if (!Number.isFinite(value)) throw fail(400, `${field.label} must be a number`);
    }
    if (field.required && value === null) throw fail(400, `${field.label} is required`);
    values[field.name] = value;
  }
  return values;
}

function lineTotal(values) {
  const quantity = Number(values.quantity);
  const price = Number(values.unit_price);
  const discount = Number(values.discount_percent || 0);
  if (!Number.isFinite(quantity) || !Number.isFinite(price)) throw fail(400, 'Quantity and unit price are required');
  return Math.round(quantity * price * (1 - discount / 100) * 100) / 100;
}

function checkLocations(key, values) {
  if (values.lake_uri && !String(values.lake_uri).startsWith('lake://')) {
    throw fail(400, 'Lake uri must start with lake://');
  }
  if (key === 'module-files' && !values.lake_uri && !values.media_id) {
    throw fail(400, 'A lake location or a media id is required');
  }
}

async function insertRow(key, spec, values) {
  checkLocations(key, values);
  const parts = [];
  for (const [name, value] of Object.entries(values)) {
    if (value === null) continue;
    parts.push({ name, value });
  }
  if (key === 'quote-lines') parts.push({ name: 'line_total', value: lineTotal(values) });
  if (key === 'sessions') {
    parts.push({ name: 'token_hash', value: createHash('sha256').update(randomBytes(32)).digest('hex') });
  }
  if (key === 'media') parts.push({ name: 'bytes', literal: `''::bytea` });
  if (!parts.length) throw fail(400, 'Add at least one value');
  const params = [];
  const columns = parts.map((part) => quoteIdent(part.name)).join(', ');
  const placeholders = parts.map((part) => {
    if (part.literal) return part.literal;
    params.push(part.value);
    return `$${params.length}`;
  }).join(', ');
  const { rows } = await pool.query(
    `INSERT INTO ${quoteIdent(spec.table)} (${columns}) VALUES (${placeholders}) RETURNING id`,
    params,
  );
  return rows[0].id;
}

async function updateRow(key, spec, id, values) {
  if (key === 'quote-lines') {
    const current = await pool.query(
      `SELECT quantity, unit_price, discount_percent FROM quote_line_items WHERE id = $1`,
      [id],
    );
    if (!current.rows[0]) throw fail(404, 'Record not found');
    const merged = {
      quantity: values.quantity ?? current.rows[0].quantity,
      unit_price: values.unit_price ?? current.rows[0].unit_price,
      discount_percent: values.discount_percent ?? current.rows[0].discount_percent,
    };
    values.line_total = lineTotal(merged);
  }
  if (key === 'module-files' && ('lake_uri' in values || 'media_id' in values)) {
    const current = await pool.query('SELECT lake_uri, media_id FROM course_module_files WHERE id = $1', [id]);
    if (!current.rows[0]) throw fail(404, 'Record not found');
    checkLocations(key, {
      lake_uri: values.lake_uri === undefined ? current.rows[0].lake_uri : values.lake_uri,
      media_id: values.media_id === undefined ? current.rows[0].media_id : values.media_id,
    });
  } else if (key !== 'module-files') {
    checkLocations(key, values);
  }
  const names = Object.keys(values);
  if (!names.length) throw fail(400, 'Nothing to update');
  const params = [id];
  const sets = names.map((name) => {
    params.push(values[name]);
    return `${quoteIdent(name)} = $${params.length}`;
  });
  const { rowCount } = await pool.query(
    `UPDATE ${quoteIdent(spec.table)} SET ${sets.join(', ')} WHERE id = $1`,
    params,
  );
  if (!rowCount) throw fail(404, 'Record not found');
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ''));
}

const router = Router();

router.get('/', (_req, res) => {
  res.json(Object.entries(TABLES).map(([id, table]) => ({ id, label: table.label, note: table.note })));
});

router.get('/:id', async (req, res, next) => {
  const table = TABLES[req.params.id];
  if (!table) return res.status(404).json({ error: 'Unknown table' });
  try {
    const q = String(req.query.q || '').trim();
    const { rows } = await pool.query(table.sql, [q, q ? likePattern(q) : '%']);
    res.json({
      id: req.params.id,
      label: table.label,
      note: table.note,
      columns: table.columns.map(([key, label]) => ({ key, label })),
      fields: fieldList(WRITES[req.params.id]),
      rows,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/:rowId', async (req, res, next) => {
  const spec = WRITES[req.params.id];
  if (!spec) return res.status(404).json({ error: 'Unknown table' });
  if (!isUuid(req.params.rowId)) return res.status(400).json({ error: 'Invalid id' });
  try {
    const names = fieldList(spec).map((field) => quoteIdent(field.name)).join(', ');
    const { rows } = await pool.query(
      `SELECT id, ${names} FROM ${quoteIdent(spec.table)} WHERE id = $1`,
      [req.params.rowId],
    );
    if (!rows[0]) return res.status(404).json({ error: 'Record not found' });
    const { id, ...values } = rows[0];
    res.json({ id, values });
  } catch (err) {
    next(err);
  }
});

router.post('/:id', async (req, res, next) => {
  const spec = WRITES[req.params.id];
  if (!spec) return res.status(404).json({ error: 'Unknown table' });
  try {
    const id = await insertRow(req.params.id, spec, readValues(spec, req.body, { partial: false }));
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/:rowId', async (req, res, next) => {
  const spec = WRITES[req.params.id];
  if (!spec) return res.status(404).json({ error: 'Unknown table' });
  if (!isUuid(req.params.rowId)) return res.status(400).json({ error: 'Invalid id' });
  try {
    await updateRow(req.params.id, spec, req.params.rowId, readValues(spec, req.body, { partial: true }));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
