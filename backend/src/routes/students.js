import { Router } from 'express';
import { pool } from '../db.js';
import { blankToNull, HttpError, requireEnum, wrap } from '../lib/http.js';
import { mapStudent, studentColumns } from '../lib/map.js';
import { META } from '../lib/meta.js';

const router = Router();

const SELECT = `
  SELECT ${studentColumns('s')}, a.name AS account_name
  FROM students s
  JOIN accounts a ON a.id = s.account_id
`;

async function readStudent(id) {
  const { rows } = await pool.query(`${SELECT} WHERE s.id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Student not found');
  return mapStudent(rows[0]);
}

router.get('/', wrap(async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.accountId) {
    params.push(req.query.accountId);
    where.push(`s.account_id = $${params.length}`);
  }
  if (req.query.q) {
    params.push(`%${String(req.query.q)}%`);
    where.push(`(s.first_name ILIKE $${params.length} OR s.last_name ILIKE $${params.length} OR s.student_number ILIKE $${params.length} OR COALESCE(s.program_name, '') ILIKE $${params.length} OR a.name ILIKE $${params.length})`);
  }
  const { rows } = await pool.query(
    `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY s.last_name, s.first_name`,
    params,
  );
  res.json(rows.map(mapStudent));
}));

router.get('/:id', wrap(async (req, res) => {
  res.json(await readStudent(req.params.id));
}));

router.post('/', wrap(async (req, res) => {
  const body = req.body ?? {};
  const firstName = blankToNull(body.firstName);
  const lastName = blankToNull(body.lastName);
  const studentNumber = blankToNull(body.studentNumber);
  if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
  if (!studentNumber) throw new HttpError(400, 'studentNumber is required');
  if (!body.accountId) throw new HttpError(400, 'accountId is required');
  const account = await pool.query('SELECT id FROM accounts WHERE id = $1', [body.accountId]);
  if (!account.rows[0]) throw new HttpError(400, 'accountId does not match an account');
  const inserted = await pool.query(
    `INSERT INTO students
      (account_id, first_name, last_name, email, phone, program_name, grade_level, enrollment_status, student_number, start_date)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING id`,
    [
      body.accountId,
      firstName,
      lastName,
      blankToNull(body.email),
      blankToNull(body.phone),
      blankToNull(body.programName),
      blankToNull(body.gradeLevel),
      requireEnum(body.enrollmentStatus || 'Applicant', META.enrollmentStatuses, 'enrollmentStatus'),
      studentNumber,
      blankToNull(body.startDate),
    ],
  );
  res.status(201).json(await readStudent(inserted.rows[0].id));
}));

router.patch('/:id', wrap(async (req, res) => {
  const body = req.body ?? {};
  const current = await pool.query(`SELECT ${studentColumns('s')} FROM students s WHERE s.id = $1`, [req.params.id]);
  if (!current.rows[0]) throw new HttpError(404, 'Student not found');
  const row = current.rows[0];
  const accountId = body.accountId || row.account_id;
  const account = await pool.query('SELECT id FROM accounts WHERE id = $1', [accountId]);
  if (!account.rows[0]) throw new HttpError(400, 'accountId does not match an account');
  const firstName = body.firstName === undefined ? row.first_name : blankToNull(body.firstName);
  const lastName = body.lastName === undefined ? row.last_name : blankToNull(body.lastName);
  const studentNumber = body.studentNumber === undefined ? row.student_number : blankToNull(body.studentNumber);
  if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
  if (!studentNumber) throw new HttpError(400, 'studentNumber is required');
  await pool.query(
    `UPDATE students SET account_id=$2, first_name=$3, last_name=$4, email=$5, phone=$6, program_name=$7,
      grade_level=$8, enrollment_status=$9, student_number=$10, start_date=$11 WHERE id=$1`,
    [
      req.params.id,
      accountId,
      firstName,
      lastName,
      body.email === undefined ? row.email : blankToNull(body.email),
      body.phone === undefined ? row.phone : blankToNull(body.phone),
      body.programName === undefined ? row.program_name : blankToNull(body.programName),
      body.gradeLevel === undefined ? row.grade_level : blankToNull(body.gradeLevel),
      body.enrollmentStatus === undefined ? row.enrollment_status : requireEnum(body.enrollmentStatus, META.enrollmentStatuses, 'enrollmentStatus'),
      studentNumber,
      body.startDate === undefined ? row.start_date : blankToNull(body.startDate),
    ],
  );
  res.json(await readStudent(req.params.id));
}));

router.delete('/:id', wrap(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM students WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'Student not found');
  res.status(204).end();
}));

export default router;
