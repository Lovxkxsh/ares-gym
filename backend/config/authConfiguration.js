export const ACCESS_COOKIE_NAME = 'ares_access';
export const CSRF_COOKIE_NAME = 'ares_csrf';
export const JWT_ISSUER = 'ares-premium-fitness';
export const JWT_AUDIENCE = 'ares-premium-fitness-api';
export const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const CSRF_TOKEN_TTL_SECONDS = 2 * 60 * 60;

function requireSecret(name) {
  const value = process.env[name];
  if (typeof value !== 'string' || Buffer.byteLength(value, 'utf8') < 32) {
    throw new Error(`${name} must be configured with at least 32 bytes of random secret material.`);
  }
  return value;
}

export function getJwtSecret() {
  return requireSecret('JWT_SECRET');
}

export function getCsrfSecret() {
  return requireSecret('CSRF_SECRET');
}

export function getOwnerSetupToken() {
  const value = process.env.OWNER_SETUP_TOKEN;
  if (typeof value !== 'string' || Buffer.byteLength(value, 'utf8') < 32) return null;
  return value;
}

export function getAccessTokenTtlSeconds() {
  const value = Number(process.env.JWT_ACCESS_TTL_SECONDS || DEFAULT_ACCESS_TOKEN_TTL_SECONDS);
  if (!Number.isInteger(value) || value < 60 || value > 3600) {
    throw new Error('JWT_ACCESS_TTL_SECONDS must be an integer between 60 and 3600.');
  }
  return value;
}

export function getBcryptRounds() {
  const value = Number(process.env.BCRYPT_ROUNDS || 12);
  if (!Number.isInteger(value) || value < 10 || value > 15) {
    throw new Error('BCRYPT_ROUNDS must be an integer between 10 and 15.');
  }
  return value;
}

export function assertAuthConfiguration() {
  getJwtSecret();
  getCsrfSecret();
  getAccessTokenTtlSeconds();
  getBcryptRounds();
  getCookieSettings({ httpOnly: true, maxAge: 1000 });
}

export function getCookieSettings({ httpOnly, maxAge }) {
  const sameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();
  if (!['lax', 'strict', 'none'].includes(sameSite)) {
    throw new Error('COOKIE_SAME_SITE must be either lax, strict, or none.');
  }

  const secure =
    process.env.NODE_ENV === 'production' ||
    process.env.COOKIE_SECURE === 'true' ||
    sameSite === 'none';

  return {
    httpOnly,
    secure,
    sameSite,
    path: '/',
    maxAge,
  };
}
