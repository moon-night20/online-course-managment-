import { supabase } from '../lib/supabase'
import { isSubmissionAllowed } from './assignmentRules'

const assignmentBucket = 'assignment-submissions'
const allowedExtensions = new Set(['pdf', 'doc', 'docx', 'txt', 'zip'])
const maxFileSize = 10 * 1024 * 1024

function requireSupabase() {
  if (!supabase) throw new Error('Supabase is not configured. Add the environment variables and reload.')
}

export async function listAssignments() {
  requireSupabase()
  const { data, error } = await supabase
    .from('assignments')
    .select('id, course_id, title, instructions, due_at, max_score, allow_late_submissions, courses!assignments_course_id_fkey(title, course_code), submissions(id, student_id, file_path, submitted_at, status, score, feedback, graded_at, profiles!submissions_student_id_fkey(full_name))')
    .order('due_at', { ascending: true, nullsFirst: false })
  if (error) throw error
  return data
}

export async function createAssignment(assignment) {
  requireSupabase()
  const { error } = await supabase.from('assignments').insert(assignment)
  if (error) throw error
}

export async function submitAssignment(assignment, studentId, file) {
  requireSupabase()
  const submittedAt = new Date()
  if (!isSubmissionAllowed(assignment, submittedAt)) {
    throw new Error('The deadline has passed and late submissions are not allowed.')
  }
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (!extension || !allowedExtensions.has(extension)) {
    throw new Error('Choose a PDF, DOC, DOCX, TXT, or ZIP file.')
  }
  if (file.size === 0 || file.size > maxFileSize) {
    throw new Error('The file must be smaller than 10 MB.')
  }

  const { data: previous, error: previousError } = await supabase
    .from('submissions')
    .select('id, file_path, score')
    .eq('assignment_id', assignment.id)
    .eq('student_id', studentId)
    .maybeSingle()
  if (previousError) throw previousError
  if (previous?.score != null) throw new Error('This assignment has already been graded and cannot be resubmitted.')

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const filePath = `${assignment.id}/${studentId}/${crypto.randomUUID()}-${safeName}`
  const { error: uploadError } = await supabase.storage
    .from(assignmentBucket)
    .upload(filePath, file, { cacheControl: '3600', upsert: false })
  if (uploadError) throw uploadError

  const saveQuery = previous
    ? supabase.from('submissions').update({
      file_path: filePath,
      submitted_at: submittedAt.toISOString(),
      status: 'submitted',
      score: null,
      feedback: null,
      graded_at: null,
      graded_by: null,
    }).eq('id', previous.id)
    : supabase.from('submissions').insert({
      assignment_id: assignment.id,
      student_id: studentId,
      file_path: filePath,
      submitted_at: submittedAt.toISOString(),
    })
  const { error: saveError } = await saveQuery
  if (saveError) {
    const { error: cleanupError } = await supabase.storage.from(assignmentBucket).remove([filePath])
    if (cleanupError) {
      throw new Error(`Submission record failed: ${saveError.message}. Uploaded file cleanup also failed: ${cleanupError.message}`)
    }
    throw saveError
  }
  if (previous) {
    const { error: removeError } = await supabase.storage.from(assignmentBucket).remove([previous.file_path])
    if (removeError) throw new Error(`Your new submission was saved, but the previous file could not be removed: ${removeError.message}`)
  }
}

export async function getSubmissionDownloadUrl(filePath) {
  requireSupabase()
  const { data, error } = await supabase.storage
    .from(assignmentBucket)
    .createSignedUrl(filePath, 60)
  if (error) throw error
  return data.signedUrl
}

export async function gradeSubmission(submissionId, score, feedback) {
  requireSupabase()
  const { error } = await supabase
    .from('submissions')
    .update({ score, feedback: feedback.trim(), graded_at: new Date().toISOString() })
    .eq('id', submissionId)
    .select('id')
    .single()
  if (error) throw error
}
