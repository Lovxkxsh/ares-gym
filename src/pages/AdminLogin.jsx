import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../components/PageHeader.jsx';
import { DepthCard, Reveal } from '../components/Motion.jsx';
import adminHero from '../assets/images/admin-hero.webp';
import { apiPost, getCsrfToken } from '../utils/api.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!email.trim()) {
      setError('Email is required.');
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const csrfToken = await getCsrfToken();
      await apiPost('/api/owner/login', { email: email.trim(), password }, csrfToken);
      navigate('/admin-dashboard', { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Owner sign-in could not be completed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Management Portal"
        title="Admin Login"
        subtitle="Secure access for Ares Premium Fitness owners."
        backgroundImage={adminHero}
        imagePosition="center 72%"
        variant="admin-login"
      />
      <section className="section">
        <div className="container">
          <Reveal>
            <div className="admin-login-card" style={{ maxWidth: '520px', margin: '0 auto' }}>
              <DepthCard maxTilt={2.5}>
                <div className="eyebrow eyebrow--left">Staff Access</div>
                <h3>Sign In</h3>
                <form onSubmit={handleSubmit} noValidate>
                  <div className="form-group">
                    <label htmlFor="admin-email">Email</label>
                    <input
                      id="admin-email"
                      className="form-input"
                      type="email"
                      placeholder="admin@aresfitness.example"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="username"
                      aria-invalid={Boolean(error && (!email.trim() || !EMAIL_PATTERN.test(email.trim())))}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="admin-password">Password</label>
                    <input
                      id="admin-password"
                      className="form-input"
                      type="password"
                      placeholder="Enter password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      autoComplete="current-password"
                      aria-invalid={Boolean(error && !password)}
                    />
                  </div>
                  {error && (
                    <div
                      className="form-error"
                      role="alert"
                      style={{ marginBottom: '20px' }}
                    >
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    className="btn btn--primary"
                    style={{ width: '100%' }}
                    disabled={submitting}
                  >
                    {submitting ? 'Signing In…' : 'Sign In'}
                  </button>
                </form>

                <div className="hairline-divider" style={{ margin: '28px 0 20px' }} />
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: '0.85rem', color: 'var(--stone)' }}>
                    Owner access
                  </span>
                  <Link className="btn btn--ghost btn--sm" to="/admin-dashboard">
                    Owner Dashboard
                  </Link>
                </div>
              </DepthCard>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

export default AdminLogin;
