export const COURSE_PAGE_SIZE = 9

export function readCourseCatalogFilters(searchParams) {
  const parsedPage = Number.parseInt(searchParams.get('page') ?? '0', 10)
  return {
    search: searchParams.get('q')?.trim() ?? '',
    category: searchParams.get('category')?.trim() ?? '',
    page: Number.isInteger(parsedPage) && parsedPage >= 0 ? parsedPage : 0,
  }
}

export function createCourseCatalogParams({ search, category, page = 0 }) {
  const params = new URLSearchParams()
  if (search.trim()) params.set('q', search.trim())
  if (category) params.set('category', category)
  params.set('page', String(Math.max(0, page)))
  return params
}

export class AlreadyEnrolledException extends Error {
  constructor() {
    super('You are already enrolled in this course.')
    this.name = 'AlreadyEnrolledException'
  }
}

export class CourseFullException extends Error {
  constructor() {
    super('This course has reached its enrollment limit.')
    this.name = 'CourseFullException'
  }
}

export class CourseNotAvailableException extends Error {
  constructor() {
    super('This course is no longer available for enrollment.')
    this.name = 'CourseNotAvailableException'
  }
}

export function mapEnrollmentError(error) {
  if (error?.code === '23505' || error?.message?.includes('ALREADY_ENROLLED')) {
    return new AlreadyEnrolledException()
  }
  if (error?.message?.includes('COURSE_FULL')) return new CourseFullException()
  if (error?.message?.includes('COURSE_NOT_PUBLISHED')) return new CourseNotAvailableException()
  return error
}

export function getEnrollmentState(course, enrollmentStatus) {
  if (enrollmentStatus === 'active') return { state: 'enrolled', label: 'Enrolled', disabled: true }
  if (enrollmentStatus === 'dropped') return { state: 'previously-enrolled', label: 'Previously enrolled', disabled: true }
  if (course.max_enrollments != null && course.enrolled_count >= course.max_enrollments) {
    return { state: 'full', label: 'Course full', disabled: true }
  }
  return { state: 'available', label: 'Enroll', disabled: false }
}
