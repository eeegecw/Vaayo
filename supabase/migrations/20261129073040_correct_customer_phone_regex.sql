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
