import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import sharp from 'sharp';
import test, { after } from 'node:test';
import 'dotenv/config';
import { createCsrfToken, signAccessToken } from '../utils/authTokens.js';

const testDatabaseName = `ares_upload_test_${process.pid}_${randomBytes(4).toString('hex')}`;
const testOrigin = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',')[0].trim();
const unique = randomUUID();
const ownerPassword = 'Upload-Test-Owner-Passphrase-195!';
const customerPassword = 'Upload-Test-Customer-Passphrase-627!';
let uploadDirectory;
let testServer;
let connected = false;

process.env.IMAGE_STORAGE_DIR = await mkdtemp(path.join(os.tmpdir(), 'ares-image-upload-test-'));
uploadDirectory = process.env.IMAGE_STORAGE_DIR;

function databaseUri() {
  const username = process.env.MONGO_INITDB_ROOT_USERNAME;
  const password = process.env.MONGO_INITDB_ROOT_PASSWORD;
  const port = process.env.MONGO_HOST_PORT || '27017';
  if (!username || !password) throw new Error('Image upload tests require MongoDB credentials in backend/.env.');
  return `mongodb://${encodeURIComponent(username)}:${encodeURIComponent(password)}`
    + `@127.0.0.1:${port}/${testDatabaseName}?authSource=admin`;
}

function updateCookieJar(response, jar) {
  for (const line of response.headers.getSetCookie()) {
    const [pair, ...attributes] = line.split(';');
    const split = pair.indexOf('=');
    const name = pair.slice(0, split);
    if (attributes.some((item) => /max-age=0/i.test(item))) jar.delete(name);
    else jar.set(name, pair.slice(split + 1));
  }
}

async function request(baseUrl, route, { method = 'GET', jar = new Map(), csrfToken, body, form, origin = testOrigin } = {}) {
  const headers = { Origin: origin };
  if (jar.size) headers.Cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${route}`, {
    method, headers,
    body: form || (body === undefined ? undefined : JSON.stringify(body)),
  });
  updateCookieJar(response, jar);
  const text = await response.text();
  let responseBody = null;
  try { responseBody = text ? JSON.parse(text) : null; } catch { responseBody = text; }
  return { response, body: responseBody };
}

async function login(baseUrl, route, email, password) {
  const jar = new Map();
  const csrf = await request(baseUrl, '/api/auth/csrf', { jar });
  const result = await request(baseUrl, route, {
    method: 'POST', jar, csrfToken: csrf.body.csrfToken, body: { email, password },
  });
  assert.equal(result.response.status, 200);
  return { jar, csrfToken: result.body.csrfToken };
}

function existingCustomerSession(customer) {
  const { token, jwtId } = signAccessToken(customer);
  const csrfToken = createCsrfToken(jwtId);
  return { jar: new Map([['ares_access', token], ['ares_csrf', csrfToken]]), csrfToken };
}

async function imageBuffer(format = 'jpeg', width = 8, height = 8) {
  return sharp({ create: { width, height, channels: 3, background: { r: 175, g: 132, b: 82 } } })[format]().toBuffer();
}

async function upload(baseUrl, route, session, buffer, { name = 'untrusted.jpg', declaredType = 'image/jpeg', fields = {}, secondFile } = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, String(value));
  form.set('image', new Blob([buffer], { type: declaredType }), name);
  if (secondFile) form.append('image', new Blob([secondFile], { type: declaredType }), 'second.jpg');
  return request(baseUrl, route, { method: route.endsWith('/upload') ? 'POST' : 'PUT', jar: session?.jar || new Map(), csrfToken: session?.csrfToken, form });
}

test('secure image uploads enforce Owner access and safely store, serve, replace, and delete image files', async () => {
  await mongoose.connect(databaseUri(), { serverSelectionTimeoutMS: 5000 });
  connected = true;
  const [User, RevokedAccessToken, Trainer, GalleryImage, StoredImage, AdminAuditLog] = await Promise.all([
    import('../models/User.js'), import('../models/RevokedAccessToken.js'), import('../models/Trainer.js'),
    import('../models/GalleryImage.js'), import('../models/StoredImage.js'), import('../models/AdminAuditLog.js'),
  ]).then((modules) => modules.map((module) => module.default));
  for (const model of [User, RevokedAccessToken, Trainer, GalleryImage, StoredImage, AdminAuditLog]) {
    const collection = mongoose.connection.db.collection(model.collection.collectionName);
    for (const [keys, options] of model.schema.indexes()) await collection.createIndex(keys, options);
  }
  const owner = await User.create({ fullName: 'Upload Test Owner', email: `upload-owner-${unique}@example.test`,
    passwordHash: await bcrypt.hash(ownerPassword, 10), role: 'owner' });
  const customer = await User.create({ fullName: 'Upload Test Customer', email: `upload-customer-${unique}@example.test`,
    passwordHash: await bcrypt.hash(customerPassword, 10), role: 'customer' });
  const trainer = await Trainer.create({ name: 'Coach Virat', designation: 'Trainer', biography: 'Temporary test record', profileImage: 'https://example.test/placeholder.jpg' });
  const { default: app } = await import('../app.js');
  testServer = app.listen(0, '127.0.0.1');
  await once(testServer, 'listening');
  const baseUrl = `http://127.0.0.1:${testServer.address().port}`;
  const ownerSession = await login(baseUrl, '/api/owner/login', owner.email, ownerPassword);
  const customerSession = existingCustomerSession(customer);
  const jpeg = await imageBuffer('jpeg');

  const anonymous = await upload(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, null, jpeg);
  assert.equal(anonymous.response.status, 403);
  const customerDenied = await upload(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, customerSession, jpeg);
  assert.equal(customerDenied.response.status, 403);
  const csrfDenied = await request(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, { method: 'PUT', jar: ownerSession.jar, form: new FormData() });
  assert.equal(csrfDenied.response.status, 403);

  let previousTrainerFilename;
  let currentTrainerFilename;
  for (const [format, mime] of [['jpeg', 'image/jpeg'], ['png', 'image/png'], ['webp', 'image/webp']]) {
    const result = await upload(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, ownerSession,
      await imageBuffer(format), { name: '../not-trusted.exe', declaredType: mime });
    assert.equal(result.response.status, 200, JSON.stringify(result.body));
    assert.match(result.body.item.profileImage, /^\/api\/media\/[0-9a-f-]{36}\.(jpg|png|webp)$/);
    const storedFile = path.basename(result.body.item.profileImage);
    currentTrainerFilename = storedFile;
    assert.ok(!storedFile.includes('not-trusted'));
    const onDisk = await stat(path.join(uploadDirectory, storedFile));
    assert.ok(onDisk.isFile());
    const publicImage = await request(baseUrl, result.body.item.profileImage);
    assert.equal(publicImage.response.status, 200);
    assert.equal(publicImage.response.headers.get('x-content-type-options'), 'nosniff');
    if (previousTrainerFilename) await assert.rejects(stat(path.join(uploadDirectory, previousTrainerFilename)), { code: 'ENOENT' });
    previousTrainerFilename = storedFile;
  }

  assert.equal(await StoredImage.countDocuments(), 1);
  const invalidBytes = await upload(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, ownerSession,
    Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), { name: 'image.svg', declaredType: 'image/jpeg' });
  assert.equal(invalidBytes.response.status, 415);
  const spoof = await upload(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, ownerSession,
    jpeg, { declaredType: 'image/png' });
  assert.equal(spoof.response.status, 415);
  const corrupt = await upload(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, ownerSession,
    Buffer.from([0xff, 0xd8, 0xff, 0, 1]), { declaredType: 'image/jpeg' });
  assert.equal(corrupt.response.status, 400);
  const oversized = await upload(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, ownerSession,
    Buffer.alloc(5 * 1024 * 1024 + 1), { declaredType: 'image/jpeg' });
  assert.equal(oversized.response.status, 413);
  const oversizedDimensions = await upload(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, ownerSession,
    await imageBuffer('png', 5001, 5000), { declaredType: 'image/png' });
  assert.equal(oversizedDimensions.response.status, 400);
  const multipleFiles = await upload(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, ownerSession,
    jpeg, { secondFile: jpeg });
  assert.equal(multipleFiles.response.status, 400);

  const createdGallery = await upload(baseUrl, '/api/admin/gallery/upload', ownerSession, jpeg, {
    fields: { category: 'facility', title: 'Upload test photo' },
  });
  assert.equal(createdGallery.response.status, 201, JSON.stringify(createdGallery.body));
  const galleryFileBefore = path.basename(createdGallery.body.item.imageUrl);
  const replacement = await upload(baseUrl, `/api/admin/gallery/${createdGallery.body.item.id}/image`, ownerSession,
    await imageBuffer('webp'), { declaredType: 'image/webp' });
  assert.equal(replacement.response.status, 200);
  await assert.rejects(stat(path.join(uploadDirectory, galleryFileBefore)), { code: 'ENOENT' });

  const galleryRecord = await GalleryImage.findById(createdGallery.body.item.id);
  galleryRecord.isActive = false;
  await galleryRecord.save();
  const hiddenMedia = await request(baseUrl, replacement.body.item.imageUrl);
  assert.equal(hiddenMedia.response.status, 404);
  galleryRecord.isActive = true;
  await galleryRecord.save();
  const activeMedia = await request(baseUrl, replacement.body.item.imageUrl);
  assert.equal(activeMedia.response.status, 200);

  const publicTrainer = await request(baseUrl, '/api/public/trainers');
  assert.equal(publicTrainer.response.status, 200);
  assert.equal('profileImageFile' in publicTrainer.body.items.find((item) => item.id === String(trainer._id)), false);
  assert.equal('imageFile' in createdGallery.body.item, false);

  const pathTraversal = await request(baseUrl, '/api/media/%2e%2e%2f..%2fpackage.json');
  assert.equal(pathTraversal.response.status, 404);
  const unauthorizedDelete = await request(baseUrl, `/api/admin/gallery/${createdGallery.body.item.id}`, {
    method: 'DELETE', jar: customerSession.jar, csrfToken: customerSession.csrfToken,
  });
  assert.equal(unauthorizedDelete.response.status, 403);

  const galleryDelete = await request(baseUrl, `/api/admin/gallery/${createdGallery.body.item.id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(galleryDelete.response.status, 204);
  const deletedImageResponse = await request(baseUrl, replacement.body.item.imageUrl);
  assert.equal(deletedImageResponse.response.status, 404);
  await assert.rejects(stat(path.join(uploadDirectory, path.basename(replacement.body.item.imageUrl))), { code: 'ENOENT' });

  const trainerDelete = await request(baseUrl, `/api/admin/trainers/${trainer._id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(trainerDelete.response.status, 204);
  await assert.rejects(stat(path.join(uploadDirectory, currentTrainerFilename)), { code: 'ENOENT' });
  assert.equal((await readdir(uploadDirectory)).length, 0);

  const logs = await AdminAuditLog.find({ adminUser: owner._id });
  assert.ok(logs.some((entry) => entry.action === 'trainer.profile_image.replace'));
  assert.ok(logs.some((entry) => entry.action === 'galleryImage.upload'));
});

after(async () => {
  if (testServer?.listening) await new Promise((resolve) => testServer.close(resolve));
  if (connected) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (uploadDirectory) await rm(uploadDirectory, { recursive: true, force: true });
});
