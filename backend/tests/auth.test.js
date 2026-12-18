import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import test, { after } from 'node:test';
import 'dotenv/config';
import User from '../models/User.js';
import RevokedAccessToken from '../models/RevokedAccessToken.js';
import { getCookieSettings, JWT_AUDIENCE, JWT_ISSUER } from '../config/authConfiguration.js';

const testDatabaseName = `ares_auth_test_${process.pid}_${randomBytes(4).toString('hex')}`;
const testOrigin = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',')[0].trim();
let testServer;
let connectedToTestDatabase = false;

function buildTestDatabaseUri() {
  const username = process.env.MONGO_INITDB_ROOT_USERNAME;
  const password = process.env.MONGO_INITDB_ROOT_PASSWORD;
  const port = process.env.MONGO_HOST_PORT || '27017';
  if (!username || !password) throw new Error('Authentication tests require local MongoDB credentials in backend/.env.');
  return `mongodb://${encodeURIComponent(username)}:${encodeURIComponent(password)}`
    + `@127.0.0.1:${port}/${testDatabaseName}?authSource=admin`;
}

function updateCookieJar(response, jar) {
  for (const line of response.headers.getSetCookie()) {
    const [pair, ...attributes] = line.split(';');
    const separator = pair.indexOf('=');
    const name = pair.slice(0, separator);
    if (attributes.some((attribute) => /max-age=0/i.test(attribute)
      || /expires=thu, 01 jan 1970/i.test(attribute))) jar.delete(name);
    else jar.set(name, pair.slice(separator + 1));
  }
}

async function apiRequest(baseUrl, path, {
  method = 'GET', body, jar = new Map(), csrfToken, headers: extraHeaders = {}, origin = testOrigin,
} = {}) {
  const headers = { Origin: origin, ...extraHeaders };
  if (jar.size) headers.Cookie = [...jar].map(([key, value]) => `${key}=${value}`).join('; ');
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  const response = await fetch(`${baseUrl}${path}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  updateCookieJar(response, jar);
  const text = await response.text();
  return { response, body: text ? JSON.parse(text) : null, jar };
}

async function startTestServer() {
  const { default: app } = await import('../app.js');
  const { warmAuthServices } = await import('../services/authService.js');
  await warmAuthServices();
  testServer = app.listen(0, '127.0.0.1');
  await once(testServer, 'listening');
  return `http://127.0.0.1:${testServer.address().port}`;
}

after(async () => {
  if (testServer?.listening) await new Promise((resolve) => testServer.close(resolve));
  if (connectedToTestDatabase) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

test('customer accounts are disabled while Owner setup, login, cookies, CSRF, and rate limits remain secure', async () => {
  await mongoose.connect(buildTestDatabaseUri(), { serverSelectionTimeoutMS: 5000 });
  connectedToTestDatabase = true;
  const users = mongoose.connection.db.collection('users');
  for (const [keys, options] of User.schema.indexes()) await users.createIndex(keys, options);
  const revokedTokens = mongoose.connection.db.collection('revoked_access_tokens');
  for (const [keys, options] of RevokedAccessToken.schema.indexes()) await revokedTokens.createIndex(keys, options);

  const baseUrl = await startTestServer();
  const anonymousJar = new Map();
  const csrf = await apiRequest(baseUrl, '/api/auth/csrf', { jar: anonymousJar });
  assert.equal(csrf.response.status, 200);
  assert.equal(typeof csrf.body.csrfToken, 'string');

  for (const [method, path, body] of [
    ['POST', '/api/auth/register', { fullName: 'Customer', email: 'customer@example.test', password: 'Strong-test-Passphrase-123!' }],
    ['POST', '/api/auth/login', { email: 'customer@example.test', password: 'Strong-test-Passphrase-123!' }],
  ]) {
    const response = await apiRequest(baseUrl, path, {
      method, jar: anonymousJar, csrfToken: csrf.body.csrfToken, body,
    });
    assert.equal(response.response.status, 404);
  }
  assert.equal((await apiRequest(baseUrl, '/api/auth/me')).response.status, 404);
  assert.equal(await User.countDocuments({ role: 'customer' }), 0);

  const missingCsrfLogout = await apiRequest(baseUrl, '/api/auth/logout', { method: 'POST' });
  assert.equal(missingCsrfLogout.response.status, 403);

  const ownerSetupToken = process.env.OWNER_SETUP_TOKEN;
  assert.ok(ownerSetupToken && Buffer.byteLength(ownerSetupToken) >= 32);
  const ownerCredentials = {
    fullName: 'Initial Test Owner',
    email: `owner-${randomUUID()}@example.test`,
    password: 'Owner-Strong-Test-Passphrase-319!',
  };
  const badSetup = await apiRequest(baseUrl, '/api/owner/setup', {
    method: 'POST', jar: anonymousJar, csrfToken: csrf.body.csrfToken,
    headers: { Authorization: 'Bearer invalid-setup-secret' }, body: ownerCredentials,
  });
  assert.equal(badSetup.response.status, 401);
  const ownerSetup = await apiRequest(baseUrl, '/api/owner/setup', {
    method: 'POST', jar: anonymousJar, csrfToken: csrf.body.csrfToken,
    headers: { Authorization: `Bearer ${ownerSetupToken}` }, body: ownerCredentials,
  });
  assert.equal(ownerSetup.response.status, 201);
  assert.equal(ownerSetup.body.user.role, 'owner');
  assert.equal('passwordHash' in ownerSetup.body.user, false);
  assert.equal('accessToken' in ownerSetup.body, false);
  const storedOwner = await User.findOne({ email: ownerCredentials.email }).select('+passwordHash');
  assert.equal(await bcrypt.compare(ownerCredentials.password, storedOwner.passwordHash), true);

  const ownerLogin = await apiRequest(baseUrl, '/api/owner/login', {
    method: 'POST', jar: anonymousJar, csrfToken: ownerSetup.body.csrfToken,
    body: { email: ownerCredentials.email, password: ownerCredentials.password },
  });
  assert.equal(ownerLogin.response.status, 200);
  assert.equal(ownerLogin.body.user.role, 'owner');
  assert.equal('accessToken' in ownerLogin.body, false);
  const accessCookie = ownerLogin.response.headers.getSetCookie().find((line) => line.startsWith('ares_access='));
  assert.match(accessCookie, /HttpOnly/i);
  assert.match(accessCookie, /SameSite=Lax/i);
  const ownerMe = await apiRequest(baseUrl, '/api/owner/me', { jar: anonymousJar });
  assert.equal(ownerMe.response.status, 200);
  const adminAccess = await apiRequest(baseUrl, '/api/admin/dashboard', { jar: anonymousJar });
  assert.equal(adminAccess.response.status, 200);

  const badOwnerLogin = await apiRequest(baseUrl, '/api/owner/login', {
    method: 'POST', jar: anonymousJar, csrfToken: ownerLogin.body.csrfToken,
    body: { email: ownerCredentials.email, password: 'Wrong-Owner-Password-123!' },
  });
  assert.equal(badOwnerLogin.response.status, 401);
  const ownerLogout = await apiRequest(baseUrl, '/api/owner/logout', {
    method: 'POST', jar: anonymousJar, csrfToken: ownerLogin.body.csrfToken,
  });
  assert.equal(ownerLogout.response.status, 200);
  assert.equal(anonymousJar.has('ares_access'), false);
  assert.equal(anonymousJar.has('ares_csrf'), false);

  const refreshedCsrf = await apiRequest(baseUrl, '/api/auth/csrf', { jar: anonymousJar });
  for (let attempt = 0; attempt < 9; attempt += 1) {
    const result = await apiRequest(baseUrl, '/api/owner/login', {
      method: 'POST', jar: anonymousJar, csrfToken: refreshedCsrf.body.csrfToken,
      body: { email: ownerCredentials.email, password: 'Wrong-Owner-Password-123!' },
    });
    if (attempt < 8) assert.equal(result.response.status, 401);
    else assert.equal(result.response.status, 429);
  }

  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  assert.equal(getCookieSettings({ httpOnly: true, maxAge: 1000 }).secure, true);
  if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previousNodeEnv;
});
