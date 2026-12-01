import { supabase } from '../lib/supabase'

const materialsBucket = 'course-materials'
const maxMaterialSize = 50 * 1024 * 1024

function requireSupabase() {
  if (!supabase) throw new Error('Supabase is not configured. Add the environment variables and reload.')
}

export async function getCourseLearningDetails(courseId) {
  requireSupabase()
  const { data, error } = await supabase
    .from('courses')
    .select(`
      id, title, course_code, category, department, description,
      profiles!courses_instructor_id_fkey(full_name),
      lessons(id, title, description, material_url, position, lesson_progress(student_id, completed_at)),
      assignments(id, title, instructions, due_at, max_score, allow_late_submissions, submissions(id, student_id, file_path, submitted_at, status, score, feedback))
    `)
    .eq('id', courseId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('This course could not be found or you are not enrolled.')
  return {
    ...data,
    lessons: [...(data.lessons || [])].sort((a, b) => a.position - b.position),
    assignments: [...(data.assignments || [])].sort((a, b) => {
      if (!a.due_at) return 1
      if (!b.due_at) return -1
      return new Date(a.due_at) - new Date(b.due_at)
    }),
  }
}

export async function createLessonWithMaterial(courseId, userId, lesson, file) {
  requireSupabase()
  if (!file) throw new Error('Choose a course material to upload.')
  if (file.size === 0 || file.size > maxMaterialSize) {
    throw new Error('Course materials must be smaller than 50 MB.')
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const materialPath = `${courseId}/${userId}/${crypto.randomUUID()}-${safeName}`
  const { error: uploadError } = await supabase.storage
    .from(materialsBucket)
    .upload(materialPath, file, { cacheControl: '3600', upsert: false })
  if (uploadError) throw uploadError

  const { data, error: saveError } = await supabase
    .from('lessons')
    .insert({
      course_id: courseId,
      title: lesson.title.trim(),
      description: lesson.description.trim(),
      position: Number(lesson.position),
      material_url: materialPath,
    })
    .select('id')
    .single()

  if (saveError) {
    const { error: cleanupError } = await supabase.storage.from(materialsBucket).remove([materialPath])
    if (cleanupError) {
      throw new Error(`Lesson save failed: ${saveError.message}. Uploaded material cleanup also failed: ${cleanupError.message}`)
    }
    throw saveError
  }
  return data
}

export async function getCourseMaterialUrl(materialPath) {
  requireSupabase()
  if (/^https?:\/\//i.test(materialPath)) return materialPath
  const { data, error } = await supabase.storage
    .from(materialsBucket)
    .createSignedUrl(materialPath, 60)
  if (error) throw error
  return data.signedUrl
}

export async function markLessonComplete(lessonId, studentId) {
  requireSupabase()
  const { error } = await supabase.from('lesson_progress').upsert(
    { lesson_id: lessonId, student_id: studentId },
    { onConflict: 'lesson_id,student_id', ignoreDuplicates: true },
  )
  if (error) throw error
}

export async function listCourseLessons(courseId) {
  requireSupabase()
  const { data, error } = await supabase
    .from('lessons')
    .select('id, course_id, title, description, material_url, position')
    .eq('course_id', courseId)
    .order('position')
  if (error) throw error
  return data
}

export async function deleteCourseLesson(lesson) {
  requireSupabase()
  const { error } = await supabase.from('lessons').delete().eq('id', lesson.id)
  if (error) throw error
  if (lesson.material_url && !/^https?:\/\//i.test(lesson.material_url)) {
    const { error: storageError } = await supabase.storage.from(materialsBucket).remove([lesson.material_url])
    if (storageError) throw new Error(`Lesson removed, but its stored file could not be deleted: ${storageError.message}`)
  }
}
