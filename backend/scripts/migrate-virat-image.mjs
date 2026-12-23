/**
 * One-time migration script: Move Virat trainer profile image to Cloudinary.
 *
 * Modes:
 *   DRY RUN (default) - reports what would happen, no DB writes, no Cloudinary upload
 *   --execute         - performs the actual upload and database updates
 *
 * Usage:
 *   node backend/scripts/migrate-virat-image.mjs
 *   node backend/scripts/migrate-virat-image.mjs --execute
 *
 * Safety:
 *   - Original local file is never modified or deleted.
 *   - No existing database record is deleted.
 *   - If Cloudinary upload succeeds but DB write fails, the Cloudinary asset is deleted.
 *   - If StoredImage creation succeeds but Trainer save fails, the StoredImage record is deleted.
 *   - uploadedBy user is looked up from the database (never guessed).
 *   - Never overwrites or deletes a pre-existing Cloudinary asset.
 *   - Dry run is the default. --execute required for any changes.
 *   - All preconditions checked before any upload or modification.
 *   - MongoDB is always disconnected in finally block, even on errors.
 */

import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';
import StoredImage from '../models/StoredImage.js';
import Trainer from '../models/Trainer.js';
import User from '../models/User.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IMAGE_PATH = path.resolve(backendDir, 'uploads', 'media', '61047b99-89dc-4bfd-80d0-90751014a833.jpg');

const CLOUDINARY_FOLDER = 'ares-gym';
const EXPECTED_FILENAME = '61047b99-89dc-4bfd-80d0-90751014a833.jpg';
const EXPECTED_PROFILE_IMAGE = `/api/media/${EXPECTED_FILENAME}`;
const PUBLIC_ID = EXPECTED_FILENAME.replace(/\.[^/.]+$/, '');
const FULL_PUBLIC_ID = `${CLOUDINARY_FOLDER}/${PUBLIC_ID}`;

let cloudinaryAssetCreatedByThisRun = false;
let storedImageCreatedByThisRun = null;
let cloudinaryResultFromThisRun = null;
let mongooseConnected = false;

function fail(message) {
  throw new Error(message);
}

function isExecuteMode() {
  return process.argv.includes('--execute');
}

/**
 * Convert a Buffer slice to an ASCII string.
 */
function bufferToString(buffer) {
  return buffer.toString('ascii');
}

/**
 * Validate image file by magic bytes and parse dimensions.
 * Supports PNG (8-byte signature + IHDR chunk) and JPEG (SOI marker + SOF0/SOF2).
 * Does NOT re-encode, resize, or modify the image buffer in any way.
 */
function validateAndParseImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    throw new Error('File is too small to be a valid image.');
  }

  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  if (isPng) {
    if (buffer.length < 24) {
      throw new Error('PNG file truncated before IHDR chunk.');
    }
    // IHDR chunk: width (4 bytes) at offset 16, height (4 bytes) at offset 20
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    if (width === 0 || height === 0) {
      throw new Error('PNG has zero width or height.');
    }
    return { width, height, format: 'png', mimeType: 'image/png' };
  }

  // JPEG SOI marker: FF D8 FF
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
    throw new Error(
      'Not a valid image file: neither PNG signature nor JPEG SOI marker found.'
    );
  }

  let offset = 2;
  while (offset < buffer.length - 4) {
    if (buffer[offset] !== 0xff) {
      throw new Error('Invalid JPEG structure: marker byte not 0xFF.');
    }

    const marker = buffer[offset + 1];

    // SOF0 (baseline JPEG): FF C0, SOF2 (progressive JPEG): FF C2
    if (marker === 0xc0 || marker === 0xc2) {
      if (offset + 9 > buffer.length) {
        throw new Error('JPEG file truncated before dimension data.');
      }
      const height = buffer.readUInt16BE(offset + 5);
      const width = buffer.readUInt16BE(offset + 7);
      if (width === 0 || height === 0) {
        throw new Error('JPEG has zero width or height.');
      }
      return { width, height, format: 'jpeg', mimeType: 'image/jpeg' };
    }

    // SOI (FFD8) and EOI (FFD9) have no length field
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }

    // RST0-RST7 (FFD0-FFD7) have no length field
    if (marker >= 0xd0 && marker <= 0xd7) {
      offset += 2;
      continue;
    }

    // All other markers have a 2-byte length field
    if (offset + 3 > buffer.length) {
      throw new Error('Invalid JPEG structure: truncated marker length.');
    }
    const segmentLength = buffer.readUInt16BE(offset + 2);
    offset += 2 + segmentLength;
  }

  throw new Error('No SOF0/SOF2 marker found in JPEG file.');
}

async function main() {
  const execute = isExecuteMode();

  console.log('============================================');
  console.log('  Virat Trainer Image Migration to Cloudinary');
  console.log('============================================');
  console.log(`Mode: ${execute ? 'EXECUTE (live)' : 'DRY RUN (no changes)'}`);
  console.log(`Image path: ${IMAGE_PATH}`);
  console.log(`Cloudinary folder: ${CLOUDINARY_FOLDER}`);
  console.log(`Public ID: ${PUBLIC_ID}`);
  console.log('');

  // ------------------------------------------------------------------
  // Step 1: Initialize Cloudinary SDK using existing env vars
  // ------------------------------------------------------------------
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    fail(
      'Cloudinary credentials not configured. Set CLOUDINARY_CLOUD_NAME, ' +
        'CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env'
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });

  console.log(`[1/9] Cloudinary SDK initialized: cloud_name=${cloudName}`);
  // NOTE: api_key and api_secret are NOT printed for security.

  // ------------------------------------------------------------------
  // Step 2: Read the local image file (dry-run and execute)
  // ------------------------------------------------------------------
  let imageBuffer;
  try {
    imageBuffer = await fs.readFile(IMAGE_PATH);
    console.log(`[2/9] Read local file: ${imageBuffer.length} bytes`);
  } catch (error) {
    fail(`Cannot read image file: ${error.message}`);
  }

  // ------------------------------------------------------------------
  // Step 3: Validate image type and dimensions (read-only, no re-encode)
  // ------------------------------------------------------------------
  let dimensions;
  try {
    dimensions = validateAndParseImage(imageBuffer);
    console.log(
      `[3/9] Validated image: ${dimensions.width}x${dimensions.height}, format=${dimensions.format}, mime=${dimensions.mimeType}`
    );
  } catch (error) {
    fail(`Image validation failed: ${error.message}`);
  }

  // ------------------------------------------------------------------
  // Step 3b: Verify SHA256 checksum (runs in both dry-run and execute)
  // ------------------------------------------------------------------
  const sha256 = createHash('sha256').update(imageBuffer).digest('hex').toLowerCase();
  const expectedSha256 =
    'A82EFAF4622D79FD9C42432C91C8CA113D4C52B0066A5387686CD74B7163621E'.toLowerCase();
  const shaMatch = sha256 === expectedSha256;

  console.log(`  SHA256: ${sha256}`);
  console.log(`  Expected SHA256: ${expectedSha256}`);
  console.log(`  SHA256 match: ${shaMatch}`);

  if (!shaMatch) {
    fail(`SHA256 mismatch: expected ${expectedSha256}, got ${sha256}. Aborting before any database or Cloudinary operation.`);
  }

  // ------------------------------------------------------------------
  // Dry-run: report and exit without MongoDB or Cloudinary
  // ------------------------------------------------------------------
  if (!execute) {
    console.log('');
    console.log('[DRY RUN] Image verification results:');
    console.log(`  File: ${IMAGE_PATH}`);
    console.log(`  File size: ${imageBuffer.length} bytes`);
    console.log(`  Format: ${dimensions.format}`);
    console.log(`  MIME type: ${dimensions.mimeType}`);
    console.log(`  Dimensions: ${dimensions.width}x${dimensions.height}`);

    if (dimensions.format === 'png') {
      const ihdrChunk = bufferToString(imageBuffer.slice(12, 16));
      console.log(`  IHDR chunk at bytes 12-15: '${ihdrChunk}'`);
      console.log(`  IHDR valid: ${ihdrChunk === 'IHDR'}`);
    }

    if (dimensions.format === 'png' && imageBuffer.slice(12, 16).toString('ascii') !== 'IHDR') {
      console.error(
        '[DRY RUN] WARNING: PNG IHDR chunk does not contain "IHDR".'
      );
    }

    console.log(
      '[DRY RUN] To perform actual migration, run: node backend/scripts/migrate-virat-image.mjs --execute'
    );
    return;
  }

  // ------------------------------------------------------------------
  // Step 4: Connect to MongoDB
  // ------------------------------------------------------------------
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    fail('MONGODB_URI is not configured in backend/.env');
  }

  console.log(`[4/9] Connecting to MongoDB...`);
  await mongoose.connect(uri, {
    dbName: process.env.MONGO_APP_DATABASE || 'ares_fitness',
    serverSelectionTimeoutMS: 5000,
  });
  mongooseConnected = true;
  console.log(`[4/9] MongoDB connected.`);

  try {
    // ------------------------------------------------------------------
    // Step 5: Find valid owner user for uploadedBy (never guess an ID)
    // ------------------------------------------------------------------
    const ownerUser = await User.findOne({
      role: 'owner',
      accountStatus: 'active',
    }).select('_id fullName email');

    if (!ownerUser) {
      throw new Error(
        'No active owner user found in database. Cannot determine uploadedBy reference.'
      );
    }
    console.log(
      `[5/9] Found owner user: ${ownerUser.fullName} (${ownerUser.email}) id=${ownerUser._id}`
    );

    // ------------------------------------------------------------------
    // Step 6: Find Virat's trainer record
    // ------------------------------------------------------------------
    const trainer = await Trainer.findOne({
      name: { $regex: /^virat$/i },
      isActive: true,
    }).select('_id name profileImage profileImageFile');

    if (!trainer) {
      throw new Error(
        'No active trainer named "Virat" found in database. Cannot update profile image.'
      );
    }
    console.log(
      `[6/9] Found trainer: ${trainer.name} id=${trainer._id}`
    );

    // ------------------------------------------------------------------
    // Step 7: Precondition — verify profileImage exactly matches legacy
    // ------------------------------------------------------------------
    if (trainer.profileImage !== EXPECTED_PROFILE_IMAGE) {
      throw new Error(
        `Virat's current profileImage is "${trainer.profileImage}", expected "${EXPECTED_PROFILE_IMAGE}". ` +
          'Aborting to prevent migrating the wrong image.'
      );
    }
    console.log(
      `[7/9] Precondition verified: profileImage = ${trainer.profileImage}`
    );

    // ------------------------------------------------------------------
    // Step 8: Precondition — verify profileImageFile matches legacy StoredImage
    // ------------------------------------------------------------------
    const existingStoredImage = await StoredImage.findById(
      trainer.profileImageFile
    );
    if (!existingStoredImage) {
      throw new Error(
        `Virat's profileImageFile (${trainer.profileImageFile}) does not match any StoredImage record. ` +
          'Aborting to prevent migrating without a valid legacy reference.'
      );
    }
    console.log(
      `[8/9] Precondition verified: profileImageFile matches StoredImage id=${trainer.profileImageFile}`
    );

    if (existingStoredImage.filename !== EXPECTED_FILENAME) {
      throw new Error(
        `Legacy StoredImage filename is "${existingStoredImage.filename}", expected "${EXPECTED_FILENAME}". ` +
          'Aborting to prevent migrating the wrong image record.'
      );
    }
    console.log(
      `      Legacy StoredImage filename verified: ${existingStoredImage.filename}`
    );

    if (existingStoredImage.cloudinaryPublicId) {
      throw new Error(
        `Legacy StoredImage already has cloudinaryPublicId="${existingStoredImage.cloudinaryPublicId}". ` +
          'Aborting to prevent overwriting an existing Cloudinary reference.'
      );
    }
    console.log(
      '      Legacy StoredImage has no existing cloudinaryPublicId. Safe to proceed.'
    );

    if (existingStoredImage.secureUrl) {
      throw new Error(
        `Legacy StoredImage already has secureUrl="${existingStoredImage.secureUrl}". ` +
          'Aborting to prevent overwriting an existing Cloudinary reference.'
      );
    }
    console.log(
      '      Legacy StoredImage has no existing secureUrl. Safe to proceed.'
    );

    // ------------------------------------------------------------------
    // Step 9: Upload original buffer to Cloudinary (no re-encoding)
    // ------------------------------------------------------------------
    console.log(`[9/9] Uploading to Cloudinary...`);
    const cloudinaryResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'image',
          folder: CLOUDINARY_FOLDER,
          public_id: PUBLIC_ID,
          overwrite: false,
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      stream.end(imageBuffer);
    });

    // Register the uploaded asset for rollback IMMEDIATELY, before
    // validating the response. If the response is incomplete but the
    // asset was uploaded, we must still clean it up.
    cloudinaryAssetCreatedByThisRun = true;
    cloudinaryResultFromThisRun = cloudinaryResult;

    if (!cloudinaryResult.public_id || !cloudinaryResult.secure_url) {
      throw new Error('Cloudinary upload returned incomplete response.');
    }

    console.log(
      `      Uploaded: public_id=${cloudinaryResult.public_id}, secure_url=${cloudinaryResult.secure_url}`
    );

    // ------------------------------------------------------------------
    // Step 10: Create StoredImage record
    // ------------------------------------------------------------------
    const storedImage = await StoredImage.create({
      filename: `${randomUUID()}.${dimensions.format}`,
      mimeType: dimensions.mimeType,
      size: imageBuffer.length,
      width: dimensions.width,
      height: dimensions.height,
      sha256: createHash('sha256').update(imageBuffer).digest('hex'),
      uploadedBy: ownerUser._id,
      cloudinaryPublicId: cloudinaryResult.public_id,
      secureUrl: cloudinaryResult.secure_url,
    });

    console.log(
      `      StoredImage created: id=${storedImage._id} filename=${storedImage.filename}`
    );
    storedImageCreatedByThisRun = storedImage;

    // ------------------------------------------------------------------
    // Step 11: Update Virat's Trainer record
    // ------------------------------------------------------------------
    const previousProfileImage = trainer.profileImage;
    trainer.profileImage = cloudinaryResult.secure_url;
    trainer.profileImageFile = storedImage._id;
    await trainer.save();

    console.log(
      `      Trainer updated: profileImage=${cloudinaryResult.secure_url}`
    );
    console.log(
      `      Previous profileImage: ${previousProfileImage || '(none)'}`
    );
    console.log('');
    console.log('============================================');
    console.log('  Migration completed successfully.');
    console.log('============================================');
  } catch (error) {
    console.error(`Migration failed: ${error.message}`);

    // ------------------------------------------------------------------
    // Rollback decision: Check Trainer's ACTUAL database state before
    // deciding whether to delete the new Cloudinary asset and StoredImage.
    // If trainer.save() succeeded, the Trainer references the new image
    // and we must NOT rollback. If trainer.save() failed, the Trainer
    // still references the old image and rollback is safe.
    // ------------------------------------------------------------------
    let trainerStillReferencesOldImage = false;
    try {
      const freshTrainer = await Trainer.findById(trainer._id).select(
        'profileImage profileImageFile'
      );
      if (freshTrainer && freshTrainer.profileImageFile) {
        trainerStillReferencesOldImage =
          freshTrainer.profileImageFile.toString() !==
          storedImageCreatedByThisRun?._id.toString();
      }
    } catch (refreshError) {
      console.error(
        `      Warning: could not re-query Trainer state: ${refreshError.message}`
      );
      // If we cannot verify, assume the Trainer may already reference the new
      // image and DO NOT rollback. Preserve assets and report for manual verification.
      trainerStillReferencesOldImage = false;
    }

    // Rollback Step 1: Delete StoredImage record if this run created it
    // AND the Trainer no longer references it.
    if (
      storedImageCreatedByThisRun &&
      trainerStillReferencesOldImage
    ) {
      try {
        await StoredImage.deleteOne({ _id: storedImageCreatedByThisRun._id });
        console.log(
          `      Rolled back: deleted StoredImage record id=${storedImageCreatedByThisRun._id}`
        );
      } catch (dbError) {
        console.error(
          `      Rollback warning: could not delete StoredImage record: ${dbError.message}`
        );
      }
    } else if (storedImageCreatedByThisRun) {
      console.log(
        `      Skipping StoredImage deletion: Trainer may already reference it.`
      );
    }

    // Rollback Step 2: Delete Cloudinary asset ONLY if this run created it
    // AND the Trainer no longer references it.
    if (
      cloudinaryAssetCreatedByThisRun &&
      cloudinaryResultFromThisRun &&
      cloudinaryResultFromThisRun.public_id &&
      trainerStillReferencesOldImage
    ) {
      try {
        await cloudinary.uploader.destroy(cloudinaryResultFromThisRun.public_id);
        console.log(
          `      Rolled back: deleted Cloudinary asset public_id=${cloudinaryResultFromThisRun.public_id}`
        );
      } catch (destroyError) {
        console.error(
          `      Rollback warning: could not delete Cloudinary asset: ${destroyError.message}`
        );
      }
    } else if (cloudinaryAssetCreatedByThisRun) {
      console.log(
        `      Skipping Cloudinary asset deletion: Trainer may already reference it.`
      );
    }

    process.exitCode = 1;
  } finally {
    // Always disconnect MongoDB, even on errors.
    if (mongooseConnected) {
      await mongoose.disconnect();
      console.log('MongoDB disconnected.');
    }
  }
}

main().catch((error) => {
  console.error(`Unexpected error: ${error.message}`);
  // Ensure MongoDB is disconnected before exiting on unexpected errors
  if (mongooseConnected) {
    mongoose.disconnect().catch(() => {});
  }
  process.exitCode = 1;
});
