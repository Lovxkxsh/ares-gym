import 'dotenv/config';
import http from 'node:http';
import mongoose from 'mongoose';
import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { ensureAuthIndexes } from './config/authIndexes.js';
import { ensureSeedMembershipPlans } from './config/seedMembershipPlans.js';
import { assertAuthConfiguration } from './config/authConfiguration.js';
import { warmAuthServices } from './services/authService.js';

const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '127.0.0.1';

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

let server;
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.info(`Received ${signal}; shutting down Ares API.`);

  try {
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeIdleConnections?.();
      });
    }
    await disconnectDatabase();
    console.info('Ares API shutdown complete.');
  } catch (error) {
    console.error('Ares API shutdown failed:', error.message);
    process.exitCode = 1;
  }
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

try {
  assertAuthConfiguration();
  await warmAuthServices();
  await connectDatabase();

  const dbStatus = await mongoose.connection.db.admin().command({
    connectionStatus: 1,
    showPrivileges: true,
  });

  console.info(
    'MongoDB authenticated users:',
    JSON.stringify(dbStatus.authInfo.authenticatedUsers),
  );

  console.info(
    'MongoDB authenticated roles:',
    JSON.stringify(dbStatus.authInfo.authenticatedUserRoles),
  );

  console.info(
    'MongoDB effective privileges:',
    JSON.stringify(
      dbStatus.authInfo.authenticatedUserPrivileges?.filter(
        (privilege) => privilege.resource?.db === 'ares_fitness',
      ),
    ),
  );

  const usersInfo = await mongoose.connection.db
    .listCollections({ name: 'users' })
    .toArray();

  console.info('Users collection details:', JSON.stringify(usersInfo));

  await ensureAuthIndexes();
  await ensureSeedMembershipPlans();

  server = http.createServer(app);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve();
    });
  });

  console.info(`Ares API listening at http://${host}:${port}`);
} catch (error) {
  console.error('Ares API failed to start:', error.message);
  await disconnectDatabase().catch(() => {});
  process.exitCode = 1;
}