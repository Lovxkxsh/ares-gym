import mongoose from 'mongoose';

mongoose.set('bufferCommands', false);

export async function connectDatabase(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is required. Copy .env.example to .env and configure it.');
  }

  const dbName = process.env.MONGO_APP_DATABASE || 'ares_fitness';
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Invalid MONGO_APP_DATABASE name: ${dbName}. Database names must contain only alphanumeric characters and underscores.`);
  }

  let lastError;
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    try {
      await mongoose.connect(uri, {
        dbName,
        serverSelectionTimeoutMS: 5000,
        autoIndex: process.env.NODE_ENV !== 'production',
      });
      console.info(`MongoDB connection established to database: ${dbName}.`);
      return mongoose.connection;
    } catch (error) {
      lastError = error;
      if (attempt < 12) {
        await disconnectDatabase().catch(() => {});
        await new Promise((resolve) => { setTimeout(resolve, 5000); });
      }
    }
  }
  throw lastError;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseState() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] || 'unknown';
}
