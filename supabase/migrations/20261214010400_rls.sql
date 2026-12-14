-- Grants and row-level security. RLS is the source of truth for what signed-in users can read and change
-- (ADR-20261214005013). The service role bypasses RLS and is used only by server-side system code.

revoke all on public.profiles, public.categories, public.tickets, public.ticket_events from anon, authenticated;

grant select on public.profiles, public.categories, public.tickets, public.ticket_events to authenticated;
grant insert on public.tickets to authenticated;
grant update (status, category_slug) on public.tickets to authenticated;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_events enable row level security;

create policy profiles_select_authenticated on public.profiles
  for select to authenticated
  using (true);

create policy categories_select_authenticated on public.categories
  for select to authenticated
  using (true);

create policy tickets_select_own_or_admin on public.tickets
  for select to authenticated
  using ((select public.is_admin()) or owner_id = (select auth.uid()));

create policy tickets_insert_admin_manual on public.tickets
  for insert to authenticated
  with check (
    (select public.is_admin())
    and source = 'manual'
    and classification_state = 'unclassified'
    and category_slug is null
  );

create policy tickets_update_own_or_admin on public.tickets
  for update to authenticated
  using ((select public.is_admin()) or owner_id = (select auth.uid()))
  with check ((select public.is_admin()) or owner_id = (select auth.uid()));

-- Events are visible when their ticket is (the tickets policy applies inside the subquery).
create policy ticket_events_select_visible_ticket on public.ticket_events
  for select to authenticated
  using (exists (select 1 from public.tickets t where t.id = ticket_id));
