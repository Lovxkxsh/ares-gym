import mongoose from 'mongoose';

const revokedAccessTokenSchema = new mongoose.Schema({
  jti: { type: String, required: true, maxlength: 64 },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  expiresAt: { type: Date, required: true },
}, {
  timestamps: { createdAt: true, updatedAt: false },
  collection: 'revoked_access_tokens',
});

revokedAccessTokenSchema.index({ jti: 1 }, { unique: true, name: 'revoked_access_token_jti_unique' });
revokedAccessTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'revoked_access_token_expiry' });

const RevokedAccessToken = mongoose.models.RevokedAccessToken
  || mongoose.model('RevokedAccessToken', revokedAccessTokenSchema);
export default RevokedAccessToken;
