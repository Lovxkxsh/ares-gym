import PageHeader from '../components/PageHeader.jsx';
import { DepthCard, Reveal } from '../components/Motion.jsx';
import aboutHero from '../assets/images/about-hero.webp';
import aboutEthos from '../assets/images/about-ethos.webp';

const COMMITMENTS = [
  {
    index: '01',
    title: 'Precision Environment',
    text: 'Architectural acoustics, balanced lighting, and calibrated apparatus designed for focused sessions.',
  },
  {
    index: '02',
    title: 'Structured Coaching',
    text: 'Guidance grounded in strength, conditioning, and movement mechanics rather than short-term trends.',
  },
  {
    index: '03',
    title: 'Transparent Access',
    text: 'Straightforward membership tiers and direct communication with our facility team.',
  },
];

function AboutUs() {
  return (
    <>
      <PageHeader
        eyebrow="Brand Ethos"
        title="About Us"
        subtitle="Our story and the values behind Ares Premium Fitness."
        backgroundImage={aboutHero}
        imagePosition="center 40%"
        variant="about"
      />

      <section className="section">
        <div className="container">
          <div className="about-story">
            <Reveal className="image-reveal">
              <div className="about-story-frame">
                <div className="about-story-frame-inner">
                  <img
                    src={aboutEthos}
                    alt="Calibrated matte iron weight plates in dark lighting"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              </div>
            </Reveal>

            <Reveal delay={120}>
              <div>
                <div className="eyebrow eyebrow--left">Who We Are</div>
                <h2>Built Without Distraction</h2>
                <p>
                  Ares Premium Fitness is a fitness facility focused on
                  professional training support, modern facilities and clear
                  membership options.
                </p>
                <p>
                  This website presents the facility, its plans and its
                  services. Customers can request membership information
                  without creating an account.
                </p>

                <div style={{ marginTop: '32px' }}>
                  <div className="eyebrow eyebrow--left">Our Values</div>
                  <h3>Core Commitments</h3>
                  <ul className="editorial-list">
                    <li>Professional training support</li>
                    <li>Member focused service</li>
                    <li>Clear information about all options</li>
                  </ul>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section section--alt section--compact">
        <div className="container">
          <div className="section-header">
            <div className="eyebrow">What Guides Us</div>
            <h2 className="section-title">Core Commitments</h2>
            <p className="section-subtitle">
              Three commitments shape every program and every interaction.
            </p>
          </div>
          <div className="about-values-strip">
            {COMMITMENTS.map((commitment, idx) => (
              <Reveal key={commitment.title} delay={idx * 90}>
                <DepthCard>
                  <div className="card-index">{commitment.index}</div>
                  <h3>{commitment.title}</h3>
                  <p>{commitment.text}</p>
                </DepthCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export default AboutUs;
