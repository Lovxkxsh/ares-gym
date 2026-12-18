import mongoose from 'mongoose';

export async function ensureAuthIndexes() {
  const users = mongoose.connection.db.collection('users');
  await users.createIndex({ email: 1 }, { unique: true, name: 'user_email_unique' });
  await users.createIndex(
    { role: 1 },
    {
      unique: true,
      partialFilterExpression: { role: 'owner' },
      name: 'user_single_owner',
    },
  );
  const revokedTokens = mongoose.connection.db.collection('revoked_access_tokens');
  await revokedTokens.createIndex(
    { jti: 1 },
    { unique: true, name: 'revoked_access_token_jti_unique' },
  );
  await revokedTokens.createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0, name: 'revoked_access_token_expiry' },
  );
}
