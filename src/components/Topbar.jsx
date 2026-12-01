import { Bell, ChevronDown, Menu, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { roleNames } from '../services/navigation'

function Topbar({ role, onRoleChange, onMenuClick, isDemo, profile }) {
  const base = isDemo ? `/demo/${role}` : `/${role}`
  const displayName = profile?.full_name || (isDemo ? `${roleNames[role]} Account` : 'Account')
  return (
    <header className="topbar">
      <button className="mobile-menu icon-button" type="button" onClick={onMenuClick} aria-label="Open navigation menu">
        <Menu size={21} />
      </button>
      <div className="search-box">
        <Search size={17} />
        <input aria-label="Search" placeholder="Search courses, lessons..." />
        <kbd>⌘ K</kbd>
      </div>
      <div className="topbar-actions">
        {isDemo && <div className="demo-role">
          <span className="demo-dot" />
          <label htmlFor="role-preview">Demo view</label>
          <select
            id="role-preview"
            value={role}
            onChange={(event) => onRoleChange(event.target.value)}
            aria-label="Preview dashboard role"
          >
            {Object.entries(roleNames).map(([value, name]) => (
              <option value={value} key={value}>{name}</option>
            ))}
          </select>
          <ChevronDown className="select-chevron" size={14} />
        </div>}
        <Link className="icon-button notification-button" to={role === 'student' ? `${base}/notifications` : role === 'instructor' ? `${base}/submissions` : `${base}/users`} aria-label={role === 'student' ? 'Notifications' : role === 'instructor' ? 'View submissions' : 'Manage users'}>
          <Bell size={19} />
          {role === 'student' && <span className="notification-dot" />}
        </Link>
        <div className="topbar-divider" />
        <Link className="profile-menu" to={`${base}/profile`}>
          <span className={`avatar avatar-${role}`}>{displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
          <span className="profile-copy">
            <strong>{isDemo ? `${displayName} · Demo` : displayName}</strong>
            <small>{roleNames[role]}{isDemo ? ' · Demo' : ''}</small>
          </span>
          <ChevronDown size={15} className="profile-chevron" />
        </Link>
      </div>
    </header>
  )
}

export default Topbar
