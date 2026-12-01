import { supabase } from '../lib/supabase'
import { mapEnrollmentError } from './courseCatalogUtils'

function requireSupabase() {
  if (!supabase) throw new Error('Supabase is not configured. Add the environment variables and reload.')
}

export async function listPublishedCourses({ search, category, page, pageSize }) {
  requireSupabase()
  const { data, error } = await supabase.rpc('student_course_catalog', {
    search_term: search || null,
    category_filter: category || null,
    result_page: page,
    page_size: pageSize,
  })
  if (error) throw error
  return data
}

export async function listStudentEnrollments(studentId) {
  requireSupabase()
  const { data, error } = await supabase
    .from('enrollments')
    .select('course_id, status')
    .eq('student_id', studentId)
  if (error) throw error
  return data
}

export async function listMyCourses(studentId) {
  requireSupabase()
  const { data, error } = await supabase
    .from('enrollments')
    .select('id, enrolled_at, courses!enrollments_course_id_fkey(id, title, course_code, description, category, department, profiles!courses_instructor_id_fkey(full_name))')
    .eq('student_id', studentId)
    .eq('status', 'active')
    .order('enrolled_at', { ascending: false })
  if (error) throw error
  return data
}

export async function enrollInCourse(courseId) {
  requireSupabase()
  const { error } = await supabase.rpc('enroll_student_in_course', {
    target_course_id: courseId,
  })
  if (error) throw mapEnrollmentError(error)
}

export async function listManagedCourses(role, userId) {
  requireSupabase()
  let query = supabase
    .from('courses')
    .select('id, title, course_code, description, category, department, max_enrollments, status, instructor_id, profiles!courses_instructor_id_fkey(full_name)')
    .order('created_at', { ascending: false })
  if (role === 'instructor') query = query.eq('instructor_id', userId)
  const { data, error } = await query
  if (error) throw error
  return data
}

export async function listInstructors() {
  requireSupabase()
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name')
    .eq('role', 'instructor')
    .eq('account_status', 'active')
    .order('full_name')
  if (error) throw error
  return data
}

export async function listAllEnrollments() {
  requireSupabase()
  const { data, error } = await supabase
    .from('enrollments')
    .select('id, student_id, course_id, status, enrolled_at, profiles!enrollments_student_id_fkey(full_name), courses!enrollments_course_id_fkey(title, course_code)')
    .order('enrolled_at', { ascending: false })
  if (error) throw error
  return data
}

export async function updateEnrollmentStatus(enrollmentId, status) {
  requireSupabase()
  const { error } = await supabase
    .from('enrollments')
    .update({ status })
    .eq('id', enrollmentId)
    .select('id')
    .single()
  if (error) throw error
}

export async function createCourse(course) {
  requireSupabase()
  const { error } = await supabase.from('courses').insert(course)
  if (error) throw error
}

export async function updateCourse(courseId, changes) {
  requireSupabase()
  const { error } = await supabase.from('courses').update(changes).eq('id', courseId)
  if (error) throw error
}

export async function deleteCourse(courseId) {
  requireSupabase()
  const { error } = await supabase.from('courses').delete().eq('id', courseId)
  if (error) throw error
}
