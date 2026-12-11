import { randomBytes, timingSafeEqual } from 'node:crypto';
import express from 'express';
import pg from 'pg';
import { databaseTlsConfiguration } from '../database-tls.js';
import { credentialErrorHandler } from '../lib/safe-errors.js';
import { signPortalSession } from './database-signature.js';
import { hashPassword, verifyPassword } from '../lib/passwords.js';
import { readPhoto } from '../lib/photo.js';

const serviceToken = process.env.PORTAL_CREDENTIAL_SERVICE_TOKEN || '';
const port = Number(process.env.PORTAL_CREDENTIAL_PORT);
let database;
try {
  database = new URL(process.env.PORTAL_CREDENTIAL_DATABASE_URL || '');
} catch {
  throw new Error('Credential service configuration is invalid.');
}
const databaseUser = decodeURIComponent(database.username);
if (
  !/^[A-Za-z0-9_-]{43}$/.test(serviceToken)
  || !Number.isInteger(port) || port < 1 || port > 65535
  || database.protocol !== 'postgresql:'
  || !(databaseUser === 'portal_credential_login' || databaseUser.startsWith('portal_credential_login.'))
) {
  throw new Error('Credential service configuration is invalid.');
}

const sslmode = database.searchParams.get('sslmode');
const rootCert = process.env.PORTAL_CREDENTIAL_SSLROOTCERT || '';
const ssl = databaseTlsConfiguration(database, {
  mode: sslmode, rootCert, env: process.env, label: 'Credential',
});
const pool = new pg.Pool({ connectionString: database.toString(), ssl, max: 3, connectionTimeoutMillis: 10000 });
let role;
try {
  role = await pool.query(`
  SELECT pg_has_role(session_user, 'portal_credential_runtime', 'member') AS credential_role,
         pg_has_role(session_user, 'portal_runtime', 'member') AS portal_role,
         has_column_privilege(session_user, (
           SELECT c.oid FROM pg_catalog.pg_class c
           JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relname = 'students'
         ), 'password_hash', 'SELECT') AS direct_hash_read
  `);
} catch {
  await pool.end();
  throw new Error('Credential database initialization failed.');
}
if (!role.rows[0]?.credential_role || role.rows[0].portal_role || role.rows[0].direct_hash_read) {
  throw new Error('Credential database role has incorrect privileges.');
}

let timingHash;
function timingPad() {
  if (!timingHash) timingHash = hashPassword(randomBytes(24).toString('base64url'));
  return timingHash;
}

async function credentials(loginId, byEmail, password) {
  const { rows } = await pool.query(
    'SELECT * FROM portal_auth.lookup_credentials($1, $2)',
    [loginId, byEmail],
  );
  const row = rows[0];
  const valid = await verifyPassword(password, row?.password_hash || await timingPad());
  return row && valid ? row.student_id : null;
}

function passwordValid(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 128;
}

const app = express();
app.use((req, res, next) => {
  const supplied = req.get('authorization') || '';
  const expected = `Bearer ${serviceToken}`;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  res.set('Cache-Control', 'no-store');
  return next();
});
app.use(express.json({ limit: '256kb' }));

app.post('/verify', async (req, res, next) => {
  try {
    const { loginId, byEmail, password } = req.body || {};
    if (typeof loginId !== 'string' || loginId.length < 3 || loginId.length > 120
        || typeof byEmail !== 'boolean' || !passwordValid(password)) {
      return res.status(400).json({ error: 'Invalid request' });
    }
    return res.json({ studentId: await credentials(loginId, byEmail, password) });
  } catch (error) {
    return next(error);
  }
});

app.post('/register', async (req, res, next) => {
  const data = req.body || {};
  if (!passwordValid(data.password) || !/^[0-9a-f]{64}$/.test(data.tokenHash || '')) {
    return res.status(400).json({ error: 'Invalid request' });
  }
  const client = await pool.connect().catch(next);
  if (!client) return;
  try {
    const photo = readPhoto(data);
    const passwordHash = await hashPassword(data.password);
    await client.query('BEGIN');
    let studentId;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await client.query('SAVEPOINT portal_registration');
      try {
        const inserted = await client.query(
          `SELECT portal_auth.register_student(
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
           ) AS id`,
          [
            data.firstName, data.lastName, data.email, data.phone, data.programName,
            data.gradeLevel, data.learnerType, data.username,
            `MTA-${randomBytes(4).toString('hex').toUpperCase()}`, passwordHash,
            photo?.bytes || null, photo?.type || null, data.boardId, data.schoolClassId,
          ],
        );
        studentId = inserted.rows[0].id;
        await client.query('RELEASE SAVEPOINT portal_registration');
        break;
      } catch (error) {
        await client.query('ROLLBACK TO SAVEPOINT portal_registration');
        await client.query('RELEASE SAVEPOINT portal_registration');
        if (error.code !== '23505' || error.constraint !== 'students_student_number_key') throw error;
      }
    }
    if (!studentId) throw new Error('Student number allocation failed.');
    const { issuedAt, signature } = signPortalSession(studentId, data.tokenHash);
    await client.query('SELECT portal_auth.create_session($1, $2, $3, $4)', [
      studentId, data.tokenHash, issuedAt, signature,
    ]);
    if (data.courseId) {
      await client.query('SELECT portal_auth.finish_registration($1, $2)', [studentId, data.courseId]);
    }
    await client.query('COMMIT');
    return res.json({ studentId });
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally {
    client.release();
  }
});

app.post('/change-profile-password', async (req, res, next) => {
  try {
    const data = req.body || {};
    if (!passwordValid(data.password) || typeof data.currentPassword !== 'string'
        || !/^[0-9a-f]{64}$/.test(data.tokenHash || '')) {
      return res.status(400).json({ error: 'Invalid request' });
    }
    const { rows } = await pool.query(
      'SELECT * FROM portal_auth.lookup_session_credentials($1)', [data.tokenHash],
    );
    const row = rows[0];
    const valid = await verifyPassword(data.currentPassword, row?.password_hash || await timingPad());
    if (!row || row.student_id !== data.studentId || !valid) {
      return res.json({ verified: false });
    }
    const photo = readPhoto(data);
    if (data.photoAction === 'replace' && !photo) {
      return res.status(400).json({ error: 'Invalid request' });
    }
    const passwordHash = await hashPassword(data.password);
    await pool.query(
      `SELECT portal_auth.update_profile_with_password(
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
      )`,
      [
        data.tokenHash, row.student_id, data.firstName, data.lastName, data.email,
        data.phone, data.username, data.learnerType, data.gradeLevel, row.password_hash, passwordHash,
        data.boardId, data.schoolClassId, data.photoAction, photo?.bytes || null,
        photo?.type || null,
      ],
    );
    return res.json({ verified: true });
  } catch (error) {
    return next(error);
  }
});

app.use(credentialErrorHandler);

app.listen(port, '127.0.0.1', () => console.log('Credential service listening on loopback.'));
