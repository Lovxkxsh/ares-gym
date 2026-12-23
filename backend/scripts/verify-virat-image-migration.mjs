/**
 * One-time verification script: Verify Virat trainer profile image migration to Cloudinary.
 *
 * This is a strictly READ-ONLY script. It performs no database writes,
 * no Cloudinary uploads or deletions, and no changes to any record.
 *
 * Usage:
 *   node backend/scripts/verify-virat-image-migration.mjs
 *
 * Verifies:
 *   1. MongoDB Atlas connection using MONGODB_URI
 *   2. Virat trainer record with ID 6b1fdad10c6736c6dc9770c3 exists
 *   3. profileImage equals the new Cloudinary secure URL
 *   4. profileImageFile references StoredImage ID 6b2bf75894c0f0ac83a5484a
 *   5. StoredImage has cloudinaryPublicId ares-gym/61047b99-89dc-4bfd-80d0-90751014a833
 *   6. Cloudinary URL and image metadata are present
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import Trainer from '../models/Trainer.js';
import StoredImage from '../models/StoredImage.js';

const EXPECTED_TRAINER_ID = '6b1fdad10c6736c6dc9770c3';
const EXPECTED_PROFILE_IMAGE_FILE_ID = '6b2bf75894c0f0ac83a5484a';
const EXPECTED_CLOUDINARY_PUBLIC_ID = 'ares-gym/61047b99-89dc-4bfd-80d0-90751014a833';

let mongooseConnected = false;

function fail(message) {
  throw new Error(message);
}

async function main() {
  console.log('============================================');
  console.log('  Virat Trainer Image Migration Verification');
  console.log('============================================');
  console.log('');

  // ------------------------------------------------------------------
  // Step 1: Connect to MongoDB Atlas
  // ------------------------------------------------------------------
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    fail('MONGODB_URI is not configured in backend/.env');
  }

  console.log('[1/6] Connecting to MongoDB Atlas...');
  await mongoose.connect(uri, {
    dbName: process.env.MONGO_APP_DATABASE || 'ares_fitness',
    serverSelectionTimeoutMS: 5000,
  });
  mongooseConnected = true;
  console.log(`  Connected to database: ${process.env.MONGO_APP_DATABASE || 'ares_fitness'}`);

  try {
    // ------------------------------------------------------------------
    // Step 2: Find Virat trainer record by ID
    // ------------------------------------------------------------------
    console.log(`[2/6] Finding Trainer with ID ${EXPECTED_TRAINER_ID}...`);
    const trainer = await Trainer.findById(EXPECTED_TRAINER_ID).select(
      '_id name profileImage profileImageFile isActive'
    );

    if (!trainer) {
      console.log(`  FAIL: Trainer with ID ${EXPECTED_TRAINER_ID} not found.`);
      process.exitCode = 1;
      return;
    }
    console.log(`  PASS: Trainer found: ${trainer.name} (${trainer._id})`);
    console.log(`        isActive: ${trainer.isActive}`);
    console.log(`        current profileImage: ${trainer.profileImage || '(none)'}`);
    console.log(`        current profileImageFile: ${trainer.profileImageFile || '(none)'}`);

    // ------------------------------------------------------------------
    // Step 3: Verify profileImage equals new Cloudinary secure URL
    // ------------------------------------------------------------------
    console.log(`[3/6] Verifying profileImage...`);
    if (!trainer.profileImage) {
      console.log('  FAIL: profileImage is null/undefined.');
      process.exitCode = 1;
      return;
    }
    if (!trainer.profileImage.startsWith('https://')) {
      console.log(`  FAIL: profileImage is not a Cloudinary HTTPS URL: ${trainer.profileImage}`);
      process.exitCode = 1;
      return;
    }
    console.log(`  PASS: profileImage is a Cloudinary HTTPS URL: ${trainer.profileImage}`);

    // ------------------------------------------------------------------
    // Step 4: Verify profileImageFile references expected StoredImage ID
    // ------------------------------------------------------------------
    console.log(`[4/6] Verifying profileImageFile reference...`);
    if (!trainer.profileImageFile) {
      console.log('  FAIL: profileImageFile is null/undefined.');
      process.exitCode = 1;
      return;
    }
    if (trainer.profileImageFile.toString() !== EXPECTED_PROFILE_IMAGE_FILE_ID) {
      console.log(
        `  FAIL: profileImageFile is ${trainer.profileImageFile}, expected ${EXPECTED_PROFILE_IMAGE_FILE_ID}.`
      );
      process.exitCode = 1;
      return;
    }
    console.log(`  PASS: profileImageFile references StoredImage ${EXPECTED_PROFILE_IMAGE_FILE_ID}`);

    // ------------------------------------------------------------------
    // Step 5: Find StoredImage record and verify Cloudinary public ID
    // ------------------------------------------------------------------
    console.log(`[5/6] Verifying StoredImage record...`);
    const storedImage = await StoredImage.findById(EXPECTED_PROFILE_IMAGE_FILE_ID).select(
      '_id filename mimeType size width height sha256 cloudinaryPublicId secureUrl uploadedBy'
    );

    if (!storedImage) {
      console.log(
        `  FAIL: StoredImage with ID ${EXPECTED_PROFILE_IMAGE_FILE_ID} not found.`
      );
      process.exitCode = 1;
      return;
    }
    console.log(`        StoredImage found: ${storedImage._id}`);
    console.log(`        filename: ${storedImage.filename}`);
    console.log(`        mimeType: ${storedImage.mimeType}`);
    console.log(`        size: ${storedImage.size} bytes`);
    console.log(`        dimensions: ${storedImage.width}x${storedImage.height}`);

    if (!storedImage.cloudinaryPublicId) {
      console.log('  FAIL: cloudinaryPublicId is null/undefined.');
      process.exitCode = 1;
      return;
    }
    if (storedImage.cloudinaryPublicId !== EXPECTED_CLOUDINARY_PUBLIC_ID) {
      console.log(
        `  FAIL: cloudinaryPublicId is ${storedImage.cloudinaryPublicId}, expected ${EXPECTED_CLOUDINARY_PUBLIC_ID}.`
      );
      process.exitCode = 1;
      return;
    }
    console.log(`  PASS: cloudinaryPublicId matches: ${storedImage.cloudinaryPublicId}`);

    // Verify StoredImage metadata
    console.log(`        mimeType: ${storedImage.mimeType}`);
    if (storedImage.mimeType !== 'image/png') {
      console.log(
        `  FAIL: mimeType is ${storedImage.mimeType}, expected image/png.`
      );
      process.exitCode = 1;
      return;
    }
    console.log(`        size: ${storedImage.size} bytes`);
    if (storedImage.size !== 645565) {
      console.log(
        `  FAIL: size is ${storedImage.size}, expected 645565.`
      );
      process.exitCode = 1;
      return;
    }
    console.log(`        dimensions: ${storedImage.width}x${storedImage.height}`);
    if (storedImage.width !== 946 || storedImage.height !== 1600) {
      console.log(
        `  FAIL: dimensions are ${storedImage.width}x${storedImage.height}, expected 946x1600.`
      );
      process.exitCode = 1;
      return;
    }
    console.log(`        sha256: ${storedImage.sha256}`);
    if (storedImage.sha256 !== 'a82efaf4622d79fd9c42432c91c8ca113d4c52b0066a5387686cd74b7163621e') {
      console.log(
        `  FAIL: sha256 is ${storedImage.sha256}, expected a82efaf4622d79fd9c42432c91c8ca113d4c52b0066a5387686cd74b7163621e.`
      );
      process.exitCode = 1;
      return;
    }
    console.log('  PASS: All StoredImage metadata matches.');

    // Verify trainer.profileImage exactly matches storedImage.secureUrl
    if (trainer.profileImage !== storedImage.secureUrl) {
      console.log(
        `  FAIL: trainer.profileImage (${trainer.profileImage}) does not match storedImage.secureUrl (${storedImage.secureUrl}).`
      );
      process.exitCode = 1;
      return;
    }
    console.log(`  PASS: trainer.profileImage matches storedImage.secureUrl`);

    // ------------------------------------------------------------------
    // Step 6: Verify Cloudinary URL and image metadata
    // ------------------------------------------------------------------
    console.log(`[6/6] Verifying Cloudinary URL and metadata...`);
    if (!storedImage.secureUrl) {
      console.log('  FAIL: secureUrl is null/undefined.');
      process.exitCode = 1;
      return;
    }
    if (!storedImage.secureUrl.startsWith('https://')) {
      console.log(`  FAIL: secureUrl is not an HTTPS URL: ${storedImage.secureUrl}`);
      process.exitCode = 1;
      return;
    }
    if (!storedImage.secureUrl.includes('res.cloudinary.com')) {
      console.log(
        `  FAIL: secureUrl does not contain res.cloudinary.com: ${storedImage.secureUrl}`
      );
      process.exitCode = 1;
      return;
    }
    if (!storedImage.secureUrl.includes(EXPECTED_CLOUDINARY_PUBLIC_ID)) {
      console.log(
        `  FAIL: secureUrl does not contain public ID ${EXPECTED_CLOUDINARY_PUBLIC_ID}.`
      );
      process.exitCode = 1;
      return;
    }
    console.log(`  PASS: secureUrl is a Cloudinary URL: ${storedImage.secureUrl}`);
    console.log(`        public ID: ${storedImage.cloudinaryPublicId}`);
    console.log(`        sha256: ${storedImage.sha256}`);
    console.log(`        uploadedBy: ${storedImage.uploadedBy}`);

    console.log('');
    console.log('============================================');
    console.log('  All verification checks PASSED.');
    console.log('============================================');
  } catch (error) {
    console.error(`Verification failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    // Always disconnect MongoDB
    if (mongooseConnected) {
      await mongoose.disconnect();
      console.log('MongoDB disconnected.');
    }
  }
}

main().catch((error) => {
  console.error(`Unexpected error: ${error.message}`);
  if (mongooseConnected) {
    mongoose.disconnect().catch(() => {});
  }
  process.exitCode = 1;
});