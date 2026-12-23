-- Additive migration for the phone widget. Safe to run again. The widget has no login. It reads one
-- small summary with a random key of its own. Only the hash of the key is stored, and deleting the
-- row revokes it. The snapshot in captain_state is out of its reach.
begin;
create table if not exists public.captain_widget (
 owner_id uuid primary key default auth.uid() references public.captain_state(owner_id) on delete cascade,
 key_hash text unique not null check(key_hash ~ '^[0-9a-f]{64}$'),
 summary jsonb not null check(jsonb_typeof(summary)='object' and octet_length(summary::text)<=1000),
 updated_at timestamptz not null default now()
);
alter table public.captain_widget enable row level security;
revoke all on public.captain_widget from public, anon, authenticated;
grant select, insert, update, delete on public.captain_widget to authenticated;
drop policy if exists owner_widget on public.captain_widget;
create policy owner_widget on public.captain_widget for all to authenticated
 using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

-- Returns the summary only to someone who knows the key (32 random bytes, so it cannot be guessed).
create or replace function public.captain_widget_read(key text) returns jsonb
language sql stable security definer set search_path='' as $$
 select w.summary from public.captain_widget w
 where w.key_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(key,'UTF8')),'hex')
$$;
revoke all on function public.captain_widget_read(text) from public, anon, authenticated;
grant execute on function public.captain_widget_read(text) to anon;
commit;
