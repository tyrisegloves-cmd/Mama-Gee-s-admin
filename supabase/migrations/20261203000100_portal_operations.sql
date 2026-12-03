-- ============================================================================
-- Mama Gee and Sons Eatery — Portal operations (Phase 6C)
-- Migration: 20261203000100_portal_operations.sql
--
-- AUTHORITATIVE SOURCE for future database changes remains supabase/migrations/.
--
-- WHY THIS MIGRATION EXISTS
--   The Phase 6A staff functions live in the private schema, which the Supabase
--   API does not expose. The portal therefore had no way to call them, staff
--   could not perform any operation, and nothing the portal did was audited.
--
-- WHAT THIS ADDS
--   1. Three call-through operations in the public schema. Each one requires a
--      staff or admin session and then delegates to the matching Phase 6A
--      function, which stays the only code that changes the data:
--        public.portal_set_reservation_status(id, status)
--        public.portal_set_message_read(id, is_read)
--        public.portal_set_menu_availability(id, available)
--   2. Four administrator-only operations (each refuses non-admin callers):
--        public.portal_list_customers(search, limit, offset)
--        public.portal_list_staff()
--        public.portal_list_audit(limit, offset)
--        public.portal_set_role(user_id, role)
--   3. Audit coverage for every staff/admin write. A trigger on reservations,
--      contact_messages and menu_items records the change whoever made it,
--      including administrators editing menu items directly. The audit write
--      inside the three Phase 6A functions is removed so each action is
--      recorded exactly once.
--   4. Hardening: signed-in users can no longer execute private.log_audit()
--      directly (it was unreachable through the API, but the grant was broader
--      than needed).
--
-- WHAT THIS DOES NOT CHANGE
--   * No row-level security policy is created, altered or dropped.
--   * Staff still receive no direct UPDATE or DELETE permission on any table.
--   * Contact messages still cannot be deleted through the client API.
--   * Anonymous visitors gain nothing: every new function is revoked from anon.
--
-- SAFETY
--   * Wrapped in one transaction: applies fully or not at all.
--   * Requires Phase 6A (20261102000100_staff_security_foundation.sql).
--   * Run as postgres in the Supabase SQL Editor.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Call-through operations (staff and admin). Not SECURITY DEFINER: the
--    caller needs no privileges beyond those Phase 6A already grants, and the
--    Phase 6A functions keep their own authorization check as a second gate.
-- ---------------------------------------------------------------------------

create or replace function public.portal_set_reservation_status(
  p_reservation_id uuid,
  p_status text
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_staff() then
    return false;
  end if;
  return private.staff_update_reservation_status(p_reservation_id, p_status);
end;
$$;

create or replace function public.portal_set_message_read(
  p_message_id uuid,
  p_is_read boolean
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_staff() then
    return false;
  end if;
  return private.staff_set_message_read(p_message_id, p_is_read);
end;
$$;

create or replace function public.portal_set_menu_availability(
  p_item_id uuid,
  p_available boolean
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_staff() then
    return false;
  end if;
  return private.staff_set_menu_availability(p_item_id, p_available);
end;
$$;

revoke all on function public.portal_set_reservation_status(uuid, text) from public, anon;
grant execute on function public.portal_set_reservation_status(uuid, text) to authenticated;

revoke all on function public.portal_set_message_read(uuid, boolean) from public, anon;
grant execute on function public.portal_set_message_read(uuid, boolean) to authenticated;

revoke all on function public.portal_set_menu_availability(uuid, boolean) from public, anon;
grant execute on function public.portal_set_menu_availability(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Administrator-only readers. SECURITY DEFINER because they join
--    auth.users (for email addresses and sign-in state), which no client role
--    may read. Every one checks private.is_admin() before touching any row.
--    Only the listed columns are returned — never hashes, tokens or metadata.
-- ---------------------------------------------------------------------------

create or replace function public.portal_list_customers(
  p_search text default null,
  p_limit integer default 200,
  p_offset integer default 0
)
returns table (
  id uuid,
  full_name text,
  phone text,
  email text,
  created_at timestamptz,
  email_confirmed_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  return query
  select pr.id,
         pr.full_name,
         pr.phone,
         au.email,
         pr.created_at,
         au.email_confirmed_at at time zone 'utc'
    from public.profiles pr
    left join auth.users au on au.id = pr.id
   where pr.role = 'customer'
     and (
       p_search is null
       or p_search = ''
       or pr.full_name ilike '%' || p_search || '%'
       or au.email ilike '%' || p_search || '%'
       or pr.phone ilike '%' || p_search || '%'
     )
   order by pr.created_at desc
   limit greatest(1, least(coalesce(p_limit, 200), 500))
   offset greatest(0, coalesce(p_offset, 0));
end;
$$;

create or replace function public.portal_list_staff()
returns table (
  id uuid,
  full_name text,
  phone text,
  email text,
  role text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  banned_until timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  return query
  select pr.id,
         pr.full_name,
         pr.phone,
         au.email,
         pr.role,
         pr.created_at,
         au.last_sign_in_at at time zone 'utc',
         au.banned_until
    from public.profiles pr
    left join auth.users au on au.id = pr.id
   where pr.role in ('staff', 'admin')
   order by case when pr.role = 'admin' then 0 else 1 end,
            pr.created_at;
end;
$$;

create or replace function public.portal_list_audit(
  p_limit integer default 100,
  p_offset integer default 0
)
returns table (
  id uuid,
  actor_user_id uuid,
  actor_name text,
  actor_email text,
  action text,
  entity_type text,
  entity_id uuid,
  metadata jsonb,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  return query
  select al.id,
         al.actor_user_id,
         pr.full_name,
         au.email,
         al.action,
         al.entity_type,
         al.entity_id,
         al.metadata,
         al.created_at
    from private.audit_log al
    left join public.profiles pr on pr.id = al.actor_user_id
    left join auth.users au on au.id = al.actor_user_id
   order by al.created_at desc
   limit greatest(1, least(coalesce(p_limit, 100), 500))
   offset greatest(0, coalesce(p_offset, 0));
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Role assignment (administrator only). This is the only client-reachable
--    way to change a profile role. It refuses to:
--      * run for anyone who is not an administrator,
--      * accept a role outside customer | staff | admin,
--      * change the caller's own role (no self-promotion or self-demotion),
--      * remove the last administrator.
--    Account creation is deliberately NOT included: sign-in accounts are
--    created by the project owner in the Supabase Dashboard (Option A).
-- ---------------------------------------------------------------------------

create or replace function public.portal_set_role(
  p_user_id uuid,
  p_role text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_count integer;
begin
  if not private.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_role not in ('customer', 'staff', 'admin') then
    return false;
  end if;
  if p_user_id = auth.uid() then
    return false;
  end if;

  -- Lock the administrator rows so two simultaneous demotions cannot both pass.
  perform 1 from public.profiles where role = 'admin' for update;
  select count(*) into v_admin_count from public.profiles where role = 'admin';

  if p_role <> 'admin'
     and exists (select 1 from public.profiles where id = p_user_id and role = 'admin')
     and v_admin_count <= 1 then
    return false;
  end if;

  update public.profiles
     set role = p_role
   where id = p_user_id;
  if not found then
    return false;
  end if;

  perform private.log_audit('profile.role_update', 'profile', p_user_id,
    jsonb_build_object('new_role', p_role));
  return true;
end;
$$;

revoke all on function public.portal_list_customers(text, integer, integer) from public, anon;
grant execute on function public.portal_list_customers(text, integer, integer) to authenticated;

revoke all on function public.portal_list_staff() from public, anon;
grant execute on function public.portal_list_staff() to authenticated;

revoke all on function public.portal_list_audit(integer, integer) from public, anon;
grant execute on function public.portal_list_audit(integer, integer) to authenticated;

revoke all on function public.portal_set_role(uuid, text) from public, anon;
grant execute on function public.portal_set_role(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Audit trigger. Records every write made by a staff or admin session on
--    the three operational tables, whichever route it took. Public form
--    submissions (anonymous visitors and customers) are not portal activity
--    and are not recorded. Personal data is never written to the audit trail.
-- ---------------------------------------------------------------------------

create or replace function private.audit_portal_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entity text;
  v_action text;
  v_id uuid;
  v_meta jsonb;
begin
  if auth.uid() is null or not private.is_staff() then
    return null;
  end if;

  v_entity := case TG_TABLE_NAME
                when 'reservations' then 'reservation'
                when 'contact_messages' then 'contact_message'
                else 'menu_item'
              end;

  if TG_OP = 'INSERT' then
    v_id := new.id;
    v_action := v_entity || '.create';
    v_meta := case TG_TABLE_NAME
                when 'reservations' then jsonb_build_object('status', new.status)
                when 'menu_items' then jsonb_build_object('name', new.name, 'price', new.price)
                else '{}'::jsonb
              end;

  elsif TG_OP = 'DELETE' then
    v_id := old.id;
    v_action := v_entity || '.delete';
    v_meta := case TG_TABLE_NAME
                when 'reservations' then jsonb_build_object('status', old.status, 'reservation_date', old.reservation_date)
                else jsonb_build_object('name', old.name)
              end;

  else
    v_id := new.id;
    if TG_TABLE_NAME = 'reservations' then
      if new.status is not distinct from old.status then
        return null;
      end if;
      v_action := 'reservation.status_update';
      v_meta := jsonb_build_object('old_status', old.status, 'new_status', new.status);

    elsif TG_TABLE_NAME = 'contact_messages' then
      if new.is_read is not distinct from old.is_read then
        return null;
      end if;
      v_action := 'contact.read_toggle';
      v_meta := jsonb_build_object('is_read', new.is_read);

    else
      v_meta := jsonb_strip_nulls(jsonb_build_object(
        'name',
        case when new.name is distinct from old.name
             then jsonb_build_object('old', old.name, 'new', new.name) end,
        'price',
        case when new.price is distinct from old.price
             then jsonb_build_object('old', old.price, 'new', new.price) end,
        'category',
        case when new.category is distinct from old.category
             then jsonb_build_object('old', old.category, 'new', new.category) end,
        'is_featured',
        case when new.is_featured is distinct from old.is_featured
             then jsonb_build_object('old', old.is_featured, 'new', new.is_featured) end,
        'is_available',
        case when new.is_available is distinct from old.is_available
             then jsonb_build_object('old', old.is_available, 'new', new.is_available) end,
        'sort_order',
        case when new.sort_order is distinct from old.sort_order
             then jsonb_build_object('old', old.sort_order, 'new', new.sort_order) end,
        'description',
        case when new.description is distinct from old.description then 'changed' end
      ));
      if v_meta = '{}'::jsonb then
        return null;
      end if;
      v_action := case
                    when v_meta - 'is_available' = '{}'::jsonb then 'menu.availability_update'
                    else 'menu.update'
                  end;
    end if;
  end if;

  perform private.log_audit(v_action, v_entity, v_id, v_meta);
  return null;
end;
$$;

revoke all on function private.audit_portal_write() from public, anon, authenticated;

create trigger trg_reservations_portal_audit
  after insert or update or delete on public.reservations
  for each row execute function private.audit_portal_write();

create trigger trg_contact_messages_portal_audit
  after insert or update or delete on public.contact_messages
  for each row execute function private.audit_portal_write();

create trigger trg_menu_items_portal_audit
  after insert or update or delete on public.menu_items
  for each row execute function private.audit_portal_write();

-- ---------------------------------------------------------------------------
-- 5. Phase 6A functions: identical except that the audit write now happens in
--    the trigger above (create or replace keeps owner, SECURITY DEFINER,
--    search_path and existing grants).
-- ---------------------------------------------------------------------------

create or replace function private.staff_update_reservation_status(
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
  return found;
end;
$$;

create or replace function private.staff_set_message_read(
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
  return found;
end;
$$;

create or replace function private.staff_set_menu_availability(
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
  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Hardening.
-- ---------------------------------------------------------------------------

revoke all on function private.log_audit(text, text, uuid, jsonb) from authenticated;

commit;

-- ============================================================================
-- VERIFY AFTER RUNNING (SQL Editor) — all read-only.
--
--   -- Expect 8 rows (log_audit plus the 7 portal functions), with
--   -- anon_can_execute false for every row.
--   select p.proname,
--          has_function_privilege('anon', p.oid, 'execute') as anon_can_execute,
--          has_function_privilege('authenticated', p.oid, 'execute') as authenticated_can_execute
--     from pg_proc p
--     join pg_namespace n on n.oid = p.pronamespace
--    where n.nspname = 'private' and p.proname = 'log_audit'
--       or (n.nspname = 'public' and p.proname like 'portal_%')
--    order by 1;
--
--   -- Expect 3 rows.
--   select tgname from pg_trigger where tgname like '%portal_audit';
--
--   -- Expect 0 policies on menu_items, reservations or contact_messages that
--   -- grant UPDATE or DELETE to staff.
--   select tablename, policyname, cmd from pg_policies
--    where schemaname = 'public' order by 1, 2;
-- ============================================================================