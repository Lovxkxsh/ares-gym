import { Link } from 'react-router-dom';
import { DepthCard, Reveal, useParallax, WordReveal } from '../components/Motion.jsx';
import heroRiseBeyond from '../assets/images/home-reference.jpg';
import homeSanctuary from '../assets/images/home-sanctuary.webp';
import { createWhatsAppUrl } from '../utils/whatsapp.js';

const JOIN_MESSAGE = 'Hello, I am interested in joining Ares Premium Fitness. Please share more details.';

const FEATURES = [
  {
    index: '01',
    title: 'Certified Trainers',
    text: 'Professional coaching support for every member.',
  },
  {
    index: '02',
    title: 'Modern Equipment',
    text: 'Well maintained training equipment for daily use.',
  },
  {
    index: '03',
    title: 'Flexible Scheduling',
    text: 'Access arrangements designed for different routines.',
  },
];

const PLAN_PREVIEWS = [
  {
    tier: 'Tier 01',
    name: 'Basic',
    description: 'Access to the main training areas.',
  },
  {
    tier: 'Tier 02',
    name: 'Standard',
    description: 'Access to all training areas with tracking.',
  },
  {
    tier: 'Tier 03',
    name: 'Premium',
    description: 'Unlimited coaching and a personalized plan.',
  },
];

const GYM_MAPS_URL = 'https://maps.app.goo.gl/tmqH11ApYF3PoWeQ7?g_st=ac';
const GYM_MAP_EMBED_URL = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3422.1302740893793!2d75.8341313!3d30.938925899999994!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x391a85e363f67795%3A0xe07a066b3fe9c32a!2sAres%20fitness%20gym!5e0!3m2!1sen!2sin!4v1797843733790!5m2!1sen!2sin';

function Home() {
  const heroParallaxRef = useParallax(0.14);

  return (
    <>
      <section className="home-hero" ref={heroParallaxRef} aria-label="Hero">
        <div className="home-hero-media">
          <img
            src={heroRiseBeyond}
            alt="Virat under water hero artwork"
            className="home-hero-img"
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        </div>
        <div className="home-hero-scrim" aria-hidden="true" />
        <div className="container">
          <div className="home-hero-content">
            <div className="home-hero-kicker">
              Focus · Discipline · Strength
            </div>
            <h1 className="home-hero-title metallic-heading" aria-label="Ares Premium Fitness">
              <WordReveal text="Ares Premium Fitness" />
            </h1>
            <p className="home-hero-subtitle">
              A premium fitness experience with trained staff and modern
              facilities.
            </p>
            <div className="home-hero-actions">
              <Link className="btn btn--primary" to="/membership">
                View Membership Plans
              </Link>
              <Link className="btn btn--ghost" to="/facilities">
                Explore Facilities
              </Link>
              <a
                className="btn btn--ghost"
                href={createWhatsAppUrl(JOIN_MESSAGE)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Join Now
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <Reveal>
            <div className="section-header">
              <div className="eyebrow">The Standard</div>
              <h2 className="section-title">Built For Discipline</h2>
              <p className="section-subtitle">
                Every zone, program, and coaching touchpoint is structured for
                measurable progression in a focused environment.
              </p>
            </div>
          </Reveal>
          <div className="home-feature-strip">
            {FEATURES.map((feature, idx) => (
              <Reveal key={feature.title} delay={idx * 90}>
                <DepthCard>
                  <div className="card-index">{feature.index}</div>
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                </DepthCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="home-philosophy">
            <Reveal>
              <div>
                <div className="eyebrow eyebrow--left">The Standard</div>
                <h2>Built Without Distraction</h2>
                <p>
                  Ares Premium Fitness is a facility built around disciplined
                  training support, modern equipment, and clear access
                  arrangements.
                </p>
                <p>
                  Every program is structured for measurable progression in a
                  focused environment.
                </p>
                <div style={{ marginTop: '32px' }}>
                  <div className="eyebrow eyebrow--left">Commitment</div>
                  <h3>Our Standard</h3>
                  <ul className="editorial-list">
                    <li>Professional training support</li>
                    <li>Member focused service</li>
                    <li>Clear information about all options</li>
                  </ul>
                </div>
              </div>
            </Reveal>
            <Reveal delay={120} className="image-reveal">
              <div className="home-philosophy-frame">
                <div className="home-philosophy-frame-inner">
                  <img
                    src={homeSanctuary}
                    alt="Home sanctuary environment"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section section-cinematic">
        <div className="section-cinematic-bg" aria-hidden="true">
          <img
            src={homeSanctuary}
            alt=""
            loading="lazy"
            decoding="async"
          />
        </div>
        <div className="section-cinematic-scrim" aria-hidden="true" />
        <div className="container">
          <Reveal>
            <div className="section-header">
              <div className="eyebrow">Access Tiers</div>
              <h2 className="section-title">Membership Plans</h2>
              <p className="section-subtitle">
                Choose a plan that fits your training goals.
              </p>
            </div>
          </Reveal>
          <div className="grid grid--3">
            {PLAN_PREVIEWS.map((plan, idx) => (
              <Reveal key={plan.name} delay={idx * 90}>
                <DepthCard>
                  <div className="plan-tier-label">{plan.tier}</div>
                  <h3>{plan.name}</h3>
                  <p>{plan.description}</p>
                </DepthCard>
              </Reveal>
            ))}
          </div>
          <Reveal delay={160}>
            <div style={{ textAlign: 'center', marginTop: '44px' }}>
              <Link className="btn btn--primary" to="/membership">
                View Membership Plans
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section home-location" aria-labelledby="home-location-title">
        <div className="container home-location-layout">
          <div className="home-location-copy">
            <div className="eyebrow eyebrow--left">Visit Ares</div>
            <h2 id="home-location-title" className="section-title">
              FIND YOUR FITNESS DESTINATION
            </h2>
            <p>
              Find Ares Fitness Gym in Salem Tabri, Ludhiana. Use the map to
              plan your visit.
            </p>
            <a
              className="btn btn--primary"
              href={GYM_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Get Directions
            </a>
          </div>
          <div className="home-location-map-frame">
            <iframe
              className="home-location-map"
              src={GYM_MAP_EMBED_URL}
              title="Ares Fitness Gym location in Salem Tabri, Ludhiana"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
            <a
              className="home-location-fallback"
              href={GYM_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open this location in Google Maps
            </a>
          </div>
        </div>
      </section>
    </>
  );
}

export default Home;

