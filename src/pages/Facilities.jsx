import PageHeader from '../components/PageHeader.jsx';
import { DepthCard, Reveal } from '../components/Motion.jsx';
import facilitiesHero from '../assets/images/facilities-hero.webp';
import facilityStrength from '../assets/images/facility-strength.webp';
import facilityCardio from '../assets/images/facility-cardio.webp';
import facilityStudio from '../assets/images/facility-studio.webp';
import facilityRecovery from '../assets/images/facility-recovery.webp';

const FACILITIES = [
  {
    zone: 'Zone 01',
    title: 'Strength Hall',
    text: 'Space for strength training with dedicated equipment.',
    image: facilityStrength,
    alt: 'Monochrome strength hall with power rack and Olympic plates',
  },
  {
    zone: 'Zone 02',
    title: 'Cardio Zone',
    text: 'Treadmills and cardio machines for endurance training.',
    image: facilityCardio,
    alt: 'Dark endurance training area with curved treadmill and cardio machines',
  },
  {
    zone: 'Zone 03',
    title: 'Group Studio',
    text: 'A room for group classes and guided sessions.',
    image: facilityStudio,
    alt: 'Architectural studio with acoustic wall panels and racked kettlebells',
  },
  {
    zone: 'Zone 04',
    title: 'Recovery Lounge',
    text: 'A quiet area for stretching and recovery.',
    image: facilityRecovery,
    alt: 'Dark stone recovery lounge with charcoal benches and subtle mist',
  },
];

function Facilities() {
  return (
    <>
      <PageHeader
        eyebrow="Training Architecture"
        title="Facilities"
        subtitle="Overview of the training areas available at the facility."
        backgroundImage={facilitiesHero}
        imagePosition="center 45%"
        variant="facilities"
      />

      <section className="section">
        <div className="container">
          <Reveal>
            <div className="section-header">
              <div className="eyebrow">Four Dedicated Zones</div>
              <h2 className="section-title">Engineered Training Spaces</h2>
              <p className="section-subtitle">
                Each zone is proportioned for unobstructed movement, technical
                lifting, and composed recovery.
              </p>
            </div>
          </Reveal>
          <div className="facilities-showcase">
            {FACILITIES.map((facility, idx) => (
              <Reveal key={facility.title} delay={idx * 90}>
                <DepthCard className="media-card image-reveal">
                  <div className="media-card-frame">
                    <img
                      src={facility.image}
                      alt={facility.alt}
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="media-card-vignette" aria-hidden="true" />
                    <span className="media-card-tag">{facility.zone}</span>
                  </div>
                  <div className="media-card-body">
                    <h3>{facility.title}</h3>
                    <p>{facility.text}</p>
                  </div>
                </DepthCard>
              </Reveal>
            ))}
          </div>

          <div className="facilities-side" style={{ marginTop: '56px' }}>
            {FACILITIES.map((facility, idx) => (
              <Reveal key={facility.zone} delay={idx * 60}>
                <div className="facility-row">
                  <span className="facility-zone">{facility.zone}</span>
                  <span>
                    <strong style={{ color: 'var(--ivory)' }}>{facility.title}</strong>
                    <br />
                    <span style={{ color: 'var(--silver)' }}>{facility.text}</span>
                  </span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export default Facilities;

