export function isAssignmentPastDue(assignment, now = new Date()) {
  return Boolean(assignment.due_at && now.getTime() > new Date(assignment.due_at).getTime())
}

export function isSubmissionAllowed(assignment, submittedAt = new Date()) {
  return !isAssignmentPastDue(assignment, submittedAt) || assignment.allow_late_submissions === true
}
