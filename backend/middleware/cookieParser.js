import { parseCookie } from 'cookie';

export function cookieParser(request, _response, next) {
  try {
    request.cookies = parseCookie(request.headers.cookie || '');
    next();
  } catch (error) {
    error.statusCode = 400;
    next(error);
  }
}
