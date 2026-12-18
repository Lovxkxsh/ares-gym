import { useRef, useState } from 'react';
import { apiPost, getCsrfToken } from '../utils/api.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(values) {
  const errors = {};
  if (!values.name || !values.name.trim()) {
    errors.name = 'Name is required.';
  } else if (values.name.trim().length < 2 || values.name.trim().length > 120) {
    errors.name = 'Name must be between 2 and 120 characters.';
  }
  if (!values.email || !values.email.trim()) {
    errors.email = 'Email is required.';
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  } else if (values.email.trim().length > 254) {
    errors.email = 'Email must be 254 characters or fewer.';
  }
  if (!values.message || !values.message.trim()) {
    errors.message = 'Message is required.';
  } else if (values.message.trim().length < 10) {
    errors.message = 'Message must be at least 10 characters.';
  } else if (values.message.trim().length > 5000) {
    errors.message = 'Message must be 5000 characters or fewer.';
  }
  return errors;
}

function ContactForm() {
  const [values, setValues] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [requestError, setRequestError] = useState('');
  const submittingRef = useRef(false);

  const handleChange = (field) => (event) => {
    setValues((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current || submitted) return;
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setSubmitted(false);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setRequestError('');
    try {
      const csrfToken = await getCsrfToken();
      await apiPost('/api/public/contact-messages', {
        name: values.name.trim(),
        email: values.email.trim(),
        subject: 'Website contact enquiry',
        message: values.message.trim(),
      }, csrfToken);
      setSubmitted(true);
    } catch (error) {
      setRequestError(error.message || 'Your message could not be sent. Please try again.');
      submittingRef.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return <div className="form-success" role="status" aria-live="polite">
      Thank you. Your message has been received by the Ares team.
    </div>;
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-group">
        <label htmlFor="contact-name">Name</label>
        <input
          id="contact-name"
          className="form-input"
          type="text"
          placeholder="Your full name"
          required
          minLength={2}
          maxLength={120}
          value={values.name}
          onChange={handleChange('name')}
          aria-invalid={Boolean(errors.name)}
        />
        {errors.name && (
          <div className="form-error" role="alert">
            {errors.name}
          </div>
        )}
      </div>
      <div className="form-group">
        <label htmlFor="contact-email">Email</label>
        <input
          id="contact-email"
          className="form-input"
          type="email"
          required
          maxLength={254}
          placeholder="you@domain.com"
          value={values.email}
          onChange={handleChange('email')}
          aria-invalid={Boolean(errors.email)}
        />
        {errors.email && (
          <div className="form-error" role="alert">
            {errors.email}
          </div>
        )}
      </div>
      <div className="form-group">
        <label htmlFor="contact-message">Message</label>
        <textarea
          id="contact-message"
          className="form-textarea"
          rows="5"
          required
          minLength={10}
          maxLength={5000}
          placeholder="Tell us about your training goals or membership enquiry..."
          value={values.message}
          onChange={handleChange('message')}
          aria-invalid={Boolean(errors.message)}
        />
        {errors.message && (
          <div className="form-error" role="alert">
            {errors.message}
          </div>
        )}
      </div>
      {requestError && <div className="form-error" role="alert">{requestError}</div>}
      <button type="submit" className="btn btn--primary" style={{ width: '100%' }} disabled={submitting}>
        {submitting ? 'Sending…' : 'Send Enquiry'}
      </button>
    </form>
  );
}

export default ContactForm;
