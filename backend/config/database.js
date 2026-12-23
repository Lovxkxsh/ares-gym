import mongoose from 'mongoose';

mongoose.set('bufferCommands', false);

let cachedConnection = null;
let initPromise = null;

export async function connectDatabase(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is required. Copy .env.example to .env and configure it.');
  }

  const dbName = process.env.MONGO_APP_DATABASE || 'ares_fitness';
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Invalid MONGO_APP_DATABASE name: ${dbName}. Database names must contain only alphanumeric characters and underscores.`);
  }

  // Reuse an existing healthy connection
  if (cachedConnection && cachedConnection.readyState === 1) {
    return cachedConnection;
  }

  // Prevent concurrent requests from creating duplicate connections
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    let lastError;
    // Retry strategy compatible with Vercel maxDuration of 10 seconds:
    // 2 attempts x 3000ms serverSelectionTimeout + 1000ms delay = ~7s worst case
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        await mongoose.connect(uri, {
          dbName,
          serverSelectionTimeoutMS: 3000,
          autoIndex: process.env.NODE_ENV !== 'production',
        });
        cachedConnection = mongoose.connection;
        console.info(`MongoDB connection established to database: ${dbName}.`);
        return cachedConnection;
      } catch (error) {
        lastError = error;
        if (attempt < 2) {
          await disconnectDatabase().catch(() => {});
          await new Promise((resolve) => { setTimeout(resolve, 1000); });
        }
      }
    }
    throw lastError;
  })();

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  cachedConnection = null;
  // Only reset initPromise if there's no active initialization in progress.
  // This prevents a race condition where a concurrent request could start
  // a duplicate MongoDB connection while a retry is still running.
  if (!initPromise) {
    initPromise = null;
  }
}

export function getDatabaseState() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] || 'unknown';
}
