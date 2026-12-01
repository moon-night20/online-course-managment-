import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Topbar from '../components/Topbar'
import DashboardPage from '../pages/DashboardPage'
import WorkspacePage from '../pages/WorkspacePage'
import CourseCatalogPage from '../pages/CourseCatalogPage'
import CourseManagementPage from '../pages/CourseManagementPage'
import MyCoursesPage from '../pages/MyCoursesPage'
import CourseStudyPage from '../pages/CourseStudyPage'
import InstructorLessonsPage from '../pages/InstructorLessonsPage'
import AssignmentsPage from '../pages/AssignmentsPage'
import AdminUsersPage from '../pages/AdminUsersPage'
import AdminEnrollmentsPage from '../pages/AdminEnrollmentsPage'
import QuizzesPage from '../pages/QuizzesPage'
import GradesPage from '../pages/GradesPage'
import { getNavigationItems, roleNames } from '../services/navigation'
import { useAuth } from '../hooks/useAuth'

function AppLayout({ isDemo = false }) {
  const { role: routeRole } = useParams()
  const { profile, signOut } = useAuth()
  const role = isDemo ? (roleNames[routeRole] ? routeRole : 'student') : profile.role
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const isDashboard = location.pathname.endsWith('/dashboard')
  const navigationPath = isDemo
    ? location.pathname.replace(`/demo/${routeRole}`, `/${role}`)
    : location.pathname
  const page = getNavigationItems(role).find((item) => (
    item.path === navigationPath || navigationPath.startsWith(`${item.path}/`)
  ))

  function changeRole(nextRole) {
    if (isDemo) navigate(`/demo/${nextRole}/dashboard`)
    setSidebarOpen(false)
  }

  async function handleSignOut() {
    const { error } = await signOut()
    if (error) {
      window.alert(`Could not sign out: ${error.message}`)
      return
    }
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      <Sidebar
        role={role}
        open={sidebarOpen}
        onNavigate={() => setSidebarOpen(false)}
        isDemo={isDemo}
        onSignOut={handleSignOut}
      />
      {sidebarOpen && (
        <button
          className="mobile-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div className="main-column">
        <Topbar
          role={role}
          onRoleChange={changeRole}
          onMenuClick={() => setSidebarOpen((open) => !open)}
          isDemo={isDemo}
          profile={profile}
        />
        <main className="page-content">
          {isDashboard ? (
            <DashboardPage role={role} />
          ) : !isDemo && role === 'student' && location.pathname === '/student/courses' ? (
            <CourseCatalogPage />
          ) : !isDemo && role === 'student' && location.pathname === '/student/my-courses' ? (
            <MyCoursesPage />
          ) : !isDemo && role === 'student' && location.pathname.startsWith('/student/my-courses/') ? (
            <CourseStudyPage />
          ) : !isDemo && (role === 'instructor' && location.pathname === '/instructor/lessons' || role === 'admin' && location.pathname === '/admin/lessons') ? (
            <InstructorLessonsPage role={role} />
          ) : !isDemo && role === 'student' && location.pathname === '/student/grades' ? (
            <GradesPage />
          ) : !isDemo && (role === 'admin' && location.pathname === '/admin/courses' || role === 'instructor' && location.pathname.startsWith('/instructor/courses')) ? (
            <CourseManagementPage role={role} />
          ) : !isDemo && (role === 'student' && location.pathname === '/student/assignments' || role === 'instructor' && ['/instructor/assignments', '/instructor/submissions'].includes(location.pathname) || role === 'admin' && location.pathname === '/admin/assessments') ? (
            <AssignmentsPage role={role} />
          ) : !isDemo && role === 'admin' && ['/admin/users', '/admin/students', '/admin/instructors'].includes(location.pathname) ? (
            <AdminUsersPage />
          ) : !isDemo && role === 'admin' && location.pathname === '/admin/enrollments' ? (
            <AdminEnrollmentsPage />
          ) : !isDemo && (role === 'student' && location.pathname === '/student/quizzes' || role === 'instructor' && location.pathname === '/instructor/quizzes' || role === 'admin' && location.pathname === '/admin/quizzes') ? (
            <QuizzesPage role={role} />
          ) : (
            <WorkspacePage role={role} page={page} />
          )}
        </main>
        <footer className="app-footer">
          <span>Wolkite University · Online Course Management System</span>
          <span>Academic learning, connected.</span>
        </footer>
      </div>
    </div>
  )
}

export default AppLayout
