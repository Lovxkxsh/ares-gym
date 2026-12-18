import AdminAuditLog from '../models/AdminAuditLog.js';

export async function recordAdminActivity(request, {
  action,
  targetResource,
  targetResourceId,
  metadata = {},
}) {
  return AdminAuditLog.create({
    adminUser: request.authUser._id,
    action,
    targetResource,
    targetResourceId,
    metadata,
  });
}
