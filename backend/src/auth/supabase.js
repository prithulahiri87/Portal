import {
  createHmac,
  createPublicKey,
  timingSafeEqual,
  verify as verifySignature,
} from 'node:crypto';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_TOKEN_LENGTH = 16_384;
const CLOCK_TOLERANCE_SECONDS = 30;
const JWKS_CACHE_MS = 5 * 60 * 1000;

let jwksCache = null;
let jwksRequest = null;

export class TokenVerificationError extends Error {}

function decodeSegment(segment) {
  try {
    return Buffer.from(segment, 'base64url');
  } catch (error) {
    throw new TokenVerificationError('Malformed bearer token.', { cause: error });
  }
}

function parseJson(segment) {
  try {
    const value = JSON.parse(decodeSegment(segment).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('JWT segment must be an object.');
    }
    return value;
  } catch (error) {
    if (error instanceof TokenVerificationError) throw error;
    throw new TokenVerificationError('Malformed bearer token.', { cause: error });
  }
}

function derInteger(raw) {
  let value = Buffer.from(raw);
  while (value.length > 1 && value[0] === 0) value = value.subarray(1);
  if (value[0] & 0x80) value = Buffer.concat([Buffer.from([0]), value]);
  return Buffer.concat([Buffer.from([0x02, value.length]), value]);
}

function es256SignatureToDer(signature) {
  if (signature.length !== 64) {
    throw new TokenVerificationError('Malformed ES256 signature.');
  }
  const r = derInteger(signature.subarray(0, 32));
  const s = derInteger(signature.subarray(32));
  const body = Buffer.concat([r, s]);
  return Buffer.concat([Buffer.from([0x30, body.length]), body]);
}

async function loadJwks(url, forceRefresh = false) {
  if (!forceRefresh && jwksCache && jwksCache.expiresAt > Date.now()) {
    return jwksCache.keys;
  }
  if (jwksRequest) return jwksRequest;
  jwksRequest = (async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Supabase JWKS endpoint returned ${response.status}.`);
    const payload = await response.json();
    if (!Array.isArray(payload.keys)) throw new Error('Supabase JWKS response is malformed.');
    jwksCache = { keys: payload.keys, expiresAt: Date.now() + JWKS_CACHE_MS };
    return payload.keys;
  })();
  try {
    return await jwksRequest;
  } finally {
    jwksRequest = null;
  }
}

async function signingKey(jwksUrl, header) {
  let keys;
  try {
    keys = await loadJwks(jwksUrl);
  } catch {
    throw new TokenVerificationError('Supabase signing keys are unavailable.');
  }
  let key = keys.find((candidate) => (
    candidate.kid === header.kid
    && (!candidate.alg || candidate.alg === header.alg)
    && (!candidate.use || candidate.use === 'sig')
  ));
  if (!key) {
    try {
      keys = await loadJwks(jwksUrl, true);
    } catch {
      throw new TokenVerificationError('Supabase signing keys are unavailable.');
    }
    key = keys.find((candidate) => (
      candidate.kid === header.kid
      && (!candidate.alg || candidate.alg === header.alg)
      && (!candidate.use || candidate.use === 'sig')
    ));
  }
  if (!key) throw new TokenVerificationError('No matching Supabase signing key exists.');
  return key;
}

function audienceMatches(aud, expected) {
  return aud === expected || (Array.isArray(aud) && aud.includes(expected));
}

function verifyHmac(signingInput, signature, secret) {
  const expected = createHmac('sha256', secret).update(signingInput).digest();
  return expected.length === signature.length && timingSafeEqual(expected, signature);
}

export class SupabaseTokenVerifier {
  constructor({
    supabaseUrl,
    issuer,
    audience = 'authenticated',
    legacyJwtSecret,
    jwksLoader,
  }) {
    const baseUrl = String(supabaseUrl ?? '').trim().replace(/\/+$/, '');
    if (!baseUrl) throw new Error('SUPABASE_URL is required for token verification.');
    this.issuer = String(issuer || `${baseUrl}/auth/v1`).replace(/\/+$/, '');
    this.audience = audience;
    this.legacyJwtSecret = legacyJwtSecret || null;
    this.jwksUrl = `${baseUrl}/auth/v1/.well-known/jwks.json`;
    this.jwksLoader = jwksLoader || signingKey;
  }

  static fromEnvironment(env = process.env) {
    return new SupabaseTokenVerifier({
      supabaseUrl: env.SUPABASE_URL,
      issuer: env.SUPABASE_AUTH_ISSUER,
      audience: env.SUPABASE_AUTH_AUDIENCE || 'authenticated',
      legacyJwtSecret: env.SUPABASE_JWT_SECRET,
    });
  }

  async verify(token) {
    if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
      throw new TokenVerificationError('Invalid bearer token.');
    }
    const parts = token.split('.');
    if (parts.length !== 3) throw new TokenVerificationError('Malformed bearer token.');
    const [encodedHeader, encodedClaims, encodedSignature] = parts;
    const header = parseJson(encodedHeader);
    const claims = parseJson(encodedClaims);
    const signature = decodeSegment(encodedSignature);
    const signingInput = Buffer.from(`${encodedHeader}.${encodedClaims}`);
    let validSignature = false;

    try {
      if (header.alg === 'ES256') {
        const jwk = await this.jwksLoader(this.jwksUrl, header);
        const key = createPublicKey({ key: jwk, format: 'jwk' });
        validSignature = verifySignature(
          'sha256',
          signingInput,
          { key, dsaEncoding: 'der' },
          es256SignatureToDer(signature),
        );
      } else if (header.alg === 'RS256') {
        const jwk = await this.jwksLoader(this.jwksUrl, header);
        const key = createPublicKey({ key: jwk, format: 'jwk' });
        validSignature = verifySignature('RSA-SHA256', signingInput, key, signature);
      } else if (header.alg === 'HS256' && this.legacyJwtSecret) {
        validSignature = verifyHmac(signingInput, signature, this.legacyJwtSecret);
      } else {
        throw new TokenVerificationError('Unsupported token signing algorithm.');
      }
    } catch (error) {
      if (error instanceof TokenVerificationError) throw error;
      throw new TokenVerificationError('Bearer token signature is invalid.', { cause: error });
    }

    if (!validSignature) throw new TokenVerificationError('Bearer token signature is invalid.');
    const now = Math.floor(Date.now() / 1000);
    if (
      claims.iss !== this.issuer
      || !audienceMatches(claims.aud, this.audience)
      || typeof claims.sub !== 'string'
      || !UUID_PATTERN.test(claims.sub)
      || !Number.isInteger(claims.exp)
      || claims.exp <= now - CLOCK_TOLERANCE_SECONDS
      || !Number.isInteger(claims.iat)
      || claims.iat > now + CLOCK_TOLERANCE_SECONDS
      || (claims.nbf !== undefined && (
        !Number.isInteger(claims.nbf) || claims.nbf > now + CLOCK_TOLERANCE_SECONDS
      ))
    ) {
      throw new TokenVerificationError('Bearer token claims are invalid or expired.');
    }
    return claims;
  }
}
