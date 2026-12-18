import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import test, { after } from 'node:test';
import 'dotenv/config';
import User from '../models/User.js';
import RevokedAccessToken from '../models/RevokedAccessToken.js';
import MembershipPlan from '../models/MembershipPlan.js';
import Trainer from '../models/Trainer.js';
import GalleryImage from '../models/GalleryImage.js';
import Enquiry from '../models/Enquiry.js';
import ContactMessage from '../models/ContactMessage.js';
import AdminAuditLog from '../models/AdminAuditLog.js';
import { createCsrfToken, signAccessToken } from '../utils/authTokens.js';

const testDatabaseName = `ares_admin_test_${process.pid}_${randomBytes(4).toString('hex')}`;
const testOrigin = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',')[0].trim();
const uniqueSuffix = randomUUID();
const ownerEmail = `admin-owner-${uniqueSuffix}@example.test`;
const customerEmail = `admin-customer-${uniqueSuffix}@example.test`;
const ownerPassword = 'Admin-Owner-Test-Passphrase-814!';
const customerPassword = 'Admin-Customer-Test-Passphrase-572!';
let testServer;
let connectedToTestDatabase = false;

function buildTestDatabaseUri() {
  const username = process.env.MONGO_INITDB_ROOT_USERNAME;
  const password = process.env.MONGO_INITDB_ROOT_PASSWORD;
  const port = process.env.MONGO_HOST_PORT || '27017';
  if (!username || !password) {
    throw new Error('Admin API tests require the local MongoDB root credentials in backend/.env.');
  }
  return `mongodb://${encodeURIComponent(username)}:${encodeURIComponent(password)}`
    + `@127.0.0.1:${port}/${testDatabaseName}?authSource=admin`;
}

function updateCookieJar(response, jar) {
  for (const cookieLine of response.headers.getSetCookie()) {
    const [pair, ...attributes] = cookieLine.split(';');
    const separator = pair.indexOf('=');
    const name = pair.slice(0, separator);
    const value = pair.slice(separator + 1);
    if (attributes.some((attribute) => /^\s*max-age=0\s*$/i.test(attribute)
      || /^\s*expires=thu, 01 jan 1970/i.test(attribute))) {
      jar.delete(name);
    } else {
      jar.set(name, value);
    }
  }
}

async function apiRequest(baseUrl, path, {
  method = 'GET',
  body,
  jar = new Map(),
  csrfToken,
  headers: extraHeaders = {},
  origin = testOrigin,
} = {}) {
  const headers = { Origin: origin, ...extraHeaders };
  if (jar.size) headers.Cookie = [...jar.entries()].map(([key, value]) => `${key}=${value}`).join('; ');
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  updateCookieJar(response, jar);
  const text = await response.text();
  const responseBody = text ? JSON.parse(text) : null;
  return { response, body: responseBody, jar };
}

async function login(baseUrl, path, email, password) {
  const jar = new Map();
  const bootstrap = await apiRequest(baseUrl, '/api/auth/csrf', { jar });
  const result = await apiRequest(baseUrl, path, {
    method: 'POST', jar, csrfToken: bootstrap.body.csrfToken, body: { email, password },
  });
  assert.equal(result.response.status, 200);
  return { jar, csrfToken: result.body.csrfToken, body: result.body };
}

function existingCustomerSession(customer) {
  const { token, jwtId } = signAccessToken(customer);
  const csrfToken = createCsrfToken(jwtId);
  return { jar: new Map([['ares_access', token], ['ares_csrf', csrfToken]]), csrfToken };
}

async function startTestServer() {
  const { default: app } = await import('../app.js');
  testServer = app.listen(0, '127.0.0.1');
  await once(testServer, 'listening');
  return `http://127.0.0.1:${testServer.address().port}`;
}

async function createModelIndexes(model) {
  const collection = mongoose.connection.db.collection(model.collection.collectionName);
  for (const [keys, options] of model.schema.indexes()) {
    await collection.createIndex(keys, options);
  }
}

after(async () => {
  if (testServer?.listening) {
    await new Promise((resolve) => testServer.close(resolve));
  }
  if (connectedToTestDatabase) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

test('admin APIs enforce Owner access, public APIs filter and validate, and mutations are audited', async () => {
  await mongoose.connect(buildTestDatabaseUri(), { serverSelectionTimeoutMS: 5000 });
  connectedToTestDatabase = true;
  const models = [User, RevokedAccessToken, MembershipPlan, Trainer, GalleryImage, Enquiry, ContactMessage, AdminAuditLog];
  for (const model of models) await createModelIndexes(model);

  const passwordHash = await bcrypt.hash(ownerPassword, 10);
  const owner = await User.create({ fullName: 'Admin Test Owner', email: ownerEmail, passwordHash, role: 'owner' });
  const customer = await User.create({
    fullName: 'Admin Test Customer', email: customerEmail,
    passwordHash: await bcrypt.hash(customerPassword, 10), role: 'customer',
  });

  const activePlan = await MembershipPlan.create({
    name: `Active fixture ${uniqueSuffix}`, durationMonths: 1, price: 1000, description: 'Active test plan',
  });
  const inactivePlan = await MembershipPlan.create({
    name: `Inactive fixture ${uniqueSuffix}`, durationMonths: 3, price: 2500,
    description: 'Inactive test plan', isActive: false,
  });
  const activeTrainer = await Trainer.create({
    name: 'Active Test Trainer', designation: 'Coach', biography: 'Test biography',
    profileImage: 'https://example.test/active-trainer.jpg',
  });
  const inactiveTrainer = await Trainer.create({
    name: 'Inactive Test Trainer', designation: 'Coach', biography: 'Test biography',
    profileImage: 'https://example.test/inactive-trainer.jpg', isActive: false,
  });
  const activeImage = await GalleryImage.create({
    imageUrl: 'https://example.test/active-gallery.jpg', category: 'facility', title: 'Active test image',
  });
  const inactiveImage = await GalleryImage.create({
    imageUrl: 'https://example.test/inactive-gallery.jpg', category: 'facility',
    title: 'Inactive test image', isActive: false,
  });
  const fixtureEnquiry = await Enquiry.create({
    customerName: 'Enquiry Fixture', phoneNumber: '+919999000001',
    completeAddress: '14 Example Road, Amritsar',
    selectedMembershipPlan: activePlan._id, message: 'Admin test enquiry',
  });
  const convertedFixtureEnquiry = await Enquiry.create({
    customerName: 'Converted Fixture', phoneNumber: '+919999000002',
    completeAddress: '22 Test Street, Amritsar',
    selectedMembershipPlan: activePlan._id, message: 'Converted test enquiry', status: 'converted',
  });
  const fixtureMessage = await ContactMessage.create({
    name: 'Contact Fixture', email: 'contact-fixture@example.test',
    subject: 'Admin test subject', message: 'Admin test message',
  });

  const baseUrl = await startTestServer();

  const unauthenticated = await apiRequest(baseUrl, '/api/admin/dashboard');
  assert.equal(unauthenticated.response.status, 401);
  const unauthenticatedEnquiries = await apiRequest(baseUrl, '/api/admin/enquiries');
  assert.equal(unauthenticatedEnquiries.response.status, 401);
  const unauthenticatedAudits = await apiRequest(baseUrl, '/api/admin/audit-logs');
  assert.equal(unauthenticatedAudits.response.status, 401);

  const publicPlans = await apiRequest(baseUrl, '/api/public/memberships');
  assert.equal(publicPlans.response.status, 200);
  assert.equal(publicPlans.body.items.some((item) => item.id === String(activePlan._id)), true);
  assert.equal(publicPlans.body.items.some((item) => item.id === String(inactivePlan._id)), false);
  assert.equal('isActive' in publicPlans.body.items[0], false);
  const publicTrainers = await apiRequest(baseUrl, '/api/public/trainers');
  assert.equal(publicTrainers.body.items.some((item) => item.id === String(activeTrainer._id)), true);
  assert.equal(publicTrainers.body.items.some((item) => item.id === String(inactiveTrainer._id)), false);
  const publicGallery = await apiRequest(baseUrl, '/api/public/gallery');
  assert.equal(publicGallery.body.items.some((item) => item.id === String(activeImage._id)), true);
  assert.equal(publicGallery.body.items.some((item) => item.id === String(inactiveImage._id)), false);

  const anonymousJar = new Map();
  const anonymousCsrf = await apiRequest(baseUrl, '/api/auth/csrf', { jar: anonymousJar });
  const enquiryIdempotencyKey = randomUUID();
  const publicEnquiryData = {
    customerName: 'Public Visitor', phoneNumber: '+919814225665', email: 'visitor@example.test',
    completeAddress: '3 Public Road, Amritsar',
    selectedMembershipPlan: String(activePlan._id), message: 'Please share details.',
  };
  const publicEnquiry = await apiRequest(baseUrl, '/api/public/enquiries', {
    method: 'POST', jar: anonymousJar, csrfToken: anonymousCsrf.body.csrfToken,
    headers: { 'Idempotency-Key': enquiryIdempotencyKey }, body: publicEnquiryData,
  });
  assert.equal(publicEnquiry.response.status, 201);
  assert.equal('customerName' in publicEnquiry.body, false);
  const duplicateEnquiry = await apiRequest(baseUrl, '/api/public/enquiries', {
    method: 'POST', jar: anonymousJar, csrfToken: anonymousCsrf.body.csrfToken,
    headers: { 'Idempotency-Key': enquiryIdempotencyKey }, body: publicEnquiryData,
  });
  assert.equal(duplicateEnquiry.response.status, 200);
  assert.equal(duplicateEnquiry.body.id, publicEnquiry.body.id);
  const staticPlanEnquiry = await apiRequest(baseUrl, '/api/public/enquiries', {
    method: 'POST', jar: anonymousJar, csrfToken: anonymousCsrf.body.csrfToken,
    body: {
      customerName: 'Snapshot Visitor', phoneNumber: '+919814225666',
      completeAddress: '9 Membership Road, Amritsar', selectedPlanName: '1 Month',
    },
  });
  assert.equal(staticPlanEnquiry.response.status, 201);
  const savedSnapshotEnquiry = await Enquiry.findById(staticPlanEnquiry.body.id);
  assert.equal(savedSnapshotEnquiry.selectedPlanName, '1 Month');
  assert.equal(savedSnapshotEnquiry.selectedMembershipPlan, null);
  assert.equal(savedSnapshotEnquiry.message, '');
  const publicEnquiryDetails = await apiRequest(baseUrl, `/api/public/enquiries/${publicEnquiry.body.id}`);
  assert.equal(publicEnquiryDetails.response.status, 404);
  const createdPublicEnquiry = await Enquiry.findById(publicEnquiry.body.id);
  assert.equal(createdPublicEnquiry.status, 'new');
  assert.equal(createdPublicEnquiry.completeAddress, '3 Public Road, Amritsar');
  const massAssignedEnquiry = await apiRequest(baseUrl, '/api/public/enquiries', {
    method: 'POST', jar: anonymousJar, csrfToken: anonymousCsrf.body.csrfToken,
    body: { customerName: 'Visitor', phoneNumber: '+919814225665', completeAddress: '4 Public Road, Amritsar',
      selectedMembershipPlan: String(activePlan._id), message: 'Hi', status: 'converted' },
  });
  assert.equal(massAssignedEnquiry.response.status, 400);
  const missingAddress = await apiRequest(baseUrl, '/api/public/enquiries', {
    method: 'POST', jar: anonymousJar, csrfToken: anonymousCsrf.body.csrfToken,
    body: { customerName: 'Visitor', phoneNumber: '+919814225665', selectedPlanName: '1 Month' },
  });
  assert.equal(missingAddress.response.status, 400);
  const missingPlan = await apiRequest(baseUrl, '/api/public/enquiries', {
    method: 'POST', jar: anonymousJar, csrfToken: anonymousCsrf.body.csrfToken,
    body: { customerName: 'Visitor', phoneNumber: '+919814225665', completeAddress: '4 Public Road, Amritsar' },
  });
  assert.equal(missingPlan.response.status, 400);

  const publicContact = await apiRequest(baseUrl, '/api/public/contact-messages', {
    method: 'POST', jar: anonymousJar, csrfToken: anonymousCsrf.body.csrfToken,
    body: { name: 'Public Visitor', email: 'contact@example.test', subject: 'Question', message: 'Hello.' },
  });
  assert.equal(publicContact.response.status, 201);
  const publicCannotReadMessage = await apiRequest(baseUrl, `/api/public/contact-messages/${publicContact.body.id}`);
  assert.equal(publicCannotReadMessage.response.status, 404);
  const massAssignedContact = await apiRequest(baseUrl, '/api/public/contact-messages', {
    method: 'POST', jar: anonymousJar, csrfToken: anonymousCsrf.body.csrfToken,
    body: { name: 'Visitor', email: 'contact@example.test', subject: 'Question', message: 'Hi', isRead: true },
  });
  assert.equal(massAssignedContact.response.status, 400);

  const customerSession = existingCustomerSession(customer);
  const customerRead = await apiRequest(baseUrl, '/api/admin/memberships', { jar: customerSession.jar });
  assert.equal(customerRead.response.status, 403);
  const customerCreatePlan = await apiRequest(baseUrl, '/api/admin/memberships', {
    method: 'POST', jar: customerSession.jar, csrfToken: customerSession.csrfToken,
    body: { name: 'Customer plan injection', durationMonths: 1, price: 1, description: 'No', role: 'owner' },
  });
  assert.equal(customerCreatePlan.response.status, 403);
  const customerReadTrainers = await apiRequest(baseUrl, '/api/admin/trainers', { jar: customerSession.jar });
  assert.equal(customerReadTrainers.response.status, 403);
  const customerCreateTrainer = await apiRequest(baseUrl, '/api/admin/trainers', {
    method: 'POST', jar: customerSession.jar, csrfToken: customerSession.csrfToken,
    body: {
      name: 'Unauthorized Trainer', designation: 'Coach', biography: 'No',
      profileImage: 'https://example.test/not-authorized.jpg',
    },
  });
  assert.equal(customerCreateTrainer.response.status, 403);
  const customerDeleteGallery = await apiRequest(baseUrl, `/api/admin/gallery/${activeImage._id}`, {
    method: 'DELETE', jar: customerSession.jar, csrfToken: customerSession.csrfToken,
  });
  assert.equal(customerDeleteGallery.response.status, 403);
  const customerReadEnquiries = await apiRequest(baseUrl, '/api/admin/enquiries', { jar: customerSession.jar });
  assert.equal(customerReadEnquiries.response.status, 403);
  const customerReadEnquiryDetails = await apiRequest(baseUrl, `/api/admin/enquiries/${fixtureEnquiry._id}`, {
    jar: customerSession.jar,
  });
  assert.equal(customerReadEnquiryDetails.response.status, 403);
  const customerReadMessages = await apiRequest(baseUrl, '/api/admin/messages', { jar: customerSession.jar });
  assert.equal(customerReadMessages.response.status, 403);
  const customerReadAudits = await apiRequest(baseUrl, '/api/admin/audit-logs', { jar: customerSession.jar });
  assert.equal(customerReadAudits.response.status, 403);
  assert.equal((await User.findById(customer._id)).role, 'customer');

  const ownerSession = await login(baseUrl, '/api/owner/login', ownerEmail, ownerPassword);
  const noCsrfWrite = await apiRequest(baseUrl, '/api/admin/memberships', {
    method: 'POST', jar: ownerSession.jar,
    body: { name: 'No CSRF plan', durationMonths: 1, price: 10, description: 'Blocked without CSRF' },
  });
  assert.equal(noCsrfWrite.response.status, 403);

  const dashboard = await apiRequest(baseUrl, '/api/admin/dashboard', { jar: ownerSession.jar });
  assert.equal(dashboard.response.status, 200);
  assert.deepEqual(dashboard.body.counts, {
    membershipPlans: { active: 1, inactive: 1 },
    trainers: { active: 1, inactive: 1 },
    galleryImages: { active: 1, inactive: 1 },
    enquiries: { new: 3, converted: 1, total: 4 },
    contactMessages: { unread: 2, total: 2 },
  });
  const allPlans = await apiRequest(baseUrl, '/api/admin/memberships', { jar: ownerSession.jar });
  assert.equal(allPlans.body.items.some((item) => item.id === String(inactivePlan._id)), true);

  const createdPlan = await apiRequest(baseUrl, '/api/admin/memberships', {
    method: 'POST', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: { name: `Managed plan ${uniqueSuffix}`, durationMonths: 6, price: 5000, description: 'Owner managed plan' },
  });
  assert.equal(createdPlan.response.status, 201);
  const invalidPlan = await apiRequest(baseUrl, '/api/admin/memberships', {
    method: 'POST', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: { name: 'Bad plan', durationMonths: -1, price: -100, description: 'Bad', createdAt: new Date() },
  });
  assert.equal(invalidPlan.response.status, 400);
  const updatedPlan = await apiRequest(baseUrl, `/api/admin/memberships/${createdPlan.body.item.id}`, {
    method: 'PATCH', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: {
      name: `Renamed plan ${uniqueSuffix}`, price: 5200, durationMonths: 8,
      description: 'Updated plan description', features: ['Updated feature'], displayOrder: 3,
    },
  });
  assert.equal(updatedPlan.response.status, 200);
  assert.equal(updatedPlan.body.item.price, 5200);
  assert.equal(updatedPlan.body.item.durationMonths, 8);
  assert.equal(updatedPlan.body.item.features[0], 'Updated feature');
  assert.equal(updatedPlan.body.item.displayOrder, 3);
  const deactivatedPlan = await apiRequest(baseUrl, `/api/admin/memberships/${createdPlan.body.item.id}/status`, {
    method: 'PATCH', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: { isActive: false },
  });
  assert.equal(deactivatedPlan.body.item.isActive, false);
  const deletedPlan = await apiRequest(baseUrl, `/api/admin/memberships/${createdPlan.body.item.id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(deletedPlan.response.status, 204);
  const linkedPlanDelete = await apiRequest(baseUrl, `/api/admin/memberships/${activePlan._id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(linkedPlanDelete.response.status, 409);

  const createdTrainer = await apiRequest(baseUrl, '/api/admin/trainers', {
    method: 'POST', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: {
      name: 'Managed Test Trainer', designation: 'Strength coach', biography: 'Owner managed biography',
      profileImage: 'https://example.test/managed-trainer.jpg',
    },
  });
  assert.equal(createdTrainer.response.status, 201);
  const updatedTrainer = await apiRequest(baseUrl, `/api/admin/trainers/${createdTrainer.body.item.id}`, {
    method: 'PATCH', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: {
      designation: 'Senior coach', biography: 'Updated biography', achievements: ['Test achievement'],
      trainingServices: ['Mobility coaching'], profileImage: 'https://example.test/updated-trainer.jpg',
      displayOrder: 4,
    },
  });
  assert.equal(updatedTrainer.body.item.designation, 'Senior coach');
  assert.equal(updatedTrainer.body.item.biography, 'Updated biography');
  assert.equal(updatedTrainer.body.item.achievements[0], 'Test achievement');
  assert.equal(updatedTrainer.body.item.trainingServices[0], 'Mobility coaching');
  assert.equal(updatedTrainer.body.item.displayOrder, 4);
  assert.equal((await apiRequest(baseUrl, `/api/admin/trainers/${createdTrainer.body.item.id}/status`, {
    method: 'PATCH', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken, body: { isActive: false },
  })).body.item.isActive, false);
  const deletedTrainer = await apiRequest(baseUrl, `/api/admin/trainers/${createdTrainer.body.item.id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(deletedTrainer.response.status, 204);

  const createdImage = await apiRequest(baseUrl, '/api/admin/gallery', {
    method: 'POST', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: { imageUrl: '/uploads/test-gallery.jpg', category: 'training', title: 'Managed image' },
  });
  assert.equal(createdImage.response.status, 201);
  const updatedImage = await apiRequest(baseUrl, `/api/admin/gallery/${createdImage.body.item.id}`, {
    method: 'PATCH', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: {
      imageUrl: 'https://example.test/replaced-gallery.jpg', category: 'equipment',
      title: 'Updated managed image', displayOrder: 7,
    },
  });
  assert.equal(updatedImage.body.item.title, 'Updated managed image');
  assert.equal(updatedImage.body.item.category, 'equipment');
  assert.equal(updatedImage.body.item.displayOrder, 7);
  const deactivatedImage = await apiRequest(baseUrl, `/api/admin/gallery/${createdImage.body.item.id}/status`, {
    method: 'PATCH', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken, body: { isActive: false },
  });
  assert.equal(deactivatedImage.body.item.isActive, false);
  const deletedImage = await apiRequest(baseUrl, `/api/admin/gallery/${createdImage.body.item.id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(deletedImage.response.status, 204);

  const adminEnquiries = await apiRequest(baseUrl, '/api/admin/enquiries', { jar: ownerSession.jar });
  assert.equal(adminEnquiries.response.status, 200);
  const privateSubmittedEnquiry = adminEnquiries.body.items.find((item) => item.id === publicEnquiry.body.id);
  assert.equal(privateSubmittedEnquiry.completeAddress, '3 Public Road, Amritsar');
  assert.equal(privateSubmittedEnquiry.phoneNumber, '+919814225665');
  assert.equal(privateSubmittedEnquiry.email, 'visitor@example.test');
  assert.equal(privateSubmittedEnquiry.selectedMembershipPlan.name, activePlan.name);
  assert.ok(privateSubmittedEnquiry.createdAt);
  assert.equal(privateSubmittedEnquiry.status, 'new');
  const privateSnapshotEnquiry = adminEnquiries.body.items.find((item) => item.id === staticPlanEnquiry.body.id);
  assert.equal(privateSnapshotEnquiry.selectedPlanName, '1 Month');
  assert.equal(privateSnapshotEnquiry.completeAddress, '9 Membership Road, Amritsar');
  const enquiryDetails = await apiRequest(baseUrl, `/api/admin/enquiries/${fixtureEnquiry._id}`, {
    jar: ownerSession.jar,
  });
  assert.equal(enquiryDetails.response.status, 200);
  assert.equal(enquiryDetails.body.item.customerName, 'Enquiry Fixture');
  const enquirySearch = await apiRequest(baseUrl, '/api/admin/enquiries?search=Public%20Visitor', {
    jar: ownerSession.jar,
  });
  assert.equal(enquirySearch.body.pagination.total, 1);
  assert.equal(enquirySearch.body.items[0].id, publicEnquiry.body.id);
  const literalRegexSearch = await apiRequest(baseUrl, '/api/admin/enquiries?search=%5B', {
    jar: ownerSession.jar,
  });
  assert.equal(literalRegexSearch.response.status, 200);
  assert.equal(literalRegexSearch.body.pagination.total, 0);
  const statusFilteredEnquiries = await apiRequest(baseUrl, '/api/admin/enquiries?status=converted', {
    jar: ownerSession.jar,
  });
  assert.equal(statusFilteredEnquiries.body.pagination.total, 1);
  const changedEnquiry = await apiRequest(baseUrl, `/api/admin/enquiries/${fixtureEnquiry._id}/status`, {
    method: 'PATCH', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: { status: 'contacted' },
  });
  assert.equal(changedEnquiry.body.item.status, 'contacted');
  assert.equal(changedEnquiry.body.item.completeAddress, '14 Example Road, Amritsar');
  const invalidEnquiryStatus = await apiRequest(baseUrl, `/api/admin/enquiries/${fixtureEnquiry._id}/status`, {
    method: 'PATCH', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: { status: 'fake', customerName: 'Mass assignment' },
  });
  assert.equal(invalidEnquiryStatus.response.status, 400);
  const deletedEnquiry = await apiRequest(baseUrl, `/api/admin/enquiries/${fixtureEnquiry._id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(deletedEnquiry.response.status, 204);
  const deletedConvertedEnquiry = await apiRequest(baseUrl, `/api/admin/enquiries/${convertedFixtureEnquiry._id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(deletedConvertedEnquiry.response.status, 204);

  const adminMessages = await apiRequest(baseUrl, '/api/admin/messages', { jar: ownerSession.jar });
  assert.equal(adminMessages.response.status, 200);
  const messageSearch = await apiRequest(baseUrl, '/api/admin/messages?search=Contact%20Fixture', {
    jar: ownerSession.jar,
  });
  assert.equal(messageSearch.body.pagination.total, 1);
  const markedRead = await apiRequest(baseUrl, `/api/admin/messages/${fixtureMessage._id}/read`, {
    method: 'PATCH', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
    body: { isRead: true },
  });
  assert.equal(markedRead.body.item.isRead, true);
  const readMessages = await apiRequest(baseUrl, '/api/admin/messages?isRead=true', { jar: ownerSession.jar });
  assert.ok(readMessages.body.items.some((item) => item.id === String(fixtureMessage._id)));
  const unreadMessages = await apiRequest(baseUrl, '/api/admin/messages?isRead=false', { jar: ownerSession.jar });
  assert.ok(unreadMessages.body.items.some((item) => item.id === publicContact.body.id));
  const deletedMessage = await apiRequest(baseUrl, `/api/admin/messages/${fixtureMessage._id}`, {
    method: 'DELETE', jar: ownerSession.jar, csrfToken: ownerSession.csrfToken,
  });
  assert.equal(deletedMessage.response.status, 204);

  const audits = await apiRequest(baseUrl, '/api/admin/audit-logs?limit=100', { jar: ownerSession.jar });
  assert.equal(audits.response.status, 200);
  assert.ok(audits.body.items.some((item) => item.action === 'membershipPlan.create'));
  const priceAudit = audits.body.items.find((item) => item.action === 'membershipPlan.update');
  assert.deepEqual(priceAudit.metadata.priceChange, { from: 5000, to: 5200 });
  assert.ok(audits.body.items.some((item) => item.action === 'enquiry.status_change'));
  for (const action of [
    'trainer.create', 'trainer.update', 'trainer.deactivate', 'trainer.delete',
    'galleryImage.create', 'galleryImage.update', 'galleryImage.deactivate', 'galleryImage.delete',
    'contactMessage.read', 'contactMessage.delete', 'enquiry.delete',
  ]) {
    assert.ok(audits.body.items.some((item) => item.action === action), `missing audit event ${action}`);
  }
  const auditText = JSON.stringify(audits.body);
  assert.equal(auditText.includes(ownerPassword), false);
  assert.equal(auditText.includes(customerPassword), false);
  assert.equal(auditText.includes(process.env.JWT_SECRET), false);
  assert.equal(auditText.includes(process.env.OWNER_SETUP_TOKEN), false);
  const invalidAuditQuery = await apiRequest(baseUrl, '/api/admin/audit-logs?from=bad-date', { jar: ownerSession.jar });
  assert.equal(invalidAuditQuery.response.status, 400);

  assert.equal(await Enquiry.countDocuments({ _id: publicEnquiry.body.id }), 1);
  assert.equal(await ContactMessage.countDocuments({ _id: publicContact.body.id }), 1);
  assert.equal((await User.findById(owner._id)).role, 'owner');
});
