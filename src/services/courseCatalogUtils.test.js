import { describe, expect, it } from 'vitest'
import {
  AlreadyEnrolledException,
  COURSE_PAGE_SIZE,
  CourseFullException,
  CourseNotAvailableException,
  createCourseCatalogParams,
  getEnrollmentState,
  mapEnrollmentError,
  readCourseCatalogFilters,
} from './courseCatalogUtils'

describe('course catalog query parameters', () => {
  it('uses zero-based paging and defaults to nine courses per page', () => {
    expect(COURSE_PAGE_SIZE).toBe(9)
    expect(readCourseCatalogFilters(new URLSearchParams())).toEqual({
      search: '',
      category: '',
      page: 0,
    })
    expect(readCourseCatalogFilters(new URLSearchParams('page=2'))).toEqual({
      search: '',
      category: '',
      page: 2,
    })
  })

  it('reads and preserves search and category filters', () => {
    const filters = readCourseCatalogFilters(new URLSearchParams('q=database&category=Computing&page=1'))
    expect(filters).toEqual({ search: 'database', category: 'Computing', page: 1 })
    expect(createCourseCatalogParams({ ...filters, page: 0 }).toString())
      .toBe('q=database&category=Computing&page=0')
  })

  it.each(['-1', 'invalid'])('resets invalid page "%s" to page zero', (page) => {
    expect(readCourseCatalogFilters(new URLSearchParams(`page=${page}`)).page).toBe(0)
  })
})

describe('course enrollment states', () => {
  const course = { max_enrollments: 2, enrolled_count: 1 }

  it('allows enrollment when the course has open seats', () => {
    expect(getEnrollmentState(course, undefined)).toEqual({
      state: 'available',
      label: 'Enroll',
      disabled: false,
    })
  })

  it('shows enrolled or previously enrolled states', () => {
    expect(getEnrollmentState(course, 'active').state).toBe('enrolled')
    expect(getEnrollmentState(course, 'dropped').state).toBe('previously-enrolled')
    expect(getEnrollmentState(course, 'dropped').disabled).toBe(true)
  })

  it('marks courses at capacity as full', () => {
    expect(getEnrollmentState({ ...course, enrolled_count: 2 }, undefined)).toEqual({
      state: 'full',
      label: 'Course full',
      disabled: true,
    })
  })

  it('maps database enrollment errors to named application exceptions', () => {
    expect(mapEnrollmentError({ message: 'ALREADY_ENROLLED' })).toBeInstanceOf(AlreadyEnrolledException)
    expect(mapEnrollmentError({ message: 'COURSE_FULL' })).toBeInstanceOf(CourseFullException)
    expect(mapEnrollmentError({ message: 'COURSE_NOT_PUBLISHED' })).toBeInstanceOf(CourseNotAvailableException)
    expect(mapEnrollmentError({ code: '23505' })).toBeInstanceOf(AlreadyEnrolledException)
  })
})
