import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import sharp from 'sharp';
import test, { after } from 'node:test';
import 'dotenv/config';
import { createCsrfToken, signAccessToken } from '../utils/authTokens.js';
import { v2 as cloudinary } from 'cloudinary';
import { PassThrough } from 'node:stream';

// Mock Cloudinary to avoid real API calls; never require CLOUDINARY_API_KEY/SECRET
const cloudinaryUploads = new Map();
const destroyedPublicIds = new Set();

cloudinary.uploader.upload_stream = (options, callback) => {
  const stream = new PassThrough();
  const publicId = options.public_id || `mock-${randomUUID()}`;
  const secureUrl = `https://res.cloudinary.com/mock-cloud/image/upload/${publicId}`;
  cloudinaryUploads.set(publicId, { public_id: publicId, secure_url: secureUrl });
  callback(null, { public_id: publicId, secure_url: secureUrl });
  return stream;
};

cloudinary.uploader.destroy = async (publicId) => {
  destroyedPublicIds.add(publicId);
  cloudinaryUploads.delete(publicId);
  return { result: 'ok' };
};

function publicIdFromUrl(url) {
  return url.split('/').pop();
}

const testDatabaseName = `ares_upload_test_${process.pid}_${randomBytes(4).toString('hex')}`;
const testOrigin = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',')[0].trim();
const unique = randomUUID();
const ownerPassword = 'Upload-Test-Owner-Passphrase-195!';
const customerPassword = 'Upload-Test-Customer-Passphrase-627!';
let testServer;
let connected = false;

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

async function request(baseUrl, route, { method = 'GET', jar = new Map(), csrfToken, body, form, origin = testOrigin, redirect = 'follow' } = {}) {
  const headers = { Origin: origin };
  if (jar.size) headers.Cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${route}`, {
    method, headers, redirect,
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

  let previousTrainerUrl;
  let currentTrainerUrl;
  for (const [format, mime] of [['jpeg', 'image/jpeg'], ['png', 'image/png'], ['webp', 'image/webp']]) {
    const result = await upload(baseUrl, `/api/admin/trainers/${trainer._id}/profile-image`, ownerSession,
      await imageBuffer(format), { name: '../not-trusted.exe', declaredType: mime });
    assert.equal(result.response.status, 200, JSON.stringify(result.body));
    assert.match(result.body.item.profileImage, /^https:\/\/res\.cloudinary\.com\/mock-cloud\/image\/upload\/[0-9a-f-]{36}$/);
    assert.ok(!result.body.item.profileImage.includes('not-trusted'));
    currentTrainerUrl = result.body.item.profileImage;

    // Verify media endpoint redirects to Cloudinary URL
    const stored = await StoredImage.findOne({ secureUrl: currentTrainerUrl });
    assert.ok(stored, `StoredImage not found for ${currentTrainerUrl}`);
    assert.ok(stored.cloudinaryPublicId, 'StoredImage missing cloudinaryPublicId');
    const mediaResponse = await request(baseUrl, `/api/media/${stored.filename}`, { redirect: 'manual' });
    assert.equal(mediaResponse.response.status, 302);
    assert.equal(mediaResponse.response.headers.get('location'), currentTrainerUrl);

    if (previousTrainerUrl) {
      assert.ok(destroyedPublicIds.has(publicIdFromUrl(previousTrainerUrl)), `Expected Cloudinary destroy for ${previousTrainerUrl}`);
    }
    previousTrainerUrl = currentTrainerUrl;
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
  const galleryUrlBefore = createdGallery.body.item.imageUrl;
  const storedBefore = await StoredImage.findOne({ secureUrl: galleryUrlBefore });
  assert.ok(storedBefore, `StoredImage not found for ${galleryUrlBefore}`);
  const replacement = await upload(baseUrl, `/api/admin/gallery/${createdGallery.body.item.id}/image`, ownerSession,
    await imageBuffer('webp'), { declaredType: 'image/webp' });
  assert.equal(replacement.response.status, 200);
  assert.ok(destroyedPublicIds.has(publicIdFromUrl(galleryUrlBefore)), `Expected Cloudinary destroy for replaced gallery image ${galleryUrlBefore}`);
  const storedReplacement = await StoredImage.findOne({ secureUrl: replacement.body.item.imageUrl });
  assert.ok(storedReplacement, `StoredImage not found for ${replacement.body.item.imageUrl}`);
  const replacementMediaUrl = `/api/media/${storedReplacement.filename}`;

  const galleryRecord = await GalleryImage.findById(createdGallery.body.item.id);
  galleryRecord.isActive = false;
  await galleryRecord.save();
  const hiddenMedia = await request(baseUrl, replacementMediaUrl, { redirect: 'manual' });
  assert.equal(hiddenMedia.response.status, 404);
  galleryRecord.isActive = true;
  await galleryRecord.save();
  const activeMedia = await request(baseUrl, replacementMediaUrl, { redirect: 'manual' });
  assert.equal(activeMedia.response.status, 302);
  assert.equal(activeMedia.response.headers.get('location'), replacement.body.item.imageUrl);

  const publicTrainer = await request(baseUrl, '/api/public/trainers');
  assert.equal(publicTrainer.response.status, 200);
  assert.equal('profileImageFile' in publicTrainer.body.items.find((item) => item.id === String(trainer._id)), false);
  assert.equal('imageFile' in createdGallery.body.item, false);

  const pathTraversal = await request(baseUrl, '/api/media/%2e%2e%2f..%2fpackage.json', { redirect: 'manual' });
  assert.equal(pathTraversal.response.status, 404);
  const unauthorizedDelete = await request(baseUrl, `/api/admin/gallery/${createdGallery.body.item.id}`, {
    method: 'DELETE', jar: customerSession.jar, csrfToken: customerSession.csrfToken,
  });
  assert.equal(unauthorizedDelete.response.status, 403);

  const galleryDelete = await request(baseUrl, `/api/admin/gallery/${createdGallery.body.item.id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(galleryDelete.response.status, 204);
  const deletedImageResponse = await request(baseUrl, replacementMediaUrl, { redirect: 'manual' });
  assert.equal(deletedImageResponse.response.status, 404);
  assert.ok(destroyedPublicIds.has(publicIdFromUrl(replacement.body.item.imageUrl)), `Expected Cloudinary destroy for deleted gallery image ${replacement.body.item.imageUrl}`);

  const trainerDelete = await request(baseUrl, `/api/admin/trainers/${trainer._id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(trainerDelete.response.status, 204);
  assert.ok(destroyedPublicIds.has(publicIdFromUrl(currentTrainerUrl)), `Expected Cloudinary destroy for deleted trainer image ${currentTrainerUrl}`);

  // Verify all StoredImage records have Cloudinary fields populated
  const storedImages = await StoredImage.find({});
  for (const img of storedImages) {
    assert.ok(img.secureUrl, `StoredImage ${img._id} missing secureUrl`);
    assert.ok(img.cloudinaryPublicId, `StoredImage ${img._id} missing cloudinaryPublicId`);
    assert.match(img.secureUrl, /^https:\/\/res\.cloudinary\.com\/mock-cloud\/image\/upload\//);
  }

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
});
