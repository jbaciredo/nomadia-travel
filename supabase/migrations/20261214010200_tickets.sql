-- Tickets: the original email, its classification and its workflow status.
-- owner_id is derived from the category by trigger; user updates are limited by tickets_guard_update.

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  external_id text unique,
  source public.ticket_source not null,
  from_name text not null,
  from_email text not null,
  subject text not null,
  body text not null,
  received_at timestamptz not null,
  category_slug text references public.categories (slug),
  owner_id uuid references public.profiles (id) on delete set null,
  status public.ticket_status not null default 'new',
  model_category_slug text references public.categories (slug),
  model_confidence numeric(4, 3) check (model_confidence between 0 and 1),
  model_reason text,
  classification_state public.classification_state not null default 'unclassified',
  classification_error text,
  classified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tickets_classified_has_model check (
    classification_state = 'unclassified'
    or (model_category_slug is not null and model_confidence is not null and model_reason is not null)
  )
);

comment on table public.tickets is 'Support tickets: original email, classification result, assigned owner and status.';
comment on column public.tickets.owner_id is 'Derived from categories.owner_id by tickets_assign_owner; never written by application code.';
comment on column public.tickets.model_category_slug is 'Category proposed by the model; kept when the admin corrects category_slug.';

create index tickets_owner_id_idx on public.tickets (owner_id);
create index tickets_status_idx on public.tickets (status);
create index tickets_category_slug_idx on public.tickets (category_slug);

-- The owner always follows the category. Security definer so it can read categories whoever the caller is.
create function public.tickets_assign_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.category_slug is null then
    new.owner_id := null;
  else
    new.owner_id := (select c.owner_id from public.categories c where c.slug = new.category_slug);
  end if;
  return new;
end;
$$;

create trigger tickets_assign_owner
  before insert or update of category_slug on public.tickets
  for each row execute function public.tickets_assign_owner();

-- Signed-in users may only change status (owners) or status and category (admin).
-- The service role and database owner (import, classification, scripts) are not restricted.
create function public.tickets_guard_update()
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
  elsif v_new is distinct from v_old or new.category_slug is distinct from old.category_slug then
    raise exception 'Owners can only change the status' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger tickets_guard_update
  before update on public.tickets
  for each row execute function public.tickets_guard_update();

create function public.tickets_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger tickets_touch_updated_at
  before update on public.tickets
  for each row execute function public.tickets_touch_updated_at();

revoke execute on function public.tickets_assign_owner() from public, anon, authenticated;
