import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function CoordinatorRoute({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <p className="loading-dots">cargando sesión...</p>;
  if (!user || !['admin', 'coordinator'].includes(user.role)) return <Navigate to="/" replace />;
  return children;
}
