import dotenv from 'dotenv';
import pg from 'pg';
import { AsyncLocalStorage } from 'node:async_hooks';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { currentAuthContext, withAuthContext } from './auth/context.js';
import { signDatabaseActor } from './auth/database-signature.js';
import { connectionString, poolConfiguration, poolSettings } from './dbConfig.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: join(root, '.env') });

const connection = connectionString();
if (!connection) {
  console.error('Set database connection values in .env. Do not put the password in source files.');
  process.exit(1);
}

const rawPool = new pg.Pool({
  ...poolConfiguration(),
  ...poolSettings(),
});

const portalSessionContext = new AsyncLocalStorage();

export function withPortalSessionTokenHash(tokenHash, callback) {
  return portalSessionContext.run(tokenHash, callback);
}

async function setTransactionContext(client, context, tokenHash) {
  if (context) {
    const { issuedAt, signature } = signDatabaseActor(context.actorId);
    await client.query(
      `SELECT app_auth.set_request_context(
        $1::uuid, $2::uuid, $3::bigint, $4::text
      )`,
      [context.actorId, context.tenantId, issuedAt, signature],
    );
  }
  if (tokenHash) {
    await client.query(
      'SELECT portal_auth.set_session_context($1::text)',
      [tokenHash],
    );
  }
}

async function queryWithAuthContext(...args) {
  const context = currentAuthContext();
  const tokenHash = portalSessionContext.getStore() ?? null;
  if (!context && !tokenHash) return rawPool.query(...args);
  const client = await rawPool.connect();
  try {
    await client.query('BEGIN');
    await setTransactionContext(client, context, tokenHash);
    const result = await client.query(...args);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

function statementText(statement) {
  return typeof statement === 'string' ? statement : statement?.text || '';
}

function contextBoundClient(client, context, tokenHash) {
  const query = client.query.bind(client);
  client.query = (...args) => {
    if ((!context && !tokenHash)
      || !/^\s*(BEGIN|START\s+TRANSACTION)\b/i.test(statementText(args[0]))) {
      return query(...args);
    }

    const callbackIndex = args.findIndex(
      (argument, index) => index > 0 && typeof argument === 'function',
    );
    if (callbackIndex !== -1) {
      const callbackArgs = [...args];
      const callback = callbackArgs[callbackIndex];
      callbackArgs[callbackIndex] = (...resultArgs) => {
        if (resultArgs[0]) return callback(...resultArgs);
        setTransactionContext(client, context, tokenHash)
          .then(() => callback(...resultArgs), (error) => callback(error));
      };
      return query(...callbackArgs);
    }

    return Promise.resolve(query(...args)).then(async (result) => {
      await setTransactionContext(client, context, tokenHash);
      return result;
    });
  };
  return client;
}

export const pool = new Proxy(rawPool, {
  get(target, property) {
    if (property === 'query') return queryWithAuthContext;
    if (property === 'connect') {
      return async (...args) => contextBoundClient(
        await target.connect(...args),
        currentAuthContext(),
        portalSessionContext.getStore() ?? null,
      );
    }
    return Reflect.get(target, property, target);
  },
});

export async function beginAuthenticatedTransaction(client, context = currentAuthContext()) {
  await client.query('BEGIN');
  if (context) await setTransactionContext(client, context, null);
}

export async function resolveAuthContext(authUserId, tenantId) {
  const { issuedAt, signature } = signDatabaseActor(authUserId);
  const { rows } = await rawPool.query(
    `SELECT app_auth.resolve_request_context(
      $1::uuid, $2::uuid, $3::bigint, $4::text
    ) AS context`,
    [authUserId, tenantId, issuedAt, signature],
  );
  if (!rows[0]?.context || typeof rows[0].context !== 'object') {
    throw new Error('The authorization context resolver returned an invalid result.');
  }
  return rows[0].context;
}

export { withAuthContext };
