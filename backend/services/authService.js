import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import User from '../models/User.js';
import RevokedAccessToken from '../models/RevokedAccessToken.js';
import {
  ACCESS_COOKIE_NAME,
  getBcryptRounds,
  getOwnerSetupToken,
} from '../config/authConfiguration.js';
import {
  issueAuthCookies,
  issueCsrfCookie,
  clearAuthCookies,
  getCsrfSessionId,
  verifyAccessToken,
} from '../utils/authTokens.js';
import { toPublicUser } from '../middleware/authentication.js';

let dummyPasswordHashPromise;

async function getDummyPasswordHash() {
  if (!dummyPasswordHashPromise) {
    const randomUnusablePassword = randomBytes(48).toString('base64url');
    dummyPasswordHashPromise = bcrypt.hash(randomUnusablePassword, getBcryptRounds());
  }
  return dummyPasswordHashPromise;
}

export async function warmAuthServices() {
  await getDummyPasswordHash();
}

function safeTokenEqual(supplied, expected) {
  if (typeof supplied !== 'string' || !expected || supplied.length > 512) return false;
  const suppliedHash = createHash('sha256').update(supplied).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(suppliedHash, expectedHash);
}

function getSetupCollection() {
  if (!mongoose.connection.db) throw new Error('Database connection is unavailable.');
  return mongoose.connection.db.collection('auth_setup');
}

async function ownerSetupIsComplete() {
  const setupState = getSetupCollection();
  const marker = await setupState.findOne({ _id: 'initial_owner' });
  if (marker?.state === 'complete') return true;

  const ownerExists = await User.exists({ role: 'owner' });
  if (ownerExists) {
    await setupState.updateOne(
      { _id: 'initial_owner' },
      { $set: { state: 'complete', completedAt: new Date() } },
      { upsert: true },
    );
    return true;
  }
  return false;
}

function sendInvalidCredentials(response) {
  response.status(401).json({ status: 'error', message: 'Invalid email or password.' });
}

export async function csrfToken(request, response) {
  const token = issueCsrfCookie(response, getCsrfSessionId(request));
  response.set('Cache-Control', 'no-store');
  response.json({ csrfToken: token });
}

async function authenticateCredentials(request, response, expectedRole) {
  const { email, password } = request.validatedBody;
  const user = await User.findOne({ email }).select('+passwordHash');
  let passwordMatches = false;

  try {
    passwordMatches = await bcrypt.compare(password, user?.passwordHash || await getDummyPasswordHash());
  } catch {
    passwordMatches = false;
  }

  if (!passwordMatches || !user || user.accountStatus !== 'active' || user.role !== expectedRole) {
    sendInvalidCredentials(response);
    return;
  }

  const csrfToken = issueAuthCookies(response, user);
  response.set('Cache-Control', 'no-store');
  response.json({ status: 'ok', user: toPublicUser(user), csrfToken });
}

export async function ownerLogin(request, response) {
  await authenticateCredentials(request, response, 'owner');
}

export async function logout(request, response) {
  const accessCookie = request.cookies?.[ACCESS_COOKIE_NAME];
  if (accessCookie) {
    let payload;
    try {
      payload = verifyAccessToken(accessCookie, { ignoreExpiration: true });
    } catch {
      payload = null;
    }

    if (payload && typeof payload.jti === 'string' && mongoose.isValidObjectId(payload.sub)
      && Number.isInteger(payload.exp) && payload.exp * 1000 > Date.now()) {
      try {
        await RevokedAccessToken.updateOne(
          { jti: payload.jti },
          {
            $setOnInsert: {
              jti: payload.jti,
              userId: payload.sub,
              expiresAt: new Date(payload.exp * 1000),
            },
          },
          { upsert: true },
        );
      } catch {
        clearAuthCookies(response);
        response.status(503).json({ status: 'error', message: 'Logout could not be completed. Please retry.' });
        return;
      }
    }
  }
  clearAuthCookies(response);
  response.set('Cache-Control', 'no-store');
  response.json({ status: 'ok', message: 'Logged out.' });
}

export function currentUser(request, response) {
  response.set('Cache-Control', 'no-store');
  response.json({ status: 'ok', user: toPublicUser(request.authUser) });
}

function setupTokenMatches(request) {
  const expected = getOwnerSetupToken();
  const authorization = request.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  return Boolean(match && safeTokenEqual(match[1], expected));
}

export async function setupInitialOwner(request, response) {
  if (await ownerSetupIsComplete()) {
    response.status(410).json({ status: 'error', message: 'Initial owner setup is already complete.' });
    return;
  }
  if (!getOwnerSetupToken()) {
    response.status(503).json({ status: 'error', message: 'Owner setup is not configured.' });
    return;
  }
  if (!setupTokenMatches(request)) {
    response.status(401).json({ status: 'error', message: 'Owner setup authorization failed.' });
    return;
  }

  const stateCollection = getSetupCollection();
  try {
    await stateCollection.updateOne(
      { _id: 'initial_owner' },
      { $setOnInsert: { state: 'pending', startedAt: new Date() } },
      { upsert: true },
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }

  const marker = await stateCollection.findOne({ _id: 'initial_owner' });
  if (marker?.state === 'complete') {
    response.status(410).json({ status: 'error', message: 'Initial owner setup is already complete.' });
    return;
  }

  const { fullName, email, password } = request.validatedBody;
  const passwordHash = await bcrypt.hash(password, getBcryptRounds());
  let owner;
  try {
    owner = await User.create({ fullName, email, passwordHash, role: 'owner' });
  } catch (error) {
    if (error?.code === 11000) {
      if (await User.exists({ role: 'owner' })) {
        await stateCollection.updateOne(
          { _id: 'initial_owner' },
          { $set: { state: 'complete', completedAt: new Date() } },
        );
      }
      response.status(410).json({ status: 'error', message: 'Initial owner setup is already complete or unavailable.' });
      return;
    }
    throw error;
  }

  await stateCollection.updateOne(
    { _id: 'initial_owner' },
    { $set: { state: 'complete', completedAt: new Date() } },
  );

  const csrfToken = issueCsrfCookie(response);
  response.set('Cache-Control', 'no-store');
  response.status(201).json({ status: 'ok', user: toPublicUser(owner), csrfToken });
}
