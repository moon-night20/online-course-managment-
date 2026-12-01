import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, ShieldCheck, UserRound } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { listAccounts, updateAccountAccess } from '../services/adminService'

const filters = {
  '/admin/users': { title: 'Manage users', role: null },
  '/admin/students': { title: 'Manage students', role: 'student' },
  '/admin/instructors': { title: 'Manage instructors', role: 'instructor' },
}

function AdminUsersPage() {
  const { user, configured } = useAuth()
  const location = useLocation()
  const config = filters[location.pathname] ?? filters['/admin/users']
  const [accounts, setAccounts] = useState([])
  const [drafts, setDrafts] = useState({})
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadAccounts = useCallback(async () => {
    try {
      setAccounts(await listAccounts(config.role))
    } catch (loadError) {
      setError(loadError.message || 'Could not load accounts.')
    } finally {
      setLoading(false)
    }
  }, [config.role])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadAccounts() })
    return () => { active = false }
  }, [loadAccounts])

  const filteredAccounts = useMemo(() => accounts.filter((account) => (
    `${account.full_name} ${account.id}`.toLowerCase().includes(search.toLowerCase())
  )), [accounts, search])

  async function saveAccess(account) {
    const draft = drafts[account.id] ?? { role: account.role, status: account.account_status }
    if (account.id === user.id) {
      setError('Use another administrator account to change your own role or status.')
      return
    }
    setBusyId(account.id)
    setError('')
    setMessage('')
    try {
      await updateAccountAccess(account.id, draft.role, draft.status)
      setMessage(`Access updated for ${account.full_name}.`)
      setDrafts((current) => {
        const next = { ...current }
        delete next[account.id]
        return next
      })
      setLoading(true)
      await loadAccounts()
    } catch (saveError) {
      setError(saveError.message || 'Could not update this account.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="course-management-page">
      <header className="course-page-heading">
        <div><span className="eyebrow">ADMINISTRATION</span><h1>{config.title}</h1><p>Review user accounts, assign student or instructor access, and deactivate accounts when required.</p></div>
        <div className="course-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or account ID" aria-label="Search users" /></div>
      </header>
      {!configured && <div className="form-message form-error">Connect Supabase and apply the SQL schema to manage accounts.</div>}
      {message && <div className="form-message form-success" role="status">{message}</div>}
      {error && <div className="form-message form-error" role="alert">{error}</div>}
      <section className="panel managed-courses">
        <div className="panel-heading"><div><h2>Accounts</h2><p>{filteredAccounts.length} {filteredAccounts.length === 1 ? 'account' : 'accounts'}</p></div></div>
        {loading ? <div className="empty-panel">Loading user accounts…</div> : filteredAccounts.length === 0 ? (
          <div className="empty-panel"><UserRound size={23} /><strong>No accounts found</strong><span>Newly registered accounts will appear here.</span></div>
        ) : (
          <div className="managed-course-list">
            {filteredAccounts.map((account) => {
              const draft = drafts[account.id] ?? { role: account.role, status: account.account_status }
              const changed = draft.role !== account.role || draft.status !== account.account_status
              return (
                <article className="account-row" key={account.id}>
                  <span className="account-icon"><UserRound size={18} /></span>
                  <div className="managed-course-info"><strong>{account.full_name}{account.id === user.id ? ' (you)' : ''}</strong><small>Joined {new Date(account.created_at).toLocaleDateString()} · ID {account.id.slice(0, 8)}</small></div>
                  <label className="account-control">Role<select aria-label={`Role for ${account.full_name}`} disabled={account.id === user.id} value={draft.role} onChange={(event) => setDrafts((current) => ({ ...current, [account.id]: { ...draft, role: event.target.value } }))}><option value="student">Student</option><option value="instructor">Instructor</option><option value="admin">Administrator</option></select></label>
                  <label className="account-control">Status<select aria-label={`Status for ${account.full_name}`} disabled={account.id === user.id} value={draft.status} onChange={(event) => setDrafts((current) => ({ ...current, [account.id]: { ...draft, status: event.target.value } }))}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
                  <button className="button-primary account-save" type="button" disabled={!changed || busyId === account.id || !configured || account.id === user.id} onClick={() => saveAccess(account)}><ShieldCheck size={15} />{busyId === account.id ? 'Saving…' : 'Save'}</button>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default AdminUsersPage
