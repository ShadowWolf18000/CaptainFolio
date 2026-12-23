-- Additive migration: keeps previous snapshots of public.captain_state. Safe to run again.
-- The trigger works in the same transaction as the save, so a version is archived
-- exactly when it is replaced. Clients can only read their own rows.
begin;
create table if not exists public.captain_history (
 id bigint generated always as identity primary key,
 owner_id uuid not null references public.captain_state(owner_id) on delete restrict,
 revision bigint not null,
 saved_at timestamptz not null,
 bytes integer not null,
 payload jsonb not null
);
create index if not exists captain_history_owner on public.captain_history(owner_id,id desc);
alter table public.captain_history enable row level security;
revoke all on public.captain_history from public, anon, authenticated;
grant select on public.captain_history to authenticated;
drop policy if exists owner_read_history on public.captain_history;
create policy owner_read_history on public.captain_history for select to authenticated
 using (owner_id=(select auth.uid()));

-- Retention: the newest 30 versions, plus the last version of each of the past 30 days.
-- Above 100 MB in total the oldest go first, but the newest 3 always stay.
create or replace function public.captain_archive() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.captain_history(owner_id,revision,saved_at,bytes,payload)
  values(old.owner_id,old.revision,old.updated_at,octet_length(old.payload::text),old.payload);
 delete from public.captain_history h using (
  select id,saved_at,
   row_number() over(order by id desc) as position,
   row_number() over(partition by (saved_at at time zone 'Europe/Budapest')::date order by id desc) as day_position,
   sum(bytes) over(order by id desc) as total
  from public.captain_history where owner_id=old.owner_id
 ) ranked
 where h.id=ranked.id and ranked.position>3 and (
  ranked.total>100000000
  or ranked.position>30 and not (ranked.day_position=1 and ranked.saved_at>now()-interval '30 days')
 );
 return null;
end $$;
revoke all on function public.captain_archive() from public, anon, authenticated;
drop trigger if exists captain_archive on public.captain_state;
create trigger captain_archive after update on public.captain_state for each row
 when (old.payload is not null and old.payload is distinct from new.payload)
 execute function public.captain_archive();
commit;
