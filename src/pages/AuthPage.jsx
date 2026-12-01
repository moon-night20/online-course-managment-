import { useState } from 'react'
import { ArrowRight, BookOpen, GraduationCap, ShieldCheck } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { user, profile, configured, signIn, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ fullName: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  if (user && profile) return <Navigate to={`/${profile.role}/dashboard`} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const result = isRegister
        ? await register(form)
        : await signIn(form.email, form.password)
      if (result.error) throw result.error
      if (isRegister && result.needsEmailConfirmation) {
        setNotice('Account created. Check your email to confirm your address, then sign in.')
      } else if (isRegister) {
        setNotice('Account created. You can now sign in.')
        navigate('/login', { replace: true })
      } else {
        const from = location.state?.from?.pathname
        navigate(from || '/student/dashboard', { replace: true })
      }
    } catch (submitError) {
      setError(submitError.message || 'The request could not be completed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-brand-panel">
        <Link className="brand auth-brand" to="/login">
          <span className="brand-mark"><GraduationCap size={23} /></span>
          <span className="brand-copy"><strong>Wolkite University</strong><small>Learning portal</small></span>
        </Link>
        <div className="auth-brand-message">
          <span className="auth-overline">ONLINE COURSE MANAGEMENT SYSTEM</span>
          <h1>Learning that moves you forward.</h1>
          <p>One place for your courses, assignments, assessments, and progress.</p>
        </div>
        <div className="auth-assurance"><ShieldCheck size={17} /> Secure university learning workspace</div>
      </section>
      <section className="auth-form-panel">
        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-mobile-brand"><BookOpen size={19} /> Wolkite University</div>
          <span className="auth-overline">{isRegister ? 'GET STARTED' : 'WELCOME BACK'}</span>
          <h2>{isRegister ? 'Create your account' : 'Sign in to your account'}</h2>
          <p className="auth-subtitle">{isRegister ? 'Register as a student to access your learning workspace.' : 'Enter your university account details to continue.'}</p>

          {!configured && (
            <div className="auth-setup-notice" role="status">
              <strong>Supabase setup required</strong>
              <span>Authentication is real, but it needs your Supabase URL and public anon key. See the project README to configure them.</span>
            </div>
          )}
          {error && <div className="form-message form-error" role="alert">{error}</div>}
          {notice && <div className="form-message form-success" role="status">{notice}</div>}

          {isRegister && (
            <label className="auth-field">Full name
              <input autoComplete="name" required maxLength={100} value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} placeholder="Your full name" />
            </label>
          )}
          <label className="auth-field">Email address
            <input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@university.edu" />
          </label>
          <label className="auth-field">Password
            <input type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={8} required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'} />
          </label>
          <button className="auth-submit" type="submit" disabled={!configured || busy}>
            {busy ? 'Please wait…' : isRegister ? 'Create student account' : 'Sign in'}
            {!busy && <ArrowRight size={17} />}
          </button>
          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : 'New student?'}{' '}
            <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link>
          </p>
          <div className="auth-divider"><span>or explore the preview</span></div>
          <Link className="demo-link" to="/demo/student/dashboard">Open clearly marked demo dashboards <ArrowRight size={15} /></Link>
          <p className="auth-role-note">Instructor and administrator accounts are created by an administrator. Registration cannot grant elevated roles.</p>
        </form>
      </section>
    </main>
  )
}

export default AuthPage
