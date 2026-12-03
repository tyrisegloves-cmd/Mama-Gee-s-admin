-- ============================================================================
-- Mama Gee and Sons Eatery — Restaurant schema (REVIEW MIRROR)
--
-- ⚠️  AUTHORITATIVE SOURCE: supabase/migrations/20261101000100_initial_restaurant_schema.sql
--
-- This file is a convenience mirror of that migration for quick review in the
-- Supabase SQL Editor. It contains exactly the same statements. FUTURE
-- DATABASE CHANGES must be made as new files in supabase/migrations/ — do not
-- edit this mirror, and never run both files (re-running either after it has
-- been applied will fail on "already exists", which is the intended guard
-- against double application).
--
-- Application instructions and the admin bootstrap procedure are documented
-- in the migration file itself.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Extensions
-- ---------------------------------------------------------------------------
create extension if not exists pgcrypto; -- gen_random_uuid()

-- ---------------------------------------------------------------------------
-- 2. Private helper schema (NOT exposed by the Supabase REST API)
-- ---------------------------------------------------------------------------
create schema private;

-- ---------------------------------------------------------------------------
-- 3. Tables
-- ---------------------------------------------------------------------------

-- profiles: extension of auth.users for customers and administrators.
-- Never insert directly — a trigger on auth.users creates the row.
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text check (char_length(full_name) <= 80),
  phone       text check (char_length(phone) <= 40),
  role        text not null default 'customer'
              constraint profiles_role_allowed check (role in ('customer', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.profiles is
  'Customer/admin extension of auth.users. Rows created by trigger private.handle_new_user; role changes are server-side only.';

-- menu_items: the restaurant menu. Column names match the live frontend
-- (src/components/menu-browser.tsx reads image_url, is_featured, dietary,
-- is_available, sort_order — do not rename without a coordinated change).
create table public.menu_items (
  id          uuid primary key default gen_random_uuid(),
  name        text not null constraint menu_items_name_len check (char_length(trim(name)) between 1 and 120),
  description text not null default '' constraint menu_items_description_len check (char_length(description) <= 1000),
  price       numeric(8, 2) not null constraint menu_items_price_nonnegative check (price >= 0),
  category    text not null
              constraint menu_items_category_allowed check (category in ('Starters', 'Mains', 'Desserts', 'Drinks')),
  image_url   text constraint menu_items_image_url_len check (char_length(image_url) <= 2048),
  dietary     text[] not null default '{}', -- free-form tags; app convention: 'VG', 'GF', 'V', '0%'
  is_featured boolean not null default false,
  is_available boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.menu_items is
  'Restaurant menu. Categories mirror src/lib/data.ts. Prices are GHS.';

-- reservations: table reservation requests. Guest submissions are supported
-- (no account required — matches the live /api/reservations route). Times are
-- 12-hour strings exactly as produced by the reservation form ("5:30 PM").
create table public.reservations (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid references auth.users (id) on delete set null, -- set server-side in a later phase; not client-writable
  first_name       text not null constraint reservations_first_name_len check (char_length(first_name) between 1 and 80),
  last_name        text not null constraint reservations_last_name_len check (char_length(last_name) between 1 and 80),
  email            text not null constraint reservations_email_shape
                   check (char_length(email) between 3 and 180 and email ~ '@'),
  phone            text not null constraint reservations_phone_len check (char_length(phone) between 7 and 40),
  reservation_date date not null
                   constraint reservations_date_sane check (reservation_date between date '2020-01-01' and date '2100-12-31'),
  reservation_time text not null
                   constraint reservations_time_shape check (reservation_time ~ '^[0-9]{1,2}:[0-5][0-9] (AM|PM)$'),
  guests           integer not null constraint reservations_guests_range check (guests between 1 and 8),
  notes            text constraint reservations_notes_len check (char_length(notes) <= 1000),
  status           text not null default 'pending'
                   constraint reservations_status_allowed check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table public.reservations is
  'Reservation requests. Clients may only insert rows with status ''pending''; confirmations are staff actions.';

-- contact_messages: messages from the website contact form.
create table public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null constraint contact_messages_name_len check (char_length(name) between 1 and 120),
  email      text not null constraint contact_messages_email_shape
             check (char_length(email) between 3 and 180 and email ~ '@'),
  subject    text not null default 'General inquiry' constraint contact_messages_subject_len check (char_length(subject) between 1 and 120),
  message    text not null constraint contact_messages_message_len check (char_length(message) between 1 and 3000),
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

-- orders: customer orders. Created ONLY by a protected server-side route
-- (service-role) in a later phase — no client insert/update/delete policies.
-- user_id links the order to an account when the customer is signed in;
-- guest checkout keeps it null (anonymous visitors can never read orders).
create table public.orders (
  id               uuid primary key default gen_random_uuid(),
  order_reference  text not null
                   constraint orders_reference_unique unique
                   constraint orders_reference_format check (order_reference ~ '^MG-[0-9]{6}$'),
  user_id          uuid references auth.users (id) on delete set null,
  customer_name    text not null constraint orders_customer_name_len check (char_length(customer_name) between 1 and 120),
  customer_email   text constraint orders_customer_email_shape
                   check (customer_email is null or (char_length(customer_email) <= 180 and customer_email ~ '@')),
  customer_phone   text not null constraint orders_customer_phone_len check (char_length(customer_phone) between 7 and 40),
  order_type       text not null constraint orders_type_allowed check (order_type in ('pickup', 'delivery')),
  delivery_address text constraint orders_delivery_address_len check (char_length(delivery_address) <= 500),
  delivery_fee     numeric(8, 2) not null default 0 constraint orders_delivery_fee_nonnegative check (delivery_fee >= 0),
  subtotal         numeric(10, 2) not null constraint orders_subtotal_nonnegative check (subtotal >= 0),
  total            numeric(10, 2) not null
                   constraint orders_total_nonnegative check (total >= 0)
                   constraint orders_total_arithmetic check (total = subtotal + delivery_fee),
  payment_status   text not null default 'unpaid'
                   constraint orders_payment_status_allowed check (payment_status in ('unpaid', 'paid', 'refunded', 'failed')),
  status           text not null default 'pending'
                   constraint orders_status_allowed
                   check (status in ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled')),
  notes            text constraint orders_notes_len check (char_length(notes) <= 1000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint orders_delivery_requires_address check (order_type <> 'delivery' or delivery_address is not null)
);
comment on table public.orders is
  'Customer orders. Totals are computed server-side (never trusted from the browser). payment_status starts ''unpaid''; an existing order never implies payment succeeded.';

-- order_items: line items belonging to an order. Item name and unit price are
-- snapshotted so later menu changes never rewrite order history; the menu
-- reference is nullable (on delete set null) so menu deletion preserves history.
create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  menu_item_id  uuid references public.menu_items (id) on delete set null,
  item_name     text not null constraint order_items_name_len check (char_length(item_name) between 1 and 120),
  unit_price    numeric(8, 2) not null constraint order_items_price_nonnegative check (unit_price >= 0),
  quantity      integer not null constraint order_items_quantity_range check (quantity between 1 and 99),
  line_subtotal numeric(10, 2) not null
                constraint order_items_subtotal_nonnegative check (line_subtotal >= 0)
                constraint order_items_subtotal_arithmetic check (line_subtotal = unit_price * quantity),
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. Indexes (no redundant indexes; FK columns used for lookups are covered)
-- ---------------------------------------------------------------------------
create index idx_menu_items_available_sort on public.menu_items (is_available, sort_order);
create index idx_menu_items_category on public.menu_items (category);

create index idx_reservations_date on public.reservations (reservation_date);
create index idx_reservations_status on public.reservations (status);
create index idx_reservations_user on public.reservations (user_id);

create index idx_contact_messages_created_at on public.contact_messages (created_at desc);
create index idx_contact_messages_is_read on public.contact_messages (is_read);

create index idx_orders_user_created on public.orders (user_id, created_at desc);
create index idx_orders_status on public.orders (status);

create index idx_order_items_order on public.order_items (order_id);

-- ---------------------------------------------------------------------------
-- 5. Functions & triggers
-- ---------------------------------------------------------------------------

-- Keeps updated_at current on every UPDATE.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_menu_items_updated_at before update on public.menu_items
  for each row execute function public.set_updated_at();
create trigger trg_reservations_updated_at before update on public.reservations
  for each row execute function public.set_updated_at();
create trigger trg_orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- Admin check used by policies. SECURITY DEFINER so it can read profiles
-- without recursing into RLS; the owner (postgres) bypasses RLS on profiles.
-- The function itself answers only "is the CURRENT session an admin" and is
-- kept out of the API surface (private schema).
create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  )
$$;

revoke all on function private.is_admin() from public;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

-- Creates a profile row whenever a new auth user signs up. The role is NEVER
-- read from user-supplied metadata — every new profile is a plain 'customer'.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(new.raw_user_meta_data ->> 'full_name', 80))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- 6. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.menu_items enable row level security;
alter table public.reservations enable row level security;
alter table public.contact_messages enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- profiles ------------------------------------------------------------------
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (auth.uid() = id);

create policy "profiles_select_admin" on public.profiles
  for select to authenticated
  using (private.is_admin());

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);
-- NOTE: even this policy cannot escalate roles — column privileges below
-- restrict UPDATE to (full_name, phone) for every client role. Role changes
-- are only possible as postgres (SQL Editor/Dashboard) or service_role.

-- menu_items ----------------------------------------------------------------
create policy "menu_items_select_available" on public.menu_items
  for select to anon, authenticated
  using (is_available = true);

create policy "menu_items_select_admin" on public.menu_items
  for select to authenticated
  using (private.is_admin());

create policy "menu_items_insert_admin" on public.menu_items
  for insert to authenticated
  with check (private.is_admin());

create policy "menu_items_update_admin" on public.menu_items
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

create policy "menu_items_delete_admin" on public.menu_items
  for delete to authenticated
  using (private.is_admin());

-- reservations --------------------------------------------------------------
-- Guest checkout: anyone may REQUEST a reservation. The policy pins status to
-- 'pending'; column privileges below hide timestamps/user_id from clients so
-- they can never be spoofed. Confirmations are staff actions.
create policy "reservations_insert_public" on public.reservations
  for insert to anon, authenticated
  with check (status = 'pending');

create policy "reservations_select_own" on public.reservations
  for select to authenticated
  using (user_id = auth.uid());

create policy "reservations_select_admin" on public.reservations
  for select to authenticated
  using (private.is_admin());

create policy "reservations_update_admin" on public.reservations
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

create policy "reservations_delete_admin" on public.reservations
  for delete to authenticated
  using (private.is_admin());

-- contact_messages ----------------------------------------------------------
create policy "contact_messages_insert_public" on public.contact_messages
  for insert to anon, authenticated
  with check (true);

create policy "contact_messages_select_admin" on public.contact_messages
  for select to authenticated
  using (private.is_admin());

create policy "contact_messages_update_admin" on public.contact_messages
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());
-- No delete policy: messages are archived, not deleted. Service-role/admin
-- tooling can clean up if ever required.

-- orders --------------------------------------------------------------------
-- Customers read only their own orders; staff read and update all. Creation
-- and deletion are server-side only (service_role) — no policies exist for
-- them on purpose, so prices/totals can never be forged from the browser.
create policy "orders_select_own" on public.orders
  for select to authenticated
  using (user_id = auth.uid());

create policy "orders_select_admin" on public.orders
  for select to authenticated
  using (private.is_admin());

create policy "orders_update_admin" on public.orders
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- order_items ---------------------------------------------------------------
create policy "order_items_select_own" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1
      from public.orders o
      where o.id = order_id
        and o.user_id = auth.uid()
    )
  );

create policy "order_items_select_admin" on public.order_items
  for select to authenticated
  using (private.is_admin());

-- ---------------------------------------------------------------------------
-- 7. Privilege hardening (defense in depth on top of RLS)
-- ---------------------------------------------------------------------------

-- profiles: clients may only update their own display fields.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- reservations: clients insert only submission fields; status stays 'pending'
-- (default) and timestamps/user_id are never client-writable.
revoke insert on public.reservations from anon, authenticated;
grant insert (first_name, last_name, email, phone, reservation_date,
              reservation_time, guests, notes, status)
  on public.reservations to anon, authenticated;
revoke update, delete on public.reservations from anon;

-- contact_messages: clients insert only submission fields; is_read and
-- created_at are never client-writable. Nobody deletes via the client API.
revoke insert, delete on public.contact_messages from anon, authenticated;
grant insert (name, email, subject, message) on public.contact_messages to anon, authenticated;
revoke update on public.contact_messages from anon;

-- orders / order_items: anonymous clients get nothing at all; authenticated
-- clients get read-only access governed by the policies above. Creation,
-- mutation of line items, and deletion are service-role (server) operations.
revoke all on public.orders from anon;
revoke insert, delete on public.orders from authenticated;
-- order_items: admins still need SELECT (policy-gated); all mutations are
-- service-role (server) operations.
revoke all on public.order_items from anon, authenticated;
grant select on public.order_items to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Realtime (menu browser subscribes to postgres_changes on menu_items)
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.menu_items;

-- ---------------------------------------------------------------------------
-- 9. Phase 6A additions — staff security foundation (mirrors
--    supabase/migrations/20261102000100_staff_security_foundation.sql)
-- ---------------------------------------------------------------------------

-- Permit the 'staff' role (superset; existing rows unchanged).
alter table public.profiles drop constraint profiles_role_allowed;
alter table public.profiles
  add constraint profiles_role_allowed check (role in ('customer', 'staff', 'admin'));

-- Staff authorization helper (true for staff|admin).
create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('staff', 'admin')
  )
$$;

revoke all on function private.is_staff() from public;
grant execute on function private.is_staff() to authenticated;

-- Append-only audit log (private schema; admins read; only SECURITY DEFINER
-- functions write — clients cannot fabricate or rewrite audit records).
create table private.audit_log (
  id            uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users (id) on delete set null,
  action        text not null constraint audit_log_action_len check (char_length(action) between 1 and 80),
  entity_type   text not null constraint audit_log_entity_type_len check (char_length(entity_type) between 1 and 40),
  entity_id     uuid,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

create index idx_audit_log_created_at on private.audit_log (created_at desc);
create index idx_audit_log_entity on private.audit_log (entity_type, entity_id);
create index idx_audit_log_actor on private.audit_log (actor_user_id);

alter table private.audit_log enable row level security;

create policy "audit_log_select_admin" on private.audit_log
  for select to authenticated
  using (private.is_admin());

create function private.log_audit(
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.audit_log (actor_user_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, p_metadata);
end;
$$;

revoke all on function private.log_audit(text, text, uuid, jsonb) from public;
grant execute on function private.log_audit(text, text, uuid, jsonb) to authenticated;

-- Narrowly scoped staff operations (single-column mutations, audited).
create function private.staff_update_reservation_status(
  p_reservation_id uuid,
  p_status text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_staff() then
    return false;
  end if;
  if p_status not in ('pending', 'confirmed', 'cancelled', 'completed') then
    return false;
  end if;
  update public.reservations
     set status = p_status
   where id = p_reservation_id;
  if found then
    perform private.log_audit('reservation.status_update', 'reservation', p_reservation_id,
      jsonb_build_object('new_status', p_status));
  end if;
  return found;
end;
$$;

create function private.staff_set_message_read(
  p_message_id uuid,
  p_is_read boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_staff() then
    return false;
  end if;
  update public.contact_messages
     set is_read = p_is_read
   where id = p_message_id;
  if found then
    perform private.log_audit('contact.read_toggle', 'contact_message', p_message_id,
      jsonb_build_object('is_read', p_is_read));
  end if;
  return found;
end;
$$;

create function private.staff_set_menu_availability(
  p_item_id uuid,
  p_available boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_staff() then
    return false;
  end if;
  update public.menu_items
     set is_available = p_available
   where id = p_item_id;
  if found then
    perform private.log_audit('menu.availability_update', 'menu_item', p_item_id,
      jsonb_build_object('is_available', p_available));
  end if;
  return found;
end;
$$;

revoke all on function private.staff_update_reservation_status(uuid, text) from public, anon;
grant execute on function private.staff_update_reservation_status(uuid, text) to authenticated;

revoke all on function private.staff_set_message_read(uuid, boolean) from public, anon;
grant execute on function private.staff_set_message_read(uuid, boolean) to authenticated;

revoke all on function private.staff_set_menu_availability(uuid, boolean) from public, anon;
grant execute on function private.staff_set_menu_availability(uuid, boolean) to authenticated;

-- Staff read visibility (permissive; no effect for anon/customers).
create policy "reservations_select_staff" on public.reservations
  for select to authenticated
  using (private.is_staff());

create policy "contact_messages_select_staff" on public.contact_messages
  for select to authenticated
  using (private.is_staff());

create policy "menu_items_select_staff" on public.menu_items
  for select to authenticated
  using (private.is_staff());

commit;

-- ============================================================================
-- ADMIN BOOTSTRAP (run AFTER this migration, in the SQL Editor)
--
-- 1. Create the first administrator account:
--      - Sign up through the website (/sign-up), or
--      - Dashboard -> Authentication -> Users -> "Add user".
-- 2. Promote it (replace the email with the real owner address):
--
--      update public.profiles
--         set role = 'admin'
--       where id = (select id from auth.users where email = 'OWNER_EMAIL');
--
--    Only the postgres role (SQL Editor/Dashboard) can perform this update:
--    anon/authenticated hold no privilege on profiles.role at all, and the
--    signup trigger always assigns 'customer'.
-- 3. Verify:
--
--      select email, p.role
--        from public.profiles p
--        join auth.users u on u.id = p.id
--       where p.role = 'admin';
-- ============================================================================
