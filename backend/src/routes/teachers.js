import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { blankToNull, HttpError, requireEnum, wrap } from '../lib/http.js';

const router = Router();
const STATUSES = ['Active', 'Inactive'];

const SELECT = `
  SELECT t.*, c.title AS course_title, c.slug AS course_slug,
    (SELECT COUNT(*)::int FROM enrollments e WHERE e.teacher_id = t.id AND e.status = 'Enrolled') AS student_count
  FROM teachers t
  JOIN courses c ON c.id = t.course_id
`;

function mapTeacher(row) {
  return {
    id: row.id,
    courseId: row.course_id,
    courseTitle: row.course_title,
    courseSlug: row.course_slug,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    teacherNumber: row.teacher_number,
    status: row.status,
    studentCount: row.student_count,
  };
}

async function readTeacher(id) {
  const { rows } = await pool.query(`${SELECT} WHERE t.id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Teacher not found');
  const students = await pool.query(
    `SELECT s.id, s.first_name, s.last_name, s.email, s.student_number, e.status
     FROM enrollments e
     JOIN students s ON s.id = e.student_id
     WHERE e.teacher_id = $1
     ORDER BY s.last_name, s.first_name`,
    [id],
  );
  return {
    ...mapTeacher(rows[0]),
    students: students.rows.map((student) => ({
      id: student.id,
      firstName: student.first_name,
      lastName: student.last_name,
      email: student.email,
      studentNumber: student.student_number,
      status: student.status,
    })),
  };
}

async function assignOpenEnrollments(courseId) {
  await pool.query(
    `UPDATE enrollments
     SET teacher_id = teacher_for_course(course_id)
     WHERE course_id = $1 AND status = 'Enrolled' AND teacher_id IS NULL`,
    [courseId],
  );
}

router.get('/', wrap(async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.q) {
    params.push(`%${String(req.query.q)}%`);
    where.push(`(t.first_name ILIKE $${params.length} OR t.last_name ILIKE $${params.length} OR t.teacher_number ILIKE $${params.length} OR COALESCE(t.email, '') ILIKE $${params.length} OR c.title ILIKE $${params.length})`);
  }
  const { rows } = await pool.query(
    `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY c.title, t.last_name, t.first_name`,
    params,
  );
  res.json(rows.map(mapTeacher));
}));

router.get('/:id', wrap(async (req, res) => {
  res.json(await readTeacher(req.params.id));
}));

router.post('/', wrap(async (req, res) => {
  const body = req.body ?? {};
  const firstName = blankToNull(body.firstName);
  const lastName = blankToNull(body.lastName);
  if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
  if (!body.courseId) throw new HttpError(400, 'courseId is required');
  const course = await pool.query('SELECT id FROM courses WHERE id = $1', [body.courseId]);
  if (!course.rows[0]) throw new HttpError(400, 'courseId does not match a course');
  const status = requireEnum(body.status || 'Active', STATUSES, 'status');
  let teacherId = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const teacherNumber = blankToNull(body.teacherNumber) || `TCH-${randomBytes(3).toString('hex').toUpperCase()}`;
    try {
      const inserted = await pool.query(
        `INSERT INTO teachers (course_id, first_name, last_name, email, phone, teacher_number, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING id`,
        [body.courseId, firstName, lastName, blankToNull(body.email), blankToNull(body.phone), teacherNumber, status],
      );
      teacherId = inserted.rows[0].id;
      break;
    } catch (error) {
      if (error.code === '23505' && error.constraint === 'teachers_one_active_course_idx') {
        throw new HttpError(409, 'This course already has an active teacher');
      }
      if (error.code !== '23505') throw error;
    }
  }
  if (!teacherId) throw new HttpError(409, 'Could not assign a teacher number');
  if (status === 'Active') await assignOpenEnrollments(body.courseId);
  res.status(201).json(await readTeacher(teacherId));
}));

router.patch('/:id', wrap(async (req, res) => {
  const current = await pool.query('SELECT * FROM teachers WHERE id = $1', [req.params.id]);
  if (!current.rows[0]) throw new HttpError(404, 'Teacher not found');
  const row = current.rows[0];
  const body = req.body ?? {};
  const courseId = body.courseId || row.course_id;
  const course = await pool.query('SELECT id FROM courses WHERE id = $1', [courseId]);
  if (!course.rows[0]) throw new HttpError(400, 'courseId does not match a course');
  const status = requireEnum(body.status || row.status, STATUSES, 'status');
  try {
    await pool.query(
      `UPDATE teachers
       SET course_id = $2, first_name = $3, last_name = $4, email = $5, phone = $6, teacher_number = $7, status = $8
       WHERE id = $1`,
      [
        req.params.id,
        courseId,
        blankToNull(body.firstName) || row.first_name,
        blankToNull(body.lastName) || row.last_name,
        body.email === undefined ? row.email : blankToNull(body.email),
        body.phone === undefined ? row.phone : blankToNull(body.phone),
        blankToNull(body.teacherNumber) || row.teacher_number,
        status,
      ],
    );
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'teachers_one_active_course_idx') {
      throw new HttpError(409, 'This course already has an active teacher');
    }
    throw error;
  }
  if (status === 'Active') await assignOpenEnrollments(courseId);
  res.json(await readTeacher(req.params.id));
}));

router.delete('/:id', wrap(async (req, res) => {
  const removed = await pool.query('DELETE FROM teachers WHERE id = $1 RETURNING id', [req.params.id]);
  if (!removed.rows[0]) throw new HttpError(404, 'Teacher not found');
  res.status(204).end();
}));

export default router;
