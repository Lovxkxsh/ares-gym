import { DepthCard } from './Motion.jsx';
import {
  createPlanEnquiryMessage,
  createWhatsAppUrl,
  getPlanMembershipLabel,
} from '../utils/whatsapp.js';

export default function PlanCard({ plan, selected, onSelect }) {
  return (
    <DepthCard
      className={`plan-card${selected ? ' selected' : ''}`}
      maxTilt={3}
    >
      <div className="plan-tier-label">
        {selected ? 'Active Selection' : 'Membership Tier'}
      </div>
      <h3 className="plan-name">{plan.name}</h3>
      <div className="plan-price">{plan.price}</div>
      <p className="plan-card-duration">{plan.durationMonths} {plan.durationMonths === 1 ? 'month' : 'months'}</p>
      <p className="plan-card-description">{plan.description}</p>
      <ul>
        {plan.features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
      <button
        type="button"
        className={`btn ${selected ? 'btn--primary' : 'btn--ghost'}`}
        onClick={() => onSelect(plan.id)}
        aria-pressed={selected}
      >
        {selected ? 'Selected' : 'Select Plan'}
      </button>
      <a
        className="btn btn--ghost plan-whatsapp-link"
        href={createWhatsAppUrl(createPlanEnquiryMessage(plan))}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Enquire about ${getPlanMembershipLabel(plan)} on WhatsApp`}
      >
        Enquire About This Plan
      </a>
    </DepthCard>
  );
}
