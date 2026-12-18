import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import app from '../app.js';

async function startTestServer(t) {
  const server = app.listen(0, '127.0.0.1');
  const listening = once(server, 'listening');
  await listening;
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const { port } = server.address();
  return `http://127.0.0.1:${port}`;
}

test('health endpoint returns service and database state', async (t) => {
  const baseUrl = await startTestServer(t);
  const origin = (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')[0]
    .trim();
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: origin },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
  assert.equal(typeof body.database, 'string');
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.equal(response.headers.get('x-powered-by'), null);
});

test('CORS rejects origins outside the configured allowlist', async (t) => {
  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'https://not-allowed.invalid' },
  });
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.match(body.message, /CORS policy/);
});

test('unknown routes use the centralized JSON 404 response', async (t) => {
  const baseUrl = await startTestServer(t);
  const response = await fetch(`${baseUrl}/api/not-a-route`);
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.status, 'error');
});
