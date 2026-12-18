import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import test, { after } from 'node:test';
import 'dotenv/config';
import '../config/database.js';
import User from '../models/User.js';
import MembershipPlan from '../models/MembershipPlan.js';
import Trainer from '../models/Trainer.js';
import GalleryImage from '../models/GalleryImage.js';
import Enquiry from '../models/Enquiry.js';
import ContactMessage from '../models/ContactMessage.js';
import AdminAuditLog from '../models/AdminAuditLog.js';

const testDatabaseName = `ares_fitness_test_${process.pid}_${randomBytes(4).toString('hex')}`;
let connectedToTestDatabase = false;

function buildTestDatabaseUri() {
  const username = process.env.MONGO_INITDB_ROOT_USERNAME;
  const password = process.env.MONGO_INITDB_ROOT_PASSWORD;
  const port = process.env.MONGO_HOST_PORT || '27017';

  if (!username || !password) {
    throw new Error('MongoDB model tests require the local root credentials in backend/.env.');
  }

  return `mongodb://${encodeURIComponent(username)}:${encodeURIComponent(password)}`
    + `@127.0.0.1:${port}/${testDatabaseName}?authSource=admin`;
}

after(async () => {
  if (!connectedToTestDatabase) return;
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('Mongoose models validate data and persist relationships in an isolated test database', async () => {
  await mongoose.connect(buildTestDatabaseUri(), { serverSelectionTimeoutMS: 5000 });
  connectedToTestDatabase = true;

  const models = [User, MembershipPlan, Trainer, GalleryImage, Enquiry, ContactMessage, AdminAuditLog];
  for (const model of models) {
    const collection = mongoose.connection.db.collection(model.collection.collectionName);
    for (const [keys, options] of model.schema.indexes()) {
      await collection.createIndex(keys, options);
    }
  }

  const owner = await User.create({
    fullName: 'Test Owner',
    email: 'OWNER@EXAMPLE.TEST',
    passwordHash: '$argon2id$isolated-test-hash-only',
    role: 'owner',
  });
  const plan = await MembershipPlan.create({
    name: 'Test Monthly Plan', durationMonths: 1, price: 1499, description: 'Test plan',
    features: ['Test feature'],
  });
  const trainer = await Trainer.create({
    name: 'Test Trainer', designation: 'Strength Coach', biography: 'Test biography',
    profileImage: '/uploads/test-trainer.jpg', trainingServices: ['Strength training'],
  });
  const galleryImage = await GalleryImage.create({
    imageUrl: 'https://example.test/gym.jpg', category: 'facility', title: 'Test gym image',
  });
  const enquiry = await Enquiry.create({
    customerName: 'Test Customer', phoneNumber: '+91 98142 25665',
    completeAddress: '15 Test Road, Amritsar', selectedMembershipPlan: plan._id, message: 'Test enquiry',
  });
  const contactMessage = await ContactMessage.create({
    name: 'Test Customer', email: 'TEST@EXAMPLE.TEST', subject: 'Test subject', message: 'Test contact',
  });
  const auditLog = await AdminAuditLog.create({
    adminUser: owner._id, action: 'update', targetResource: 'membershipPlan',
    targetResourceId: plan._id, metadata: { field: 'description' },
  });

  assert.equal(await User.findById(owner._id).then((document) => document.email), 'owner@example.test');
  assert.equal((await Enquiry.findById(enquiry._id).populate('selectedMembershipPlan')).selectedMembershipPlan.name,
    'test monthly plan');
  assert.equal((await AdminAuditLog.findById(auditLog._id).populate('adminUser')).adminUser.fullName,
    'Test Owner');
  assert.equal(await Trainer.countDocuments({ _id: trainer._id }), 1);
  assert.equal(await GalleryImage.countDocuments({ _id: galleryImage._id }), 1);
  assert.equal(await ContactMessage.countDocuments({ _id: contactMessage._id }), 1);

  const publicUser = await User.findById(owner._id);
  assert.equal(publicUser.passwordHash, undefined, 'hash is excluded from normal queries');
  assert.equal(JSON.stringify(owner).includes('passwordHash'), false, 'hash is excluded from JSON serialization');
  assert.equal(User.schema.path('password'), undefined, 'there is no plain-text password field');

  await assert.rejects(
    User.create({ fullName: 'Another Owner', email: 'owner@example.test', passwordHash: '$argon2id$another-test-hash' }),
    (error) => error?.code === 11000,
  );

  const invalidDocuments = [
    new User({ fullName: '', email: 'bad-email', passwordHash: 'short', role: 'admin' }),
    new MembershipPlan({ name: 'Bad plan', durationMonths: 0, price: -1, description: '' }),
    new Trainer({ name: 'Bad trainer', designation: 'Coach', biography: 'Bio', profileImage: '../private.jpg' }),
    new GalleryImage({ imageUrl: 'javascript:alert(1)', category: '', title: '' }),
    new Enquiry({ customerName: 'Bad', phoneNumber: '12', completeAddress: '', message: 'Hi', status: 'pending' }),
    new ContactMessage({ name: 'Bad', email: 'invalid', subject: '', message: 'Hi' }),
    new AdminAuditLog({ adminUser: owner._id, action: 'update', targetResource: 'User', metadata: { nested: { accessToken: 'never store' } } }),
  ];

  for (const document of invalidDocuments) {
    await assert.rejects(document.validate(), mongoose.Error.ValidationError);
  }

  assert.deepEqual(
    (await mongoose.connection.db.listCollections().toArray()).map(({ name }) => name).sort(),
    ['admin_audit_logs', 'contact_messages', 'enquiries', 'gallery_images', 'membership_plans', 'trainers', 'users'],
  );
});
