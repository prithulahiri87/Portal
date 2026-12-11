import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { seedCurriculum } from './seedCurriculum.js';
import { seedCourseAssignments, seedCourseModules, seedCourseTeachers, seedPortal } from './seedPortal.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Applies the schema, then course teachers, week modules, and assignments.
export async function ensureDatabase() {
  const schema = readFileSync(join(root, 'database', 'schema.sql'), 'utf8');
  await pool.query(schema);
  await seedPortal();
  await seedCourseTeachers();
  await seedCourseModules();
  await seedCourseAssignments();
  await seedCurriculum();

  const seedPath = join(root, 'database', 'seed.sql');
  if (!existsSync(seedPath)) return;
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM accounts');
  if (rows[0].n === 0) await pool.query(readFileSync(seedPath, 'utf8'));
}
