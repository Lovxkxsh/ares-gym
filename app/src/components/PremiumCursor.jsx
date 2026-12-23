import { useEffect, useRef } from 'react';

function PremiumCursor() {
  const cursorRef = useRef(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reducedMotion.matches) return undefined;

    const move = (event) => {
      const point = event.getCoalescedEvents?.().at(-1) || event;
      if (!cursorRef.current) return;
      cursorRef.current.style.transform = `translate3d(${point.clientX - 1}px, ${point.clientY - 1}px, 0)`;
      cursorRef.current.classList.add('is-visible');
    };
    const leave = () => cursorRef.current?.classList.remove('is-visible');
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    return () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div className="ares-cursor" ref={cursorRef} aria-hidden="true">
      <svg viewBox="0 0 32 42" focusable="false">
        <path className="ares-cursor-shadow" d="M2 2v34l9-9 6 13 7-3-6-13 12-1L2 2Z" />
        <path className="ares-cursor-outline" d="M2 2v34l9-9 6 13 7-3-6-13 12-1L2 2Z" />
        <path className="ares-cursor-highlight" d="M5 7v22l6-6 6 12 3-1-6-13 8-1L5 7Z" />
      </svg>
    </div>
  );
}

export default PremiumCursor;
