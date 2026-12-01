import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, BookOpen, Check, CheckCircle2, ClipboardCheck, Download, FileText, GraduationCap, LoaderCircle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { getCourseLearningDetails, getCourseMaterialUrl, markLessonComplete } from '../services/courseContentService'

function CourseStudyPage() {
  const { courseId } = useParams()
  const { user, configured } = useAuth()
  const [course, setCourse] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadCourse = useCallback(async () => {
    setError('')
    try {
      setCourse(await getCourseLearningDetails(courseId))
    } catch (loadError) {
      setError(loadError.message || 'Could not load this course.')
    } finally {
      setLoading(false)
    }
  }, [courseId])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadCourse() })
    return () => { active = false }
  }, [loadCourse])

  async function handleMaterial(lesson) {
    const materialWindow = window.open('about:blank', '_blank')
    if (!materialWindow) {
      setError('Allow pop-ups to open course materials in a new tab.')
      return
    }
    setBusy(`material-${lesson.id}`)
    setError('')
    try {
      const url = await getCourseMaterialUrl(lesson.material_url)
      materialWindow.opener = null
      materialWindow.location.href = url
    } catch (downloadError) {
      materialWindow.close()
      setError(downloadError.message || 'Could not open this course material.')
    } finally {
      setBusy('')
    }
  }

  async function handleComplete(lesson) {
    setBusy(`lesson-${lesson.id}`)
    setError('')
    setMessage('')
    try {
      await markLessonComplete(lesson.id, user.id)
      setCourse((current) => ({
        ...current,
        lessons: current.lessons.map((row) => row.id === lesson.id
          ? { ...row, lesson_progress: [...(row.lesson_progress || []), { student_id: user.id, completed_at: new Date().toISOString() }] }
          : row),
      }))
      setMessage(`“${lesson.title}” marked complete.`)
    } catch (completeError) {
      setError(completeError.message || 'Could not update lesson progress.')
    } finally {
      setBusy('')
    }
  }

  const completedLessons = course?.lessons.filter((lesson) => lesson.lesson_progress?.some((progress) => progress.student_id === user.id)).length || 0
  const progressPercent = course?.lessons.length ? Math.round((completedLessons / course.lessons.length) * 100) : 0

  if (loading) return <div className="empty-panel" role="status"><LoaderCircle size={20} /> Loading course materials…</div>

  return (
    <div className="course-management-page course-study-page">
      <Link to="/student/my-courses" className="back-link"><ArrowLeft size={15} /> Back to my courses</Link>
      {!configured && <div className="form-message form-error">Connect Supabase to load course materials.</div>}
      {error && <div className="form-message form-error" role="alert">{error}</div>}
      {message && <div className="form-message form-success" role="status">{message}</div>}
      {!course ? <div className="empty-panel"><GraduationCap size={24} /><strong>Course unavailable</strong><span>Make sure you are actively enrolled in this class.</span></div> : (
        <>
          <header className="study-course-hero">
            <div className="study-course-mark"><GraduationCap size={25} /></div>
            <div className="study-course-copy">
              <span className="eyebrow">{course.category || course.department || 'MY CLASS'} · {course.course_code}</span>
              <h1>{course.title}</h1>
              <p>{course.description || 'Course materials and assignments shared by your instructor.'}</p>
              <span className="study-instructor">Instructor: {course.profiles?.full_name || 'Not assigned'}</span>
            </div>
            <div className="study-progress-card">
              <span>Lesson progress</span><strong>{progressPercent}%</strong>
              <div className="progress-track"><span style={{ width: `${progressPercent}%` }} /></div>
              <small>{completedLessons} of {course.lessons.length} lessons complete</small>
            </div>
          </header>

          <div className="study-columns">
            <section className="panel study-content-panel">
              <div className="panel-heading"><div><h2><BookOpen size={19} /> Lessons &amp; materials</h2><p>Study the resources your instructor has shared for this class.</p></div><span className="study-count">{course.lessons.length}</span></div>
              {course.lessons.length === 0 ? (
                <div className="empty-panel"><FileText size={23} /><strong>No learning materials yet</strong><span>Your instructor has not added lessons to this course.</span></div>
              ) : (
                <div className="study-lesson-list">
                  {course.lessons.map((lesson, index) => {
                    const completed = lesson.lesson_progress?.some((progress) => progress.student_id === user.id)
                    return (
                      <article className="study-lesson" key={lesson.id}>
                        <span className={`study-lesson-number ${completed ? 'is-complete' : ''}`}>{completed ? <Check size={17} /> : String(index + 1).padStart(2, '0')}</span>
                        <div className="study-lesson-body"><h3>{lesson.title}</h3>{lesson.description && <p>{lesson.description}</p>}
                          <div className="study-lesson-actions">
                            {lesson.material_url && <button className="download-link" type="button" disabled={busy === `material-${lesson.id}`} onClick={() => handleMaterial(lesson)}><Download size={15} />{busy === `material-${lesson.id}` ? 'Opening…' : 'Open learning material'}</button>}
                            {completed ? <span className="lesson-complete-label"><CheckCircle2 size={15} /> Completed</span>
                              : <button className="lesson-complete-button" type="button" disabled={busy === `lesson-${lesson.id}`} onClick={() => handleComplete(lesson)}>{busy === `lesson-${lesson.id}` ? 'Saving…' : 'Mark complete'}</button>}
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>

            <section className="panel study-assignments-panel">
              <div className="panel-heading"><div><h2><ClipboardCheck size={19} /> Assignments</h2><p>Tasks assigned to this course.</p></div><span className="study-count">{course.assignments.length}</span></div>
              {course.assignments.length === 0 ? (
                <div className="empty-panel"><ClipboardCheck size={23} /><strong>No assignments yet</strong><span>Assignments from your instructor will appear here.</span></div>
              ) : (
                <div className="study-assignment-list">
                  {course.assignments.map((assignment) => {
                    const submission = assignment.submissions?.find((row) => row.student_id === user.id)
                    const overdue = assignment.due_at && new Date(assignment.due_at) < new Date() && !submission
                    return (
                      <article className="study-assignment" key={assignment.id}>
                        <div className="study-assignment-heading"><FileText size={17} /><span>{submission?.score != null ? 'Graded' : submission ? 'Submitted' : overdue ? 'Overdue' : 'Not submitted'}</span></div>
                        <h3>{assignment.title}</h3>
                        <p>{assignment.instructions || 'Review the assignment instructions on the Assignments page.'}</p>
                        <small>{assignment.due_at ? `Due ${new Date(assignment.due_at).toLocaleString()}` : 'No deadline'} · {assignment.max_score} points</small>
                        {submission?.score != null && <div className="study-grade">Score: {submission.score} / {assignment.max_score}{submission.feedback && <p>{submission.feedback}</p>}</div>}
                      </article>
                    )
                  })}
                </div>
              )}
              <Link className="button-primary study-all-assignments" to={`/student/assignments?course=${course.id}`}>Open course assignments <ArrowLeft size={15} /></Link>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

export default CourseStudyPage
