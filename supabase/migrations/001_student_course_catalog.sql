-- Upgrade an existing OCMS Supabase database with the student course catalog.
-- Run after the original schema has been applied.

alter table public.courses
  add column if not exists category text not null default '',
  add column if not exists max_enrollments integer
    check (max_enrollments is null or max_enrollments > 0);

-- Remove legacy student insert policies so all enrollment requests pass through
-- the validated, capacity-checked RPC. Preserve and recreate admin management.
do $$
declare
  enrollment_policy record;
begin
  for enrollment_policy in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'enrollments'
      and cmd in ('INSERT', 'ALL')
      and policyname <> 'enrollments_manage_admin'
  loop
    execute format('drop policy %I on public.enrollments', enrollment_policy.policyname);
  end loop;
end;
$$;

drop policy if exists "enrollments_manage_admin" on public.enrollments;
create policy "enrollments_manage_admin" on public.enrollments
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "enrollments_are_created_by_enrollment_rpc" on public.enrollments;
create policy "enrollments_are_created_by_enrollment_rpc" on public.enrollments
for insert to authenticated
with check (false);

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
