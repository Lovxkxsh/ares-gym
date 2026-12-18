import { useCallback, useEffect, useRef, useState } from 'react';
import { Reveal, WordReveal } from '../components/Motion.jsx';
import { usePublicCollection } from '../hooks/usePublicCollection.js';
import { publicAssetUrl } from '../utils/api.js';
import './Trainers.css';

const HERO_IMAGE = '/image/trainer/coach-virat-hero.jpg';
const PROFILE_IMAGES = [
  '/image/trainer/coach-virat-flex.jpg',
  '/image/trainer/coach-virat-hero.jpg',
];
const VIRAT_EXPERTISE = [
  'Personal Training (Offline)',
  'Online Personal Training',
  'Fitness and Physique Development',
  'Nutrition Guidance',
];
const TRANSFORMATIONS = [
  {
    before: '/image/trainer/image copy.png',
    beforeSrcSet: '/image/trainer/image-copy.webp 936w, /image/trainer/image copy.png 936w',
    after: '/image/trainer/image copy 2.png',
    afterSrcSet: '/image/trainer/image-copy-2.webp 948w, /image/trainer/image copy 2.png 948w',
  },
  {
    before: '/image/trainer/image copy 3.png',
    beforeSrcSet: '/image/trainer/image-copy-3.webp 960w, /image/trainer/image copy 3.png 960w',
    after: '/image/trainer/image copy 4.png',
    afterSrcSet: '/image/trainer/image-copy-4.webp 960w, /image/trainer/image copy 4.png 960w',
  },
  {
    src: '/image/trainer/image.png',
    srcSet: '/image/trainer/image.webp 936w, /image/trainer/image.png 936w',
  },
];
const TRAINER_IMAGE_SIZES = {
  '/image/trainer/coach-virat-flex.jpg': [1080, 1458],
  '/image/trainer/coach-virat-hero.jpg': [946, 1600],
};

function TransformationSlider({ items, onOpen }) {
  const trackRef = useRef(null);
  const touchStartX = useRef(null);
  const [index, setIndex] = useState(0);

  const count = items.length;
  const goTo = useCallback(
    (nextIndex) => {
      setIndex(((nextIndex % count) + count) % count);
    },
    [count],
  );
  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  useEffect(() => {
    if (touchStartX.current === null) return undefined;
    const handleEnd = (event) => {
      if (touchStartX.current === null) return;
      const delta = event.changedTouches[0].clientX - touchStartX.current;
      if (delta < -40) next();
      if (delta > 40) prev();
      touchStartX.current = null;
    };
    const handleMove = (event) => {
      if (event.touches.length === 1) touchStartX.current = event.touches[0].clientX;
    };
    window.addEventListener('touchend', handleEnd);
    window.addEventListener('touchmove', handleMove);
    return () => {
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('touchmove', handleMove);
    };
  }, [next, prev]);

  return (
    <div className="transform-slider">
      <button
        type="button"
        className="transform-slider-btn transform-slider-btn--prev"
        onClick={prev}
        aria-label="Previous transformation"
      >
        ‹
      </button>
      <div
        className="transform-slider-viewport"
        ref={trackRef}
        onTouchStart={(event) => {
          touchStartX.current = event.touches[0].clientX;
        }}
      >
        <div
          className="transform-slider-track"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {items.map((item, itemIndex) => (
            <div className="transform-slide" key={itemIndex}>
              {item.before ? (
                <>
                  <figure>
                    <img
                      src={item.before}
                      srcSet={item.beforeSrcSet}
                      sizes="(max-width: 768px) 92vw, 480px"
                      alt="Before"
                    width={item.before === '/image/trainer/image copy.png' ? 936 : 960}
                    height={item.before === '/image/trainer/image copy.png' ? 1252 : 1244}
                      role="button"
                      tabIndex={0}
                      aria-label="View before transformation photo"
                      loading="lazy"
                      decoding="async"
                      onClick={() => onOpen(item.before)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onOpen(item.before);
                        }
                      }}
                    />
                    <figcaption>Before</figcaption>
                  </figure>
                  <figure>
                    <img
                      src={item.after}
                      srcSet={item.afterSrcSet}
                      sizes="(max-width: 768px) 92vw, 480px"
                      alt="After"
                      width={item.after === '/image/trainer/image copy 2.png' ? 948 : 960}
                      height={item.after === '/image/trainer/image copy 2.png' ? 1262 : 1250}
                      role="button"
                      tabIndex={0}
                      aria-label="View after transformation photo"
                      loading="lazy"
                      decoding="async"
                      onClick={() => onOpen(item.after)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onOpen(item.after);
                        }
                      }}
                    />
                    <figcaption>After</figcaption>
                  </figure>
                </>
              ) : (
                <figure>
                  <img
                    src={item.src}
                    srcSet={item.srcSet}
                    sizes="(max-width: 768px) 92vw, 480px"
                    alt="Transformation"
                    width={936}
                    height={1280}
                    role="button"
                    tabIndex={0}
                    aria-label="View transformation photo"
                    loading="lazy"
                    decoding="async"
                    onClick={() => onOpen(item.src)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onOpen(item.src);
                      }
                    }}
                  />
                  <figcaption>Transformation</figcaption>
                </figure>
              )}
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="transform-slider-btn transform-slider-btn--next"
        onClick={next}
        aria-label="Next transformation"
      >
        ›
      </button>
      <div className="transform-pagination">
        {items.map((item, itemIndex) => (
          <button
            type="button"
            key={itemIndex}
            className={
              itemIndex === index ? 'transform-pagination-dot is-active' : 'transform-pagination-dot'
            }
            onClick={() => goTo(itemIndex)}
            aria-label={`Go to transformation ${itemIndex + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

function Trainers() {
  const [lightbox, setLightbox] = useState(null);
  const { items: trainers, loading, error, retry } = usePublicCollection('/api/public/trainers');
  const services = trainers.flatMap((trainer) => (trainer.trainingServices || []).map((service) => ({
    trainerName: trainer.name,
    title: service,
  })));

  useEffect(() => {
    if (lightbox === null) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightbox]);

  return (
    <>
      <section className="trainers-hero">
        <div
          className="trainers-hero-bg"
          style={{ backgroundImage: `url(${HERO_IMAGE})` }}
        />
        <div className="trainers-hero-overlay" />
        <div className="trainers-hero-content">
          <p className="trainers-hero-eyebrow">Coaching Staff</p>
          <h1 className="trainers-hero-title metallic-heading" aria-label="Meet Your Coach">
            <WordReveal text="Meet Your Coach" />
          </h1>
          <p className="trainers-hero-subtitle">
            TRAIN WITH EXPERIENCE. BUILD WITH DISCIPLINE.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-header">
            <div className="eyebrow">Coach Virat</div>
            <h2 className="section-title">MORE THAN JUST TRAINING</h2>
            <p className="section-subtitle">
              Trainer profiles, coaching details, and services currently listed by Ares Premium Fitness.
            </p>
          </div>
          {loading && <p className="plan-selection-note" role="status">Loading trainer profiles…</p>}
          {error && <div className="plan-selection-note" role="alert">
            <p>{error}</p>
            <button type="button" className="btn btn--ghost" onClick={retry}>Try Again</button>
          </div>}
          {!loading && !error && trainers.length === 0 && (
            <p className="plan-selection-note" role="status">Trainer profiles are not available right now.</p>
          )}
          {!loading && !error && trainers.map((trainer) => {
            const isVirat = /virat/i.test(trainer.name);
            const profileImages = [{ src: publicAssetUrl(trainer.profileImage), srcSet: undefined }];
            if (isVirat) {
              profileImages[0].srcSet = `/image/trainer/coach-virat-hero-768w.webp 768w, /image/trainer/coach-virat-hero.webp 946w, ${profileImages[0].src} 946w`;
              profileImages.push({
                src: PROFILE_IMAGES[0],
                srcSet: '/image/trainer/coach-virat-flex-768w.webp 768w, /image/trainer/coach-virat-flex.webp 1080w, /image/trainer/coach-virat-flex.jpg 1080w',
              });
            }
            const displayName = trainer.designation
              && !trainer.name.toLowerCase().includes(trainer.designation.toLowerCase())
              ? `${trainer.designation} ${trainer.name}`
              : trainer.name;
            const expertise = isVirat ? VIRAT_EXPERTISE : (trainer.trainingServices || []);
            return (
              <article className="trainers-profile trainer-showcase" key={trainer.id}>
                <div className="trainer-showcase-media">
                  <div className="trainers-profile-images">
                    {profileImages.map((image, idx) => {
                      const sizes = TRAINER_IMAGE_SIZES[image.src]
                        || TRAINER_IMAGE_SIZES[idx === 0 ? PROFILE_IMAGES[1] : PROFILE_IMAGES[0]];
                      return (
                        <Reveal as="figure" className="image-reveal" delay={idx * 100} key={`${trainer.id}-${image.src}`}>
                          <img
                            src={image.src}
                            srcSet={image.srcSet}
                            sizes={image.srcSet ? '(max-width: 768px) 92vw, 480px' : undefined}
                            alt={`${trainer.name}${idx === 0 ? ' profile' : ' physique'}`}
                            width={sizes?.[0]}
                            height={sizes?.[1]}
                            loading="lazy"
                            decoding="async"
                          />
                        </Reveal>
                      );
                    })}
                  </div>
                </div>
                <div className="trainer-showcase-body">
                  <p className="trainer-showcase-eyebrow">{trainer.designation}</p>
                  <h3 className="trainer-showcase-name metallic-heading">{displayName}</h3>
                  {trainer.achievements?.length > 0 && (
                    <ul className="trainer-credentials">
                      {trainer.achievements.map((achievement) => (
                        <li key={achievement}>{achievement}</li>
                      ))}
                    </ul>
                  )}
                  <p className="trainer-showcase-bio">{trainer.biography}</p>
                  {expertise.length > 0 && (
                    <div className="trainer-expertise">
                      <h4>Training Expertise</h4>
                      <ul>
                        {expertise.map((service) => (
                          <li key={service}>{service}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section-header">
            <div className="eyebrow">Services</div>
            <h2 className="section-title">Training Services</h2>
            <p className="section-subtitle">Services listed in active trainer profiles.</p>
          </div>
          {loading && <p className="plan-selection-note" role="status">Loading training services…</p>}
          {!loading && !error && services.length === 0 && (
            <p className="plan-selection-note" role="status">No training services are currently listed.</p>
          )}
          {!loading && !error && services.length > 0 && <div className="services-grid">
            {services.map((service, idx) => (
              <article className="service-card" key={`${service.trainerName}-${service.title}-${idx}`}>
                <h3>{service.title}</h3>
                <p>{service.trainerName}</p>
              </article>
            ))}
          </div>}
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section-header section-header--left">
            <div className="trainers-section-title">
              <h2 className="section-title">REAL PEOPLE. REAL PROGRESS.</h2>
              <h2 className="section-title">TRANSFORMATIONS THAT SPEAK.</h2>
            </div>
            <p className="section-subtitle">
              Every transformation begins with consistency, discipline and
              the right guidance.
            </p>
          </div>
          <TransformationSlider items={TRANSFORMATIONS} onOpen={setLightbox} />
        </div>
      </section>

      {lightbox !== null && (
        <div className="lightbox-overlay" onClick={() => setLightbox(null)}>
          <div className="lightbox" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="lightbox-close"
              onClick={() => setLightbox(null)}
              aria-label="Close preview"
            >
              ×
            </button>
            <img src={lightbox} alt="Enlarged" />
          </div>
        </div>
      )}
    </>
  );
}

export default Trainers;
