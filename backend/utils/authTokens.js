import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import {
  ACCESS_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  CSRF_TOKEN_TTL_SECONDS,
  JWT_AUDIENCE,
  JWT_ISSUER,
  getAccessTokenTtlSeconds,
  getCsrfSecret,
  getJwtSecret,
  getCookieSettings,
} from '../config/authConfiguration.js';

export function signAccessToken(user) {
  const jwtId = randomUUID();
  const token = jwt.sign(
    { role: user.role },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      subject: String(user._id),
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      jwtid: jwtId,
      expiresIn: getAccessTokenTtlSeconds(),
    },
  );
  return { token, jwtId };
}

export function verifyAccessToken(token, { ignoreExpiration = false } = {}) {
  return jwt.verify(token, getJwtSecret(), {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    ignoreExpiration,
  });
}

function csrfSignature(sessionId, nonce, expiresAt) {
  return createHmac('sha256', getCsrfSecret())
    .update(`${sessionId}.${nonce}.${expiresAt}`)
    .digest('base64url');
}

export function createCsrfToken(sessionId = 'anonymous') {
  const nonce = randomBytes(32).toString('base64url');
  const expiresAt = Math.floor(Date.now() / 1000) + CSRF_TOKEN_TTL_SECONDS;
  return `${nonce}.${expiresAt}.${csrfSignature(sessionId, nonce, expiresAt)}`;
}

export function isValidCsrfToken(token, sessionId = 'anonymous') {
  if (typeof token !== 'string' || token.length > 256) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [nonce, expiresText, suppliedSignature] = parts;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(nonce) || !/^\d{10}$/.test(expiresText)) return false;

  const expiresAt = Number(expiresText);
  const now = Math.floor(Date.now() / 1000);
  if (expiresAt <= now || expiresAt > now + CSRF_TOKEN_TTL_SECONDS) return false;

  const expected = Buffer.from(csrfSignature(sessionId, nonce, expiresText));
  const supplied = Buffer.from(suppliedSignature);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export function issueAuthCookies(response, user) {
  const { token, jwtId } = signAccessToken(user);
  const ttlSeconds = getAccessTokenTtlSeconds();
  const csrfToken = createCsrfToken(jwtId);

  response.cookie(ACCESS_COOKIE_NAME, token, getCookieSettings({
    httpOnly: true,
    maxAge: ttlSeconds * 1000,
  }));
  response.cookie(CSRF_COOKIE_NAME, csrfToken, getCookieSettings({
    httpOnly: false,
    maxAge: CSRF_TOKEN_TTL_SECONDS * 1000,
  }));

  return csrfToken;
}

export function clearAuthCookies(response) {
  const accessSettings = getCookieSettings({ httpOnly: true, maxAge: undefined });
  const csrfSettings = getCookieSettings({ httpOnly: false, maxAge: undefined });
  response.clearCookie(ACCESS_COOKIE_NAME, accessSettings);
  response.clearCookie(CSRF_COOKIE_NAME, csrfSettings);
}

export function issueCsrfCookie(response, sessionId = 'anonymous') {
  const csrfToken = createCsrfToken(sessionId);
  response.cookie(CSRF_COOKIE_NAME, csrfToken, getCookieSettings({
    httpOnly: false,
    maxAge: CSRF_TOKEN_TTL_SECONDS * 1000,
  }));
  return csrfToken;
}

export function getCsrfSessionId(request) {
  const accessCookie = request.cookies?.[ACCESS_COOKIE_NAME];
  if (!accessCookie) return 'anonymous';

  try {
    const payload = verifyAccessToken(accessCookie, { ignoreExpiration: true });
    return typeof payload.jti === 'string' ? payload.jti : 'anonymous';
  } catch {
    return 'anonymous';
  }
}
