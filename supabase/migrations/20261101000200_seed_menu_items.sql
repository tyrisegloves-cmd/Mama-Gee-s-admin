-- ============================================================================
-- Mama Gee and Sons Eatery — Menu seed
-- Migration: 20261101000200_seed_menu_items.sql
--
-- DATA-ONLY seed authorized by the project owner for Phase 4 (live menu
-- integration). It loads the 11-dish catalog from src/lib/data.ts into
-- public.menu_items so the real menu, filters, search, featured strip, and
-- realtime updates can be served by the database.
--
-- SAFETY
--   * No schema, policy, or publication changes — inserts only.
--   * Idempotent: each row is skipped if an item with the same name already
--     exists (public.menu_items has no unique name constraint by design).
--   * Safe to run again; re-running after the Phase 2 schema migration is
--     applied is the expected workflow. Requires the postgres role
--     (Supabase SQL Editor) as postgres, because RLS correctly blocks public
--     writes.
--
-- IMAGE HOSTS: all URLs are images.pexels.com — already allow-listed in
-- next.config.ts remotePatterns for next/image.
-- ============================================================================

begin;

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Kelewele Bites',
       'Spiced fried plantain cubes, ginger, cloves, cayenne, tamarind dip',
       35, 'Starters',
       'https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=1200',
       array['VG', 'GF'], true, true, 1
where not exists (select 1 from public.menu_items where name = 'Kelewele Bites');

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Nkruma Soup Shot',
       'Silky okra & palm nut velouté, smoked herrings oil, crispy shallots',
       45, 'Starters',
       'https://images.pexels.com/photos/4057736/pexels-photo-4057736.jpeg?auto=compress&cs=tinysrgb&w=1200',
       array['GF'], false, true, 2
where not exists (select 1 from public.menu_items where name = 'Nkruma Soup Shot');

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Yam & Avocado Tartare',
       'Roasted yam, ripe avocado, garden egg salsa, kpakposhito pepper',
       50, 'Starters',
       'https://images.pexels.com/photos/1132047/pexels-photo-1132047.jpeg?auto=compress&cs=tinysrgb&w=1200',
       array['VG', 'GF'], false, true, 3
where not exists (select 1 from public.menu_items where name = 'Yam & Avocado Tartare');

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Signature Jollof',
       'Smoky firewood jollof rice, caramelised onions, grilled tilapia, salad',
       120, 'Mains',
       'https://images.pexels.com/photos/6605204/pexels-photo-6605204.jpeg?auto=compress&cs=tinysrgb&w=1200',
       array['GF'], true, true, 4
where not exists (select 1 from public.menu_items where name = 'Signature Jollof');

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Kontomire Braised Lamb',
       'Slow-braised lamb shank, cocoyam leaf stew, fufu, spiced palm butter',
       165, 'Mains',
       'https://images.pexels.com/photos/410648/pexels-photo-410648.jpeg?auto=compress&cs=tinysrgb&w=1200',
       array['GF'], true, true, 5
where not exists (select 1 from public.menu_items where name = 'Kontomire Braised Lamb');

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Grilled Tilapia Chichinga',
       'Whole charcoal tilapia, suya spice crust, banku, green pepper sauce',
       140, 'Mains',
       'https://images.pexels.com/photos/2233729/pexels-photo-2233729.jpeg?auto=compress&cs=tinysrgb&w=1200',
       array['GF'], false, true, 6
where not exists (select 1 from public.menu_items where name = 'Grilled Tilapia Chichinga');

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Garden Egg Egusi',
       'Melon seed stew, roasted garden egg, wild mushrooms, steamed plantain',
       95, 'Mains',
       'https://images.pexels.com/photos/3026808/pexels-photo-3026808.jpeg?auto=compress&cs=tinysrgb&w=1200',
       array['VG', 'GF'], false, true, 7
where not exists (select 1 from public.menu_items where name = 'Garden Egg Egusi');

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Coconut Bofrot Pudding',
       'Warm doughnut pudding, coconut cream, dark Ghanaian chocolate',
       60, 'Desserts',
       'https://images.pexels.com/photos/21562981/pexels-photo-21562981.jpeg?auto=compress&cs=tinysrgb&w=1200',
       array['V'], true, true, 8
where not exists (select 1 from public.menu_items where name = 'Coconut Bofrot Pudding');

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Roasted Plantain Tarte',
       'Caramelised ripe plantain, groundnut praline, vanilla pod cream',
       55, 'Desserts',
       'https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=1200',
       array['V'], false, true, 9
where not exists (select 1 from public.menu_items where name = 'Roasted Plantain Tarte');

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Sobolo Spritz',
       'Hibiscus flower, fresh ginger, lime, sparkling water — zero alcohol',
       40, 'Drinks',
       'https://images.pexels.com/photos/34989205/pexels-photo-34989205.jpeg?auto=compress&cs=tinysrgb&w=1200',
       array['0%', 'VG'], false, true, 10
where not exists (select 1 from public.menu_items where name = 'Sobolo Spritz');

insert into public.menu_items (name, description, price, category, image_url, dietary, is_featured, is_available, sort_order)
select 'Dawadawa Old Fashioned',
       'Aged Ghanaian rum, fermented locust bean bitters, orange, smoked ice',
       75, 'Drinks',
       'https://images.pexels.com/photos/2802527/pexels-photo-2802527.jpeg?auto=compress&cs=tinysrgb&w=1200',
       '{}', false, true, 11
where not exists (select 1 from public.menu_items where name = 'Dawadawa Old Fashioned');

commit;

-- ============================================================================
-- Verify after running (SQL Editor):
--   select name, price, category, is_featured, is_available, sort_order
--     from public.menu_items
--    order by sort_order;
-- Expect 11 rows.
-- ============================================================================
