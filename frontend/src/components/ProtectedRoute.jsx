import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Spinner from './Spinner.jsx';

// Wrap routes with <ProtectedRoute /> (login needed) or <ProtectedRoute roles={['hod']} /> (role needed).
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner label="Checking your session" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="empty">
        <h2>You can't open this page</h2>
        <p>This page is only for: {roles.join(', ')}. You are logged in as {user.role}.</p>
      </div>
    );
  }
  return <Outlet />;
}
