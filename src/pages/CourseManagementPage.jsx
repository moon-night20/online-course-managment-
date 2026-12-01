import { useCallback, useEffect, useState } from 'react'
import { BookOpen, Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import {
  createCourse,
  deleteCourse,
  listInstructors,
  listManagedCourses,
  updateCourse,
} from '../services/courseService'

const emptyForm = { title: '', course_code: '', category: '', department: '', max_enrollments: '', description: '', status: 'draft', instructor_id: '' }

function CourseManagementPage({ role }) {
  const { user, configured } = useAuth()
  const isAdmin = role === 'admin'
  const [courses, setCourses] = useState([])
  const [instructors, setInstructors] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadData = useCallback(async () => {
    try {
      const [courseRows, instructorRows] = await Promise.all([
        listManagedCourses(role, user.id),
        isAdmin ? listInstructors() : Promise.resolve([]),
      ])
      setCourses(courseRows)
      setInstructors(instructorRows)
    } catch (loadError) {
      setError(loadError.message || 'Could not load courses.')
    } finally {
      setLoading(false)
    }
  }, [isAdmin, role, user.id])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadData() })
    return () => { active = false }
  }, [loadData])

  function startEdit(course) {
    setEditingId(course.id)
    setForm({
      title: course.title,
      course_code: course.course_code,
      category: course.category || '',
      department: course.department || '',
      max_enrollments: course.max_enrollments ?? '',
      description: course.description || '',
      status: course.status,
      instructor_id: course.instructor_id || '',
    })
    setMessage('')
    setError('')
  }

  function cancelEdit() {
    setEditingId('')
    setForm(emptyForm)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    const courseData = {
      title: form.title.trim(),
      course_code: form.course_code.trim().toUpperCase(),
      category: form.category.trim(),
      department: form.department.trim(),
      max_enrollments: form.max_enrollments === '' ? null : Number(form.max_enrollments),
      description: form.description.trim(),
      status: form.status,
    }
    if (isAdmin) courseData.instructor_id = form.instructor_id || null
    else if (!editingId) courseData.instructor_id = user.id

    try {
      if (editingId && editingId !== 'new') await updateCourse(editingId, courseData)
      else await createCourse(courseData)
      setMessage(editingId && editingId !== 'new' ? 'Course updated.' : 'Course created.')
      cancelEdit()
      setLoading(true)
      await loadData()
    } catch (saveError) {
      setError(saveError.message || 'Could not save this course.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(course) {
    if (!window.confirm(`Remove "${course.title}"? Related class records will also be removed.`)) return
    setError('')
    setMessage('')
    try {
      await deleteCourse(course.id)
      setMessage('Course removed.')
      setLoading(true)
      await loadData()
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this course.')
    }
  }

  return (
    <div className="course-management-page">
      <header className="course-page-heading">
        <div><span className="eyebrow">{isAdmin ? 'PLATFORM MANAGEMENT' : 'INSTRUCTOR WORKSPACE'}</span><h1>{isAdmin ? 'Manage courses & classes' : 'My courses'}</h1><p>{isAdmin ? 'Manage classes, publish or archive courses, and assign each course to an instructor.' : 'Create and manage your classes. Lessons, assignments, quizzes, and grades belong to each course.'}</p></div>
        {!editingId && <button className="button-primary" type="button" onClick={() => { setEditingId('new'); setForm(emptyForm) }}><Plus size={16} /> Create course</button>}
      </header>
      {!configured && <div className="form-message form-error">Connect Supabase and apply supabase/schema.sql to manage real courses.</div>}
      {message && <div className="form-message form-success" role="status">{message}</div>}
      {error && <div className="form-message form-error" role="alert">{error}</div>}
      {editingId && (
        <form className="course-editor panel" onSubmit={handleSubmit}>
          <div className="editor-heading"><div><h2>{editingId === 'new' ? 'Create a course' : 'Edit course'}</h2><p>Course content and assessments stay scoped to this class.</p></div><button className="icon-button" type="button" aria-label="Close form" onClick={cancelEdit}><X size={18} /></button></div>
          <div className="editor-fields">
            <label>Course title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Introduction to Databases" /></label>
            <label>Course code<input required maxLength={30} value={form.course_code} onChange={(event) => setForm({ ...form, course_code: event.target.value })} placeholder="e.g. SE-204" /></label>
            <label>Category<input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder="e.g. Software Engineering" /></label>
            <label>Department<input value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} placeholder="Department (optional)" /></label>
            <label>Enrollment limit<input type="number" min="1" value={form.max_enrollments} onChange={(event) => setForm({ ...form, max_enrollments: event.target.value })} placeholder="Leave empty for no limit" /></label>
            <label>Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
            {isAdmin && <label>Assigned instructor<select value={form.instructor_id} onChange={(event) => setForm({ ...form, instructor_id: event.target.value })}><option value="">Not assigned</option>{instructors.map((instructor) => <option value={instructor.id} key={instructor.id}>{instructor.full_name}</option>)}</select></label>}
            <label className="field-wide">Description<textarea rows="3" maxLength={5000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Describe this course" /></label>
          </div>
          <div className="editor-actions"><button className="button-primary" type="submit" disabled={saving || !configured}><Save size={15} />{saving ? 'Saving…' : 'Save course'}</button><button className="button-secondary" type="button" onClick={cancelEdit}>Cancel</button></div>
        </form>
      )}
      <section className="panel managed-courses">
        <div className="panel-heading"><div><h2>{isAdmin ? 'All courses' : 'Classes you teach'}</h2><p>{courses.length} {courses.length === 1 ? 'course' : 'courses'} · Each course has separate learning records</p></div></div>
        {loading ? <div className="empty-panel">Loading courses…</div> : courses.length === 0 ? (
          <div className="empty-panel"><BookOpen size={24} /><strong>No courses yet</strong><span>Create your first course to start organizing class materials and assessments.</span></div>
        ) : (
          <div className="managed-course-list">
            {courses.map((course) => (
              <article className="managed-course-row" key={course.id}>
                <span className="managed-course-icon"><BookOpen size={19} /></span>
                <div className="managed-course-info"><strong>{course.title}</strong><small>{course.course_code} · {course.category || course.department || 'No category'}{course.max_enrollments ? ` · Limit ${course.max_enrollments}` : ''}{isAdmin ? ` · ${course.profiles?.full_name || 'No instructor assigned'}` : ''}</small></div>
                <span className={`course-status status-${course.status}`}>{course.status}</span>
                <button className="row-action" type="button" onClick={() => startEdit(course)} aria-label={`Edit ${course.title}`}><Pencil size={16} /></button>
                {isAdmin && <button className="row-action row-action-danger" type="button" onClick={() => handleDelete(course)} aria-label={`Remove ${course.title}`}><Trash2 size={16} /></button>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default CourseManagementPage
