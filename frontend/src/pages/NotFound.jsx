import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="empty">
      <h2>Page not found</h2>
      <p>The page you are looking for does not exist or has moved.</p>
      <Link className="btn" to="/">
        Go to the dashboard
      </Link>
    </div>
  );
}
