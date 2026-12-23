-- Runs after history.test.sql in the same throwaway PostgreSQL database, never in Supabase.
\ir widget.sql
\ir widget.sql
set test.uid='00000000-0000-0000-0000-000000000001';
set role authenticated;
insert into public.captain_widget(key_hash,summary) values(encode(sha256('first'),'hex'),'{"free":1}');
insert into public.captain_widget(key_hash,summary) values(encode(sha256('second'),'hex'),'{"free":2}')
 on conflict(owner_id) do update set key_hash=excluded.key_hash,summary=excluded.summary;
do $$ begin
 perform public.captain_widget_read('second');
 raise exception 'Only the gateway without a login may use the key';
exception when insufficient_privilege then null; end $$;
reset role; set role anon;
do $$ begin
 assert public.captain_widget_read('second')='{"free":2}','the key opens the summary';
 assert public.captain_widget_read('first') is null,'a replaced key is dead';
 assert public.captain_widget_read('') is null and public.captain_widget_read(null) is null,'no key';
end $$;
do $$ begin
 perform 1 from public.captain_widget;
 raise exception 'Anonymous read allowed';
exception when insufficient_privilege then null; end $$;
reset role;
-- Another account can neither see nor replace it.
set test.uid='00000000-0000-0000-0000-000000000002'; set role authenticated;
do $$ declare n int; begin
 delete from public.captain_widget; get diagnostics n=row_count;
 assert n=0,'other user deletes';
end $$;
do $$ begin
 insert into public.captain_widget(owner_id,key_hash,summary) values('00000000-0000-0000-0000-000000000001',encode(sha256('x'),'hex'),'{}');
 raise exception 'Other user inserts';
exception when insufficient_privilege then null; end $$;
set test.uid='00000000-0000-0000-0000-000000000001';
delete from public.captain_widget where owner_id is not null;
reset role; set role anon;
do $$ begin assert public.captain_widget_read('second') is null,'revoked'; end $$;
reset role;
\echo Widget access passed
