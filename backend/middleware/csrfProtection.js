import { isValidCsrfToken, getCsrfSessionId } from '../utils/authTokens.js';
import { CSRF_COOKIE_NAME } from '../config/authConfiguration.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

function allowedOrigin(request) {
  const allowed = (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const origin = request.get('origin');
  if (origin) return allowed.includes(origin);

  const referer = request.get('referer');
  if (!referer) return true;
  try {
    return allowed.includes(new URL(referer).origin);
  } catch {
    return false;
  }
}

export function csrfProtection(request, response, next) {
  if (safeMethods.has(request.method)) {
    next();
    return;
  }

  if (!allowedOrigin(request)) {
    response.status(403).json({ status: 'error', message: 'Request origin is not allowed.' });
    return;
  }

  const cookieToken = request.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = request.get('x-csrf-token');
  if (!cookieToken || !headerToken || cookieToken !== headerToken
    || !isValidCsrfToken(headerToken, getCsrfSessionId(request))) {
    response.status(403).json({ status: 'error', message: 'A valid CSRF token is required.' });
    return;
  }

  next();
}
