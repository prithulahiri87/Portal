import { Router } from 'express';
import { pool } from '../db.js';
import { HttpError, wrap } from '../lib/http.js';

const router = Router();

router.get('/', wrap(async (req, res) => {
  const params = [];
  let courseFilter = '';
  if (req.query.courseId) {
    params.push(req.query.courseId);
    courseFilter = `WHERE course_id = $1`;
  }
  const templates = await pool.query(
    `SELECT a.*, c.title AS course_title, c.duration_weeks,
            (SELECT COUNT(*)::int FROM assignment_questions q WHERE q.assignment_id = a.id) AS question_count
     FROM assignments a
     JOIN courses c ON c.id = a.course_id
     ${courseFilter}
     ORDER BY c.title, a.after_week, a.kind`,
    params,
  );
  const progressParams = [];
  let progressWhere = '';
  if (req.query.courseId) {
    progressParams.push(req.query.courseId);
    progressWhere = 'WHERE sa.course_id = $1';
  }
  const progress = await pool.query(
    `SELECT sa.id, sa.status, sa.assigned_at, sa.submitted_at,
            s.first_name, s.last_name, s.student_number,
            c.title AS course_title,
            a.title AS assignment_title, a.kind, a.after_week,
            COALESCE((
              SELECT json_agg(json_build_object('question', ans.question, 'answer', ans.answer) ORDER BY ans.sort_order)
              FROM student_assignment_answers ans
              WHERE ans.student_assignment_id = sa.id
            ), '[]'::json) AS answers
     FROM student_assignments sa
     JOIN students s ON s.id = sa.student_id
     JOIN courses c ON c.id = sa.course_id
     JOIN assignments a ON a.id = sa.assignment_id
     ${progressWhere}
     ORDER BY c.title, s.last_name, a.after_week, a.kind`,
    progressParams,
  );
  const enrollments = await pool.query(
    `SELECT e.id, e.weeks_completed, e.status, c.duration_weeks, c.title AS course_title,
            s.first_name, s.last_name, s.student_number
     FROM enrollments e
     JOIN students s ON s.id = e.student_id
     JOIN courses c ON c.id = e.course_id
     ${req.query.courseId ? 'WHERE e.course_id = $1' : ''}
     ORDER BY c.title, s.last_name`,
    params,
  );
  res.json({
    templates: templates.rows.map((row) => ({
      id: row.id,
      courseId: row.course_id,
      courseTitle: row.course_title,
      durationWeeks: row.duration_weeks,
      kind: row.kind,
      afterWeek: row.after_week,
      title: row.title,
      questionCount: row.question_count,
    })),
    progress: progress.rows.map((row) => ({
      id: row.id,
      status: row.status,
      studentName: `${row.first_name} ${row.last_name}`,
      studentNumber: row.student_number,
      courseTitle: row.course_title,
      assignmentTitle: row.assignment_title,
      kind: row.kind,
      afterWeek: row.after_week,
      assignedAt: row.assigned_at,
      submittedAt: row.submitted_at,
      answers: row.answers,
    })),
    enrollments: enrollments.rows.map((row) => ({
      id: row.id,
      weeksCompleted: row.weeks_completed,
      status: row.status,
      durationWeeks: row.duration_weeks,
      courseTitle: row.course_title,
      studentName: `${row.first_name} ${row.last_name}`,
      studentNumber: row.student_number,
    })),
  });
}));

router.post('/', wrap(async (req, res) => {
  const courseId = String(req.body?.courseId || '').trim();
  const title = String(req.body?.title || '').trim();
  const kind = req.body?.kind === 'completion' ? 'completion' : 'interval';
  const afterWeek = Number(req.body?.afterWeek);
  if (!courseId) throw new HttpError(400, 'Course id is required');
  if (!title) throw new HttpError(400, 'Title is required');
  if (!Number.isInteger(afterWeek) || afterWeek < 1) throw new HttpError(400, 'After week is invalid');
  const { rows } = await pool.query(
    `INSERT INTO assignments (course_id, kind, after_week, title)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [courseId, kind, afterWeek, title],
  );
  res.status(201).json({ id: rows[0].id });
}));

router.patch('/:id', wrap(async (req, res) => {
  const current = await pool.query('SELECT * FROM assignments WHERE id = $1', [req.params.id]);
  if (!current.rows[0]) throw new HttpError(404, 'Assignment not found');
  const row = current.rows[0];
  const title = req.body?.title === undefined ? row.title : String(req.body.title).trim();
  const kind = req.body?.kind === undefined ? row.kind : req.body.kind;
  const afterWeek = req.body?.afterWeek === undefined ? row.after_week : Number(req.body.afterWeek);
  if (!title) throw new HttpError(400, 'Title is required');
  if (!['interval', 'completion'].includes(kind)) throw new HttpError(400, 'Kind is invalid');
  if (!Number.isInteger(afterWeek) || afterWeek < 1) throw new HttpError(400, 'After week is invalid');
  await pool.query(
    'UPDATE assignments SET title = $2, kind = $3, after_week = $4 WHERE id = $1',
    [req.params.id, title, kind, afterWeek],
  );
  res.json({ ok: true });
}));

router.patch('/enrollments/:id/progress', wrap(async (req, res) => {
  const weeks = Number(req.body?.weeksCompleted);
  if (!Number.isInteger(weeks) || weeks < 0 || weeks > 1000) throw new HttpError(400, 'weeksCompleted is invalid');
  const current = await pool.query(
    `SELECT e.id, COALESCE(c.duration_weeks, 0) AS duration_weeks
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     WHERE e.id = $1`,
    [req.params.id],
  );
  if (!current.rows[0]) throw new HttpError(404, 'Enrollment not found');
  const capped = current.rows[0].duration_weeks > 0
    ? Math.min(weeks, current.rows[0].duration_weeks)
    : weeks;
  await pool.query('UPDATE enrollments SET weeks_completed = $2 WHERE id = $1', [req.params.id, capped]);
  await pool.query('SELECT issue_student_assignments($1)', [req.params.id]);
  res.json({ weeksCompleted: capped });
}));

export default router;
