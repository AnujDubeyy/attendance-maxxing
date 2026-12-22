-- Shared class groups for dated schedule updates (additions, cancellations, reschedules).
-- Student attendance history and leave choices remain private in public.attendance_plans.

create table public.class_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  join_code text not null unique check (char_length(trim(join_code)) between 4 and 32),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.class_group_members (
  group_id uuid not null references public.class_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.class_group_updates (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.class_groups(id) on delete cascade,
  kind text not null check (kind in ('add', 'cancel', 'reschedule')),
  date date not null,
  target_date date,
  batch text check (batch is null or char_length(trim(batch)) between 1 and 40),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  retracted_at timestamptz,
  retracted_by uuid references auth.users(id) on delete set null
);

create index class_group_updates_group_date_idx
  on public.class_group_updates (group_id, date)
  where retracted_at is null;

alter table public.class_groups enable row level security;
alter table public.class_group_members enable row level security;
alter table public.class_group_updates enable row level security;

revoke all on table public.class_groups from public, anon, authenticated;
revoke all on table public.class_group_members from public, anon, authenticated;
revoke all on table public.class_group_updates from public, anon, authenticated;

grant select, insert, update, delete on table public.class_groups to authenticated;
grant select, insert, delete on table public.class_group_members to authenticated;
grant select, insert, update on table public.class_group_updates to authenticated;

-- Anyone authenticated can look up a group by join_code to join, or see groups they belong to.
create policy class_groups_select on public.class_groups
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.class_group_members m
      where m.group_id = id and m.user_id = (select auth.uid())
    )
  );

create policy class_groups_insert on public.class_groups
  for insert to authenticated
  with check (created_by = (select auth.uid()));

create policy class_groups_update on public.class_groups
  for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

create policy class_groups_delete on public.class_groups
  for delete to authenticated
  using (created_by = (select auth.uid()));

-- Members can see their own memberships (and fellow members in their groups), join, or leave.
create policy class_group_members_select on public.class_group_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.class_group_members m
      where m.group_id = group_id and m.user_id = (select auth.uid())
    )
  );

create policy class_group_members_insert on public.class_group_members
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy class_group_members_delete on public.class_group_members
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Any member of the group can view, post, and retract/correct updates for that group.
create policy class_group_updates_select on public.class_group_updates
  for select to authenticated
  using (
    exists (
      select 1 from public.class_group_members m
      where m.group_id = group_id and m.user_id = (select auth.uid())
    )
  );

create policy class_group_updates_insert on public.class_group_updates
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.class_group_members m
      where m.group_id = group_id and m.user_id = (select auth.uid())
    )
  );

create policy class_group_updates_update on public.class_group_updates
  for update to authenticated
  using (
    exists (
      select 1 from public.class_group_members m
      where m.group_id = group_id and m.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.class_group_members m
      where m.group_id = group_id and m.user_id = (select auth.uid())
    )
  );
