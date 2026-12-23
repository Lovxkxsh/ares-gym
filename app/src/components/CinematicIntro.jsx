import { useCallback, useEffect, useRef, useState } from 'react';

const INTRO_SEEN_KEY = 'ares-cinematic-intro-seen-v1';

function canShowIntro() {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_KEY) !== 'true';
  } catch {
    return false;
  }
}

function CinematicIntro({ onComplete }) {
  const [leaving, setLeaving] = useState(false);
  const [reducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const skipRef = useRef(null);
  const dismissedRef = useRef(false);
  const exitTimerRef = useRef(null);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    try {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, 'true');
    } catch {
      // The intro still closes when session storage is unavailable.
    }
    setLeaving(true);
    exitTimerRef.current = window.setTimeout(onComplete, reducedMotion ? 100 : 420);
  }, [onComplete, reducedMotion]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    skipRef.current?.focus({ preventScroll: true });

    const timer = window.setTimeout(dismiss, reducedMotion ? 720 : 3150);
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        dismiss();
        return;
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        skipRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(timer);
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [dismiss, reducedMotion]);

  return (
    <section
      className={`cinematic-intro${leaving ? ' is-leaving' : ''}${reducedMotion ? ' is-reduced-motion' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Ares Premium Fitness introduction"
    >
      <div className="cinematic-intro-rays" aria-hidden="true" />
      <div className="cinematic-intro-frame" aria-hidden="true" />
      <div className="cinematic-intro-content">
        <p className="cinematic-intro-brand" aria-label="Ares Premium Fitness">
          <svg className="cinematic-intro-emblem" viewBox="0 0 32 36" fill="none" aria-hidden="true">
            <path d="M16 1.5 29 6v13.2L16 34.5 3 19.2V6l13-4.5Z" stroke="url(#ares-intro-mark-metal)" strokeWidth="1.2" />
            <path d="m16 8-8 17h4.5L16 16l3.5 9H24L16 8Z" fill="url(#ares-intro-mark-metal)" />
            <path d="M11.5 21h9" stroke="#0A0A0B" strokeWidth="1.5" />
            <path d="M16 1.5v3" stroke="#F4F0E9" strokeWidth="1" opacity=".8" />
            <defs>
              <linearGradient id="ares-intro-mark-metal" x1="6" y1="4" x2="26" y2="31" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F4F0E9" />
                <stop offset=".52" stopColor="#E8D4B2" />
                <stop offset="1" stopColor="#B18A55" />
              </linearGradient>
            </defs>
          </svg>
          <span className="cinematic-intro-primary" data-text="ARES" aria-hidden="true">ARES</span>
          <span className="cinematic-intro-secondary" aria-hidden="true">PREMIUM FITNESS</span>
        </p>
        <p className="cinematic-intro-tagline">RISE BEYOND</p>
      </div>
      <button
        ref={skipRef}
        type="button"
        className="cinematic-intro-skip"
        onClick={dismiss}
      >
        Skip Intro
      </button>
    </section>
  );
}

export function useCinematicIntro() {
  const [showIntro, setShowIntro] = useState(canShowIntro);
  const complete = useCallback(() => setShowIntro(false), []);
  return { showIntro, complete };
}

export default CinematicIntro;
