-- Online Course Management System schema.
-- Run in the Supabase SQL Editor. Never put a service-role key in the browser app.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 100),
  role text not null default 'student' check (role in ('student', 'instructor', 'admin')),
  account_status text not null default 'active' check (account_status in ('active', 'inactive')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid references public.profiles (id) on delete set null,
  title text not null check (length(trim(title)) between 2 and 160),
  course_code text not null unique check (length(trim(course_code)) between 2 and 30),
  description text not null default '',
  category text not null default '',
  department text not null default '',
  max_enrollments integer check (max_enrollments is null or max_enrollments > 0),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'dropped')),
  enrolled_at timestamptz not null default now(),
  unique (student_id, course_id)
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 160),
  description text not null default '',
  material_url text,
  position integer not null default 1 check (position > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, position)
);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 160),
  instructions text not null default '',
  due_at timestamptz,
  max_score numeric(7, 2) not null default 100 check (max_score > 0),
  allow_late_submissions boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  file_path text not null,
  submitted_at timestamptz not null default now(),
  status text not null default 'submitted' check (status in ('submitted', 'late', 'graded')),
  score numeric(7, 2),
  feedback text,
  graded_by uuid references public.profiles (id) on delete set null,
  graded_at timestamptz,
  unique (assignment_id, student_id),
  check (score is null or score >= 0),
  check ((score is null and graded_at is null) or (score is not null and graded_at is not null))
);

create or replace function public.validate_submission_grade()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  course_id_for_assignment uuid;
  assignment_max_score numeric(7, 2);
begin
  if new.score is null then
    new.graded_by := null;
    new.graded_at := null;
    return new;
  end if;

  select a.course_id, a.max_score
  into course_id_for_assignment, assignment_max_score
  from public.assignments a
  where a.id = new.assignment_id;

  if new.score > assignment_max_score then
    raise exception 'Grade cannot exceed the assignment maximum score';
  end if;
  if not (public.is_admin() or public.teaches_course(course_id_for_assignment)) then
    raise exception 'Only the course instructor or an administrator can grade submissions';
  end if;

  new.graded_by := auth.uid();
  new.graded_at := coalesce(new.graded_at, now());
  return new;
end;
$$;

create trigger submissions_validate_grade
before insert or update on public.submissions
for each row execute function public.validate_submission_grade();

create or replace function public.validate_submission_timing()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  assignment_deadline timestamptz;
  accepts_late boolean;
begin
  select a.due_at, a.allow_late_submissions
  into assignment_deadline, accepts_late
  from public.assignments a
  where a.id = new.assignment_id;

  if new.score is not null then
    new.status := 'graded';
  elsif assignment_deadline is not null and new.submitted_at > assignment_deadline then
    if not accepts_late then
      raise exception 'The assignment deadline has passed and late submissions are not accepted';
    end if;
    new.status := 'late';
  else
    new.status := 'submitted';
  end if;
  return new;
end;
$$;

create trigger submissions_validate_timing
before insert or update on public.submissions
for each row execute function public.validate_submission_timing();

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 160),
  instructions text not null default '',
  available_from timestamptz,
  available_until timestamptz,
  max_attempts integer not null default 1 check (max_attempts > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (available_until is null or available_from is null or available_until > available_from)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  prompt text not null check (length(trim(prompt)) > 0),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) >= 2),
  points numeric(7, 2) not null default 1 check (points > 0),
  position integer not null default 1 check (position > 0),
  created_at timestamptz not null default now(),
  unique (quiz_id, position)
);

-- Keeping answer keys separate prevents enrolled students from reading correct answers.
create table public.question_answer_keys (
  question_id uuid primary key references public.questions (id) on delete cascade,
  correct_option_index integer not null check (correct_option_index >= 0)
);

create or replace function public.validate_question_answer_key()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  option_count integer;
begin
  select jsonb_array_length(q.options) into option_count
  from public.questions q
  where q.id = new.question_id;
  if option_count is null or new.correct_option_index >= option_count then
    raise exception 'Correct answer must match an available question option';
  end if;
  return new;
end;
$$;

create trigger question_answer_keys_validate
before insert or update on public.question_answer_keys
for each row execute function public.validate_question_answer_key();

create or replace function public.validate_updated_question_options()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if exists (
    select 1 from public.question_answer_keys answer
    where answer.question_id = new.id
      and answer.correct_option_index >= jsonb_array_length(new.options)
  ) then
    raise exception 'Question options cannot remove the correct answer';
  end if;
  return new;
end;
$$;

create trigger questions_validate_answer_key
before update of options on public.questions
for each row execute function public.validate_updated_question_options();

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  score numeric(7, 2) not null check (score >= 0),
  max_score numeric(7, 2) not null check (max_score > 0),
  submitted_at timestamptz not null default now(),
  attempt_number integer not null check (attempt_number > 0),
  unique (quiz_id, student_id, attempt_number)
);

create table public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique (lesson_id, student_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index courses_instructor_id_idx on public.courses (instructor_id);
create index enrollments_course_id_idx on public.enrollments (course_id);
create index lessons_course_id_idx on public.lessons (course_id);
create index assignments_course_id_idx on public.assignments (course_id);
create index submissions_student_id_idx on public.submissions (student_id);
create index quizzes_course_id_idx on public.quizzes (course_id);
create index quiz_attempts_student_id_idx on public.quiz_attempts (student_id);
create index notifications_profile_created_idx on public.notifications (profile_id, created_at desc);

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.account_status = 'active'
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.account_status = 'active'
  );
$$;

create or replace function public.teaches_course(target_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.courses c
    where c.id = target_course_id and c.instructor_id = auth.uid()
  );
$$;

create or replace function public.is_enrolled(target_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.enrollments e
    where e.course_id = target_course_id
      and e.student_id = auth.uid()
      and e.status = 'active'
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger courses_updated_at before update on public.courses
for each row execute function public.set_updated_at();
create trigger lessons_updated_at before update on public.lessons
for each row execute function public.set_updated_at();
create trigger assignments_updated_at before update on public.assignments
for each row execute function public.set_updated_at();
create trigger quizzes_updated_at before update on public.quizzes
for each row execute function public.set_updated_at();

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'New student')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create or replace function public.prevent_self_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() = old.id
     and not public.is_admin()
     and (new.role is distinct from old.role
          or new.account_status is distinct from old.account_status) then
    raise exception 'Only an administrator can change account role or status';
  end if;
  return new;
end;
$$;

create trigger protect_profile_role
before update on public.profiles
for each row execute function public.prevent_self_role_escalation();

create policy "profiles_read_instructor_names" on public.profiles
for select to authenticated
using (
  public.is_active_user()
  and role = 'instructor'
  and account_status = 'active'
);
create policy "profiles_read_students_in_taught_courses" on public.profiles
for select to authenticated
using (
  public.is_active_user()
  and role = 'student'
  and exists (
    select 1
    from public.enrollments e
    join public.courses c on c.id = e.course_id
    where e.student_id = profiles.id
      and e.status = 'active'
      and c.instructor_id = auth.uid()
  )
);

create or replace function public.validate_course_instructor()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.instructor_id is not null and not exists (
    select 1 from public.profiles p
    where p.id = new.instructor_id
      and p.role = 'instructor'
      and p.account_status = 'active'
  ) then
    raise exception 'A course can only be assigned to an active instructor';
  end if;
  return new;
end;
$$;

create trigger courses_validate_instructor
before insert or update of instructor_id on public.courses
for each row execute function public.validate_course_instructor();

-- Admins use this function to assign instructors/admins or deactivate accounts.
create or replace function public.admin_set_user_access(
  target_user_id uuid,
  new_role text,
  new_status text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator permission required';
  end if;
  if new_role is null or new_role not in ('student', 'instructor', 'admin') then
    raise exception 'Invalid account role';
  end if;
  if new_status is null or new_status not in ('active', 'inactive') then
    raise exception 'Invalid account status';
  end if;
  update public.profiles
  set role = new_role, account_status = new_status
  where id = target_user_id;
  if not found then
    raise exception 'Profile not found';
  end if;
end;
$$;

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.lessons enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.quizzes enable row level security;
alter table public.questions enable row level security;
alter table public.question_answer_keys enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.notifications enable row level security;

create policy "profiles_read_self_or_admin" on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_admin());
create policy "profiles_update_self_or_admin" on public.profiles
for update to authenticated
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

create policy "courses_read_available" on public.courses
for select to authenticated
using (
  public.is_active_user()
  and (
    status = 'published'
    or instructor_id = auth.uid()
    or public.is_enrolled(id)
    or public.is_admin()
  )
);
create policy "courses_create_as_instructor" on public.courses
for insert to authenticated
with check (
  public.is_active_user()
  and (
    (instructor_id = auth.uid() and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'instructor'
    ))
    or public.is_admin()
  )
);
create policy "courses_update_owner_or_admin" on public.courses
for update to authenticated
using (public.is_active_user() and (instructor_id = auth.uid() or public.is_admin()))
with check (public.is_active_user() and (instructor_id = auth.uid() or public.is_admin()));
create policy "courses_delete_admin" on public.courses
for delete to authenticated
using (public.is_admin());

create policy "enrollments_read_related" on public.enrollments
for select to authenticated
using (
  public.is_active_user()
  and (student_id = auth.uid() or public.teaches_course(course_id) or public.is_admin())
);
create policy "enrollments_are_created_by_enrollment_rpc" on public.enrollments
for insert to authenticated
with check (false);
create policy "enrollments_manage_admin" on public.enrollments
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create or replace function public.student_course_catalog(
  search_term text default null,
  category_filter text default null,
  result_page integer default 0,
  page_size integer default 9
)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with filtered_courses as (
    select
      c.id,
      c.title,
      c.course_code,
      c.description,
      c.category,
      c.department,
      c.instructor_id,
      p.full_name as instructor_name,
      c.max_enrollments,
      count(distinct l.id)::integer as lesson_count,
      count(distinct e.id)::integer as enrolled_count
    from public.courses c
    left join public.profiles p on p.id = c.instructor_id
    left join public.lessons l on l.course_id = c.id
    left join public.enrollments e on e.course_id = c.id and e.status = 'active'
    where c.status = 'published'
      and public.is_active_user()
      and exists (
        select 1 from public.profiles current_profile
        where current_profile.id = auth.uid()
          and current_profile.role = 'student'
          and current_profile.account_status = 'active'
      )
      and (
        nullif(trim(category_filter), '') is null
        or lower(c.category) = lower(trim(category_filter))
      )
      and (
        nullif(trim(search_term), '') is null
        or position(lower(trim(search_term)) in lower(c.title)) > 0
        or position(lower(trim(search_term)) in lower(c.course_code)) > 0
        or position(lower(trim(search_term)) in lower(coalesce(p.full_name, ''))) > 0
      )
    group by c.id, p.full_name
  ),
  selected_page as (
    select *
    from filtered_courses
    order by title, course_code
    limit greatest(least(coalesce(page_size, 9), 50), 1)
    offset greatest(coalesce(result_page, 0), 0)::bigint
      * greatest(least(coalesce(page_size, 9), 50), 1)::bigint
  ),
  available_categories as (
    select distinct c.category
    from public.courses c
    where c.status = 'published'
      and nullif(trim(c.category), '') is not null
      and public.is_active_user()
      and exists (
        select 1 from public.profiles current_profile
        where current_profile.id = auth.uid()
          and current_profile.role = 'student'
          and current_profile.account_status = 'active'
      )
  )
  select jsonb_build_object(
    'total_count', (select count(*) from filtered_courses),
    'categories', coalesce(
      (select jsonb_agg(category order by category) from available_categories),
      '[]'::jsonb
    ),
    'courses', coalesce(
      (select jsonb_agg(to_jsonb(selected_page) order by title, course_code) from selected_page),
      '[]'::jsonb
    )
  );
$$;

revoke all on function public.student_course_catalog(text, text, integer, integer) from public, anon;
grant execute on function public.student_course_catalog(text, text, integer, integer) to authenticated;

create or replace function public.enroll_student_in_course(target_course_id uuid)
returns public.enrollments
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  current_user_id uuid := auth.uid();
  target_course public.courses;
  active_enrollments integer;
  saved_enrollment public.enrollments;
begin
  if current_user_id is null or not public.is_active_user() then
    raise exception 'Sign in with an active account to enroll';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = current_user_id and p.role = 'student'
  ) then
    raise exception 'Only student accounts can enroll';
  end if;

  select * into target_course
  from public.courses c
  where c.id = target_course_id
  for update;

  if not found or target_course.status <> 'published' then
    raise exception using message = 'COURSE_NOT_PUBLISHED', errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.enrollments e
    where e.student_id = current_user_id and e.course_id = target_course_id
  ) then
    raise exception using message = 'ALREADY_ENROLLED', errcode = 'P0001';
  end if;

  select count(*) into active_enrollments
  from public.enrollments e
  where e.course_id = target_course_id and e.status = 'active';

  if target_course.max_enrollments is not null
     and active_enrollments >= target_course.max_enrollments then
    raise exception using message = 'COURSE_FULL', errcode = 'P0001';
  end if;

  insert into public.enrollments (student_id, course_id, status)
  values (current_user_id, target_course_id, 'active')
  returning * into saved_enrollment;

  return saved_enrollment;
end;
$$;

revoke all on function public.enroll_student_in_course(uuid) from public, anon;
grant execute on function public.enroll_student_in_course(uuid) to authenticated;

create policy "lessons_read_enrolled_or_teacher" on public.lessons
for select to authenticated
using (
  public.is_active_user()
  and (
    public.is_enrolled(course_id)
    or public.teaches_course(course_id)
    or public.is_admin()
  )
);
create policy "lessons_manage_course_teacher" on public.lessons
for all to authenticated
using (public.is_active_user() and (public.teaches_course(course_id) or public.is_admin()))
with check (public.is_active_user() and (public.teaches_course(course_id) or public.is_admin()));

create policy "assignments_read_course_members" on public.assignments
for select to authenticated
using (
  public.is_active_user()
  and (
    public.is_enrolled(course_id)
    or public.teaches_course(course_id)
    or public.is_admin()
  )
);
create policy "assignments_manage_course_teacher" on public.assignments
for all to authenticated
using (public.is_active_user() and (public.teaches_course(course_id) or public.is_admin()))
with check (public.is_active_user() and (public.teaches_course(course_id) or public.is_admin()));

create policy "submissions_read_related" on public.submissions
for select to authenticated
using (
  public.is_active_user()
  and (
    student_id = auth.uid()
    or exists (
      select 1 from public.assignments a
      where a.id = assignment_id
        and (public.teaches_course(a.course_id) or public.is_admin())
    )
  )
);
create policy "students_submit_own_work" on public.submissions
for insert to authenticated
with check (
  public.is_active_user()
  and student_id = auth.uid()
  and score is null
  and graded_at is null
  and exists (
    select 1 from public.assignments a
    where a.id = assignment_id and public.is_enrolled(a.course_id)
  )
);
create policy "students_replace_ungraded_submission" on public.submissions
for update to authenticated
using (
  public.is_active_user()
  and student_id = auth.uid()
  and score is null
  and graded_at is null
)
with check (
  public.is_active_user()
  and student_id = auth.uid()
  and score is null
  and graded_at is null
  and exists (
    select 1 from public.assignments a
    where a.id = assignment_id and public.is_enrolled(a.course_id)
  )
);
create policy "teachers_grade_submissions" on public.submissions
for update to authenticated
using (
  public.is_active_user()
  and exists (
    select 1 from public.assignments a
    where a.id = assignment_id
      and (public.teaches_course(a.course_id) or public.is_admin())
  )
)
with check (
  public.is_active_user()
  and exists (
    select 1 from public.assignments a
    where a.id = assignment_id
      and (public.teaches_course(a.course_id) or public.is_admin())
  )
);

create policy "quizzes_read_course_members" on public.quizzes
for select to authenticated
using (
  public.is_active_user()
  and (
    public.is_enrolled(course_id)
    or public.teaches_course(course_id)
    or public.is_admin()
  )
);
create policy "quizzes_manage_course_teacher" on public.quizzes
for all to authenticated
using (public.is_active_user() and (public.teaches_course(course_id) or public.is_admin()))
with check (public.is_active_user() and (public.teaches_course(course_id) or public.is_admin()));

create policy "questions_read_quiz_members" on public.questions
for select to authenticated
using (
  public.is_active_user()
  and exists (
    select 1 from public.quizzes q
    where q.id = quiz_id
      and (public.is_enrolled(q.course_id) or public.teaches_course(q.course_id) or public.is_admin())
  )
);
create policy "questions_manage_course_teacher" on public.questions
for all to authenticated
using (
  public.is_active_user()
  and exists (
    select 1 from public.quizzes q
    where q.id = quiz_id
      and (public.teaches_course(q.course_id) or public.is_admin())
  )
)
with check (
  public.is_active_user()
  and exists (
    select 1 from public.quizzes q
    where q.id = quiz_id
      and (public.teaches_course(q.course_id) or public.is_admin())
  )
);

create policy "answer_keys_teacher_only" on public.question_answer_keys
for all to authenticated
using (
  public.is_active_user()
  and exists (
    select 1 from public.questions qu
    join public.quizzes q on q.id = qu.quiz_id
    where qu.id = question_id
      and (public.teaches_course(q.course_id) or public.is_admin())
  )
)
with check (
  public.is_active_user()
  and exists (
    select 1 from public.questions qu
    join public.quizzes q on q.id = qu.quiz_id
    where qu.id = question_id
      and (public.teaches_course(q.course_id) or public.is_admin())
  )
);

create policy "quiz_attempts_read_related" on public.quiz_attempts
for select to authenticated
using (
  public.is_active_user()
  and (
    student_id = auth.uid()
    or exists (
      select 1 from public.quizzes q
      where q.id = quiz_id and (public.teaches_course(q.course_id) or public.is_admin())
    )
  )
);

create policy "lesson_progress_read_related" on public.lesson_progress
for select to authenticated
using (
  public.is_active_user()
  and (
    student_id = auth.uid()
    or exists (
      select 1 from public.lessons l
      where l.id = lesson_id and (public.teaches_course(l.course_id) or public.is_admin())
    )
  )
);
create policy "students_track_own_progress" on public.lesson_progress
for insert to authenticated
with check (
  public.is_active_user()
  and student_id = auth.uid()
  and exists (
    select 1 from public.lessons l
    where l.id = lesson_id and public.is_enrolled(l.course_id)
  )
);
create policy "students_update_own_progress" on public.lesson_progress
for update to authenticated
using (student_id = auth.uid() and public.is_active_user())
with check (
  student_id = auth.uid()
  and public.is_active_user()
  and exists (
    select 1 from public.lessons l
    where l.id = lesson_id and public.is_enrolled(l.course_id)
  )
);

create policy "notifications_read_own_or_admin" on public.notifications
for select to authenticated
using (public.is_active_user() and (profile_id = auth.uid() or public.is_admin()));
create policy "notifications_update_own_or_admin" on public.notifications
for update to authenticated
using (public.is_active_user() and (profile_id = auth.uid() or public.is_admin()))
with check (public.is_active_user() and (profile_id = auth.uid() or public.is_admin()));
create policy "notifications_create_admin_or_teacher" on public.notifications
for insert to authenticated
with check (
  public.is_active_user()
  and (
    public.is_admin()
    or exists (
      select 1 from public.enrollments e
      join public.courses c on c.id = e.course_id
      where e.student_id = profile_id
        and e.status = 'active'
        and c.instructor_id = auth.uid()
    )
  )
);

-- Quiz scoring happens in PostgreSQL so students cannot submit their own scores
-- or fetch correct answers from the browser.
create or replace function public.submit_quiz_attempt(
  target_quiz_id uuid,
  submitted_answers jsonb
)
returns public.quiz_attempts
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  current_user_id uuid := auth.uid();
  question_total integer;
  answer_total integer;
  next_attempt integer;
  key_total integer;
  earned numeric(7, 2);
  possible numeric(7, 2);
  saved_attempt public.quiz_attempts;
begin
  if current_user_id is null or not public.is_active_user() then
    raise exception 'Sign in with an active account to take a quiz';
  end if;
  if jsonb_typeof(submitted_answers) <> 'object' then
    raise exception 'Answers must be supplied as an object';
  end if;
  if not exists (
    select 1 from public.quizzes q
    where q.id = target_quiz_id
      and public.is_enrolled(q.course_id)
      and (q.available_from is null or q.available_from <= now())
      and (q.available_until is null or q.available_until >= now())
  ) then
    raise exception 'Quiz is not available for this account';
  end if;

  select count(*) into question_total
  from public.questions q where q.quiz_id = target_quiz_id;
  select count(*) into key_total
  from public.question_answer_keys answer
  join public.questions q on q.id = answer.question_id
  where q.quiz_id = target_quiz_id;
  if key_total <> question_total then
    raise exception 'This quiz is not ready to be scored';
  end if;
  select count(*) into answer_total
  from jsonb_object_keys(submitted_answers);
  if question_total = 0 or answer_total <> question_total then
    raise exception 'Submit one answer for every quiz question';
  end if;
  if exists (
    select 1
    from jsonb_each_text(submitted_answers) item
    left join public.questions q
      on q.id::text = item.key and q.quiz_id = target_quiz_id
    where q.id is null
       or item.value is null
       or item.value !~ '^[0-9]{1,9}$'
       or case
            when q.id is not null and item.value ~ '^[0-9]{1,9}$'
              then item.value::integer >= jsonb_array_length(q.options)
            else false
          end
  ) then
    raise exception 'An answer refers to an invalid question or option';
  end if;

  select count(*) + 1 into next_attempt
  from public.quiz_attempts a
  where a.quiz_id = target_quiz_id and a.student_id = current_user_id;
  if next_attempt > (select max_attempts from public.quizzes where id = target_quiz_id) then
    raise exception 'No quiz attempts remain';
  end if;

  select coalesce(sum(q.points) filter (
    where (submitted_answers ->> q.id::text)::integer = answer.correct_option_index
  ), 0), coalesce(sum(q.points), 0)
  into earned, possible
  from public.questions q
  join public.question_answer_keys answer on answer.question_id = q.id
  where q.quiz_id = target_quiz_id;

  insert into public.quiz_attempts (
    quiz_id, student_id, answers, score, max_score, attempt_number
  )
  values (
    target_quiz_id, current_user_id, submitted_answers, earned, possible, next_attempt
  )
  returning * into saved_attempt;
  return saved_attempt;
end;
$$;

revoke all on function public.submit_quiz_attempt(uuid, jsonb) from public, anon;
grant execute on function public.submit_quiz_attempt(uuid, jsonb) to authenticated;
revoke all on function public.admin_set_user_access(uuid, text, text) from public, anon;
grant execute on function public.admin_set_user_access(uuid, text, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-materials',
  'course-materials',
  false,
  52428800,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'video/mp4',
    'image/jpeg',
    'image/png'
  ]
),
(
  'assignment-submissions',
  'assignment-submissions',
  false,
  10485760,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'application/zip',
    'application/x-zip-compressed'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "course_members_read_materials" on storage.objects
for select to authenticated
using (
  bucket_id = 'course-materials'
  and public.is_active_user()
  and (
    public.is_admin()
    or public.teaches_course((storage.foldername(name))[1]::uuid)
    or public.is_enrolled((storage.foldername(name))[1]::uuid)
  )
);
create policy "course_teachers_upload_materials" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'course-materials'
  and public.is_active_user()
  and (storage.foldername(name))[2] = auth.uid()::text
  and (
    public.is_admin()
    or public.teaches_course((storage.foldername(name))[1]::uuid)
  )
);
create policy "course_teachers_delete_materials" on storage.objects
for delete to authenticated
using (
  bucket_id = 'course-materials'
  and public.is_active_user()
  and (
    public.is_admin()
    or public.teaches_course((storage.foldername(name))[1]::uuid)
  )
);

create policy "submission_owner_or_teacher_read_files" on storage.objects
for select to authenticated
using (
  bucket_id = 'assignment-submissions'
  and public.is_active_user()
  and (
    (storage.foldername(name))[2] = auth.uid()::text
    or public.is_admin()
    or exists (
      select 1 from public.assignments a
      where a.id = (storage.foldername(name))[1]::uuid
        and public.teaches_course(a.course_id)
    )
  )
);
create policy "students_upload_own_assignment_files" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'assignment-submissions'
  and public.is_active_user()
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1 from public.assignments a
    where a.id = (storage.foldername(name))[1]::uuid
      and public.is_enrolled(a.course_id)
  )
);
create policy "submission_owner_or_admin_delete_files" on storage.objects
for delete to authenticated
using (
  bucket_id = 'assignment-submissions'
  and public.is_active_user()
  and (
    (storage.foldername(name))[2] = auth.uid()::text
    or public.is_admin()
  )
);

-- Bootstrap the first administrator only after a trusted admin creates the
-- account in Supabase Auth. Replace the UUID in the SQL Editor:
-- update public.profiles set role = 'admin' where id = 'AUTH_USER_UUID';
