-- The service role (import, classification, seed and check scripts) needs table privileges explicitly:
-- this project does not grant them by default on new tables. It bypasses RLS but not missing grants.

grant select, insert, update, delete
  on public.profiles, public.categories, public.tickets, public.ticket_events
  to service_role;

grant usage, select on sequence public.ticket_events_id_seq to service_role;
