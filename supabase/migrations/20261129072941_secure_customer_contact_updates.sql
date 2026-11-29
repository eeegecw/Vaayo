drop function if exists public.update_customer_contact(text, text);
drop function if exists private.update_customer_contact(text, text);

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()))
  with check ((select auth.uid()) = id or (select private.is_admin()));

grant update (role, full_name, phone) on public.profiles to authenticated;

create or replace function private.guard_profile_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if not (select private.is_admin()) and new.role is distinct from old.role then
    raise exception 'Only an administrator can change account roles';
  end if;
  return new;
end;
$function$;

revoke all on function private.guard_profile_update() from public, anon, authenticated;
grant execute on function private.guard_profile_update() to authenticated;

drop trigger if exists guard_vayo_profile_update on public.profiles;
create trigger guard_vayo_profile_update
  before update on public.profiles
  for each row execute procedure private.guard_profile_update();

create or replace function public.update_customer_contact(
  p_full_name text,
  p_phone text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign-in required';
  end if;
  if p_full_name is null
     or length(btrim(p_full_name)) < 2
     or length(btrim(p_full_name)) > 80 then
    raise exception 'Enter a name between 2 and 80 characters';
  end if;
  if p_phone is null or p_phone !~ $phone_regex$^\+?[0-9]{10,15}$phone_regex$ then
    raise exception 'Enter a valid phone number with 10 to 15 digits';
  end if;
  update public.profiles
  set full_name = btrim(p_full_name), phone = p_phone
  where id = (select auth.uid());
  if not found then
    raise exception 'Customer profile not found';
  end if;
end;
$function$;

revoke all on function public.update_customer_contact(text, text) from public, anon;
grant execute on function public.update_customer_contact(text, text) to authenticated;
