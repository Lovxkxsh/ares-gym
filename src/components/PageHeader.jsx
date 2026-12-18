import { useParallax, WordReveal } from './Motion.jsx';

export default function PageHeader({
  eyebrow = 'Ares Premium Fitness',
  title,
  subtitle,
  backgroundImage,
  imageAlt = '',
  imagePosition = 'center center',
  variant = 'editorial',
  children,
}) {
  const parallaxRef = useParallax(0.14);

  return (
    <header className={`page-header page-header--${variant}`} ref={parallaxRef}>
      {backgroundImage && (
        <div className="page-header-media" aria-hidden="true">
          <img
            src={backgroundImage}
            alt={imageAlt}
            className="page-header-img"
            style={{ '--header-pos': imagePosition }}
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        </div>
      )}
      <div className="page-header-scrim" aria-hidden="true" />
      <div className="page-header-ambient" aria-hidden="true" />
      <div className="container">
        <div className="page-header-content">
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1 className="metallic-heading" aria-label={title}>
            <WordReveal text={title} />
          </h1>
          {subtitle && <p>{subtitle}</p>}
          {children}
        </div>
      </div>
    </header>
  );
}
