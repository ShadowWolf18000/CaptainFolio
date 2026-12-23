-- Runs in an empty throwaway PostgreSQL database, never in Supabase. Fictional data only.
-- psql -v ON_ERROR_STOP=1 -f database/history.test.sql
create role anon; create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
grant usage on schema auth to authenticated, anon;
-- Supabase grants everything on new tables by default. The migration must take that back.
alter default privileges in schema public grant all on tables to anon, authenticated;
insert into auth.users values('00000000-0000-0000-0000-000000000001');
\ir schema.sql
\ir owner.sql
update public.captain_state set payload='{"n":0}',revision=1;
\ir history.sql
\ir history.sql
set test.uid='00000000-0000-0000-0000-000000000001';
set role authenticated;
-- The owner saves as before, and each replaced version is archived once.
update public.captain_state set payload='{"n":1}',revision=2,updated_at=now();
update public.captain_state set payload='{"n":1}',revision=3,updated_at=now();
do $$ begin
 assert (select payload->>'n'='0' and revision=1 from public.captain_history),'one version with the old data';
 assert (select payload->>'n'='1' from public.captain_state),'current data';
end $$;
-- The owner cannot change or forge history.
do $$ declare statement text; begin
 foreach statement in array array[
  'insert into public.captain_history(owner_id,revision,saved_at,bytes,payload) select owner_id,9,now(),1,''{}'' from public.captain_state',
  'update public.captain_history set revision=9','delete from public.captain_history','truncate public.captain_history',
  'select public.captain_archive()'] loop
  begin
   execute statement;
   raise exception 'Allowed: %',statement;
  exception when insufficient_privilege then null;
  end;
 end loop;
end $$;
-- Someone else sees nothing.
set test.uid='00000000-0000-0000-0000-000000000002';
do $$ begin assert (select count(*)=0 from public.captain_history),'other user'; end $$;
reset role; set role anon;
do $$ begin
 perform 1 from public.captain_history;
 raise exception 'Anonymous read allowed';
exception when insufficient_privilege then null; end $$;
reset role;
-- A failed save leaves no version behind.
begin; update public.captain_state set payload='{"n":2}'; rollback;
do $$ begin assert (select count(*)=1 from public.captain_history),'rollback'; end $$;
-- Retention: 40 days with 3 saves each.
do $$ declare i int; begin
 for i in 1..120 loop
  update public.captain_state set payload=jsonb_build_object('n',i+100),revision=revision+1,
   updated_at=date_trunc('day',now())+interval '10 hours'-make_interval(days=>40-(i-1)/3)+make_interval(mins=>i%3);
 end loop;
end $$;
do $$ begin
 assert (select count(*) from public.captain_history) between 45 and 52,'bounded count '||(select count(*) from public.captain_history);
 assert (select max((payload->>'n')::int)=219 from public.captain_history),'newest kept';
 assert (select min(saved_at)>now()-interval '31 days' from public.captain_history),'old days removed';
 assert (select count(distinct saved_at::date)>=29 from public.captain_history),'one per day kept';
end $$;
-- Storage limit: 9 MB snapshots.
do $$ declare i int; begin
 for i in 1..16 loop
  update public.captain_state set payload=jsonb_build_object('n',i,'x',repeat('a',9000000)),revision=revision+1,updated_at=now();
 end loop;
end $$;
do $$ begin
 assert (select sum(bytes)<=100000000 and count(*)=11 from public.captain_history),'storage limit';
end $$;
\echo Version history passed
