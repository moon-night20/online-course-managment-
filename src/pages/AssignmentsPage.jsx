import { useCallback, useEffect, useState } from 'react'
import { CalendarClock, CheckCircle2, Download, FileCheck2, FileUp, Plus, Save } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { isAssignmentPastDue } from '../services/assignmentRules'
import { createAssignment, getSubmissionDownloadUrl, gradeSubmission, listAssignments, submitAssignment } from '../services/assignmentService'
import { listManagedCourses } from '../services/courseService'

function AssignmentsPage({ role }) {
  const { user, configured } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const isStudent = role === 'student'
  const canGrade = role === 'instructor' || role === 'admin'
  const [assignments, setAssignments] = useState([])
  const [courses, setCourses] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ course_id: '', title: '', instructions: '', due_at: '', max_score: '100', allow_late_submissions: false })
  const [filter, setFilter] = useState('all')
  const [files, setFiles] = useState({})
  const [grades, setGrades] = useState({})
  const [signedLinks, setSignedLinks] = useState({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const courseFilter = searchParams.get('course') || 'all'

  const loadData = useCallback(async () => {
    try {
      const [assignmentRows, courseRows] = await Promise.all([
        listAssignments(),
        canGrade ? listManagedCourses(role, user.id) : Promise.resolve([]),
      ])
      setAssignments(assignmentRows)
      setCourses(courseRows)
    } catch (loadError) {
      setError(loadError.message || 'Could not load assignments.')
    } finally {
      setLoading(false)
    }
  }, [canGrade, role, user.id])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadData() })
    return () => { active = false }
  }, [loadData])

  async function handleCreate(event) {
    event.preventDefault()
    setBusy('create')
    setError('')
    setMessage('')
    try {
      await createAssignment({
        course_id: form.course_id,
        title: form.title.trim(),
        instructions: form.instructions.trim(),
        due_at: form.due_at ? new Date(form.due_at).toISOString() : null,
        max_score: Number(form.max_score),
        allow_late_submissions: form.allow_late_submissions,
      })
      setMessage('Assignment created for this course.')
      setShowForm(false)
      setForm({ course_id: '', title: '', instructions: '', due_at: '', max_score: '100', allow_late_submissions: false })
      setLoading(true)
      await loadData()
    } catch (createError) {
      setError(createError.message || 'Could not create the assignment.')
    } finally {
      setBusy('')
    }
  }

  async function handleSubmit(assignment) {
    const file = files[assignment.id]
    if (!file) {
      setError('Choose a file before submitting.')
      return
    }
    setBusy(assignment.id)
    setError('')
    setMessage('')
    try {
      await submitAssignment(assignment, user.id, file)
      setMessage(`Your work for "${assignment.title}" was submitted.`)
      setFiles((current) => ({ ...current, [assignment.id]: null }))
      setLoading(true)
      await loadData()
    } catch (submitError) {
      setError(submitError.message || 'Could not submit this assignment.')
    } finally {
      setBusy('')
    }
  }

  async function handleGrade(assignment, submission) {
    const grade = grades[submission.id] ?? {
      score: submission.score ?? '',
      feedback: submission.feedback ?? '',
    }
    if (grade.score === '' || !Number.isFinite(Number(grade.score)) || Number(grade.score) < 0 || Number(grade.score) > Number(assignment.max_score)) {
      setError(`Enter a score from 0 to ${assignment.max_score}.`)
      return
    }
    setBusy(submission.id)
    setError('')
    setMessage('')
    try {
      await gradeSubmission(submission.id, Number(grade.score), grade.feedback)
      setMessage('Grade and feedback saved.')
      setLoading(true)
      await loadData()
    } catch (gradeError) {
      setError(gradeError.message || 'Could not save this grade.')
    } finally {
      setBusy('')
    }
  }

  async function handleDownload(submission) {
    setBusy(`download-${submission.id}`)
    setError('')
    try {
      const url = await getSubmissionDownloadUrl(submission.file_path)
      setSignedLinks((current) => ({ ...current, [submission.id]: url }))
    } catch (downloadError) {
      setError(downloadError.message || 'Could not open this submission.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="course-management-page">
      <header className="course-page-heading">
        <div><span className="eyebrow">{isStudent ? 'MY LEARNING' : 'CLASS ASSESSMENTS'}</span><h1>{isStudent ? 'Assignments' : role === 'admin' ? 'Assessments & grades' : 'Manage assignments'}</h1>
          <p>{isStudent ? 'Review deadlines, submit your work, and see instructor feedback. Assignments are kept within their course.' : 'Create course-specific tasks, review protected student submissions, and record grades.'}</p>
        </div>
        {canGrade && !showForm && <button className="button-primary" type="button" onClick={() => setShowForm(true)}><Plus size={16} /> Create assignment</button>}
      </header>
      {!configured && <div className="form-message form-error">Connect Supabase and apply the database schema to use assignments.</div>}
      {message && <div className="form-message form-success" role="status">{message}</div>}
      {error && <div className="form-message form-error" role="alert">{error}</div>}
      {!loading && assignments.length > 0 && (
        <div className="assignment-toolbar">
          <label>Course
            <select value={courseFilter} onChange={(event) => {
              const next = new URLSearchParams(searchParams)
              if (event.target.value === 'all') next.delete('course')
              else next.set('course', event.target.value)
              setSearchParams(next)
            }}>
              <option value="all">All courses</option>
              {[...new Map(assignments.map((assignment) => [assignment.course_id, assignment.courses])).entries()].map(([id, course]) => (
                <option key={id} value={id}>{course?.course_code} · {course?.title}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      {showForm && (
        <form className="course-editor panel" onSubmit={handleCreate}>
          <div className="editor-heading"><div><h2>New assignment</h2><p>Choose the class that owns this assignment.</p></div></div>
          <div className="editor-fields">
            <label>Course<select required value={form.course_id} onChange={(event) => setForm({ ...form, course_id: event.target.value })}><option value="">Select a course</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.course_code} · {course.title}</option>)}</select></label>
            <label>Assignment title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
            <label>Due date<input type="datetime-local" value={form.due_at} onChange={(event) => setForm({ ...form, due_at: event.target.value })} /></label>
            <label>Maximum score<input type="number" min="1" step="0.5" required value={form.max_score} onChange={(event) => setForm({ ...form, max_score: event.target.value })} /></label>
            <label className="assignment-late-option"><input type="checkbox" checked={form.allow_late_submissions} onChange={(event) => setForm({ ...form, allow_late_submissions: event.target.checked })} /> Accept late submissions</label>
            <label className="field-wide">Instructions<textarea rows="3" maxLength={5000} value={form.instructions} onChange={(event) => setForm({ ...form, instructions: event.target.value })} /></label>
          </div>
          <div className="editor-actions"><button className="button-primary" type="submit" disabled={busy === 'create' || !configured}><Save size={15} />{busy === 'create' ? 'Saving…' : 'Save assignment'}</button><button className="button-secondary" type="button" onClick={() => setShowForm(false)}>Cancel</button></div>
        </form>
      )}
      {isStudent && !loading && assignments.length > 0 && (
        <nav className="assignment-filters" aria-label="Filter assignments">
          {[['all', 'All'], ['pending', 'Pending'], ['submitted', 'Submitted'], ['graded', 'Graded']].map(([value, label]) => (
            <button type="button" className={filter === value ? 'assignment-filter-active' : ''} key={value} onClick={() => setFilter(value)}>
              {label}<span>{assignments.filter((assignment) => (courseFilter === 'all' || assignment.course_id === courseFilter) && assignmentMatchesFilter(assignment, user.id, value)).length}</span>
            </button>
          ))}
        </nav>
      )}
      {loading ? <div className="empty-panel">Loading assignments…</div> : assignments.length === 0 ? (
        <div className="empty-panel"><FileCheck2 size={24} /><strong>No assignments yet</strong><span>Course assignments will appear here when an instructor creates them.</span></div>
      ) : (
        <div className="assignment-page-list">
          {assignments.filter((assignment) => (courseFilter === 'all' || assignment.course_id === courseFilter) && (!isStudent || assignmentMatchesFilter(assignment, user.id, filter))).length === 0 ? (
            <div className="empty-panel"><FileCheck2 size={24} /><strong>No assignments in this view</strong><span>Choose another course or status filter to see more work.</span></div>
          ) : assignments.filter((assignment) => (courseFilter === 'all' || assignment.course_id === courseFilter) && (!isStudent || assignmentMatchesFilter(assignment, user.id, filter))).map((assignment) => {
            const ownSubmission = assignment.submissions?.find((submission) => submission.student_id === user.id)
            const deadlinePassed = isAssignmentPastDue(assignment)
            const mayResubmit = isStudent && ownSubmission?.score == null && (!deadlinePassed || assignment.allow_late_submissions)
            const maySubmit = isStudent && !ownSubmission && (!deadlinePassed || assignment.allow_late_submissions)
            return (
              <article className="panel assignment-card" key={assignment.id}>
                <div className="assignment-card-heading">
                  <span className="assignment-card-icon"><FileCheck2 size={19} /></span>
                  <div><span className="assignment-course-label">{assignment.courses?.course_code} · {assignment.courses?.title}</span><h2>{assignment.title}</h2></div>
                  <span className="max-score">/{assignment.max_score} pts</span>
                </div>
                {assignment.instructions && <p className="assignment-instructions">{assignment.instructions}</p>}
                <div className={`assignment-deadline ${deadlinePassed && !ownSubmission ? 'assignment-overdue' : ''}`}><CalendarClock size={15} /> {assignment.due_at ? `Due ${new Date(assignment.due_at).toLocaleString()}` : 'No deadline set'}{assignment.allow_late_submissions ? ' · Late work accepted' : ''}</div>
                {isStudent && (
                  <div className="student-submission">
                    {ownSubmission && <div className={`submission-status ${ownSubmission.status === 'late' ? 'submission-late' : ''}`}><CheckCircle2 size={17} /><div><strong>{ownSubmission.score == null ? (ownSubmission.status === 'late' ? 'Submitted late' : 'Submitted') : `Graded: ${ownSubmission.score} / ${assignment.max_score}`}</strong><small>Submitted {new Date(ownSubmission.submitted_at).toLocaleString()}</small>{ownSubmission.feedback && <p>{ownSubmission.feedback}</p>}</div></div>}
                    {ownSubmission?.score == null && !mayResubmit && <div className="submission-help">This submission is awaiting grading. It can only be replaced before the deadline.</div>}
                    {deadlinePassed && !assignment.allow_late_submissions && !ownSubmission && <div className="submission-help">The deadline has passed. Late submissions are not accepted.</div>}
                    {(maySubmit || mayResubmit) && <div className="submission-controls"><label className="file-picker"><FileUp size={16} /><span>{files[assignment.id]?.name || (mayResubmit ? 'Choose a replacement file (PDF, DOC, DOCX, TXT, ZIP · max 10 MB)' : 'Choose a file (PDF, DOC, DOCX, TXT, ZIP · max 10 MB)')}</span><input type="file" accept=".pdf,.doc,.docx,.txt,.zip" onChange={(event) => setFiles((current) => ({ ...current, [assignment.id]: event.target.files?.[0] || null }))} /></label><button className="button-primary" type="button" disabled={!files[assignment.id] || busy === assignment.id || !configured} onClick={() => handleSubmit(assignment)}>{busy === assignment.id ? 'Submitting…' : mayResubmit ? 'Replace submission' : 'Submit assignment'}</button></div>}
                  </div>
                )}
                {canGrade && (
                  <div className="submission-list">
                    <strong className="submission-list-title">Student submissions ({assignment.submissions?.length || 0})</strong>
                    {!assignment.submissions?.length && <span className="no-submissions">No submissions received for this class yet.</span>}
                    {assignment.submissions?.map((submission) => {
                      const grade = grades[submission.id] ?? { score: submission.score ?? '', feedback: submission.feedback ?? '' }
                      return (
                        <div className="grade-row" key={submission.id}>
                          <div className="grade-student"><strong>{submission.profiles?.full_name || `Student · ${submission.student_id.slice(0, 8)}`}</strong><small>{new Date(submission.submitted_at).toLocaleString()}</small></div>
                          {signedLinks[submission.id] ? <a className="download-link" href={signedLinks[submission.id]} target="_blank" rel="noreferrer"><Download size={15} /> Open file</a> : <button className="download-link" type="button" disabled={busy === `download-${submission.id}`} onClick={() => handleDownload(submission)}><Download size={15} />{busy === `download-${submission.id}` ? 'Loading…' : 'View submission'}</button>}
                          <input className="grade-input" aria-label="Score" type="number" min="0" max={assignment.max_score} step="0.5" placeholder={`/${assignment.max_score}`} value={grade.score} onChange={(event) => setGrades((current) => ({ ...current, [submission.id]: { ...grade, score: event.target.value } }))} />
                          <input className="feedback-input" aria-label="Feedback" placeholder="Feedback for student" value={grade.feedback} onChange={(event) => setGrades((current) => ({ ...current, [submission.id]: { ...grade, feedback: event.target.value } }))} />
                          <button className="button-primary grade-save" type="button" disabled={busy === submission.id || !configured} onClick={() => handleGrade(assignment, submission)}><Save size={14} />Save grade</button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default AssignmentsPage

function assignmentMatchesFilter(assignment, studentId, filter) {
  if (filter === 'all' || filter === 'pending') {
    if (filter === 'all') return true
    const ownSubmission = assignment.submissions?.find((submission) => submission.student_id === studentId)
    return !ownSubmission
  }
  const ownSubmission = assignment.submissions?.find((submission) => submission.student_id === studentId)
  if (filter === 'submitted') return Boolean(ownSubmission && ownSubmission.score == null)
  if (filter === 'graded') return Boolean(ownSubmission && ownSubmission.score != null)
  return true
}
