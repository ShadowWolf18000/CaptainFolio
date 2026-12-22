create table if not exists public.captain_state (
 owner_id uuid primary key references auth.users(id) on delete restrict,
 singleton boolean unique not null default true check(singleton),
 revision bigint not null default 0,
 payload jsonb,
 updated_at timestamptz not null default now(),
 check (revision >= 0),
 check (payload is null or (jsonb_typeof(payload)='object' and octet_length(payload::text)<=10000000))
);
alter table public.captain_state enable row level security;
revoke all on public.captain_state from public, anon, authenticated;
grant select on public.captain_state to authenticated;
grant update(payload,revision,updated_at) on public.captain_state to authenticated;
drop policy if exists owner_read on public.captain_state;
drop policy if exists owner_write on public.captain_state;
create policy owner_read on public.captain_state for select to authenticated
 using (owner_id=(select auth.uid()));
create policy owner_write on public.captain_state for update to authenticated
 using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
