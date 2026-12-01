# Wolkite University Online Course Management System

React, Vite, JavaScript, and Supabase project for a university course management system.

## Run the application

```sh
npm install
npm run dev
```

Without Supabase credentials you can explore the clearly labelled sample dashboards at `/demo/student/dashboard`. These screens use demonstration figures only. Sign-in, registration, and database workflows require a Supabase project.

## Connect Supabase

1. Create a Supabase project and open **Project Settings → API**.
2. Copy `.env.example` to `.env.local`.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to your project's URL and public anon key. Never put a `service_role` key in a `VITE_` variable or browser code.
4. In the Supabase SQL Editor, run [`supabase/schema.sql`](./supabase/schema.sql).
5. In **Authentication → URL Configuration**, add your local app URL (for example `http://localhost:5173`) to the allowed redirect URLs.
6. Restart `npm run dev`. New registrations create student accounts only; an administrator must assign instructor and administrator roles.
7. Create the first account using the registration screen, then use its Auth user UUID in the bootstrap `UPDATE` comment at the end of the SQL file to make that account an administrator. Run that one statement in the SQL Editor.

The schema creates the application tables, course-scoped Row Level Security policies, private Storage buckets, and server-side quiz scoring. Enrollments are unique per student and course. Course records, lessons, assignments, quizzes, submissions, and grades are linked to a course so one class cannot access another class's private records.

## Course learning workflow

- **Instructor:** create/publish courses, add ordered lessons, and upload books, notes, slides, or other course files from **Lessons & materials**. Administrators can review and manage these resources across classes. Files live in private Supabase Storage; only course members, the instructor, and administrators can access them.
- **Student:** browse and enroll in published courses, open each active class from **My courses**, read its lessons, download its materials, mark lessons complete, and see assignments for that class. Assignment work can be submitted or replaced before grading, subject to the deadline and instructor's late-work setting.
- **Instructor / Administrator:** create course-specific assignments, review private submissions, grade work, and provide feedback. Administrators can inspect and drop/restore enrollment records without deleting their history.
- **Deadline enforcement:** assignments can accept late submissions when configured. The database trigger rejects late work when the instructor disallows it and marks accepted late work as `late`.

For databases already set up, run migrations in order: [`001_student_course_catalog.sql`](./supabase/migrations/001_student_course_catalog.sql), then [`002_course_materials_and_assignment_deadlines.sql`](./supabase/migrations/002_course_materials_and_assignment_deadlines.sql). New databases should use the current complete [`schema.sql`](./supabase/schema.sql).

## Student Browse Courses phase

The student route `/student/courses` is a live course catalog when Supabase is configured. It searches published courses by title, code, or instructor, filters by category, and uses zero-based pagination with nine results per page. Course cards show the instructor, lesson count, description, and available seats. Enrollment states distinguish active enrollment, previous enrollment, and courses at capacity.

Enrollment is performed by the `enroll_student_in_course` PostgreSQL function. It verifies the caller is an active student, locks the course while checking publication status, duplicate enrollment, and capacity, then inserts the enrollment. `student_course_catalog` returns only public catalog fields and counts for active student accounts. These functions are defined in [`supabase/schema.sql`](./supabase/schema.sql).

Course category and optional enrollment limit can be set from instructor course management or by an administrator. The focused utility tests cover catalog URL filters, page size, enrollment display states, and database enrollment errors.

```sh
npm run test:run
```

For a new Supabase database, run the full schema file above. If you already applied an earlier version of this project's schema, do not rerun it blindly; run [`supabase/migrations/001_student_course_catalog.sql`](./supabase/migrations/001_student_course_catalog.sql) instead. Live Supabase behavior cannot be verified until project credentials are configured and the SQL has been applied.

## Role responsibilities

- **Students:** browse published courses, enroll once, and access course-specific learning and assessment records.
- **Instructors:** create and manage courses they own, prepare lessons and assessments, and review their students' work.
- **Administrators:** manage accounts and instructor roles, assign instructors to classes, manage courses, and review platform assessments.

The authentication, student course catalog/enrollment, course administration, assignment submission/grading, quiz creation/scoring, and student grade screens are wired to Supabase after setup. Lesson/material management, progress tracking, notifications, reports, and dashboard metrics are still interface previews; they do not claim to save or retrieve live data yet.

## Main project areas

- `src/components/`, `src/layouts/`: reusable dashboard shell, role navigation, and protected routes.
- `src/context/AuthProvider.jsx`, `src/hooks/useAuth.js`: Supabase session and profile state, registration, sign-in, and sign-out.
- `src/services/`: database operations kept out of page components.
- `src/pages/`: authentication, dashboards, course catalog, course and user management, assignments, quizzes, and grades.
- `src/services/courseCatalogUtils.js`: catalog query-state helpers and enrollment state/error mapping.
- `src/services/courseCatalogUtils.test.js`: focused tests for the Browse Courses phase.
- `src/services/courseContentService.js`: private course materials, lesson access, and lesson completion.
- `src/pages/CourseStudyPage.jsx`: student course materials, lesson progress, and course assignments.
- `src/pages/InstructorLessonsPage.jsx`: instructor lesson creation and private material uploads.
- `src/pages/AdminEnrollmentsPage.jsx`: administrator enrollment review and status management.
- `supabase/migrations/001_student_course_catalog.sql`: upgrades an existing database with catalog fields and validated catalog/enrollment functions.
- `supabase/migrations/002_course_materials_and_assignment_deadlines.sql`: adds server-side deadline enforcement and late-submission status.
- `supabase/schema.sql`: PostgreSQL tables, indexes, policies, storage rules, and quiz scoring function.

## Checks

```sh
npm run lint
npm run test:run
npm run build
```
