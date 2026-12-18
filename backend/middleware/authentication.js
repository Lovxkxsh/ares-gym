import mongoose from 'mongoose';
import User from '../models/User.js';
import RevokedAccessToken from '../models/RevokedAccessToken.js';
import { ACCESS_COOKIE_NAME } from '../config/authConfiguration.js';
import { verifyAccessToken } from '../utils/authTokens.js';

export async function authenticate(request, response, next) {
  const token = request.cookies?.[ACCESS_COOKIE_NAME];
  if (!token) {
    response.status(401).json({ status: 'error', message: 'Authentication is required.' });
    return;
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    response.status(401).json({ status: 'error', message: 'Authentication is required.' });
    return;
  }
  if (typeof payload.sub !== 'string' || !mongoose.isValidObjectId(payload.sub)
    || typeof payload.jti !== 'string') {
    response.status(401).json({ status: 'error', message: 'Authentication is required.' });
    return;
  }

  try {
    const [user, revokedToken] = await Promise.all([
      User.findById(payload.sub),
      RevokedAccessToken.exists({ jti: payload.jti, expiresAt: { $gt: new Date() } }),
    ]);
    if (!user || user.accountStatus !== 'active' || revokedToken) {
      response.status(401).json({ status: 'error', message: 'Authentication is required.' });
      return;
    }

    request.authUser = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(role) {
  return function roleGuard(request, response, next) {
    if (request.authUser?.role !== role) {
      response.status(403).json({ status: 'error', message: 'You are not authorized to access this resource.' });
      return;
    }
    next();
  };
}

export const requireOwner = requireRole('owner');
export const requireCustomer = requireRole('customer');

export function toPublicUser(user) {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    accountStatus: user.accountStatus,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
