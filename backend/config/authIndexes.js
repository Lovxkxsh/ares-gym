import mongoose from 'mongoose';

export async function ensureAuthIndexes() {
  const users = mongoose.connection.db.collection('users');

  console.info('Creating user_email_unique index...');
  await users.createIndex(
    { email: 1 },
    { unique: true, name: 'user_email_unique' },
  );
  console.info('Created user_email_unique index.');

  console.info('Creating user_single_owner index...');
  await users.createIndex(
    { role: 1 },
    {
      unique: true,
      partialFilterExpression: { role: 'owner' },
      name: 'user_single_owner',
    },
  );
  console.info('Created user_single_owner index.');

  const revokedTokens = mongoose.connection.db.collection(
    'revoked_access_tokens',
  );

  console.info('Creating revoked_access_token_jti_unique index...');
  await revokedTokens.createIndex(
    { jti: 1 },
    { unique: true, name: 'revoked_access_token_jti_unique' },
  );
  console.info('Created revoked_access_token_jti_unique index.');

  console.info('Creating revoked_access_token_expiry index...');
  await revokedTokens.createIndex(
    { expiresAt: 1 },
    {
      expireAfterSeconds: 0,
      name: 'revoked_access_token_expiry',
    },
  );
  console.info('Created revoked_access_token_expiry index.');
}