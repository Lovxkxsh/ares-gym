import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import WhatsAppButton from './components/WhatsAppButton.jsx';
import InstagramButton from './components/InstagramButton.jsx';
import PageTransition from './components/PageTransition.jsx';
import CinematicIntro, { useCinematicIntro } from './components/CinematicIntro.jsx';
import PremiumCursor from './components/PremiumCursor.jsx';
import Home from './pages/Home.jsx';
import AboutUs from './pages/AboutUs.jsx';
import Facilities from './pages/Facilities.jsx';
import MembershipPlans from './pages/MembershipPlans.jsx';
import Trainers from './pages/Trainers.jsx';
import Gallery from './pages/Gallery.jsx';
import ContactUs from './pages/ContactUs.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import PrivacyPolicy from './pages/PrivacyPolicy.jsx';
import TermsAndConditions from './pages/TermsAndConditions.jsx';
import NotFound from './pages/NotFound.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function App() {
  const { pathname } = useLocation();
  const { showIntro, complete } = useCinematicIntro();

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compactScreen = window.matchMedia('(max-width: 767px)');
    if (!finePointer.matches || reducedMotion.matches || compactScreen.matches) return undefined;

    let activeButton = null;
    let frameId = 0;
    let nextX = 0;
    let nextY = 0;
    const clearButton = (button) => {
      if (!button) return;
      button.style.removeProperty('--magnetic-x');
      button.style.removeProperty('--magnetic-y');
    };
    const onPointerMove = (event) => {
      const button = event.target instanceof Element ? event.target.closest('.btn') : null;
      if (button !== activeButton) {
        clearButton(activeButton);
        activeButton = button;
      }
      if (!button) return;
      const rect = button.getBoundingClientRect();
      nextX = Math.max(-5, Math.min(5, (event.clientX - rect.left - rect.width / 2) * 0.08));
      nextY = Math.max(-4, Math.min(4, (event.clientY - rect.top - rect.height / 2) * 0.08));
      if (!frameId) {
        frameId = window.requestAnimationFrame(() => {
          frameId = 0;
          if (!activeButton) return;
          activeButton.style.setProperty('--magnetic-x', `${nextX.toFixed(1)}px`);
          activeButton.style.setProperty('--magnetic-y', `${nextY.toFixed(1)}px`);
        });
      }
    };
    const onPointerOut = (event) => {
      if (!activeButton || activeButton.contains(event.relatedTarget)) return;
      clearButton(activeButton);
      activeButton = null;
    };
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerout', onPointerOut);
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerout', onPointerOut);
      if (frameId) window.cancelAnimationFrame(frameId);
      clearButton(activeButton);
    };
  }, []);

  return (
    <div>
      <ScrollToTop />
      <Navbar />
      <main className="app-main">
        <div className="page-stage" key={pathname}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<PageTransition><AboutUs /></PageTransition>} />
            <Route path="/facilities" element={<PageTransition><Facilities /></PageTransition>} />
            <Route path="/membership" element={<PageTransition><MembershipPlans /></PageTransition>} />
            <Route path="/trainers" element={<PageTransition fast><Trainers /></PageTransition>} />
            <Route path="/gallery" element={<PageTransition><Gallery /></PageTransition>} />
            <Route path="/contact" element={<PageTransition><ContactUs /></PageTransition>} />
            <Route path="/owner-portal" element={<PageTransition><AdminLogin /></PageTransition>} />
            <Route path="/admin-dashboard" element={<PageTransition><AdminDashboard /></PageTransition>} />
            <Route path="/privacy" element={<PageTransition><PrivacyPolicy /></PageTransition>} />
            <Route path="/terms" element={<PageTransition><TermsAndConditions /></PageTransition>} />
            <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
          </Routes>
        </div>
      </main>
      <Footer />
      {pathname !== '/admin-dashboard' && <WhatsAppButton stacked={pathname === '/'} />}
      {pathname === '/' && <InstagramButton />}
      <PremiumCursor />
      {showIntro && <CinematicIntro onComplete={complete} />}
    </div>
  );
}

export default App;
