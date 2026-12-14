-- The four ticket categories. owner_id is linked by the demo-user seed (npm run seed:users).

create table public.categories (
  slug text primary key check (slug ~ '^[a-z_]+$'),
  name text not null,
  description text not null,
  sort_order smallint not null unique,
  owner_id uuid references public.profiles (id) on delete set null
);

comment on table public.categories is 'Ticket categories and the single owner each one is assigned to.';

insert into public.categories (slug, name, description, sort_order) values
  ('bookings', 'Bookings and changes',
   'Create, change, cancel or confirm a booking before the trip: dates, names, occupancy, board, special requests, vouchers, groups.',
   1),
  ('billing', 'Billing and payments',
   'Invoices, charges, refunds, statements, commissions, credit and payment method.',
   2),
  ('on_site_incidents', 'On-site incidents',
   'Failures of the service delivered by the supplier, during or after the trip: hotel without the booking, overbooking, wrong room, missing transfer, complaints about the stay.',
   3),
  ('tech_support', 'Access and tech support',
   'Problems with the platform: portal access, users and permissions, portal or API errors, credentials and integrations.',
   4)
on conflict (slug) do update
  set name = excluded.name,
      description = excluded.description,
      sort_order = excluded.sort_order;
