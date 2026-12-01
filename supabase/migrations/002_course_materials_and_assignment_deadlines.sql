-- Add instructor course materials and server-enforced assignment timing.
alter table public.assignments
  add column if not exists allow_late_submissions boolean not null default false;

alter table public.submissions
  add column if not exists status text not null default 'submitted'
    check (status in ('submitted', 'late', 'graded'));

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

drop trigger if exists submissions_validate_timing on public.submissions;
create trigger submissions_validate_timing
before insert or update on public.submissions
for each row execute function public.validate_submission_timing();
