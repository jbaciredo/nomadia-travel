-- Enums, application profiles, admin check and profile creation for new auth users.

create type public.app_role as enum ('admin', 'owner');
create type public.ticket_status as enum ('new', 'in_progress', 'waiting_customer', 'resolved');
create type public.ticket_source as enum ('email', 'manual');
create type public.classification_state as enum ('unclassified', 'classified');
create type public.ticket_event_type as enum ('status_changed', 'category_changed');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role public.app_role not null default 'owner',
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Application users: one row per auth user, with display name and role.';

-- True when the calling user is an admin. Security definer so policies can use it without recursing into RLS.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Creates the profile of a new auth user. The role comes from app_metadata, which only the service role can set.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    coalesce((new.raw_app_meta_data ->> 'role')::public.app_role, 'owner')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
