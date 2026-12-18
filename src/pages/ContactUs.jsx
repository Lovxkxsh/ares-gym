import PageHeader from '../components/PageHeader.jsx';
import ContactForm from '../components/ContactForm.jsx';
import { Reveal } from '../components/Motion.jsx';
import contactHero from '../assets/images/contact-hero.webp';
import { createWhatsAppUrl } from '../utils/whatsapp.js';

const CONTACT_WHATSAPP_MESSAGE = 'Hello, I would like to contact Ares Premium Fitness. Please share more details.';

function ContactUs() {
  return (
    <>
      <PageHeader
        eyebrow="Direct Concierge"
        title="Contact Us"
        subtitle="Send an enquiry directly to the Ares team."
        backgroundImage={contactHero}
        imagePosition="center 48%"
        variant="contact"
      />
      <section className="section">
        <div className="container">
          <div className="contact-layout">
            <Reveal>
              <div className="contact-details-card">
                <div className="eyebrow eyebrow--left">Reach The Facility</div>
                <h2>Contact Details</h2>
                <p>
                  Connect with our desk regarding membership options, coaching
                  schedules, or private facility walkthroughs.
                </p>

                <div className="contact-detail-list">
                  <div className="contact-detail-item">
                    <span className="contact-detail-label">Phone</span>
                    <p className="contact-detail-value">+91 98142 25665</p>
                  </div>
                  <div className="contact-detail-item">
                    <span className="contact-detail-label">Email</span>
                    <p className="contact-detail-value">
                      <a href="mailto:nirdoshrai786@gmail.com">
                        nirdoshrai786@gmail.com
                      </a>
                    </p>
                  </div>
                  <div className="contact-detail-item">
                    <span className="contact-detail-label">WhatsApp</span>
                    <p className="contact-detail-value">
                      <a
                        href={createWhatsAppUrl(CONTACT_WHATSAPP_MESSAGE)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Chat on WhatsApp
                      </a>
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={100}>
              <div className="enquiry-panel">
                <div className="eyebrow eyebrow--left">Direct Message</div>
                <h3>Enquiry Form</h3>
                <ContactForm />
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}

export default ContactUs;
