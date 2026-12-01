import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, GraduationCap, Search, Users } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { enrollInCourse, listPublishedCourses, listStudentEnrollments } from '../services/courseService'
import {
  COURSE_PAGE_SIZE,
  createCourseCatalogParams,
  getEnrollmentState,
  readCourseCatalogFilters,
} from '../services/courseCatalogUtils'

function CourseCatalogPage() {
  const { user, configured } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = readCourseCatalogFilters(searchParams)
  const [searchDraft, setSearchDraft] = useState({ query: filters.search, value: filters.search })
  const searchInput = searchDraft.query === filters.search ? searchDraft.value : filters.search
  const [catalog, setCatalog] = useState({ courses: [], categories: [], total_count: 0 })
  const [enrollmentStatus, setEnrollmentStatus] = useState({})
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [loading, setLoading] = useState(true)

  const loadCatalog = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [catalogData, enrollments] = await Promise.all([
        listPublishedCourses({
          search: filters.search,
          category: filters.category,
          page: filters.page,
          pageSize: COURSE_PAGE_SIZE,
        }),
        listStudentEnrollments(user.id),
      ])
      const lastPage = Math.max(0, Math.ceil(catalogData.total_count / COURSE_PAGE_SIZE) - 1)
      if (filters.page > lastPage) {
        setSearchParams(createCourseCatalogParams({
          search: filters.search,
          category: filters.category,
          page: lastPage,
        }))
        return
      }
      setCatalog(catalogData || { courses: [], categories: [], total_count: 0 })
      setEnrollmentStatus(Object.fromEntries(enrollments.map(({ course_id, status }) => [course_id, status])))
    } catch (loadError) {
      setError(loadError.message || 'Could not load courses. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [filters.category, filters.page, filters.search, setSearchParams, user.id])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadCatalog() })
    return () => { active = false }
  }, [loadCatalog])

  function updateFilters(nextFilters) {
    setMessage('')
    setSearchParams(createCourseCatalogParams(nextFilters))
  }

  function handleSearch(event) {
    event.preventDefault()
    updateFilters({ ...filters, search: searchInput, page: 0 })
  }

  async function handleEnroll(course) {
    setBusyId(course.id)
    setMessage('')
    setError('')
    try {
      await enrollInCourse(course.id)
      setEnrollmentStatus((current) => ({ ...current, [course.id]: 'active' }))
      setMessage(`You’re enrolled in ${course.title}. Find it under My courses.`)
    } catch (enrollError) {
      setError(enrollError.message || 'Enrollment failed. Please try again.')
    } finally {
      setBusyId('')
    }
  }

  const totalPages = Math.ceil(catalog.total_count / COURSE_PAGE_SIZE)
  const firstResult = catalog.total_count === 0 ? 0 : filters.page * COURSE_PAGE_SIZE + 1
  const lastResult = Math.min((filters.page + 1) * COURSE_PAGE_SIZE, catalog.total_count)

  return (
    <div className="course-management-page">
      <header className="course-page-heading catalog-page-heading">
        <div>
          <span className="eyebrow">STUDENT LEARNING</span>
          <h1>Browse courses</h1>
          <p>Find a course, review the class details, and enroll to get started.</p>
        </div>
        <span className="catalog-result-count">{catalog.total_count} published {catalog.total_count === 1 ? 'course' : 'courses'}</span>
      </header>

      <form className="catalog-filters" onSubmit={handleSearch}>
        <label className="course-search catalog-search">
          <Search size={18} />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchDraft({ query: filters.search, value: event.target.value })}
            placeholder="Search title, course code, or instructor"
            aria-label="Search courses by title, code, or instructor"
          />
        </label>
        <label className="catalog-category">
          <span>Category</span>
          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(event) => updateFilters({ ...filters, category: event.target.value, page: 0 })}
          >
            <option value="">All categories</option>
            {catalog.categories.map((category) => <option value={category} key={category}>{category}</option>)}
          </select>
        </label>
        <button className="button-primary catalog-search-button" type="submit"><Search size={16} /> Search</button>
      </form>

      {!configured && <div className="form-message form-error">Connect Supabase to browse and enroll in live courses.</div>}
      {message && <div className="form-message form-success" role="status">{message}</div>}
      {error && <div className="form-message form-error" role="alert">{error}</div>}

      {loading ? (
        <div className="empty-panel" role="status">Loading published courses…</div>
      ) : catalog.courses.length === 0 ? (
        <div className="empty-panel catalog-empty">
          <BookOpen size={26} />
          <strong>{filters.search || filters.category ? 'No matching courses' : 'No published courses yet'}</strong>
          <span>{filters.search || filters.category ? 'Try another search or choose a different category.' : 'Published courses will appear here when an instructor publishes a class.'}</span>
          {(filters.search || filters.category) && <button className="button-secondary" type="button" onClick={() => updateFilters({ search: '', category: '', page: 0 })}>Clear filters</button>}
        </div>
      ) : (
        <>
          <div className="course-catalog-grid">
            {catalog.courses.map((course) => {
              const status = enrollmentStatus[course.id]
              const enrollment = getEnrollmentState(course, status)
              return (
                <article className="catalog-card" key={course.id}>
                  <div className="catalog-card-top">
                    <span className="catalog-mark"><GraduationCap size={21} /></span>
                    <span className="catalog-code">{course.course_code}</span>
                  </div>
                  <span className="catalog-department">{course.category || course.department || 'General'}</span>
                  <h2>{course.title}</h2>
                  <p className="catalog-description">{course.description?.trim() || 'The instructor has not added a course description yet.'}</p>
                  <div className="catalog-meta">
                    <span><GraduationCap size={15} />{course.instructor_name || 'Instructor not assigned'}</span>
                    <span><BookOpen size={15} />{course.lesson_count} {course.lesson_count === 1 ? 'lesson' : 'lessons'}</span>
                    {course.max_enrollments != null && (
                      <span className={enrollment.state === 'full' ? 'catalog-full' : ''}><Users size={15} />{enrollment.state === 'full' ? 'Class full' : `${course.max_enrollments - course.enrolled_count} seats available`}</span>
                    )}
                  </div>
                  <div className="catalog-footer">
                    <span className={`catalog-status ${enrollment.state === 'enrolled' ? 'catalog-enrolled' : ''} ${enrollment.state === 'full' ? 'catalog-full' : ''}`}>
                      {enrollment.state === 'enrolled' && <Check size={14} />}
                      {enrollment.state === 'available' ? 'Open for enrollment' : enrollment.label}
                    </span>
                    <button
                      type="button"
                      className={enrollment.disabled ? 'button-secondary' : 'button-primary'}
                      disabled={enrollment.disabled || busyId === course.id || !configured}
                      onClick={() => handleEnroll(course)}
                    >
                      {enrollment.state === 'enrolled' ? <><Check size={15} /> Enrolled</>
                        : busyId === course.id ? 'Enrolling…'
                          : enrollment.label === 'Enroll' ? <>Enroll <ArrowRight size={15} /></>
                            : enrollment.label}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
          {totalPages > 1 && (
            <nav className="catalog-pagination" aria-label="Course pages">
              <span>Showing {firstResult}–{lastResult} of {catalog.total_count}</span>
              <div>
                <button className="button-secondary" type="button" disabled={filters.page === 0 || loading} onClick={() => updateFilters({ ...filters, page: filters.page - 1 })}>
                  <ArrowLeft size={15} /> Previous
                </button>
                <span className="catalog-page-number">Page {filters.page + 1} of {totalPages}</span>
                <button className="button-secondary" type="button" disabled={filters.page + 1 >= totalPages || loading} onClick={() => updateFilters({ ...filters, page: filters.page + 1 })}>
                  Next <ArrowRight size={15} />
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  )
}

export default CourseCatalogPage
