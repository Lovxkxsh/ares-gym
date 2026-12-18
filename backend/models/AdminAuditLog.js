import mongoose from 'mongoose';

const sensitiveMetadataKey = /(password|token|secret|credential|authorization|cookie|api.?key)/i;

function containsSensitiveKey(value) {
  if (Array.isArray(value)) return value.some(containsSensitiveKey);
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([key, nestedValue]) => (
      sensitiveMetadataKey.test(key) || containsSensitiveKey(nestedValue)
    ));
  }
  return false;
}

const adminAuditLogSchema = new mongoose.Schema({
  adminUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  action: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  targetResource: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  targetResourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: () => ({}),
    validate: {
      validator(value) {
        return value !== null
          && typeof value === 'object'
          && !Array.isArray(value)
          && !containsSensitiveKey(value);
      },
      message: 'Audit metadata must be an object and must not include credentials or tokens.',
    },
  },
}, { timestamps: true, collection: 'admin_audit_logs' });

adminAuditLogSchema.index({ adminUser: 1, createdAt: -1 }, { name: 'audit_log_admin_recent' });
adminAuditLogSchema.index(
  { targetResource: 1, targetResourceId: 1, createdAt: -1 },
  { name: 'audit_log_target_recent' },
);

const AdminAuditLog = mongoose.models.AdminAuditLog
  || mongoose.model('AdminAuditLog', adminAuditLogSchema);
export default AdminAuditLog;
