import { useCallback, useEffect, useState } from 'react'
import { Check, ClipboardCheck, RotateCcw, UserRound, X } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { listAllEnrollments, updateEnrollmentStatus } from '../services/courseService'

function AdminEnrollmentsPage() {
  const { configured } = useAuth()
  const [enrollments, setEnrollments] = useState([])
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadEnrollments = useCallback(async () => {
    setError('')
    try {
      setEnrollments(await listAllEnrollments())
    } catch (loadError) {
      setError(loadError.message || 'Could not load course enrollments.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadEnrollments() })
    return () => { active = false }
  }, [loadEnrollments])

  async function handleStatusChange(enrollment) {
    const status = enrollment.status === 'active' ? 'dropped' : 'active'
    setBusy(enrollment.id)
    setError('')
    setMessage('')
    try {
      await updateEnrollmentStatus(enrollment.id, status)
      setEnrollments((current) => current.map((row) => row.id === enrollment.id ? { ...row, status } : row))
      setMessage(status === 'active' ? 'Enrollment restored.' : 'Enrollment dropped. The record was retained.')
    } catch (updateError) {
      setError(updateError.message || 'Could not update this enrollment.')
    } finally {
      setBusy('')
    }
  }

  const visibleEnrollments = enrollments.filter((enrollment) => filter === 'all' || enrollment.status === filter)

  return (
    <div className="course-management-page">
      <header className="course-page-heading">
        <div><span className="eyebrow">PLATFORM MANAGEMENT</span><h1>Course enrollments</h1><p>Review student membership by class and retain enrollment history when access changes.</p></div>
      </header>
      {!configured && <div className="form-message form-error">Connect Supabase to review live enrollments.</div>}
      {message && <div className="form-message form-success" role="status">{message}</div>}
      {error && <div className="form-message form-error" role="alert">{error}</div>}
      <section className="panel enrollment-management-panel">
        <div className="enrollment-toolbar">
          <div><strong>{visibleEnrollments.length}</strong><span> enrollment records</span></div>
          <label>Show <select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="dropped">Dropped</option></select></label>
        </div>
        {loading ? <div className="empty-panel">Loading enrollments…</div> : visibleEnrollments.length === 0 ? (
          <div className="empty-panel"><ClipboardCheck size={24} /><strong>No enrollments found</strong><span>Enrollment records appear here when students join published courses.</span></div>
        ) : (
          <div className="enrollment-table">
            <div className="enrollment-table-header"><span>STUDENT</span><span>COURSE</span><span>ENROLLED</span><span>STATUS</span><span>ACTION</span></div>
            {visibleEnrollments.map((enrollment) => (
              <article className="enrollment-table-row" key={enrollment.id}>
                <span className="enrollment-student"><UserRound size={16} /><span>{enrollment.profiles?.full_name || 'Student account'}<small>{enrollment.student_id.slice(0, 8)}</small></span></span>
                <span className="enrollment-course">{enrollment.courses?.course_code} · {enrollment.courses?.title || 'Course unavailable'}</span>
                <span className="enrollment-date">{new Date(enrollment.enrolled_at).toLocaleDateString()}</span>
                <span className={`enrollment-state enrollment-${enrollment.status}`}>{enrollment.status === 'active' ? <Check size={14} /> : <X size={14} />}{enrollment.status}</span>
                <button className="enrollment-action" type="button" disabled={busy === enrollment.id} onClick={() => handleStatusChange(enrollment)} aria-label={`${enrollment.status === 'active' ? 'Drop' : 'Restore'} enrollment`}>
                  {enrollment.status === 'active' ? <><X size={14} /> Drop</> : <><RotateCcw size={14} /> Restore</>}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default AdminEnrollmentsPage
