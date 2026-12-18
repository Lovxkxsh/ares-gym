import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

export default function PageTransition({ children, fast = false }) {
  const containerRef = useRef(null);
  const curtainLeftRef = useRef(null);
  const curtainRightRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const left = curtainLeftRef.current;
    const right = curtainRightRef.current;
    if (!container || !left || !right) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const d = fast ? 0.72 : 1; // speed multiplier for durations
    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set([left, right], { scaleX: 0 });
        gsap.set(container, { opacity: 1, y: 0 });
        return;
      }

      const headings = container.querySelectorAll('h1, h2, h3');
      const images = container.querySelectorAll('img');
      const sections = container.querySelectorAll('section, .container > *, .plan-detail, .policy-row, .notfound-mark');

      gsap.set([left, right], { scaleX: 1, transformOrigin: 'center' });
      gsap.set(container, { opacity: 0, y: 28 });
      gsap.set(headings, { clipPath: 'inset(0 0 100% 0)', y: 24, opacity: 1 });
      gsap.set(images, { clipPath: 'inset(0 100% 0 0)', opacity: 1 });
      gsap.set(sections, { opacity: 0, y: 18 });

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      // Cinematic curtain reveal: panels split apart
      tl.to(left, { scaleX: 0, duration: 0.75 * d, ease: 'power4.inOut', transformOrigin: 'left' }, 0)
        .to(right, { scaleX: 0, duration: 0.75 * d, ease: 'power4.inOut', transformOrigin: 'right' }, 0)

      // Content reveal
        .to(container, { opacity: 1, y: 0, duration: 0.6 * d, ease: 'power3.out' }, '-=0.35')

      // Masked typography reveal (clip from bottom)
        .to(headings, {
          clipPath: 'inset(0 0 0% 0)',
          y: 0,
          duration: 0.7 * d,
          stagger: 0.08,
          ease: 'power3.out',
        }, '-=0.4')

      // Image mask reveal (clip from right)
        .to(images, {
          clipPath: 'inset(0 0% 0 0)',
          duration: 0.7 * d,
          stagger: 0.05,
          ease: 'power3.out',
        }, '-=0.5')

      // Staggered content reveal
        .to(sections, {
          opacity: 1,
          y: 0,
          duration: 0.5 * d,
          stagger: 0.06,
          ease: 'power2.out',
        }, '-=0.4');
    });

    return () => ctx.revert();
  }, []);

  return (
    <>
      <div ref={curtainLeftRef} className="page-curtain page-curtain--left" aria-hidden="true" />
      <div ref={curtainRightRef} className="page-curtain page-curtain--right" aria-hidden="true" />
      <div ref={containerRef} className="page-transition-content">
        {children}
      </div>
    </>
  );
}
