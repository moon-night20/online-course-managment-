import { Navigate, useLocation, useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

function RequireAuth({ children }) {
  const { role } = useParams()
  const { user, profile, loading, profileError } = useAuth()
  const location = useLocation()

  if (loading) {
    return <div className="auth-loading" role="status">Checking your account…</div>
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (profileError || !profile) {
    return <div className="auth-loading auth-error" role="alert">{profileError || 'Your account profile could not be loaded.'}</div>
  }
  if (profile.account_status !== 'active') {
    return <div className="auth-loading auth-error" role="alert">This account is inactive. Contact an administrator for help.</div>
  }
  if (role !== profile.role) return <Navigate to={`/${profile.role}/dashboard`} replace />
  return children
}

export default RequireAuth
