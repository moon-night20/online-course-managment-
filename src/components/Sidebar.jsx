import { GraduationCap, LogOut } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { getNavigation, roleNames } from '../services/navigation'

function Sidebar({ role, open, onNavigate, isDemo, onSignOut }) {
  const homePath = isDemo ? `/demo/${role}/dashboard` : `/${role}/dashboard`
  return (
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <Link className="brand" to={homePath} aria-label="Wolkite University home">
        <span className="brand-mark"><GraduationCap size={23} strokeWidth={2.2} /></span>
        <span className="brand-copy">
          <strong>Wolkite University</strong>
          <small>Learning portal</small>
        </span>
      </Link>

      <nav className="sidebar-nav" aria-label={`${roleNames[role]} navigation`}>
        {getNavigation(role).map(({ group, items }) => (
          <div className="nav-group" key={group}>
            <div className="sidebar-label">{group}</div>
            {items.map(({ label, path, icon: Icon }) => {
              const destination = isDemo ? path.replace(`/${role}/`, `/demo/${role}/`) : path
              return (
                <NavLink
                  key={path}
                  to={destination}
                  onClick={onNavigate}
                  className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
                >
                  <Icon size={19} strokeWidth={1.8} />
                  <span>{label}</span>
                  {label === 'Notifications' && role === 'student' && <span className="nav-count">2</span>}
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="help-card">
          <div className="help-icon"><GraduationCap size={17} /></div>
          <strong>Learning together</strong>
          <p>Keep moving forward, one lesson at a time.</p>
        </div>
        {isDemo
          ? <Link className="sidebar-logout" to="/login"><LogOut size={17} /><span>Sign in</span></Link>
          : <button className="sidebar-logout" type="button" onClick={onSignOut}><LogOut size={17} /><span>Sign out</span></button>}
      </div>
    </aside>
  )
}

export default Sidebar
