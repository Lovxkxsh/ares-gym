import { Link } from 'react-router-dom';
import { createWhatsAppUrl } from '../utils/whatsapp.js';

const FOOTER_WHATSAPP_MESSAGE = 'Hello, I am interested in Ares Premium Fitness. Please share more details.';

const QUICK_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About Us' },
  { to: '/facilities', label: 'Facilities' },
  { to: '/membership', label: 'Membership Plans' },
  { to: '/trainers', label: 'Trainers' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/contact', label: 'Contact Us' },
];

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <h4>Ares Premium Fitness</h4>
            <p style={{ maxWidth: '380px' }}>
              A premium fitness experience built on discipline, precision
              training, professional coaching, and dark architectural clarity.
            </p>
          </div>
          <div>
            <h4>Quick Links</h4>
            <ul>
              {QUICK_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4>Contact &amp; Access</h4>
            <ul>
              <li>Phone: +91 98142 25665</li>
              <li>
                Email:{' '}
                <a href="mailto:nirdoshrai786@gmail.com">
                  nirdoshrai786@gmail.com
                </a>
              </li>
              <li>
                WhatsApp:{' '}
                <a
                  href={createWhatsAppUrl(FOOTER_WHATSAPP_MESSAGE)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  +91 98142 25665
                </a>
              </li>
              <li>
                <Link to="/privacy">Privacy Policy</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p style={{ margin: 0 }}>
            © {new Date().getFullYear()} Ares Premium Fitness. All rights
            reserved.
          </p>
          <div className="footer-bottom-links">
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms &amp; Conditions</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;

