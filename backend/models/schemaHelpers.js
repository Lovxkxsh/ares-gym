export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validatePhoneNumber(value) {
  if (value == null || value === '') return true;
  if (!/^\+?[0-9\s().-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function validateImageLocation(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (/^\/api\/media\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(value)) return true;
  if (value.startsWith('/uploads/')) {
    return !value.includes('..') && !value.includes('\\');
  }

  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}
