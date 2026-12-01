import { useCallback, useEffect, useState } from 'react'
import { BookOpen, FileUp, Library, Plus, Save, Trash2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { createLessonWithMaterial, deleteCourseLesson, getCourseMaterialUrl, listCourseLessons } from '../services/courseContentService'
import { listManagedCourses } from '../services/courseService'

function InstructorLessonsPage({ role = 'instructor' }) {
  const { user, configured } = useAuth()
  const [courses, setCourses] = useState([])
  const [lessons, setLessons] = useState([])
  const [courseId, setCourseId] = useState('')
  const [form, setForm] = useState({ title: '', description: '' })
  const [file, setFile] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadData = useCallback(async () => {
    setError('')
    try {
      const courseRows = await listManagedCourses(role, user.id)
      setCourses(courseRows)
      const selectedId = courseId && courseRows.some((course) => course.id === courseId) ? courseId : courseRows[0]?.id || ''
      setCourseId(selectedId)
      if (selectedId) {
        setLessons(await listCourseLessons(selectedId))
      } else {
        setLessons([])
      }
    } catch (loadError) {
      setError(loadError.message || 'Could not load course lessons.')
    } finally {
      setLoading(false)
    }
  }, [courseId, role, user.id])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadData() })
    return () => { active = false }
  }, [loadData])

  async function handleCreate(event) {
    event.preventDefault()
    if (!courseId) {
      setError('Create or select one of your courses first.')
      return
    }
    setBusy('save')
    setError('')
    setMessage('')
    try {
      await createLessonWithMaterial(courseId, user.id, {
        ...form,
        position: Math.max(0, ...lessons.map((lesson) => lesson.position)) + 1,
      }, file)
      setForm({ title: '', description: '' })
      setFile(null)
      setShowForm(false)
      setMessage('Lesson and learning material added to this course.')
      await loadData()
    } catch (saveError) {
      setError(saveError.message || 'Could not add this lesson.')
    } finally {
      setBusy('')
    }
  }

  async function handleDelete(lesson) {
    if (!window.confirm(`Remove "${lesson.title}" from this course?`)) return
    setBusy(lesson.id)
    setError('')
    setMessage('')
    try {
      await deleteCourseLesson(lesson)
      setLessons((current) => current.filter((row) => row.id !== lesson.id))
      setMessage('Lesson removed.')
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this lesson.')
    } finally {
      setBusy('')
    }
  }

  async function handleOpen(lesson) {
    const materialWindow = window.open('about:blank', '_blank')
    if (!materialWindow) {
      setError('Allow pop-ups to preview course materials in a new tab.')
      return
    }
    setBusy(`open-${lesson.id}`)
    setError('')
    try {
      const url = await getCourseMaterialUrl(lesson.material_url)
      materialWindow.opener = null
      materialWindow.location.href = url
    } catch (openError) {
      materialWindow.close()
      setError(openError.message || 'Could not open this material.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="course-management-page">
      <header className="course-page-heading">
        <div><span className="eyebrow">{role === 'admin' ? 'PLATFORM MANAGEMENT' : 'INSTRUCTOR WORKSPACE'}</span><h1>Lessons &amp; materials</h1><p>{role === 'admin' ? 'Review and manage books, notes, slides, and learning resources across classes.' : 'Upload books, notes, slides, and other learning resources to the class that needs them.'}</p></div>
        <button className="button-primary" type="button" disabled={!courses.length || !configured} onClick={() => setShowForm((open) => !open)}><Plus size={16} /> Add learning material</button>
      </header>
      {!configured && <div className="form-message form-error">Connect Supabase and apply the database schema to upload protected course materials.</div>}
      {message && <div className="form-message form-success" role="status">{message}</div>}
      {error && <div className="form-message form-error" role="alert">{error}</div>}
      <section className="panel instructor-materials">
        <div className="material-course-select"><label htmlFor="material-course">Choose your course</label><select id="material-course" value={courseId} onChange={(event) => setCourseId(event.target.value)}><option value="">Select a course</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.course_code} · {course.title}</option>)}</select></div>
        {showForm && (
          <form className="course-editor material-editor" onSubmit={handleCreate}>
            <div className="editor-heading"><div><h2>Add a lesson or resource</h2><p>Students enrolled in the selected class will be able to open this private file.</p></div></div>
            <div className="editor-fields">
              <label>Lesson or material title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Chapter 1 — Introduction" /></label>
              <label className="field-wide">Description<textarea rows="3" maxLength={3000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What should students learn from this material?" /></label>
              <div className="field-wide"><span className="material-upload-label">Book, notes, or other file</span><label className="file-picker"><FileUp size={16} /><span>{file?.name || 'Choose a file (up to 50 MB)'}</span><input type="file" required onChange={(event) => setFile(event.target.files?.[0] || null)} /></label></div>
            </div>
            <div className="editor-actions"><button className="button-primary" type="submit" disabled={busy === 'save' || !configured}><Save size={15} />{busy === 'save' ? 'Uploading…' : 'Save lesson & material'}</button><button className="button-secondary" type="button" onClick={() => setShowForm(false)}>Cancel</button></div>
          </form>
        )}
        {loading ? <div className="empty-panel">Loading class materials…</div> : !courseId ? (
          <div className="empty-panel"><Library size={24} /><strong>No course selected</strong><span>Create a course first, then add its lessons and learning files here.</span></div>
        ) : lessons.length === 0 ? (
          <div className="empty-panel"><BookOpen size={24} /><strong>No materials in this course yet</strong><span>Add the first book, lecture note, or lesson resource for your students.</span></div>
        ) : (
          <div className="managed-course-list">{lessons.map((lesson, index) => (
            <article className="managed-course-row lesson-management-row" key={lesson.id}>
              <span className="managed-course-icon">{index + 1}</span>
              <div className="managed-course-info"><strong>{lesson.title}</strong><small>{lesson.description || 'Course learning material'} · Lesson {lesson.position}</small></div>
              {lesson.material_url && <button className="download-link" type="button" disabled={busy === `open-${lesson.id}`} onClick={() => handleOpen(lesson)}>{busy === `open-${lesson.id}` ? 'Opening…' : 'Preview file'}</button>}
              <button className="row-action" type="button" disabled={busy === lesson.id} aria-label={`Remove ${lesson.title}`} onClick={() => handleDelete(lesson)}><Trash2 size={16} /></button>
            </article>
          ))}</div>
        )}
      </section>
    </div>
  )
}

export default InstructorLessonsPage
