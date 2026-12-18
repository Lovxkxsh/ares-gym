import PageHeader from '../components/PageHeader.jsx';
import { Reveal } from '../components/Motion.jsx';

const SECTIONS = [
  {
    index: '01',
    title: 'Acceptance of terms',
    text: 'By using this website you accept the terms described below.',
  },
  {
    index: '02',
    title: 'Website content',
    text: 'The content of this website is provided for informational purposes.',
  },
  {
    index: '03',
    title: 'Customer accounts',
    text: 'Customers can browse the website and submit a membership enquiry without registering or logging in.',
  },
  {
    index: '04',
    title: 'Enquiries',
    text: 'Membership enquiries are submitted to Ares Premium Fitness for follow-up and management.',
  },
];

function TermsAndConditions() {
  return (
    <>
      <PageHeader
        eyebrow="Governance"
        title="Terms and Conditions"
        subtitle="These terms apply to the use of this website."
        variant="terms"
      />
      <section className="section">
        <div className="container">
          <div className="section-header">
            <div className="eyebrow">Policy Sections</div>
            <h2 className="section-title">Terms At A Glance</h2>
            <p className="section-subtitle">
              A short summary of the rules that apply to the use of this
              website.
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

export default TermsAndConditions;
