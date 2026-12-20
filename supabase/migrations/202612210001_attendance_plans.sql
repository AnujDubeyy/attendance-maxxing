create table public.attendance_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan jsonb not null check (
    jsonb_typeof(plan) = 'object' and plan ? 'rows'
    and jsonb_typeof(plan -> 'rows') = 'array'
    and octet_length(plan::text) <= 300000
  ),
  updated_at timestamptz not null default now()
);
alter table public.attendance_plans enable row level security;
revoke all on table public.attendance_plans from public, anon, authenticated;
grant select, insert, update, delete on table public.attendance_plans to authenticated;
create policy own_attendance_plan on public.attendance_plans
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
