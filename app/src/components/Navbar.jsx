import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About Us' },
  { to: '/facilities', label: 'Facilities' },
  { to: '/membership', label: 'Membership Plans' },
  { to: '/trainers', label: 'Trainers' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/contact', label: 'Contact Us' },
];

function BrandEmblem() {
  return (
    <svg
      width="30"
      height="34"
      viewBox="0 0 32 36"
      fill="none"
      aria-hidden="true"
    >
      <path d="M16 1.5 29 6v13.2L16 34.5 3 19.2V6l13-4.5Z" stroke="url(#ares-mark-metal)" strokeWidth="1.2" />
      <path d="m16 8-8 17h4.5L16 16l3.5 9H24L16 8Z" fill="url(#ares-mark-metal)" />
      <path d="M11.5 21h9" stroke="#0A0A0B" strokeWidth="1.5" />
      <path d="M16 1.5v3" stroke="#F4F0E9" strokeWidth="1" opacity=".8" />
      <defs>
        <linearGradient id="ares-mark-metal" x1="6" y1="4" x2="26" y2="31" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F4F0E9" />
          <stop offset=".52" stopColor="#E8D4B2" />
          <stop offset="1" stopColor="#B18A55" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  const isActive = (to) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname.startsWith(to);
  };

  return (
    <header className="site-header">
      <div className="nav-container">
        <Link to="/" className="nav-brand" aria-label="Ares Premium Fitness Home">
          <span className="nav-brand-mark">
            <BrandEmblem />
          </span>
          <span className="nav-brand-text">
            <span className="nav-brand-title">Ares</span>
            <span className="nav-brand-sub">Premium Fitness</span>
          </span>
        </Link>

        <nav aria-label="Main navigation">
          <ul className="nav-links">
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className={`nav-link${isActive(link.to) ? ' active' : ''}`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="nav-toggle"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="ares-mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </div>

      <div
        id="ares-mobile-menu"
        className={`mobile-menu${menuOpen ? ' open' : ''}`}
      >
        {NAV_LINKS.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className={`nav-link${isActive(link.to) ? ' active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            {link.label}
          </Link>
          ))}
        </div>
    </header>
  );
}

export default Navbar;



