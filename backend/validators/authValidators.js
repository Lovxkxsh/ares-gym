import { emailPattern } from '../models/schemaHelpers.js';

function isPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOnlyKeys(value, keys) {
  return isPlainObject(value) && Object.keys(value).every((key) => keys.includes(key));
}

function validEmail(value) {
  return typeof value === 'string'
    && value.length <= 254
    && emailPattern.test(value.trim());
}

function validPassword(value, { requireStrong = false } = {}) {
  if (typeof value !== 'string' || value.includes('\0')) return false;
  const length = [...value].length;
  const bytes = Buffer.byteLength(value, 'utf8');
  if (length < (requireStrong ? 12 : 1) || length > 72 || bytes > 72) return false;
  if (!requireStrong) return true;

  const classes = [/[a-z]/.test(value), /[A-Z]/.test(value), /[0-9]/.test(value), /[^A-Za-z0-9]/.test(value)];
  return classes.filter(Boolean).length >= 3;
}

function validFullName(value) {
  return typeof value === 'string'
    && value.trim().length >= 2
    && value.trim().length <= 120
    && !/[\u0000-\u001f\u007f]/.test(value);
}

function validateCredentials(request, response, next, { registration = false } = {}) {
  const allowedKeys = registration ? ['fullName', 'email', 'password'] : ['email', 'password'];
  const body = request.body;
  const valid = hasOnlyKeys(body, allowedKeys)
    && (!registration || validFullName(body.fullName))
    && validEmail(body.email)
    && validPassword(body.password, { requireStrong: registration });

  if (!valid) {
    response.status(400).json({
      status: 'error',
      message: registration
        ? 'Provide a valid name, email, and strong password.'
        : 'Provide a valid email and password.',
    });
    return;
  }

  request.validatedBody = {
    ...(registration ? { fullName: body.fullName.trim() } : {}),
    email: body.email.trim().toLowerCase(),
    password: body.password,
  };
  next();
}

export function validateRegistration(request, response, next) {
  validateCredentials(request, response, next, { registration: true });
}

export function validateLogin(request, response, next) {
  validateCredentials(request, response, next);
}

export const validateOwnerSetup = validateRegistration;
