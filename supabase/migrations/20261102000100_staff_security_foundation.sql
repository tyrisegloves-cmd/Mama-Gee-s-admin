-- ============================================================================
-- Mama Gee and Sons Eatery — Staff security foundation (Phase 6A)
-- Migration: 20261102000100_staff_security_foundation.sql
--
-- AUTHORITATIVE SOURCE for future database changes remains supabase/migrations/.
-- supabase/schema.sql is updated to mirror this migration as well.
--
-- WHAT THIS ADDS (additive only — nothing is dropped except the profiles.role
-- check constraint, which is immediately replaced with a superset; all
-- existing rows satisfy the new constraint unchanged):
--
--   1. profiles.role now permits 'customer' | 'staff' | 'admin'.
--      The signup trigger still assigns 'customer' to every new user and
--      never reads user-supplied metadata for privileges.
--   2. private.is_staff() — SECURITY DEFINER helper (true for staff|admin),
--      mirroring the existing private.is_admin().
--   3. private.audit_log — append-only audit table in the non-exposed private
--      schema. RLS on; admins may SELECT; NO client (anon/authenticated) can
--      insert, update, or delete — only SECURITY DEFINER functions write.
--   4. private.log_audit() — the only writer of audit records.
--   5. Three narrowly scoped staff operations (SECURITY DEFINER functions):
--        private.staff_update_reservation_status(id, status)  -> status only
--        private.staff_set_message_read(id, is_read)          -> is_read only
--        private.staff_set_menu_availability(id, available)   -> is_available only
--      Each verifies is_staff(), validates values, updates exactly one
--      column, and writes an audit record on success.
--   6. Staff SELECT policies so staff can view operational data (including
--      unavailable menu items and all reservations/messages).
--
-- RLS INTERACTION NOTE (verified against the existing model):
--   * Every existing policy is PERMISSIVE; PostgreSQL OR-combines permissive
--     policies per table and command. The new staff policies therefore only
--     add access for principals passing private.is_staff() — anonymous and
--     customer tokens are unaffected.
--   * Staff receive NO direct UPDATE/DELETE policies anywhere: RLS still
--     yields zero rows for a staff token attempting a direct UPDATE on
--     reservations, contact_messages, or menu_items. The only staff mutation
--     paths are the three functions above, each restricted to a single
--     column — satisfying least privilege without weakening admins, who keep
--     their existing full policies.
--   * Admins may also call the three functions (is_staff() includes admin).
--
-- SAFETY
--   * Wrapped in one transaction: applies fully or not at all.
--   * No existing policy, table, or function is altered or dropped.
--   * Contains NO promotion SQL — staff/admin roles are provisioned later via
--     the reviewed staff-provisioning step (SQL Editor, postgres role only).
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Permit the 'staff' role (superset of the existing values — all current
--    rows remain valid; no user's role changes).
-- ---------------------------------------------------------------------------
alter table public.profiles drop constraint profiles_role_allowed;
alter table public.profiles
  add constraint profiles_role_allowed check (role in ('customer', 'staff', 'admin'));

-- ---------------------------------------------------------------------------
-- 2. Staff authorization helper — same shape as private.is_admin().
--    SECURITY DEFINER (owner postgres bypasses RLS on profiles) prevents
--    recursive policy evaluation; empty search_path; non-exposed schema.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 3. Audit log — lives in the private schema (never exposed by the REST API).
--    RLS is enabled; the only policy ever created is admin SELECT. There are
--    deliberately NO insert/update/delete policies: clients cannot write
--    audit records directly, so actions cannot be fabricated or rewritten.
-- ---------------------------------------------------------------------------
create table private.audit_log (
  id            uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users (id) on delete set null,
  action        text not null constraint audit_log_action_len check (char_length(action) between 1 and 80),
  entity_type   text not null constraint audit_log_entity_type_len check (char_length(entity_type) between 1 and 40),
  entity_id     uuid,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

comment on table private.audit_log is
  'Append-only audit trail written exclusively by SECURITY DEFINER functions. Admins may read via RLS; no client can insert, update, or delete.';

create index idx_audit_log_created_at on private.audit_log (created_at desc);
create index idx_audit_log_entity on private.audit_log (entity_type, entity_id);
create index idx_audit_log_actor on private.audit_log (actor_user_id);

alter table private.audit_log enable row level security;

create policy "audit_log_select_admin" on private.audit_log
  for select to authenticated
  using (private.is_admin());

-- ---------------------------------------------------------------------------
-- 4. The only writer of audit records. Callers are the staff/admin functions
--    below (and, in later phases, protected server-side routes). The actor is
--    taken from auth.uid() inside the database — never from client input.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 5. Narrowly scoped staff operations. Each: verifies is_staff(), validates
--    inputs, updates exactly one permitted column, audits on success, and
--    reports whether a row was actually changed.
-- ---------------------------------------------------------------------------

-- A. Reservations: staff may set status only (existing valid values).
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

-- B. Contact messages: staff may toggle the read flag only.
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

-- C. Menu items: staff may toggle availability only — never price, name,
--    images, category, or featured status.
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

-- ---------------------------------------------------------------------------
-- 6. Staff read visibility (permissive policies — OR-combined with existing
--    ones; they change nothing for anonymous or customer tokens).
-- ---------------------------------------------------------------------------

-- Reservations: staff see all requests for daily operations.
create policy "reservations_select_staff" on public.reservations
  for select to authenticated
  using (private.is_staff());

-- Contact messages: staff see the enquiry inbox.
create policy "contact_messages_select_staff" on public.contact_messages
  for select to authenticated
  using (private.is_staff());

-- Menu items: staff see ALL items, including unavailable ones, so they can
-- re-enable them. The public policy still limits anonymous visitors to
-- available items only.
create policy "menu_items_select_staff" on public.menu_items
  for select to authenticated
  using (private.is_staff());

-- Deliberately NOT created in this migration:
--   * any staff UPDATE/DELETE policy (mutations only via the functions above)
--   * any staff policy on profiles, orders, order_items, or audit_log
--   * any broadening of anonymous or customer access

commit;

-- ============================================================================
-- POST-APPLICATION NOTES
--
-- Applied via Supabase SQL Editor (postgres role). Verify afterwards with:
--
--   select constraint_name, check_clause from information_schema.check_constraints
--    where constraint_name = 'profiles_role_allowed';
--   select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--    where n.nspname = 'private' order by proname;
--   select tablename, policyname from pg_policies
--    where schemaname in ('public','private') order by tablename, policyname;
--
-- STAFF PROVISIONING IS A LATER PHASE. Do not promote any user to 'staff'
-- until the target account has been reviewed; the mechanism will be the
-- postgres-role SQL Editor update of public.profiles.role, exactly like the
-- documented admin bootstrap. No promotion SQL is included here by design.
-- ============================================================================
