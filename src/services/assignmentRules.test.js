import { describe, expect, it } from 'vitest'
import { isAssignmentPastDue, isSubmissionAllowed } from './assignmentRules'

describe('assignment deadline rules', () => {
  const now = new Date('2026-11-30T12:00:00Z')

  it('allows submissions before the deadline and when no deadline exists', () => {
    expect(isSubmissionAllowed({ due_at: '2026-12-01T12:00:00Z' }, now)).toBe(true)
    expect(isSubmissionAllowed({ due_at: null }, now)).toBe(true)
    expect(isAssignmentPastDue({ due_at: null }, now)).toBe(false)
  })

  it('blocks submissions after a deadline unless late work is enabled', () => {
    const assignment = { due_at: '2026-11-29T12:00:00Z', allow_late_submissions: false }
    expect(isAssignmentPastDue(assignment, now)).toBe(true)
    expect(isSubmissionAllowed(assignment, now)).toBe(false)
    expect(isSubmissionAllowed({ ...assignment, allow_late_submissions: true }, now)).toBe(true)
  })

  it('treats the exact deadline instant as on time', () => {
    const assignment = { due_at: now.toISOString(), allow_late_submissions: false }
    expect(isAssignmentPastDue(assignment, now)).toBe(false)
    expect(isSubmissionAllowed(assignment, now)).toBe(true)
  })
})
