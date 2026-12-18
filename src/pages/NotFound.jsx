import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader.jsx';

function NotFound() {
  return (
    <>
      <PageHeader
        eyebrow="Route Unavailable"
        title="404"
        subtitle="The page you are looking for does not exist."
        variant="notfound"
      />
      <section className="section">
        <div className="container">
          <div style={{ textAlign: 'center' }}>
            <div className="notfound-mark">404</div>
            <h2>The page you are looking for does not exist.</h2>
            <Link className="btn btn--primary" to="/">
              Back to Home
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

export default NotFound;
