import { useCallback, useEffect, useState } from 'react'
import { Award, BookOpenCheck, FileCheck2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { listAssignments } from '../services/assignmentService'
import { listQuizzes } from '../services/quizService'

function GradesPage() {
  const { user, configured } = useAuth()
  const [grades, setGrades] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadGrades = useCallback(async () => {
    try {
      const [assignments, quizzes] = await Promise.all([listAssignments(), listQuizzes()])
      const assignmentGrades = assignments.flatMap((assignment) => (
        (assignment.submissions || [])
          .filter((submission) => submission.student_id === user.id && submission.score !== null)
          .map((submission) => ({
            id: `assignment-${submission.id}`,
            title: assignment.title,
            course: `${assignment.courses?.course_code || ''} · ${assignment.courses?.title || ''}`,
            score: submission.score,
            maxScore: assignment.max_score,
            feedback: submission.feedback,
            gradedAt: submission.graded_at,
            type: 'Assignment',
          }))
      ))
      const quizGrades = quizzes.flatMap((quiz) => (
        (quiz.quiz_attempts || [])
          .filter((attempt) => attempt.student_id === user.id)
          .map((attempt) => ({
            id: `quiz-${attempt.id}`,
            title: `${quiz.title} · Attempt ${attempt.attempt_number}`,
            course: `${quiz.courses?.course_code || ''} · ${quiz.courses?.title || ''}`,
            score: attempt.score,
            maxScore: attempt.max_score,
            feedback: '',
            gradedAt: attempt.submitted_at,
            type: 'Quiz',
          }))
      ))
      setGrades([...assignmentGrades, ...quizGrades].sort((a, b) => new Date(b.gradedAt) - new Date(a.gradedAt)))
    } catch (loadError) {
      setError(loadError.message || 'Could not load grades.')
    } finally {
      setLoading(false)
    }
  }, [user.id])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadGrades() })
    return () => { active = false }
  }, [loadGrades])

  return (
    <div className="course-management-page">
      <header className="course-page-heading"><div><span className="eyebrow">MY RESULTS</span><h1>Grades &amp; feedback</h1><p>Scores and instructor feedback from your enrolled courses.</p></div></header>
      {!configured && <div className="form-message form-error">Connect Supabase to load your grades.</div>}
      {error && <div className="form-message form-error" role="alert">{error}</div>}
      <section className="panel managed-courses">
        <div className="panel-heading"><div><h2>Assessment results</h2><p>{grades.length} graded {grades.length === 1 ? 'result' : 'results'}</p></div></div>
        {loading ? <div className="empty-panel">Loading grades…</div> : grades.length === 0 ? (
          <div className="empty-panel"><Award size={24} /><strong>No grades yet</strong><span>Graded assignments and completed quizzes will appear here.</span></div>
        ) : (
          <div className="managed-course-list">{grades.map((grade) => (
            <article className="grade-result-row" key={grade.id}>
              <span className={`grade-result-icon ${grade.type === 'Quiz' ? 'grade-result-quiz' : ''}`}>{grade.type === 'Quiz' ? <BookOpenCheck size={18} /> : <FileCheck2 size={18} />}</span>
              <div className="managed-course-info"><strong>{grade.title}</strong><small>{grade.course} · {grade.type}{grade.gradedAt ? ` · ${new Date(grade.gradedAt).toLocaleDateString()}` : ''}{grade.feedback ? ` · Feedback: ${grade.feedback}` : ''}</small></div>
              <strong className="grade-result-score">{grade.score}<span> / {grade.maxScore}</span></strong>
            </article>
          ))}</div>
        )}
      </section>
    </div>
  )
}

export default GradesPage
