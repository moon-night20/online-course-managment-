import { ArrowLeft, ArrowRight, BookOpen, CircleHelp, FileText } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { getNavigationItems, roleNames } from '../services/navigation'

const workspaceGuides = {
  'student/courses': {
    description: 'Find published classes by title, code, or instructor, then enroll while seats are available.',
    heading: 'Find a class',
    detail: 'Use the course catalog to discover classes that match your studies.',
    steps: ['Search or filter the published catalog.', 'Review the instructor, lessons, and seat availability.', 'Enroll once to add the class to My courses.'],
    links: ['/student/courses', '/student/my-courses'],
  },
  'student/my-courses': {
    description: 'Study enrolled classes and keep each class’s lessons and learning materials together.',
    heading: 'Study your classes',
    detail: 'Your active enrollments are the starting point for course learning.',
    steps: ['Open an active enrolled class.', 'Study its lessons and materials.', 'Track completed lessons and continue to assessments.'],
    links: ['/student/courses', '/student/assignments'],
  },
  'student/assignments': {
    description: 'Review assignment instructions and due dates, submit your work, and check its grading status.',
    heading: 'Complete assignments',
    detail: 'Assignment submissions and feedback belong to the course that assigned them.',
    steps: ['Check the course and deadline.', 'Submit the required file before the deadline.', 'Return here to review grading and feedback.'],
    links: ['/student/my-courses', '/student/grades'],
  },
  'student/quizzes': {
    description: 'Take available course quizzes and review submitted attempts and results.',
    heading: 'Take a course quiz',
    detail: 'Quiz availability and attempt limits are controlled by the instructor.',
    steps: ['Choose an available quiz in an enrolled class.', 'Complete and submit your attempt.', 'Review the result when it is released.'],
    links: ['/student/my-courses', '/student/grades'],
  },
  'student/grades': {
    description: 'Review graded assignments and quiz results, including the feedback returned by instructors.',
    heading: 'Review your results',
    detail: 'Only graded work appears in your results.',
    steps: ['Choose a course or assessment result.', 'Compare your earned score with its maximum.', 'Read instructor feedback and revisit areas to improve.'],
    links: ['/student/assignments', '/student/quizzes'],
  },
  'student/progress': {
    description: 'Track lesson completion, assignment activity, quiz attempts, and your course progress.',
    heading: 'Track learning progress',
    detail: 'Progress is based on course activity rather than manually entered totals.',
    steps: ['Review progress for each active course.', 'Continue the next unfinished lesson or activity.', 'Use upcoming deadlines to plan your next study session.'],
    links: ['/student/my-courses', '/student/assignments'],
  },
  'student/notifications': {
    description: 'Keep up with course announcements, assignment updates, and grade notifications.',
    heading: 'Stay up to date',
    detail: 'Notifications help you find changes that need your attention.',
    steps: ['Review new course and assessment updates.', 'Open the related class or assessment.', 'Return to your learning workspace to take action.'],
    links: ['/student/my-courses', '/student/assignments'],
  },
  'student/profile': {
    description: 'Review your account details and manage your learning portal preferences.',
    heading: 'Manage your student account',
    detail: 'Your account identity and role are managed securely through authentication.',
    steps: ['Review the account information associated with your profile.', 'Keep your contact details current.', 'Sign out when using a shared device.'],
    links: ['/student/dashboard', '/student/notifications'],
  },
  'instructor/courses': {
    description: 'Manage the courses assigned to you and keep each class’s content separate.',
    heading: 'Manage your classes',
    detail: 'Course ownership determines which classes you can edit.',
    steps: ['Create or update a course.', 'Publish it when it is ready for students.', 'Open a class to organize its learning activities.'],
    links: ['/instructor/courses/new', '/instructor/lessons'],
  },
  'instructor/courses/new': {
    description: 'Create a course with its own code, description, category, and enrollment settings.',
    heading: 'Set up a course',
    detail: 'New courses are kept separate from other instructors’ classes.',
    steps: ['Enter the class title and unique course code.', 'Add a description and optional enrollment limit.', 'Save the course, then add class-specific lessons and assessments.'],
    links: ['/instructor/courses', '/instructor/lessons'],
  },
  'instructor/lessons': {
    description: 'Organize lessons and learning materials for the course you teach.',
    heading: 'Build course materials',
    detail: 'Students access materials through their enrolled course.',
    steps: ['Select the course for the lesson.', 'Add a lesson title, order, and learning resource.', 'Check that materials are available to the right class.'],
    links: ['/instructor/courses', '/instructor/students'],
  },
  'instructor/students': {
    description: 'Review the learners enrolled in your classes and follow their course activity.',
    heading: 'View your class roster',
    detail: 'The roster is scoped to courses assigned to you.',
    steps: ['Choose one of your courses.', 'Review its active enrolled students.', 'Open course assessments to follow up on learning needs.'],
    links: ['/instructor/courses', '/instructor/assignments'],
  },
  'instructor/assignments': {
    description: 'Create course-specific assignments with instructions, deadlines, and maximum scores.',
    heading: 'Assign course work',
    detail: 'Each assignment is attached to one of your courses.',
    steps: ['Choose the class receiving the assignment.', 'Set its instructions, due date, and score limit.', 'Review submissions and grade student work.'],
    links: ['/instructor/submissions', '/instructor/courses'],
  },
  'instructor/submissions': {
    description: 'Review submitted work, enter scores, and return feedback to students.',
    heading: 'Review and grade work',
    detail: 'Only submissions for your courses are available to you.',
    steps: ['Open a course assignment submission.', 'Review the submitted file and deadline status.', 'Save a grade and feedback for the student.'],
    links: ['/instructor/assignments', '/instructor/courses'],
  },
  'instructor/quizzes': {
    description: 'Create quizzes and questions for the course you teach.',
    heading: 'Prepare course quizzes',
    detail: 'Quiz questions and attempts are associated with their course.',
    steps: ['Choose the course for the quiz.', 'Set availability and attempt rules.', 'Add questions and verify the answer key before publishing.'],
    links: ['/instructor/courses', '/instructor/assignments'],
  },
  'instructor/profile': {
    description: 'Review your instructor account and the teaching identity shown to students.',
    heading: 'Manage your instructor account',
    detail: 'Your assigned role controls which course tools are available.',
    steps: ['Review your profile information.', 'Contact an administrator for role or account changes.', 'Sign out when using a shared device.'],
    links: ['/instructor/courses', '/instructor/dashboard'],
  },
  'admin/users': {
    description: 'Manage platform accounts, roles, and account access.',
    heading: 'Manage platform users',
    detail: 'Administrator changes affect access across the learning platform.',
    steps: ['Find the account that needs attention.', 'Review its current role and status.', 'Apply only the access change required.'],
    links: ['/admin/students', '/admin/instructors'],
  },
  'admin/students': {
    description: 'Review student accounts and their access to the course platform.',
    heading: 'Manage student accounts',
    detail: 'Student accounts use the student role and course enrollment records.',
    steps: ['Review the student account.', 'Check its status and related enrollment records.', 'Update access through user management when needed.'],
    links: ['/admin/users', '/admin/enrollments'],
  },
  'admin/instructors': {
    description: 'Manage instructor accounts and assign qualified instructors to courses.',
    heading: 'Manage instructor access',
    detail: 'Instructor role and course assignment determine teaching access.',
    steps: ['Review the instructor account and status.', 'Assign an instructor to the appropriate course.', 'Verify the instructor can manage only their classes.'],
    links: ['/admin/users', '/admin/courses'],
  },
  'admin/courses': {
    description: 'Create, update, publish, archive, or remove courses and assign instructors.',
    heading: 'Manage courses and classes',
    detail: 'Course settings and instructor ownership shape each class workspace.',
    steps: ['Review course details and publication status.', 'Assign the correct instructor and enrollment limit.', 'Keep course records organized and class-specific.'],
    links: ['/admin/instructors', '/admin/enrollments'],
  },
  'admin/enrollments': {
    description: 'Review which students are actively enrolled in each course.',
    heading: 'Manage enrollments',
    detail: 'Enrollment records connect a student to one course and preserve status history.',
    steps: ['Select a course to review its enrolled students.', 'Check active or dropped enrollment status.', 'Resolve course access issues with the appropriate account or course record.'],
    links: ['/admin/courses', '/admin/students'],
  },
  'admin/assessments': {
    description: 'Oversee course assignments, submissions, and grading activity.',
    heading: 'Oversee assignments and grades',
    detail: 'Assessment records remain linked to their course and instructor.',
    steps: ['Select the relevant course assessment.', 'Review submission and grading status.', 'Follow up with the assigned instructor when required.'],
    links: ['/admin/courses', '/admin/quizzes'],
  },
  'admin/quizzes': {
    description: 'Review course quizzes and exams managed by instructors.',
    heading: 'Oversee quizzes and exams',
    detail: 'Quiz content and attempts are kept within the course that owns them.',
    steps: ['Select the course and quiz to review.', 'Check availability and attempt settings.', 'Follow up on quiz administration or results as needed.'],
    links: ['/admin/courses', '/admin/assessments'],
  },
  'admin/reports': {
    description: 'Review platform summaries for users, courses, and learning activity.',
    heading: 'Review platform reports',
    detail: 'Reports should summarize saved system records, not demonstration figures.',
    steps: ['Choose the reporting period or area.', 'Review totals for users, courses, and enrollments.', 'Use the results to guide platform administration.'],
    links: ['/admin/dashboard', '/admin/enrollments'],
  },
  'admin/settings': {
    description: 'Manage platform-wide configuration and administrative preferences.',
    heading: 'Configure the platform',
    detail: 'Only administrators should change system-wide settings.',
    steps: ['Review the setting and its effect on users.', 'Apply a change only when it is authorized.', 'Verify the affected platform workflow afterward.'],
    links: ['/admin/users', '/admin/dashboard'],
  },
}

function WorkspacePage({ role, page }) {
  const { pathname } = useLocation()
  const { role: routeRole } = useParams()
  const isDemo = pathname.startsWith('/demo/')
  const base = isDemo ? `/demo/${role}` : `/${role}`
  const currentPage = page ?? getNavigationItems(role)[1]
  const guide = workspaceGuides[currentPage.path.slice(1)] ?? {
    description: 'Your role-specific workspace in the Online Course Management System.',
    heading: currentPage.label,
    detail: 'Choose an action below to continue.',
    steps: [],
    links: [],
  }
  const Icon = currentPage.icon ?? BookOpen
  const availablePages = guide.links
    .map((path) => getNavigationItems(role).find((item) => item.path === path))
    .filter(Boolean)
  const homePath = isDemo ? `/demo/${routeRole}/dashboard` : `/${role}/dashboard`

  return (
    <div className="workspace-page">
      <div className="breadcrumb"><Link to={homePath}>Dashboard</Link><span>/</span><span>{currentPage.label}</span></div>
      <div className="workspace-hero">
        <div className="workspace-icon"><Icon size={24} /></div>
        <span className="workspace-stage">{isDemo ? 'DEMONSTRATION DATA' : 'ONLINE COURSE MANAGEMENT SYSTEM'}</span>
        <h1>{currentPage.label}</h1>
        <p>{guide.description}</p>
        <div className="workspace-role-tag">{roleNames[role]} view</div>
      </div>
      <div className="workspace-info">
        <div className="workspace-info-icon"><CircleHelp size={20} /></div>
        <div><strong>{isDemo ? 'Preview only' : 'Workspace preview'}</strong><p>{isDemo ? 'This page uses no real account or university records. Sign in with a configured Supabase project to use protected workflows.' : 'This screen is a preview. Live workflows are currently available for courses, enrollments, assignments, grading, quizzes, and account management after Supabase setup.'}</p></div>
      </div>
      <section className="panel workspace-panel">
        <div className="panel-heading"><div><h2>{guide.heading}</h2><p>{guide.detail}</p></div></div>
        {guide.steps.length > 0 && (
          <ol className="workspace-steps">
            {guide.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
        )}
        <div className="workspace-links">
          {availablePages.map(({ label, path, icon: LinkIcon }) => (
            <Link className="workspace-link" key={path} to={path.replace(`/${role}/`, `${base}/`)}>
              <span className="workspace-link-icon"><LinkIcon size={17} /></span>
              <span><strong>{label}</strong><small>Continue to {label.toLowerCase()}</small></span>
              <ArrowRight size={16} />
            </Link>
          ))}
        </div>
      </section>
      <div className="workspace-hint"><FileText size={16} /> {isDemo ? 'No real university information or records are displayed on this preview screen.' : 'Records in the database are scoped to their course and protected by role-based access rules.'}</div>
      <Link to={homePath} className="back-link"><ArrowLeft size={15} /> Back to {roleNames[role].toLowerCase()} dashboard</Link>
    </div>
  )
}

export default WorkspacePage
