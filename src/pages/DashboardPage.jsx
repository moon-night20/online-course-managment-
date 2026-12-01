import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileCheck2,
  GraduationCap,
  Users,
} from 'lucide-react'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import StatCard from '../components/StatCard'

function Link({ to, ...props }) {
  const { pathname } = useLocation()
  const destination = pathname.startsWith('/demo/')
    ? to.replace(/^\/(student|instructor|admin)\//, '/demo/$1/')
    : to
  return <RouterLink to={destination} {...props} />
}

const demoLabel = <span className="demo-badge">DEMONSTRATION DATA</span>

const studentCourses = [
  { initials: 'SE', name: 'Introduction to Software Engineering', instructor: 'Dr. A. Mulugeta', progress: 72, color: 'indigo', next: 'Requirements Analysis' },
  { initials: 'DB', name: 'Database Systems', instructor: 'Ms. H. Tesfaye', progress: 48, color: 'teal', next: 'Relational Model' },
  { initials: 'WD', name: 'Web Application Development', instructor: 'Mr. B. Kebede', progress: 86, color: 'amber', next: 'API Fundamentals' },
]

const upcoming = [
  { subject: 'Software Requirements Document', course: 'Introduction to Software Engineering', due: 'Today, 11:59 PM', urgency: 'urgent', icon: FileCheck2 },
  { subject: 'Database Normalization Exercise', course: 'Database Systems', due: 'Tomorrow, 5:00 PM', urgency: '', icon: BookOpen },
  { subject: 'Responsive UI Prototype', course: 'Web Application Development', due: 'Nov 18, 2026', urgency: '', icon: FileCheck2 },
]

function PageHeading({ eyebrow, title, description, children }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  )
}

function StudentDashboard() {
  return (
    <>
      <PageHeading
        eyebrow="SUNDAY, NOVEMBER 15"
        title={<>Good morning, Student <span className="greeting-wave">✦</span></>}
        description="A little progress each day adds up to big results. Here's your learning overview."
      >
        {demoLabel}
      </PageHeading>

      <section className="stats-grid" aria-label="Learning summary">
        <StatCard label="Enrolled courses" value="04" note="Across 2 departments" icon={BookOpen} tone="blue" trend="+1 this term" />
        <StatCard label="Learning progress" value="68%" note="Average completion" icon={GraduationCap} tone="violet" trend="+12%" />
        <StatCard label="Pending assignments" value="03" note="One due today" icon={FileCheck2} tone="orange" />
        <StatCard label="Average grade" value="87.5" note="Across 6 assessments" icon={CheckCircle2} tone="green" trend="↑ 4.2%" />
      </section>

      <section className="dashboard-grid">
        <div className="panel courses-panel">
          <div className="panel-heading">
            <div><h2>Continue learning</h2><p>Pick up where you left off</p></div>
            <Link className="text-link" to="/student/my-courses">View all <ArrowRight size={15} /></Link>
          </div>
          <div className="course-list">
            {studentCourses.map((course) => (
              <article className="course-row" key={course.initials}>
                <div className={`course-monogram monogram-${course.color}`}>{course.initials}</div>
                <div className="course-main">
                  <div className="course-title-line"><h3>{course.name}</h3><span>{course.progress}%</span></div>
                  <p>{course.instructor} <span className="muted-separator">·</span> Next: {course.next}</p>
                  <div className="progress-track"><span className={`progress-fill fill-${course.color}`} style={{ width: `${course.progress}%` }} /></div>
                </div>
                <Link className="course-open" to="/student/my-courses" aria-label={`Open ${course.name}`}><ArrowUpRight size={17} /></Link>
              </article>
            ))}
          </div>
        </div>

        <div className="panel week-panel">
          <div className="panel-heading">
            <div><h2>This week</h2><p>Your learning activity</p></div>
            <span className="panel-menu" aria-hidden="true">•••</span>
          </div>
          <div className="week-total"><strong>12.5</strong><span>hours studied</span><span className="week-trend">↗ 18%</span></div>
          <div className="activity-chart" aria-label="Study hours chart from Monday through Sunday">
            {[42, 66, 50, 84, 58, 72, 34].map((height, index) => (
              <div className="chart-column" key={index}>
                <span className={`chart-bar ${index === 3 ? 'chart-bar-highlight' : ''}`} style={{ height: `${height}%` }} />
                <small>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}</small>
              </div>
            ))}
          </div>
          <div className="chart-footnote"><span><i className="legend-dot" /> Study time</span><span>Goal: 15 hrs / week</span></div>
        </div>
      </section>

      <section className="dashboard-grid lower-grid">
        <div className="panel assignments-panel">
          <div className="panel-heading">
            <div><h2>Upcoming assignments</h2><p>Stay ahead of your deadlines</p></div>
            <Link className="text-link" to="/student/assignments">See all <ArrowRight size={15} /></Link>
          </div>
          <div className="assignment-list">
            {upcoming.map(({ subject, course, due, urgency, icon: Icon }) => (
              <Link className="assignment-row" to="/student/assignments" key={subject}>
                <span className={`assignment-icon ${urgency ? 'assignment-icon-urgent' : ''}`}><Icon size={17} /></span>
                <span className="assignment-info"><strong>{subject}</strong><small>{course}</small></span>
                <span className={`due-date ${urgency ? 'due-urgent' : ''}`}><Clock3 size={13} />{due}</span>
              </Link>
            ))}
          </div>
        </div>
        <div className="panel results-panel">
          <div className="panel-heading">
            <div><h2>Recent quiz results</h2><p>Keep up the great work</p></div>
            <Link className="text-link" to="/student/grades">All grades <ArrowRight size={15} /></Link>
          </div>
          <div className="result-row">
            <span className="result-mark result-mark-green">A</span>
            <span className="result-info"><strong>Software Design Principles</strong><small>Quiz 03 · Nov 12</small></span>
            <strong className="result-score">92<span>/100</span></strong>
          </div>
          <div className="result-row">
            <span className="result-mark result-mark-blue">B+</span>
            <span className="result-info"><strong>SQL Fundamentals</strong><small>Quiz 02 · Nov 10</small></span>
            <strong className="result-score">88<span>/100</span></strong>
          </div>
          <div className="result-row">
            <span className="result-mark result-mark-violet">A-</span>
            <span className="result-info"><strong>HTML &amp; CSS Essentials</strong><small>Quiz 01 · Nov 06</small></span>
            <strong className="result-score">90<span>/100</span></strong>
          </div>
        </div>
      </section>
    </>
  )
}

function InstructorDashboard() {
  return (
    <>
      <PageHeading eyebrow="INSTRUCTOR OVERVIEW" title="Welcome back, Instructor" description="Here’s what’s happening across your courses this week.">
        {demoLabel}
      </PageHeading>
      <section className="stats-grid">
        <StatCard label="Your courses" value="06" note="4 published · 2 drafts" icon={BookOpen} tone="blue" />
        <StatCard label="Enrolled students" value="284" note="Across all your courses" icon={Users} tone="violet" trend="+18 this month" />
        <StatCard label="Pending submissions" value="17" note="Needs your attention" icon={FileCheck2} tone="orange" />
        <StatCard label="Upcoming sessions" value="03" note="Next one: Tuesday" icon={CalendarDays} tone="green" />
      </section>
      <section className="dashboard-grid">
        <div className="panel courses-panel">
          <div className="panel-heading"><div><h2>Your courses</h2><p>Course activity at a glance</p></div><Link className="text-link" to="/instructor/courses">Manage courses <ArrowRight size={15} /></Link></div>
          <div className="instructor-course-list">
            {[['SE', 'Software Engineering Fundamentals', '92 students', 'indigo'], ['WD', 'Full-stack Web Development', '78 students', 'teal'], ['PM', 'Software Project Management', '64 students', 'amber']].map(([initials, name, students, color]) => (
              <Link className="instructor-course-row" to="/instructor/courses" key={initials}>
                <span className={`course-monogram monogram-${color}`}>{initials}</span>
                <span className="instructor-course-info"><strong>{name}</strong><small>{students} enrolled</small></span>
                <span className="published-pill"><i /> Published</span>
                <ArrowUpRight size={16} className="row-arrow" />
              </Link>
            ))}
          </div>
        </div>
        <div className="panel activity-panel">
          <div className="panel-heading"><div><h2>Recent activity</h2><p>Latest course updates</p></div></div>
          <div className="timeline">
            <div className="timeline-item"><span className="timeline-icon timeline-blue"><FileCheck2 size={15} /></span><div><strong>New submission received</strong><p>Requirements Analysis · Student A.</p><small>12 minutes ago</small></div></div>
            <div className="timeline-item"><span className="timeline-icon timeline-green"><Users size={15} /></span><div><strong>8 students enrolled</strong><p>Full-stack Web Development</p><small>2 hours ago</small></div></div>
            <div className="timeline-item"><span className="timeline-icon timeline-violet"><BookOpen size={15} /></span><div><strong>Lesson completed</strong><p>Design Patterns · 14 students</p><small>Yesterday</small></div></div>
          </div>
        </div>
      </section>
      <section className="panel wide-panel">
        <div className="panel-heading"><div><h2>Submissions to review</h2><p>Recent student work waiting for feedback</p></div><Link className="text-link" to="/instructor/submissions">View submissions <ArrowRight size={15} /></Link></div>
        <div className="simple-table"><div className="table-head"><span>STUDENT</span><span>ASSIGNMENT</span><span>COURSE</span><span>SUBMITTED</span><span>STATUS</span></div>
          <div className="table-row"><span className="table-person"><i className="mini-avatar">MK</i> M. Kebede</span><span>Use Case Analysis</span><span>Software Engineering</span><span>Today, 9:42 AM</span><span className="status-pending">Needs review</span></div>
          <div className="table-row"><span className="table-person"><i className="mini-avatar mini-avatar-purple">HT</i> H. Tadesse</span><span>REST API Project</span><span>Full-stack Web Dev</span><span>Yesterday</span><span className="status-pending">Needs review</span></div>
        </div>
      </section>
    </>
  )
}

function AdminDashboard() {
  return (
    <>
      <PageHeading eyebrow="PLATFORM OVERVIEW" title="Administrator dashboard" description="A snapshot of activity across the learning platform.">
        {demoLabel}
      </PageHeading>
      <section className="stats-grid">
        <StatCard label="Total users" value="1,248" note="All registered accounts" icon={Users} tone="blue" trend="+6.8%" />
        <StatCard label="Students" value="1,086" note="Active student accounts" icon={GraduationCap} tone="violet" />
        <StatCard label="Instructors" value="58" note="Across all departments" icon={Users} tone="green" />
        <StatCard label="Published courses" value="104" note="12 pending review" icon={BookOpen} tone="orange" />
      </section>
      <section className="dashboard-grid">
        <div className="panel courses-panel">
          <div className="panel-heading"><div><h2>Platform activity</h2><p>Enrollment activity over the last 7 months</p></div><span className="filter-button">This year <CalendarDays size={14} /></span></div>
          <div className="admin-chart">
            {[38, 48, 42, 61, 58, 75, 88].map((height, index) => (
              <div className="admin-chart-column" key={index}><span className="admin-bar" style={{ height: `${height}%` }} /><small>{['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'][index]}</small></div>
            ))}
          </div>
        </div>
        <div className="panel activity-panel">
          <div className="panel-heading"><div><h2>Needs attention</h2><p>Items requiring administrator review</p></div></div>
          <Link className="attention-row" to="/admin/courses"><span className="attention-count">12</span><span><strong>Courses pending review</strong><small>Awaiting publication approval</small></span><ArrowRight size={16} /></Link>
          <Link className="attention-row" to="/admin/users"><span className="attention-count attention-blue">4</span><span><strong>Instructor applications</strong><small>New accounts to verify</small></span><ArrowRight size={16} /></Link>
          <Link className="attention-row" to="/admin/enrollments"><span className="attention-count attention-green">8</span><span><strong>Enrollment requests</strong><small>Submitted this week</small></span><ArrowRight size={16} /></Link>
        </div>
      </section>
      <section className="dashboard-grid lower-grid">
        <div className="panel results-panel">
          <div className="panel-heading"><div><h2>Recent registrations</h2><p>New accounts on the platform</p></div><Link className="text-link" to="/admin/users">All users <ArrowRight size={15} /></Link></div>
          {[['AF', 'A. Fikru', 'Student', 'Today'], ['GM', 'G. Meseret', 'Instructor', 'Yesterday'], ['BK', 'B. Kassa', 'Student', 'Nov 12']].map(([initials, name, type, date]) => (
            <div className="result-row" key={initials}><span className="result-mark result-mark-blue">{initials}</span><span className="result-info"><strong>{name}</strong><small>{type}</small></span><span className="registration-date">{date}</span></div>
          ))}
        </div>
        <div className="panel enrollment-panel">
          <div className="panel-heading"><div><h2>Enrollment snapshot</h2><p>Current active enrollments</p></div></div>
          <div className="enrollment-number"><Users size={21} /><strong>3,462</strong><span>total enrollments</span></div>
          <div className="enrollment-foot"><span><i className="legend-dot" /> Active courses</span><strong>+9.4% this term</strong></div>
        </div>
      </section>
    </>
  )
}

function DashboardPage({ role }) {
  return (
    <div className="dashboard-page">
      {role === 'student' && <StudentDashboard />}
      {role === 'instructor' && <InstructorDashboard />}
      {role === 'admin' && <AdminDashboard />}
      <div className="dashboard-note"><span>ⓘ</span> This dashboard uses sample figures for demonstration. Live platform data will be connected in later stages.</div>
    </div>
  )
}

export default DashboardPage
