-- Fixes from the data-and-auth review: role-less auth users, owner invariant on direct writes, admin manual inserts
-- limited to the email fields, and no clearing of a category by signed-in users.

-- 1. A profile exists only for auth users with a role in app_metadata, which only the service role can set.
--    Self-registered users never get one (the app treats such a session as signed out). The Admin API inserts the
--    user before writing app_metadata, so the profile is also created when the role is set by a later update.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := new.raw_app_meta_data ->> 'role';
begin
  if v_role is null then
    return new;
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    v_role::public.app_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_role_set on auth.users;
create trigger on_auth_user_role_set
  after update of raw_app_meta_data on auth.users
  for each row
  when (old.raw_app_meta_data ->> 'role' is null and new.raw_app_meta_data ->> 'role' is not null)
  execute function public.handle_new_user();

-- 2. The owner follows the category even when owner_id is written directly (service role included).
drop trigger if exists tickets_assign_owner on public.tickets;
create trigger tickets_assign_owner
  before insert or update of category_slug, owner_id on public.tickets
  for each row execute function public.tickets_assign_owner();

-- 3. Admin manual inserts provide only the email fields; everything else takes its default.
revoke insert on public.tickets from authenticated;
grant insert (source, from_name, from_email, subject, body, received_at) on public.tickets to authenticated;

drop policy if exists tickets_insert_admin_manual on public.tickets;
create policy tickets_insert_admin_manual on public.tickets
  for insert to authenticated
  with check (
    (select public.is_admin())
    and source = 'manual'
    and status = 'new'
    and classification_state = 'unclassified'
    and category_slug is null
  );

-- 4. Signed-in users may change a category but never clear it.
create or replace function public.tickets_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_old jsonb := to_jsonb(old) - 'status' - 'category_slug' - 'owner_id' - 'updated_at';
  v_new jsonb := to_jsonb(new) - 'status' - 'category_slug' - 'owner_id' - 'updated_at';
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if public.is_admin() then
    if v_new is distinct from v_old then
      raise exception 'Admins can only change status and category' using errcode = '42501';
    end if;
    if new.category_slug is null and old.category_slug is not null then
      raise exception 'A category cannot be cleared' using errcode = '42501';
    end if;
  elsif v_new is distinct from v_old or new.category_slug is distinct from old.category_slug then
    raise exception 'Owners can only change the status' using errcode = '42501';
  end if;

  return new;
end;
$$;
