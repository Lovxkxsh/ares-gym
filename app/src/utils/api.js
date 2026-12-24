const API_BASE_URL = import.meta.env.DEV
  ? (import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000').replace(/\/$/, '')
  : '';

export function apiUrl(path) {
  return `${API_BASE_URL}${path}`;
}

export function publicAssetUrl(path) {
  if (typeof path !== 'string' || !path) return '';
  return path.startsWith('/') ? apiUrl(path) : path;
}

export async function getCsrfToken() {
  const response = await fetch(apiUrl('/api/auth/csrf'), { credentials: 'include' });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.csrfToken) {
    throw new Error(payload.message || 'Could not prepare a secure enquiry request.');
  }
  return payload.csrfToken;
}

export async function apiGet(path) {
  const response = await fetch(apiUrl(path), { credentials: 'include' });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || 'Could not load website information.');
    error.status = response.status;
    throw error;
  }
  return payload;
}

export async function apiWrite(method, path, data, csrfToken, idempotencyKey) {
  const response = await fetch(apiUrl(path), {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify(data),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || 'The request could not be completed. Please try again.');
    error.status = response.status;
    throw error;
  }
  return payload;
}

export const apiPost = (path, data, csrfToken, idempotencyKey) =>
  apiWrite('POST', path, data, csrfToken, idempotencyKey);
export const apiPatch = (path, data, csrfToken) => apiWrite('PATCH', path, data, csrfToken);
export async function apiUpload(method, path, formData, csrfToken) {
  const response = await fetch(apiUrl(path), {
    method,
    credentials: 'include',
    headers: { 'X-CSRF-Token': csrfToken },
    body: formData,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || 'The image upload could not be completed. Please try again.');
    error.status = response.status;
    throw error;
  }
  return payload;
}
export const apiDelete = async (path, csrfToken) => {
  const response = await fetch(apiUrl(path), {
    method: 'DELETE', credentials: 'include', headers: { 'X-CSRF-Token': csrfToken },
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const error = new Error(payload.message || 'The request could not be completed. Please try again.');
    error.status = response.status;
    throw error;
  }
};
