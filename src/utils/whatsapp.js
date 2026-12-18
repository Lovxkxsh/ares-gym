export const WHATSAPP_NUMBER = '919814225665';
export const WHATSAPP_BASE_URL = `https://wa.me/${WHATSAPP_NUMBER}`;

export function createWhatsAppUrl(message) {
  return `${WHATSAPP_BASE_URL}?text=${encodeURIComponent(message)}`;
}

export function getPlanMembershipLabel(plan) {
  const name = String(plan.name || '').trim();
  if (/couple\s+membership/i.test(name) || /\bmembership\b/i.test(name)) return name;
  return `${name} membership`;
}

export function createPlanEnquiryMessage(plan) {
  const membershipName = getPlanMembershipLabel(plan);
  return `Hello, I am interested in the ${membershipName} (${plan.price}) at Ares Premium Fitness. Please share more details.`;
}
