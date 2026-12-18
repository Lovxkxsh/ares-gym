import PageHeader from '../components/PageHeader.jsx';
import { Reveal } from '../components/Motion.jsx';

const SECTIONS = [
  {
    index: '01',
    title: 'Information we collect',
    text: 'Membership enquiries collect your full name, mobile number, complete address, selected plan, and any optional email address or message you provide.',
  },
  {
    index: '02',
    title: 'How information is used',
    text: 'Enquiry information is used by Ares Premium Fitness to respond to and manage your membership enquiry. Customers do not need an account.',
  },
  {
    index: '03',
    title: 'Data storage',
    text: 'Submitted membership enquiries are stored in the website database and are available only through authenticated Owner administration.',
  },
  {
    index: '04',
    title: 'Contact',
    text: 'For any questions about this policy, contact the facility using the contact details on the Contact Us page.',
  },
];

function PrivacyPolicy() {
  return (
    <>
      <PageHeader
        eyebrow="Governance"
        title="Privacy Policy"
        subtitle="This policy describes the information collected through membership enquiries."
        variant="privacy"
      />
      <section className="section">
        <div className="container">
          <div className="section-header">
            <div className="eyebrow">Policy Sections</div>
            <h2 className="section-title">Read Before You Enquire</h2>
            <p className="section-subtitle">
              A short summary of how this website handles the information you
              provide.
            </p>
          </div>
          <div className="policy-ledger">
            {SECTIONS.map((section, idx) => (
              <Reveal key={section.title} delay={idx * 70}>
                <div className="policy-row">
                  <span className="policy-index">{section.index}</span>
                  <div>
                    <h2>{section.title}</h2>
                    <p>{section.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export default PrivacyPolicy;
