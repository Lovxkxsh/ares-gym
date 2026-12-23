import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import { Reveal } from '../components/Motion.jsx';
import { usePublicCollection } from '../hooks/usePublicCollection.js';
import { publicAssetUrl } from '../utils/api.js';
import galleryHero from '../assets/images/gallery-hero.webp';

function Gallery() {
  const [activeItem, setActiveItem] = useState(null);
  const { items: records, loading, error, retry } = usePublicCollection('/api/public/gallery');
  const galleryItems = records.map((record, index) => ({
    id: record.id,
    src: publicAssetUrl(record.imageUrl),
    caption: record.title,
    tag: `${String(index + 1).padStart(2, '0')} · ${record.category}`,
    alt: record.title,
  }));

  useEffect(() => {
    if (!activeItem) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setActiveItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeItem]);

  return (
    <>
      <PageHeader
        eyebrow="Visual Archive"
        title="Gallery"
        subtitle="A selection of images from the facility."
        backgroundImage={galleryHero}
        imagePosition="center 55%"
        variant="gallery"
      />
      <section className="section">
        <div className="container">
          <Reveal>
            <div className="section-header">
              <div className="eyebrow">Inside Ares</div>
              <h2 className="section-title">Atmosphere &amp; Apparatus</h2>
              <p className="section-subtitle">
                Raw steel, architectural concrete, and focused monochrome light
                across every training bay.
              </p>
            </div>
          </Reveal>
          <div className="gallery-story">
            {loading && <p className="plan-selection-note" role="status">Loading gallery…</p>}
            {error && <div className="plan-selection-note" role="alert">
              <p>{error}</p>
              <button type="button" className="btn btn--ghost" onClick={retry}>Try Again</button>
            </div>}
            {!loading && !error && galleryItems.length === 0 && (
              <p className="plan-selection-note" role="status">There are no gallery images available right now.</p>
            )}
            {!loading && !error && galleryItems.map((item, idx) => (
              <Reveal key={item.id} delay={idx * 60} className="image-reveal">
                <figure
                  className="gallery-story-item"
                  role="button"
                  tabIndex={0}
                  aria-label={`Open ${item.caption} image`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setActiveItem(item)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setActiveItem(item);
                    }
                  }}
                >
                  <div className="gallery-story-media">
                    <img
                      src={item.src}
                      alt={item.alt}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <figcaption className="gallery-story-caption">
                    <strong>{item.caption}</strong>
                    <span>{item.tag}</span>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {activeItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.caption}
          onClick={() => setActiveItem(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 300,
            background: 'rgba(10, 10, 11, 0.92)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '920px',
              width: '100%',
              background: 'var(--charcoal)',
              border: '1px solid var(--border-ivory)',
              boxShadow: 'var(--shadow-floating)',
            }}
          >
            <img
              src={activeItem.src}
              alt={activeItem.alt}
              style={{
                width: '100%',
                maxHeight: '72vh',
                objectFit: 'contain',
                background: 'var(--obsidian)',
              }}
            />
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 22px',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <div className="gallery-item-meta">{activeItem.tag}</div>
                <strong style={{ fontSize: '1.05rem' }}>
                  {activeItem.caption}
                </strong>
              </div>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => setActiveItem(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default Gallery;

