import {
  Activity,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  ClipboardCheck,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Library,
  MessageSquareText,
  Settings,
  Shield,
  Users,
} from 'lucide-react'

export const roleNames = {
  student: 'Student',
  instructor: 'Instructor',
  admin: 'Administrator',
}

const navigation = {
  student: [
    { group: 'OVERVIEW', items: [{ label: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard }] },
    { group: 'MY LEARNING', items: [
      { label: 'Browse courses', path: '/student/courses', icon: Library },
      { label: 'My courses', path: '/student/my-courses', icon: BookOpen },
      { label: 'Assignments', path: '/student/assignments', icon: ClipboardCheck },
      { label: 'Quizzes', path: '/student/quizzes', icon: FileText },
    ] },
    { group: 'MY RESULTS', items: [
      { label: 'Grades & feedback', path: '/student/grades', icon: ChartNoAxesColumnIncreasing },
      { label: 'Learning progress', path: '/student/progress', icon: Activity },
    ] },
    { group: 'ACCOUNT', items: [
      { label: 'Notifications', path: '/student/notifications', icon: MessageSquareText },
      { label: 'Profile & settings', path: '/student/profile', icon: Settings },
    ] },
  ],
  instructor: [
    { group: 'OVERVIEW', items: [{ label: 'Dashboard', path: '/instructor/dashboard', icon: LayoutDashboard }] },
    { group: 'MY CLASSES', items: [
      { label: 'My courses', path: '/instructor/courses', icon: BookOpen },
      { label: 'Create a course', path: '/instructor/courses/new', icon: GraduationCap },
      { label: 'Lessons & materials', path: '/instructor/lessons', icon: Library },
      { label: 'Students', path: '/instructor/students', icon: Users },
    ] },
    { group: 'ASSESSMENTS', items: [
      { label: 'Assignments', path: '/instructor/assignments', icon: ClipboardCheck },
      { label: 'Submissions & grading', path: '/instructor/submissions', icon: FileCheck2 },
      { label: 'Quizzes & questions', path: '/instructor/quizzes', icon: FileText },
    ] },
    { group: 'ACCOUNT', items: [{ label: 'Profile & settings', path: '/instructor/profile', icon: Settings }] },
  ],
  admin: [
    { group: 'OVERVIEW', items: [{ label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard }] },
    { group: 'SYSTEM MANAGEMENT', items: [
      { label: 'All users', path: '/admin/users', icon: Users },
      { label: 'Students', path: '/admin/students', icon: GraduationCap },
      { label: 'Instructors', path: '/admin/instructors', icon: Shield },
      { label: 'Courses & classes', path: '/admin/courses', icon: BookOpen },
      { label: 'Lessons & materials', path: '/admin/lessons', icon: Library },
      { label: 'Enrollments', path: '/admin/enrollments', icon: ClipboardCheck },
      { label: 'Assignments & grades', path: '/admin/assessments', icon: FileCheck2 },
      { label: 'Quizzes & exams', path: '/admin/quizzes', icon: FileText },
      { label: 'Reports', path: '/admin/reports', icon: ChartNoAxesColumnIncreasing },
    ] },
    { group: 'CONFIGURATION', items: [{ label: 'Settings', path: '/admin/settings', icon: Settings }] },
  ],
}

export function getNavigation(role) {
  return navigation[role] ?? navigation.student
}

export function getNavigationItems(role) {
  return getNavigation(role).flatMap(({ items }) => items)
}
