import 'dotenv/config';
import mongoose from 'mongoose';
import app from '../app.js';
import { connectDatabase } from '../config/database.js';
import { ensureAuthIndexes } from '../config/authIndexes.js';
import { ensureSeedMembershipPlans } from '../config/seedMembershipPlans.js';
import { assertAuthConfiguration } from '../config/authConfiguration.js';
import { warmAuthServices } from '../services/authService.js';

let initPromise = null;
let initialized = false;

async function ensureInitialized() {
  // Skip initialization only when fully initialized AND MongoDB is connected
  if (initialized && mongoose.connection.readyState === 1) {
    return;
  }

  // Check for an existing initialization FIRST — concurrent requests await it
  const promise = initPromise;
  if (promise) {
    await promise;
    return;
  }

  const myInitPromise = (async () => {
    const stages = [
      { name: 'authConfiguration', fn: () => assertAuthConfiguration() },
      { name: 'authServices', fn: () => warmAuthServices() },
      { name: 'databaseConnection', fn: () => connectDatabase() },
      { name: 'authIndexes', fn: () => ensureAuthIndexes() },
      { name: 'membershipPlans', fn: () => ensureSeedMembershipPlans() },
    ];

    for (const stage of stages) {
      try {
        await stage.fn();
      } catch (error) {
        console.error(
          `Initialization failed at stage: ${stage.name}, error: ${error.name}, code: ${error.code}`
        );
        throw error;
      }
    }
    initialized = true;
  })();

  initPromise = myInitPromise;

  try {
    await myInitPromise;
  } finally {
    // Only clear initPromise if this is still the active initialization.
    // An older, slower initialization must not clear a newer promise.
    if (initPromise === myInitPromise) {
      initPromise = null;
    }
  }
}

export default async function handler(req, res) {
  try {
    await ensureInitialized();
  } catch {
    res.status(503).json({ status: 'error', message: 'Service temporarily unavailable.' });
    return;
  }

  return app(req, res);
}
