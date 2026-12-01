import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, BookOpen, ClipboardCheck, FileText, GraduationCap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { listMyCourses } from '../services/courseService'

function MyCoursesPage() {
  const { user, configured } = useAuth()
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadCourses = useCallback(async () => {
    try {
      setCourses(await listMyCourses(user.id))
    } catch (loadError) {
      setError(loadError.message || 'Could not load your courses.')
    } finally {
      setLoading(false)
    }
  }, [user.id])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadCourses() })
    return () => { active = false }
  }, [loadCourses])

  return (
    <div className="course-management-page">
      <header className="course-page-heading">
        <div><span className="eyebrow">STUDENT LEARNING</span><h1>My courses</h1><p>Your enrolled classes. Lessons, assignments, quizzes, and grades are organized within each course.</p></div>
        <Link className="button-primary" to="/student/courses">Browse courses</Link>
      </header>
      {!configured && <div className="form-message form-error">Connect Supabase to load your enrolled courses.</div>}
      {error && <div className="form-message form-error" role="alert">{error}</div>}
      {loading ? <div className="empty-panel">Loading your courses…</div> : courses.length === 0 ? (
        <div className="empty-panel"><GraduationCap size={24} /><strong>You are not enrolled in a course yet</strong><span>Browse the catalog to find a published course and enroll.</span><Link className="button-primary" to="/student/courses">Browse courses</Link></div>
      ) : (
        <div className="my-course-grid">
          {courses.map(({ id, courses: course }) => (
            <article className="my-course-card" key={id}>
              <div className="my-course-card-heading"><span className="my-course-icon"><BookOpen size={20} /></span><span className="catalog-code">{course?.course_code}</span></div>
              <span className="catalog-department">{course?.category || course?.department || 'Course'}</span>
              <h2>{course?.title || 'Course unavailable'}</h2>
              <p>Instructor: {course?.profiles?.full_name || 'Not assigned'}</p>
              <Link className="my-course-open" to={`/student/my-courses/${course?.id}`}>Open course <ArrowRight size={15} /></Link>
              <div className="my-course-actions">
                <Link to={`/student/my-courses/${course?.id}`}><BookOpen size={15} /> Lessons &amp; materials</Link>
                <Link to="/student/assignments"><ClipboardCheck size={15} /> Assignments</Link>
                <Link to="/student/quizzes"><FileText size={15} /> Quizzes</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default MyCoursesPage
