import { useCallback, useEffect, useState } from 'react'
import { Award, BookOpenCheck, CirclePlus, Clock3, Plus, Save } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { createQuizWithQuestions, listQuizzes, submitQuizAnswers } from '../services/quizService'
import { listManagedCourses } from '../services/courseService'

const blankQuestion = () => ({ prompt: '', options: ['', '', '', ''], correctOption: '0', points: '1' })

function QuizzesPage({ role }) {
  const { user, configured } = useAuth()
  const canManage = role === 'instructor' || role === 'admin'
  const [quizzes, setQuizzes] = useState([])
  const [courses, setCourses] = useState([])
  const [formOpen, setFormOpen] = useState(false)
  const [activeQuizId, setActiveQuizId] = useState('')
  const [form, setForm] = useState({ course_id: '', title: '', instructions: '', available_from: '', available_until: '', max_attempts: '1' })
  const [questions, setQuestions] = useState([blankQuestion()])
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadData = useCallback(async () => {
    try {
      const [quizRows, courseRows] = await Promise.all([
        listQuizzes(),
        canManage ? listManagedCourses(role, user.id) : Promise.resolve([]),
      ])
      setQuizzes(quizRows)
      setCourses(courseRows)
    } catch (loadError) {
      setError(loadError.message || 'Could not load quizzes.')
    } finally {
      setLoading(false)
    }
  }, [canManage, role, user.id])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadData() })
    return () => { active = false }
  }, [loadData])

  function changeQuestion(questionIndex, changes) {
    setQuestions((current) => current.map((question, index) => index === questionIndex ? { ...question, ...changes } : question))
  }

  async function handleCreate(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (questions.some((question) => !question.prompt.trim() || question.options.some((option) => !option.trim()))) {
      setError('Every question needs a prompt and all four answer options.')
      return
    }
    setBusy(true)
    try {
      await createQuizWithQuestions({
        course_id: form.course_id,
        title: form.title.trim(),
        instructions: form.instructions.trim(),
        available_from: form.available_from ? new Date(form.available_from).toISOString() : null,
        available_until: form.available_until ? new Date(form.available_until).toISOString() : null,
        max_attempts: Number(form.max_attempts),
      }, questions)
      setMessage('Quiz and questions created. Scoring is handled securely by the database.')
      setFormOpen(false)
      setQuestions([blankQuestion()])
      setLoading(true)
      await loadData()
    } catch (createError) {
      setError(createError.message || 'Could not create the quiz.')
    } finally {
      setBusy(false)
    }
  }

  async function handleQuizSubmit(quiz) {
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const attempt = await submitQuizAnswers(quiz.id, answers[quiz.id] || {})
      setResult({ quizId: quiz.id, score: attempt.score, maxScore: attempt.max_score })
      setActiveQuizId('')
      setAnswers((current) => ({ ...current, [quiz.id]: {} }))
      setLoading(true)
      await loadData()
    } catch (submitError) {
      setError(submitError.message || 'Could not submit the quiz.')
    } finally {
      setBusy(false)
    }
  }

  function isAvailable(quiz) {
    const now = new Date().getTime()
    return (!quiz.available_from || new Date(quiz.available_from).getTime() <= now)
      && (!quiz.available_until || new Date(quiz.available_until).getTime() >= now)
  }

  return (
    <div className="course-management-page">
      <header className="course-page-heading">
        <div><span className="eyebrow">{canManage ? 'CLASS ASSESSMENTS' : 'MY LEARNING'}</span><h1>{canManage ? 'Quizzes & exams' : 'Quizzes'}</h1><p>{canManage ? 'Create course-based multiple-choice quizzes. Student scores are calculated and saved in PostgreSQL.' : 'Take quizzes for your enrolled courses. Results are scored by the database, not the browser.'}</p></div>
        {canManage && !formOpen && <button className="button-primary" type="button" onClick={() => setFormOpen(true)}><Plus size={16} /> Create quiz</button>}
      </header>
      {!configured && <div className="form-message form-error">Connect Supabase and apply the database schema to use quizzes.</div>}
      {message && <div className="form-message form-success" role="status">{message}</div>}
      {error && <div className="form-message form-error" role="alert">{error}</div>}
      {result && <div className="quiz-result-banner" role="status"><Award size={20} /><strong>Quiz result: {result.score} / {result.maxScore}</strong></div>}

      {formOpen && (
        <form className="course-editor panel" onSubmit={handleCreate}>
          <div className="editor-heading"><div><h2>Create a multiple-choice quiz</h2><p>Questions and answer keys are stored separately. Students cannot read the answer keys.</p></div></div>
          <div className="editor-fields">
            <label>Course<select required value={form.course_id} onChange={(event) => setForm({ ...form, course_id: event.target.value })}><option value="">Select a course</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.course_code} · {course.title}</option>)}</select></label>
            <label>Quiz title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
            <label>Available from<input type="datetime-local" value={form.available_from} onChange={(event) => setForm({ ...form, available_from: event.target.value })} /></label>
            <label>Available until<input type="datetime-local" value={form.available_until} onChange={(event) => setForm({ ...form, available_until: event.target.value })} /></label>
            <label>Attempts per student<input type="number" min="1" max="10" required value={form.max_attempts} onChange={(event) => setForm({ ...form, max_attempts: event.target.value })} /></label>
            <label className="field-wide">Instructions<textarea rows="2" value={form.instructions} onChange={(event) => setForm({ ...form, instructions: event.target.value })} /></label>
          </div>
          <div className="quiz-question-editor">
            {questions.map((question, index) => (
              <section className="quiz-question-form" key={index}>
                <div className="quiz-question-title"><strong>Question {index + 1}</strong><label>Points <input type="number" min="0.5" step="0.5" value={question.points} onChange={(event) => changeQuestion(index, { points: event.target.value })} /></label></div>
                <label className="quiz-prompt-label">Question prompt<input required value={question.prompt} onChange={(event) => changeQuestion(index, { prompt: event.target.value })} /></label>
                <div className="quiz-option-grid">{question.options.map((option, optionIndex) => (
                  <label key={optionIndex}><span>Option {optionIndex + 1}</span><input value={option} onChange={(event) => changeQuestion(index, { options: question.options.map((item, current) => current === optionIndex ? event.target.value : item) })} placeholder={`Answer ${optionIndex + 1}`} /></label>
                ))}</div>
                <label className="correct-answer-label">Correct answer<select value={question.correctOption} onChange={(event) => changeQuestion(index, { correctOption: event.target.value })}>{question.options.map((option, optionIndex) => <option key={optionIndex} value={optionIndex} disabled={!option.trim()}>Option {optionIndex + 1}{option.trim() ? ` — ${option}` : ' (empty)'}</option>)}</select></label>
              </section>
            ))}
          </div>
          <div className="editor-actions"><button className="button-secondary" type="button" onClick={() => setQuestions((current) => [...current, blankQuestion()])}><CirclePlus size={15} /> Add question</button><button className="button-primary" type="submit" disabled={busy || !configured}><Save size={15} />{busy ? 'Saving…' : 'Save quiz'}</button><button className="button-secondary" type="button" onClick={() => setFormOpen(false)}>Cancel</button></div>
        </form>
      )}

      {loading ? <div className="empty-panel">Loading quizzes…</div> : quizzes.length === 0 ? (
        <div className="empty-panel"><BookOpenCheck size={24} /><strong>No quizzes yet</strong><span>Course quizzes will appear here when an instructor creates them.</span></div>
      ) : (
        <div className="quiz-list">
          {quizzes.map((quiz) => {
            const ownAttempts = quiz.quiz_attempts?.filter((attempt) => attempt.student_id === user.id) || []
            const isOpen = activeQuizId === quiz.id
            const completedAttempts = ownAttempts.length
            const canTake = !canManage && isAvailable(quiz) && completedAttempts < quiz.max_attempts
            return (
              <article className="panel quiz-card" key={quiz.id}>
                <div className="quiz-card-heading"><span className="quiz-mark"><BookOpenCheck size={19} /></span><div><span className="assignment-course-label">{quiz.courses?.course_code} · {quiz.courses?.title}</span><h2>{quiz.title}</h2></div><span className="quiz-attempt-label">{canManage ? `${quiz.quiz_attempts?.length || 0} attempts` : `${completedAttempts}/${quiz.max_attempts} attempts`}</span></div>
                {quiz.instructions && <p className="assignment-instructions">{quiz.instructions}</p>}
                <div className="assignment-deadline"><Clock3 size={15} />{quiz.available_until ? `Available until ${new Date(quiz.available_until).toLocaleString()}` : 'No closing time'}</div>
                {canManage ? (
                  <div className="quiz-manager-summary"><strong>{quiz.questions?.length || 0} questions</strong><span>•</span><strong>{quiz.quiz_attempts?.length || 0} submitted attempts</strong></div>
                ) : (
                  <>
                    {ownAttempts.map((attempt) => <div className="past-attempt" key={attempt.id}><Award size={15} /> Attempt {attempt.attempt_number}: {attempt.score} / {attempt.max_score}</div>)}
                    {!isOpen && <button className="button-primary quiz-start" type="button" disabled={!canTake || !configured} onClick={() => { setActiveQuizId(quiz.id); setResult(null) }}>{!isAvailable(quiz) ? 'Not available now' : completedAttempts >= quiz.max_attempts ? 'No attempts remaining' : 'Start quiz'}</button>}
                    {isOpen && (
                      <form className="quiz-taking-form" onSubmit={(event) => { event.preventDefault(); handleQuizSubmit(quiz) }}>
                        {quiz.questions?.map((question, index) => (
                          <fieldset className="quiz-taking-question" key={question.id}>
                            <legend>{index + 1}. {question.prompt} <span>{question.points} pt</span></legend>
                            {question.options.map((option, optionIndex) => (
                              <label className="quiz-answer-option" key={optionIndex}><input required type="radio" name={`${quiz.id}-${question.id}`} checked={Number(answers[quiz.id]?.[question.id]) === optionIndex} onChange={() => setAnswers((current) => ({ ...current, [quiz.id]: { ...current[quiz.id], [question.id]: optionIndex } }))} />{option}</label>
                            ))}
                          </fieldset>
                        ))}
                        <div className="editor-actions"><button className="button-primary" type="submit" disabled={busy || !configured}>{busy ? 'Scoring…' : 'Submit answers'}</button><button className="button-secondary" type="button" onClick={() => setActiveQuizId('')}>Cancel</button></div>
                      </form>
                    )}
                  </>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default QuizzesPage
