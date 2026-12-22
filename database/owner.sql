-- Only after verifying the single owner account.
do $$
begin
 if not exists(select 1 from public.captain_state) then
  if (select count(*) from auth.users)<>1 then
   raise exception 'Create exactly one owner in a dedicated Auth project first';
  end if;
  insert into public.captain_state(owner_id) select id from auth.users;
 end if;
end $$;
