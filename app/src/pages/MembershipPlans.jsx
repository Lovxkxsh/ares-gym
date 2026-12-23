import { useMemo, useRef, useState, useEffect } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import PlanCard from '../components/PlanCard.jsx';
import { Reveal } from '../components/Motion.jsx';
import MembershipEnquiryForm from '../components/MembershipEnquiryForm.jsx';
import { usePublicCollection } from '../hooks/usePublicCollection.js';
import membershipHero from '../assets/images/membership-hero.webp';

function MembershipPlans() {
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const detailRef = useRef(null);
  useEffect(() => {
    if (selectedPlanId && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [selectedPlanId]);
  const { items: records, loading, error, retry } = usePublicCollection('/api/public/memberships');
  const plans = records.map((plan) => ({
    id: plan.id,
    name: plan.name,
    price: `₹${Number(plan.price).toLocaleString('en-IN')}`,
    durationMonths: plan.durationMonths,
    description: plan.description,
    features: plan.features || [],
  }));

  const selectedPlan = useMemo(() => plans.find((plan) => plan.id === selectedPlanId), [plans, selectedPlanId]);

  return (
    <>
      <PageHeader
        eyebrow="Access & Coaching"
        title="Membership Plans"
        subtitle="Choose a membership plan and send an enquiry to the Ares team."
        backgroundImage={membershipHero}
        imagePosition="center center"
        variant="membership"
      />
      <section className="section membership-pricing-section">
        <div className="container">
          <Reveal>
            <div className="section-header">
              <h2 className="section-title">Membership Prices</h2>
            </div>
          </Reveal>
          {loading && <p className="plan-selection-note" role="status">Loading membership plans…</p>}
          {error && <div className="plan-selection-note" role="alert">
            <p>{error}</p>
            <button type="button" className="btn btn--ghost" onClick={retry}>Try Again</button>
          </div>}
          {!loading && !error && plans.length === 0 && (
            <p className="plan-selection-note" role="status">Membership plans are not available right now.</p>
          )}
          {!loading && !error && plans.length > 0 && <div className="grid grid--3">
            {plans.map((plan, idx) => (
              <Reveal key={plan.id} delay={idx * 90}>
                <PlanCard
                  plan={plan}
                  selected={selectedPlanId === plan.id}
                  onSelect={setSelectedPlanId}
                />
              </Reveal>
            ))}
          </div>}
            {selectedPlan ? (
              <Reveal delay={180}>
                <div className="plan-detail" ref={detailRef}>
                <h3>{selectedPlan.name}</h3>
                <div className="plan-price">{selectedPlan.price}</div>
                <p>{selectedPlan.durationMonths} {selectedPlan.durationMonths === 1 ? 'month' : 'months'}</p>
                <p>{selectedPlan.description}</p>
                <ul>{selectedPlan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
                <MembershipEnquiryForm plans={plans} selectedPlanId={selectedPlanId}
                  selectedPlanName={selectedPlan.name} onPlanChange={setSelectedPlanId} />
              </div>
            </Reveal>
          ) : plans.length > 0 && !loading && !error ? (
            <Reveal delay={180}>
              <p className="plan-selection-note">Select a plan to view its details.</p>
            </Reveal>
          ) : null}
        </div>
      </section>
    </>
  );
}

export default MembershipPlans;
