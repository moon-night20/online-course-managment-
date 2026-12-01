import { supabase } from '../lib/supabase'

function requireSupabase() {
  if (!supabase) throw new Error('Supabase is not configured. Add the environment variables and reload.')
}

export async function listQuizzes() {
  requireSupabase()
  const { data, error } = await supabase
    .from('quizzes')
    .select('id, course_id, title, instructions, available_from, available_until, max_attempts, courses!quizzes_course_id_fkey(title, course_code), questions(id, prompt, options, points, position), quiz_attempts(id, student_id, score, max_score, submitted_at, attempt_number)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function createQuizWithQuestions(quiz, questions) {
  requireSupabase()
  const { data: createdQuiz, error: quizError } = await supabase
    .from('quizzes')
    .insert(quiz)
    .select('id')
    .single()
  if (quizError) throw quizError

  const questionRows = questions.map((question, index) => ({
    quiz_id: createdQuiz.id,
    prompt: question.prompt.trim(),
    options: question.options.map((option) => option.trim()),
    points: Number(question.points),
    position: index + 1,
  }))
  const { data: createdQuestions, error: questionError } = await supabase
    .from('questions')
    .insert(questionRows)
    .select('id, position')
  if (questionError) {
    const { error: cleanupError } = await supabase.from('quizzes').delete().eq('id', createdQuiz.id)
    if (cleanupError) {
      throw new Error(`Question creation failed: ${questionError.message}. Quiz cleanup also failed: ${cleanupError.message}`)
    }
    throw questionError
  }

  const questionIds = new Map(createdQuestions.map((question) => [question.position - 1, question.id]))
  const answerRows = questions.map((question, index) => ({
    question_id: questionIds.get(index),
    correct_option_index: Number(question.correctOption),
  }))
  const { error: answerError } = await supabase.from('question_answer_keys').insert(answerRows)
  if (answerError) {
    const { error: cleanupError } = await supabase.from('quizzes').delete().eq('id', createdQuiz.id)
    if (cleanupError) {
      throw new Error(`Answer key creation failed: ${answerError.message}. Quiz cleanup also failed: ${cleanupError.message}`)
    }
    throw answerError
  }
}

export async function submitQuizAnswers(quizId, answers) {
  requireSupabase()
  const { data, error } = await supabase.rpc('submit_quiz_attempt', {
    target_quiz_id: quizId,
    submitted_answers: answers,
  })
  if (error) throw error
  return Array.isArray(data) ? data[0] : data
}
