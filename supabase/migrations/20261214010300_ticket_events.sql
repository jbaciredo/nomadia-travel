-- History of status and category changes, written only by the database.

create table public.ticket_events (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  event_type public.ticket_event_type not null,
  from_value text,
  to_value text,
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.ticket_events is 'Status and category changes of each ticket: who (null = system) and when.';

create index ticket_events_ticket_id_idx on public.ticket_events (ticket_id, created_at);

-- Security definer so events are written even though users have no insert grant on ticket_events.
create function public.tickets_log_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.ticket_events (ticket_id, event_type, from_value, to_value, actor_id)
    values (new.id, 'status_changed', old.status::text, new.status::text, auth.uid());
  end if;

  if new.category_slug is distinct from old.category_slug then
    insert into public.ticket_events (ticket_id, event_type, from_value, to_value, actor_id)
    values (new.id, 'category_changed', old.category_slug, new.category_slug, auth.uid());
  end if;

  return null;
end;
$$;

revoke execute on function public.tickets_log_events() from public, anon, authenticated;

create trigger tickets_log_events
  after update on public.tickets
  for each row execute function public.tickets_log_events();
