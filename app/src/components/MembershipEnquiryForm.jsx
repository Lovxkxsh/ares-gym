import { useEffect, useRef, useState } from 'react';
import { apiPost, getCsrfToken } from '../utils/api.js';
import { generateUUID } from '../utils/uuid.js';

export default function MembershipEnquiryForm({ plans, selectedPlanId, selectedPlanName, onPlanChange }) {
  const [values, setValues] = useState({ customerName: '', phoneNumber: '', email: '', completeAddress: '', message: '' });
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef(null);
  const previousPlanIdRef = useRef(selectedPlanId);

  useEffect(() => {
    if (previousPlanIdRef.current !== selectedPlanId) {
      idempotencyKeyRef.current = null;
      previousPlanIdRef.current = selectedPlanId;
    }
  }, [selectedPlanId]);

  const update = (field) => (event) => {
    idempotencyKeyRef.current = null;
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current || submitted) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const csrfToken = await getCsrfToken();
      idempotencyKeyRef.current ||= generateUUID();
      await apiPost('/api/public/enquiries', {
        ...values,
        customerName: values.customerName.trim(),
        phoneNumber: values.phoneNumber.trim(),
        email: values.email.trim(),
        completeAddress: values.completeAddress.trim(),
        message: values.message.trim(),
        ...( /^[0-9a-f]{24}$/i.test(selectedPlanId || '') ? { selectedMembershipPlan: selectedPlanId } : {}),
        selectedPlanName,
      }, csrfToken, idempotencyKeyRef.current);
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message || 'Your enquiry could not be submitted. Please try again.');
      submittingRef.current = false;
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="enquiry-panel" role="status" aria-live="polite">
        <div className="eyebrow eyebrow--left">Enquiry Received</div>
        <h3>Thank you for your interest.</h3>
        <p>Your membership enquiry has been sent to the Ares team.</p>
      </div>
    );
  }

  return (
    <div className="enquiry-panel" aria-labelledby="membership-enquiry-title">
      <div className="eyebrow eyebrow--left">Membership Enquiry</div>
      <h3 id="membership-enquiry-title">Request membership details</h3>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="membership-name">Full Name *</label>
          <input id="membership-name" className="form-input" name="customerName" autoComplete="name"
            value={values.customerName} onChange={update('customerName')} required minLength={2} maxLength={120} />
        </div>
        <div className="form-group">
          <label htmlFor="membership-mobile">Mobile Number *</label>
          <input id="membership-mobile" className="form-input" name="phoneNumber" type="tel"
            autoComplete="tel" inputMode="tel" value={values.phoneNumber} onChange={update('phoneNumber')}
            required maxLength={30} pattern="\+?[0-9\s\(\)\.\x2d]{7,30}" />
        </div>
        <div className="form-group">
          <label htmlFor="membership-email">Email (optional)</label>
          <input id="membership-email" className="form-input" name="email" type="email"
            autoComplete="email" value={values.email} onChange={update('email')} maxLength={254} />
        </div>
        <div className="form-group">
          <label htmlFor="membership-address">Complete Address *</label>
          <textarea id="membership-address" className="form-textarea" name="completeAddress" rows={3}
            autoComplete="street-address" value={values.completeAddress} onChange={update('completeAddress')}
            required minLength={5} maxLength={500} />
        </div>
        <div className="form-group">
          <label htmlFor="membership-plan">Selected Membership Plan *</label>
          <select id="membership-plan" className="form-input" value={selectedPlanId || ''}
            onChange={(event) => { idempotencyKeyRef.current = null; onPlanChange(event.target.value); }} required>
            <option value="" disabled>Select a membership plan</option>
            {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} | {plan.price}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="membership-message">Additional Message (optional)</label>
          <textarea id="membership-message" className="form-textarea" name="message" rows={4}
            value={values.message} onChange={update('message')} maxLength={5000} />
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button type="submit" className="btn btn--primary" style={{ width: '100%' }} disabled={submitting}>
          {submitting ? 'Sending Enquiry…' : 'Send Membership Enquiry'}
        </button>
      </form>
    </div>
  );
}
