import { getDatabaseState } from '../config/database.js';

export function getHealth(_request, response) {
  response.status(200).json({
    status: 'ok',
    database: getDatabaseState(),
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
