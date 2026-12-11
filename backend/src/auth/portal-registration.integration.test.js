import assert from 'node:assert/strict';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import pg from 'pg';
import { hashPassword } from '../lib/passwords.js';

const testDsn = process.env.PORTAL_REGISTRATION_TEST_DSN;
const testCa = process.env.TEST_POSTGRES_TLS_CA;
const testSecret = 'legacy-rls-local-test-signing-key-never-deploy';
const jwtSecret = 'synthetic-portal-jwt-key-never-deploy';
if (testDsn) {
  if (!testCa) throw new Error('TEST_POSTGRES_TLS_CA is required for the production-mode registration test.');
  const parsed = new URL(testDsn);
  if (
    !['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname)
    || parsed.pathname !== '/legacy_rls_test'
    || parsed.username !== 'postgres'
  ) {
    throw new Error('PORTAL_REGISTRATION_TEST_DSN must target local legacy_rls_test as postgres.');
  }
}

async function unusedPort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  return port;
}

test('Portal registration creates a new family and refuses existing-family signup', {
  skip: !testDsn,
  timeout: 90000,
}, async () => {
  const admin = new pg.Client({ connectionString: testDsn });
  const roleDsn = new URL(testDsn);
  roleDsn.username = 'portal_app_login';
  roleDsn.password = '';
  const portal = new pg.Client({ connectionString: roleDsn.toString() });
  const credentialDsn = new URL(roleDsn);
  credentialDsn.username = 'portal_credential_login';
  const credentialDb = new pg.Client({ connectionString: credentialDsn.toString() });
  const credentialServiceDsn = new URL(credentialDsn);
  credentialServiceDsn.searchParams.set('sslmode', 'verify-full');
  const suffix = randomBytes(5).toString('hex');
  const platformActor = randomUUID();
  const email = `registration-${suffix}@example.invalid`;
  const boardCode = `T${suffix}`.toUpperCase();
  const username = `registration${suffix}`;
  let boardId;
  let classId;
  let courseId;
  let teacherId;
  let existingFamilyId;
  let child;
  let credentialChild;
  await admin.connect();
  await portal.connect();
  await credentialDb.connect();
  try {
    await admin.query(
      `INSERT INTO app_auth.context_signing_keys (key_id, secret, status)
       VALUES ('legacy-rls-test', $1, 'active') ON CONFLICT DO NOTHING`,
      [Buffer.from(testSecret)],
    );
    const key = await admin.query(
      "SELECT key_id, encode(secret, 'hex') AS secret FROM app_auth.context_signing_keys WHERE status = 'active'",
    );
    assert.equal(key.rows[0]?.key_id, 'legacy-rls-test');
    assert.equal(key.rows[0]?.secret, Buffer.from(testSecret).toString('hex'));
    boardId = (await admin.query(
      'INSERT INTO public.boards (code, name) VALUES ($1, $2) RETURNING id',
      [boardCode, 'Synthetic board'],
    )).rows[0].id;
    classId = (await admin.query(
      `INSERT INTO public.school_classes (board_id, name, grade, verb, summary)
       VALUES ($1, 'Synthetic class', 8, 'Learn', 'Synthetic class') RETURNING id`,
      [boardId],
    )).rows[0].id;
    const courseSlug = `registration-${suffix}`;
    courseId = (await admin.query(
      `INSERT INTO public.courses (slug, title, summary, published)
       VALUES ($1, 'Synthetic course', 'Synthetic course', true) RETURNING id`,
      [courseSlug],
    )).rows[0].id;
    teacherId = (await admin.query(
      `INSERT INTO public.teachers (course_id, first_name, last_name, teacher_number)
       VALUES ($1, 'Synthetic', 'Teacher', $2) RETURNING id`,
      [courseId, `TEACHER-${suffix}`],
    )).rows[0].id;
    await admin.query(
      `INSERT INTO public.assignments (course_id, kind, after_week, title)
       VALUES ($1, 'interval', 1, 'Synthetic assignment')`,
      [courseId],
    );
    await admin.query('INSERT INTO auth.users (id) VALUES ($1)', [platformActor]);
    await admin.query(
      'INSERT INTO app_auth.user_profiles (auth_user_id, display_name) VALUES ($1, $2)',
      [platformActor, 'Synthetic Platform Admin'],
    );
    await admin.query(
      "INSERT INTO app_auth.platform_role_assignments (auth_user_id, role_key) VALUES ($1, 'platform_admin')",
      [platformActor],
    );
    existingFamilyId = (await admin.query(
      "INSERT INTO public.accounts (name, account_type) VALUES ('Existing synthetic family', 'Family') RETURNING id",
    )).rows[0].id;
    const existingHash = await hashPassword('SyntheticExistingPassword123!');
    await admin.query(
      `INSERT INTO public.students
        (account_id, first_name, last_name, enrollment_status, student_number, password_hash, username, email)
       VALUES ($1, 'Existing', 'Student', 'Enrolled', $2, $3, $4, $5)`,
      [existingFamilyId, `EXISTING-${suffix}`, existingHash, `existing${suffix}`, `legacy-${suffix}@example.invalid`],
    );

    await assert.rejects(
      portal.query(
        `INSERT INTO public.students
          (account_id, first_name, last_name, enrollment_status, student_number, password_hash)
         VALUES ($1, 'Cross', 'Family', 'Applicant', $2, 'synthetic-hash')`,
        [existingFamilyId, `DENIED-${suffix}`],
      ),
      { code: '42501' },
    );
    await assert.rejects(
      portal.query(
        "INSERT INTO public.accounts (name, account_type) VALUES ('Unauthorized', 'Family')",
      ),
      { code: '42501' },
    );
    const signupSql = `SELECT portal_auth.register_student(
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
    )`;
    const signupValues = [
      'Synthetic', 'Student', email, null, 'Synthetic', '8', 'Student', username,
      `DENIED-${suffix}`, 'synthetic-hash', null, null, boardId, classId,
    ];
    await assert.rejects(portal.query(signupSql, signupValues), { code: '42501' });
    const invalidPlacement = [...signupValues];
    invalidPlacement[5] = '9';
    await assert.rejects(credentialDb.query(signupSql, invalidPlacement), { code: '23514' });
    for (const role of ['crm_app_login', 'chatai_app_login']) {
      const otherDsn = new URL(roleDsn);
      otherDsn.username = role;
      const other = new pg.Client({ connectionString: otherDsn.toString() });
      await other.connect();
      try {
        await assert.rejects(other.query(signupSql, signupValues), { code: '42501' });
      } finally {
        await other.end();
      }
    }
    await assert.rejects(
      portal.query(
        `INSERT INTO public.contacts (account_id, first_name, last_name, role, is_primary)
         VALUES ($1, 'Cross', 'Family', 'Student', true)`,
        [existingFamilyId],
      ),
      { code: '42501' },
    );
    await portal.query('BEGIN');
    try {
      const issuedAt = Math.floor(Date.now() / 1000);
      const signature = createHmac('sha256', testSecret)
        .update(`v1|${platformActor}|${issuedAt}`)
        .digest('hex');
      await portal.query('SELECT app_auth.set_request_context($1, NULL, $2, $3)', [
        platformActor, issuedAt, signature,
      ]);
      await portal.query(
        `INSERT INTO public.contacts (account_id, first_name, last_name, role, is_primary)
         VALUES ($1, 'Managed', 'Student', 'Student', false) RETURNING id`,
        [existingFamilyId],
      );
      await portal.query(
        `INSERT INTO public.students
          (account_id, first_name, last_name, enrollment_status, student_number)
         VALUES ($1, 'Managed', 'Student', 'Applicant', $2)`,
        [existingFamilyId, `MANAGED-${suffix}`],
      );
    } finally {
      await portal.query('ROLLBACK');
    }

    for (const role of ['portal_app_login', 'crm_app_login', 'chatai_app_login']) {
      const privileges = await admin.query(
        `SELECT has_column_privilege($1, 'public.students', 'password_hash', 'SELECT') AS read_hash,
                has_column_privilege($1, 'public.students', 'password_hash', 'INSERT') AS insert_hash,
                has_column_privilege($1, 'public.students', 'password_hash', 'UPDATE') AS update_hash,
                has_function_privilege($1, 'portal_auth.lookup_credentials(text,boolean)', 'EXECUTE') AS lookup`,
        [role],
      );
      assert.deepEqual(privileges.rows[0], { read_hash: false, insert_hash: false, update_hash: false, lookup: false });
    }
    await assert.rejects(
      portal.query('SELECT portal_auth.lookup_login_student($1, true)', [email]), { code: '42501' },
    );
    await assert.rejects(
      portal.query('SELECT password_hash FROM public.students WHERE email = $1', [email]), { code: '42501' },
    );
    await assert.rejects(
      credentialDb.query('SELECT password_hash FROM public.students'), { code: '42501' },
    );

    const port = await unusedPort();
    const credentialPort = await unusedPort();
    const serviceToken = randomBytes(32).toString('base64url');
    const servicePath = join(dirname(fileURLToPath(import.meta.url)), 'credential-service.js');
    credentialChild = spawn(process.execPath, [servicePath], {
      env: {
        ...process.env,
        PORTAL_CREDENTIAL_DATABASE_URL: credentialServiceDsn.toString(),
        PORTAL_CREDENTIAL_SSLROOTCERT: testCa,
        NODE_ENV: 'production',
        PORTAL_CREDENTIAL_PORT: String(credentialPort),
        PORTAL_CREDENTIAL_SERVICE_TOKEN: serviceToken,
        APP_AUTH_CONTEXT_SECRET: testSecret,
      },
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let credentialErrors = '';
    credentialChild.stderr.on('data', (data) => { credentialErrors += data; });
    const credentialBase = `http://127.0.0.1:${credentialPort}/`;
    let credentialReady = false;
    for (let attempt = 0; attempt < 50 && !credentialReady; attempt += 1) {
      if (credentialChild.exitCode !== null) throw new Error(`Credential service exited: ${credentialErrors}`);
      try {
        credentialReady = (await fetch(`${credentialBase}verify`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
        })).status === 401;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    assert.ok(credentialReady, `Credential service did not start: ${credentialErrors}`);
    const failedEnrollmentEmail = `failed-${suffix}@example.invalid`;
    const failedEnrollment = await fetch(`${credentialBase}register`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${serviceToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Failed', lastName: 'Registration', email: failedEnrollmentEmail,
        password: 'SyntheticTestOnly123!', programName: 'Synthetic', gradeLevel: '8',
        boardId, schoolClassId: classId, courseId: randomUUID(),
        tokenHash: randomBytes(32).toString('hex'),
      }),
    });
    assert.equal(failedEnrollment.status, 503);
    assert.equal((await admin.query(
      'SELECT count(*)::int AS count FROM public.students WHERE email = $1', [failedEnrollmentEmail],
    )).rows[0].count, 0);
    const serverPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'server.js');
    child = spawn(process.execPath, [serverPath], {
      env: {
        ...process.env,
        PORTAL_DATABASE_URL: roleDsn.toString(),
        PORTAL_POSTGRES_SSLMODE: 'verify-full',
        PORTAL_POSTGRES_SSLROOTCERT: testCa,
        PORTAL_DB_INIT_ON_STARTUP: 'false',
        PORTAL_HOST: '127.0.0.1',
        NODE_ENV: 'production',
        PORTAL_TRUSTED_ORIGINS: 'https://portal.example.test',
        PORTAL_TRUSTED_PROXIES: '127.0.0.1',
        PORT: String(port),
        APP_AUTH_CONTEXT_SECRET: testSecret,
        PORTAL_CREDENTIAL_SERVICE_URL: credentialBase,
        PORTAL_CREDENTIAL_SERVICE_TOKEN: serviceToken,
        SUPABASE_URL: 'http://127.0.0.1:1',
        SUPABASE_AUTH_ISSUER: 'http://127.0.0.1:1/auth/v1',
        SUPABASE_JWT_SECRET: jwtSecret,
      },
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let serverErrors = '';
    child.stderr.on('data', (data) => { serverErrors += data; });
    const base = `http://127.0.0.1:${port}/api`;
    let ready = false;
    for (let attempt = 0; attempt < 50 && !ready; attempt += 1) {
      if (child.exitCode !== null) throw new Error(`Portal exited: ${serverErrors}`);
      try {
        ready = (await fetch(`${base}/health`, { headers: { 'X-Forwarded-Proto': 'https' } })).ok;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    assert.ok(ready, `Portal did not start: ${serverErrors}`);
    assert.equal((await fetch(`${base}/health`)).status, 400);
    for (const [origin, status] of [['https://portal.example.test', 204], ['https://evil.example.test', 403]]) {
      const preflight = await fetch(`${base}/portal/me`, {
        method: 'OPTIONS',
        headers: {
          Origin: origin,
          'X-Forwarded-Proto': 'https',
          'Access-Control-Request-Method': 'PATCH',
          'Access-Control-Request-Headers': 'content-type,x-portal-request',
        },
      });
      assert.equal(preflight.status, status);
      assert.equal(preflight.headers.get('access-control-allow-origin'), status === 204 ? origin : null);
    }

    const details = {
      firstName: `Synthetic${suffix}`,
      lastName: 'Student',
      email,
      password: 'SyntheticTestOnly123!',
      username,
      learnerType: 'Student',
      grade: '8',
      board: boardCode,
      courseSlug,
      photoBase64: Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64'),
      photoContentType: 'image/png',
    };
    async function request(path, body, cookie, method, extraHeaders = {}) {
      return fetch(`${base}/portal${path}`, {
        method: method || (body === undefined ? 'GET' : 'POST'),
        headers: {
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(cookie ? { Cookie: cookie } : {}),
          'X-Portal-Request': '1',
          'X-Forwarded-Proto': 'https',
          ...extraHeaders,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    }

    const refused = await request('/register', { ...details, accountId: existingFamilyId });
    assert.equal(refused.status, 403);
    const registered = await request('/register', details);
    assert.equal(registered.status, 201, await registered.clone().text());
    assert.match(registered.headers.get('set-cookie'), /;\s*Secure(?:;|$)/i);
    const student = (await registered.json()).student;
    assert.equal(student.email, email);
    assert.equal(student.hasPhoto, true);
    const now = Math.floor(Date.now() / 1000);
    const jwtHeader = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const jwtClaims = Buffer.from(JSON.stringify({
      sub: platformActor, aud: 'authenticated', aal: 'aal2',
      iss: 'http://127.0.0.1:1/auth/v1', iat: now, exp: now + 300,
    })).toString('base64url');
    const jwtPayload = `${jwtHeader}.${jwtClaims}`;
    const jwt = `${jwtPayload}.${createHmac('sha256', jwtSecret).update(jwtPayload).digest('base64url')}`;
    const staffHeaders = { Authorization: `Bearer ${jwt}`, 'X-Forwarded-Proto': 'https' };
    const studentsResponse = await fetch(`${base}/students`, { headers: staffHeaders });
    assert.equal(studentsResponse.status, 200, await studentsResponse.clone().text());
    const listedStudent = (await studentsResponse.json()).find((row) => row.id === student.id);
    assert.equal(listedStudent.email, email);
    assert.equal('password_hash' in listedStudent, false);
    const snapshot = await fetch(`${base}/export/snapshot`, { headers: staffHeaders });
    assert.equal(snapshot.status, 503, await snapshot.clone().text());
    assert.equal((await snapshot.json()).error, 'Bulk export is disabled pending privacy validation and approval.');
    const staffUpdate = await fetch(`${base}/students/${student.id}`, {
      method: 'PATCH',
      headers: { ...staffHeaders, 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(staffUpdate.status, 200, await staffUpdate.clone().text());
    const storedCredentials = await credentialDb.query(
      'SELECT * FROM portal_auth.lookup_credentials($1, true)', [email],
    );
    assert.deepEqual(Object.keys(storedCredentials.rows[0]).sort(), ['password_hash', 'student_id']);
    assert.equal(storedCredentials.rows[0].student_id, student.id);
    assert.match(storedCredentials.rows[0].password_hash, /^scrypt\$/);
    const serviceVerify = await fetch(`${credentialBase}verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${serviceToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: email, byEmail: true, password: details.password }),
    });
    assert.deepEqual(await serviceVerify.json(), { studentId: student.id });
    const unknownVerify = await fetch(`${credentialBase}verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${serviceToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: `unknown-${suffix}@example.invalid`, byEmail: true, password: details.password }),
    });
    assert.deepEqual(await unknownVerify.json(), { studentId: null });
    const family = await admin.query(
      `SELECT a.account_type, c.role, c.is_primary
       FROM public.students s
       JOIN public.accounts a ON a.id = s.account_id
       JOIN public.contacts c ON c.account_id = a.id
       WHERE s.id = $1 AND c.email = $2`,
      [student.id, email],
    );
    assert.deepEqual(family.rows, [{ account_type: 'Family', role: 'Student', is_primary: true }]);
    const cookie = registered.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie);
    const deniedLogout = await request('/logout', {}, cookie, 'POST', { Origin: 'https://evil.example.test' });
    assert.equal(deniedLogout.status, 403);
    assert.equal(deniedLogout.headers.get('access-control-allow-origin'), null);
    const missingHeader = await fetch(`${base}/portal/logout`, {
      method: 'POST', headers: { Cookie: cookie, 'X-Forwarded-Proto': 'https' },
    });
    assert.equal(missingHeader.status, 403);
    const deniedProfile = await request('/me', undefined, cookie, 'GET', { Origin: 'https://evil.example.test' });
    assert.equal(deniedProfile.status, 403);
    const me = await request('/me', undefined, cookie, 'GET', { Origin: 'https://portal.example.test' });
    assert.equal(me.headers.get('access-control-allow-origin'), 'https://portal.example.test');
    const meBody = await me.json();
    assert.equal(me.status, 200);
    assert.equal(meBody.student.id, student.id);
    assert.equal((await request('/me/photo', undefined, cookie)).status, 200);
    assert.ok(meBody.enrollments.some((enrollment) => enrollment.slug === courseSlug));
    const enrollment = await admin.query(
      'SELECT teacher_id FROM public.enrollments WHERE student_id = $1 AND course_id = $2',
      [student.id, courseId],
    );
    assert.equal(enrollment.rows[0]?.teacher_id, teacherId);
    const logout = await request('/logout', {}, cookie, 'POST', { Origin: 'https://portal.example.test' });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get('set-cookie'), /;\s*Secure(?:;|$)/i);
    assert.equal((await (await request('/me', undefined, cookie)).json()).student, null);
    const badLogin = await request('/login', { email, password: 'WrongPassword123!' });
    assert.equal(badLogin.status, 401);
    const usernameLogin = await request('/login', { username, password: details.password });
    assert.equal(usernameLogin.status, 200);
    const login = await request('/login', { email, password: details.password });
    assert.equal(login.status, 200);
    assert.equal((await login.json()).student.id, student.id);
    const loginCookie = login.headers.get('set-cookie')?.split(';')[0];
    assert.ok(loginCookie);
    const loginToken = loginCookie.slice('portal_session='.length);
    const loginHash = createHash('sha256').update(loginToken).digest('hex');
    await portal.query('BEGIN');
    try {
      assert.equal((await portal.query(
        'SELECT portal_auth.set_session_context($1) AS valid', [loginHash],
      )).rows[0].valid, true);
      for (const statement of [
        'SELECT password_hash FROM public.students WHERE id = $1',
        'UPDATE public.students SET password_hash = $2 WHERE id = $1',
      ]) {
        await portal.query('SAVEPOINT hash_denial');
        await assert.rejects(
          portal.query(statement, statement.startsWith('SELECT') ? [student.id] : [student.id, 'blocked']),
          { code: '42501' },
        );
        await portal.query('ROLLBACK TO SAVEPOINT hash_denial');
      }
      await assert.rejects(portal.query(signupSql, signupValues), { code: '42501' });
    } finally {
      await portal.query('ROLLBACK');
    }
    const profile = {
      firstName: details.firstName, lastName: details.lastName, email, username,
      learnerType: 'Student', grade: '8', board: boardCode,
    };
    const unchanged = await request('/me', profile, loginCookie, 'PATCH');
    assert.equal(unchanged.status, 200, await unchanged.clone().text());
    const wrongPassword = await request('/me', {
      ...profile, currentPassword: 'WrongPassword123!', password: 'SyntheticNewPassword123!',
    }, loginCookie, 'PATCH');
    assert.equal(wrongPassword.status, 401);
    const conflictingProfile = await request('/me', {
      ...profile, username: `existing${suffix}`, lastName: 'Blocked',
      currentPassword: details.password, password: 'SyntheticNewPassword123!',
    }, loginCookie, 'PATCH');
    assert.equal(conflictingProfile.status, 409);
    assert.equal((await (await request('/me', undefined, loginCookie)).json()).student.lastName, details.lastName);
    const changed = await request('/me', {
      ...profile, lastName: 'Updated', removePhoto: true,
      currentPassword: details.password, password: 'SyntheticNewPassword123!',
    }, loginCookie, 'PATCH');
    assert.equal(changed.status, 200, await changed.clone().text());
    const changedStudent = (await changed.json()).student;
    assert.equal(changedStudent.lastName, 'Updated');
    assert.equal(changedStudent.hasPhoto, false);
    assert.equal((await request('/me/photo', undefined, loginCookie)).status, 404);
    await assert.rejects(credentialDb.query(
      `SELECT portal_auth.update_profile_with_password(
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16
      )`,
      [
        loginHash, student.id, details.firstName, 'Stale', email, null, username, 'Student',
        '8', storedCredentials.rows[0].password_hash, 'synthetic-new-hash',
        boardId, classId, 'keep', null, null,
      ],
    ), { code: '42501' });
    assert.equal((await request('/login', { email, password: details.password })).status, 401);
    assert.equal((await request('/login', { email, password: 'SyntheticNewPassword123!' })).status, 200);
    const existingLogin = await request('/login', {
      username: `existing${suffix}`, password: 'SyntheticExistingPassword123!',
    });
    assert.equal(existingLogin.status, 200);
    assert.equal((await admin.query(
      'SELECT password_hash FROM public.students WHERE account_id = $1', [existingFamilyId],
    )).rows[0].password_hash, existingHash);
    assert.equal((await request('/logout', {}, loginCookie)).status, 204);
    assert.equal((await credentialDb.query(
      'SELECT * FROM portal_auth.lookup_session_credentials($1)', [loginHash],
    )).rows.length, 0);
    assert.equal((await request('/register', details)).status, 409);
    const duplicateUsername = await request('/register', {
      ...details,
      email: `duplicate-${suffix}@example.invalid`,
    });
    assert.equal(duplicateUsername.status, 409);
    const familyCount = await admin.query(
      'SELECT count(*)::int AS count FROM public.accounts WHERE name = $1',
      [`${details.firstName} Updated`],
    );
    assert.equal(familyCount.rows[0].count, 1);

    const existing = await admin.query(
      'SELECT count(*)::int AS count FROM public.students WHERE account_id = $1',
      [existingFamilyId],
    );
    assert.equal(existing.rows[0].count, 1);
  } finally {
    if (child) {
      if (child.exitCode === null) {
        child.kill();
        await once(child, 'exit');
      }
    }
    if (credentialChild && credentialChild.exitCode === null) {
      credentialChild.kill();
      await once(credentialChild, 'exit');
    }
    await portal.end();
    await credentialDb.end();
    try {
      const families = await admin.query(
        'SELECT account_id FROM public.students WHERE email = $1',
        [email],
      );
      const accountIds = [...families.rows.map((row) => row.account_id), existingFamilyId].filter(Boolean);
      if (accountIds.length) {
        await admin.query('DELETE FROM public.students WHERE account_id = ANY($1::uuid[])', [accountIds]);
        await admin.query('DELETE FROM public.contacts WHERE account_id = ANY($1::uuid[])', [accountIds]);
        await admin.query('DELETE FROM public.accounts WHERE id = ANY($1::uuid[])', [accountIds]);
      }
      if (teacherId) await admin.query('DELETE FROM public.teachers WHERE id = $1', [teacherId]);
      if (courseId) await admin.query('DELETE FROM public.courses WHERE id = $1', [courseId]);
      if (boardId) await admin.query('DELETE FROM public.boards WHERE id = $1', [boardId]);
      await admin.query('DELETE FROM auth.users WHERE id = $1', [platformActor]);
    } finally {
      await admin.end();
    }
  }
});
