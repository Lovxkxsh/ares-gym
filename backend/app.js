import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import ownerRoutes from './routes/ownerRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';

import { cookieParser } from './middleware/cookieParser.js';
import { csrfProtection } from './middleware/csrfProtection.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';

const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      frameSrc: ["'self'", 'https://www.google.com', 'https://maps.google.com'],
      'img-src': ["'self'", 'data:', 'https://res.cloudinary.com'],
    },
  },
}));

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    const error = new Error('Origin is not allowed by the CORS policy.');
    error.statusCode = 403;
    callback(error);
  },
  credentials: true,
  methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Authorization', 'Idempotency-Key'],
  maxAge: 600,
}));

app.use(express.json({ limit: '1mb', strict: true }));
app.use(cookieParser);

app.use(['/api/auth', '/api/owner', '/api/admin'], (_request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
});

app.use(csrfProtection);

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/owner', ownerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/media', mediaRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
