-- Villa Real Estate Platform — Non-Destructive Multi-User Supabase Schema, RLS, Realtime & Storage
-- Purely additive & idempotent (no DROP / REVOKE statements).

CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. Staff Profiles & Authentication Mapping (never stores password hashes)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  id text PRIMARY KEY,
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  username text NOT NULL,
  email text NOT NULL,
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'broker',
  role_label text NOT NULL DEFAULT '',
  permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  active boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS staff_profiles_username_lower_uidx
  ON public.staff_profiles (lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS staff_profiles_email_lower_uidx
  ON public.staff_profiles (lower(email));
CREATE INDEX IF NOT EXISTS staff_profiles_auth_user_id_idx
  ON public.staff_profiles (auth_user_id);

-- ---------------------------------------------------------------------------
-- 2. Shared Settings, Property Types, Site Positions & Atomic Code Counters
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_settings (
  id text PRIMARY KEY DEFAULT 'default',
  company_name text NOT NULL DEFAULT 'شركة فيلا لأعمال السمسرة العقارية',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE TABLE IF NOT EXISTS public.property_types (
  id text PRIMARY KEY,
  label text NOT NULL,
  prefix text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  is_custom boolean NOT NULL DEFAULT false,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS property_types_prefix_lower_uidx
  ON public.property_types (lower(prefix));

CREATE TABLE IF NOT EXISTS public.site_position_options (
  id text PRIMARY KEY,
  label text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE TABLE IF NOT EXISTS public.code_counters (
  prefix text PRIMARY KEY,
  counter integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 3. Business Entities (Partners, External Brokers, Properties, Requests, Shares)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.partners (
  id text PRIMARY KEY,
  office_name text NOT NULL,
  manager_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE INDEX IF NOT EXISTS partners_updated_at_idx ON public.partners (updated_at DESC);

CREATE TABLE IF NOT EXISTS public.external_brokers (
  id text PRIMARY KEY,
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE TABLE IF NOT EXISTS public.properties (
  id text PRIMARY KEY,
  code text NOT NULL,
  type_id text REFERENCES public.property_types(id) ON UPDATE CASCADE ON DELETE SET NULL,
  purpose text NOT NULL DEFAULT 'sale',
  status text NOT NULL DEFAULT 'available',
  is_draft boolean NOT NULL DEFAULT false,
  governorate text NOT NULL DEFAULT '',
  area text NOT NULL DEFAULT '',
  civil_number text NOT NULL DEFAULT '',
  price numeric NOT NULL DEFAULT 0,
  size numeric NOT NULL DEFAULT 0,
  source_type text NOT NULL DEFAULT 'direct',
  marketer_id text REFERENCES public.staff_profiles(id) ON UPDATE CASCADE ON DELETE SET NULL,
  partner_id text REFERENCES public.partners(id) ON UPDATE CASCADE ON DELETE SET NULL,
  external_broker_id text REFERENCES public.external_brokers(id) ON UPDATE CASCADE ON DELETE SET NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS properties_code_active_uidx
  ON public.properties (upper(code))
  WHERE is_draft = false AND code <> '';
CREATE INDEX IF NOT EXISTS properties_status_draft_idx ON public.properties (status, is_draft);
CREATE INDEX IF NOT EXISTS properties_type_id_idx ON public.properties (type_id);
CREATE INDEX IF NOT EXISTS properties_gov_area_idx ON public.properties (governorate, area);
CREATE INDEX IF NOT EXISTS properties_civil_number_idx ON public.properties (civil_number) WHERE civil_number <> '';
CREATE INDEX IF NOT EXISTS properties_marketer_id_idx ON public.properties (marketer_id);
CREATE INDEX IF NOT EXISTS properties_partner_id_idx ON public.properties (partner_id);
CREATE INDEX IF NOT EXISTS properties_external_broker_id_idx ON public.properties (external_broker_id);
CREATE INDEX IF NOT EXISTS properties_updated_at_idx ON public.properties (updated_at DESC);

CREATE TABLE IF NOT EXISTS public.customer_requests (
  id text PRIMARY KEY,
  client_name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  type_id text REFERENCES public.property_types(id) ON UPDATE CASCADE ON DELETE SET NULL,
  governorate text NOT NULL DEFAULT '',
  area text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  min_price numeric NOT NULL DEFAULT 0,
  max_price numeric NOT NULL DEFAULT 0,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE INDEX IF NOT EXISTS customer_requests_type_id_idx ON public.customer_requests (type_id);
CREATE INDEX IF NOT EXISTS customer_requests_status_idx ON public.customer_requests (status);
CREATE INDEX IF NOT EXISTS customer_requests_updated_at_idx ON public.customer_requests (updated_at DESC);

CREATE TABLE IF NOT EXISTS public.share_links (
  id text PRIMARY KEY,
  token text NOT NULL UNIQUE,
  partner_id text REFERENCES public.partners(id) ON UPDATE CASCADE ON DELETE SET NULL,
  title text NOT NULL DEFAULT '',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE INDEX IF NOT EXISTS share_links_partner_id_idx ON public.share_links (partner_id);

CREATE TABLE IF NOT EXISTS public.notifications (
  id text PRIMARY KEY,
  dedupe_key text,
  read boolean NOT NULL DEFAULT false,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS notifications_dedupe_uidx
  ON public.notifications (dedupe_key)
  WHERE dedupe_key IS NOT NULL AND dedupe_key <> '';
CREATE INDEX IF NOT EXISTS notifications_created_at_idx ON public.notifications (created_at DESC);

CREATE TABLE IF NOT EXISTS public.media_assets (
  id text PRIMARY KEY,
  property_id text,
  storage_bucket text NOT NULL DEFAULT 'property-media',
  storage_path text NOT NULL,
  public_url text NOT NULL,
  name text NOT NULL DEFAULT '',
  mime text NOT NULL DEFAULT '',
  size bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  uploaded_by uuid
);

CREATE INDEX IF NOT EXISTS media_assets_property_id_idx ON public.media_assets (property_id);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_auth_id uuid,
  actor_profile_id text NOT NULL DEFAULT '',
  actor_name text NOT NULL DEFAULT '',
  action text NOT NULL,
  entity_table text NOT NULL,
  entity_id text NOT NULL,
  summary text NOT NULL DEFAULT '',
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_entity_idx ON public.audit_logs (entity_table, entity_id);
CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_actor_idx ON public.audit_logs (actor_auth_id);

-- ---------------------------------------------------------------------------
-- 4. Row Versioning Trigger & Atomic Server Code Allocation
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bump_row_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.version := COALESCE(OLD.version, 0) + 1;
  NEW.updated_at := now();
  IF (SELECT auth.uid()) IS NOT NULL THEN
    NEW.updated_by := (SELECT auth.uid());
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  rec record;
BEGIN
  FOR rec IN
    SELECT * FROM (VALUES
      ('staff_profiles', 'trg_staff_profiles_version'),
      ('app_settings', 'trg_app_settings_version'),
      ('property_types', 'trg_property_types_version'),
      ('site_position_options', 'trg_site_positions_version'),
      ('partners', 'trg_partners_version'),
      ('external_brokers', 'trg_external_brokers_version'),
      ('properties', 'trg_properties_version'),
      ('customer_requests', 'trg_customer_requests_version'),
      ('share_links', 'trg_share_links_version'),
      ('notifications', 'trg_notifications_version')
    ) AS t(tbl_name, trg_name)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger
      WHERE tgname = rec.trg_name
        AND tgrelid = format('public.%I', rec.tbl_name)::regclass
    ) THEN
      EXECUTE format(
        'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.bump_row_version()',
        rec.trg_name, rec.tbl_name
      );
    END IF;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.allocate_property_code(p_prefix text)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_prefix text := upper(trim(COALESCE(NULLIF(p_prefix, ''), 'P')));
  v_max_existing integer := 0;
  v_next integer;
BEGIN
  SELECT COALESCE(MAX((substring(upper(code) FROM '^' || v_prefix || '-(\d+)$'))::integer), 0)
    INTO v_max_existing
  FROM public.properties
  WHERE is_draft = false
    AND upper(code) ~ ('^' || v_prefix || '-\d+$');

  INSERT INTO public.code_counters (prefix, counter, updated_at)
  VALUES (v_prefix, v_max_existing + 1, now())
  ON CONFLICT (prefix) DO UPDATE
    SET counter = GREATEST(public.code_counters.counter, v_max_existing) + 1,
        updated_at = now()
  RETURNING counter INTO v_next;

  RETURN v_prefix || '-' || lpad(v_next::text, 4, '0');
END;
$$;

GRANT EXECUTE ON FUNCTION public.allocate_property_code(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Seed Built-In Lookup Catalogs Idempotently (FK Integrity)
-- ---------------------------------------------------------------------------
INSERT INTO public.property_types (id, label, prefix, active, is_custom, data)
VALUES
  ('land', 'أرض', 'L', true, false, '{"id":"land","label":"أرض","specTitle":"أرض فضاء","prefix":"L","icon":"land","active":true,"showSiteProps":true,"showSpecs":true,"enableRevenue":false,"revenueMode":"none"}'::jsonb),
  ('house', 'بيت', 'H', true, false, '{"id":"house","label":"بيت","specTitle":"قسيمة سكنية","prefix":"H","icon":"house","active":true,"showSiteProps":true,"showSpecs":true,"enableRevenue":false,"revenueMode":"none"}'::jsonb),
  ('building', 'عمارة', 'B', true, false, '{"id":"building","label":"عمارة","specTitle":"عمارة استثمارية","prefix":"B","icon":"building","active":true,"showSiteProps":true,"showSpecs":true,"enableRevenue":true,"revenueMode":"multi_building"}'::jsonb),
  ('complex', 'مجمع', 'M', true, false, '{"id":"complex","label":"مجمع","specTitle":"مجمع تجاري","prefix":"M","icon":"complex","active":true,"showSiteProps":true,"showSpecs":true,"enableRevenue":true,"revenueMode":"multi_complex"}'::jsonb),
  ('apartment', 'شقة', 'AP', true, false, '{"id":"apartment","label":"شقة","specTitle":"شقة تمليك","prefix":"AP","icon":"apartment","active":true,"showSiteProps":false,"showSpecs":true,"enableRevenue":true,"revenueMode":"simple"}'::jsonb),
  ('shop', 'محل', 'SH', true, false, '{"id":"shop","label":"محل","specTitle":"محل تجاري","prefix":"SH","icon":"shop","active":true,"showSiteProps":false,"showSpecs":true,"enableRevenue":true,"revenueMode":"simple"}'::jsonb),
  ('office', 'مكتب', 'O', true, false, '{"id":"office","label":"مكتب","specTitle":"مكتب تجاري","prefix":"O","icon":"office","active":true,"showSiteProps":false,"showSpecs":true,"enableRevenue":true,"revenueMode":"simple"}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.site_position_options (id, label, active, sort_order, data)
VALUES
  ('sp_1', 'شارع واحد', true, 1, '{"id":"sp_1","label":"شارع واحد","active":true,"order":1}'::jsonb),
  ('sp_2', 'زاوية', true, 2, '{"id":"sp_2","label":"زاوية","active":true,"order":2}'::jsonb),
  ('sp_3', 'رأس', true, 3, '{"id":"sp_3","label":"رأس","active":true,"order":3}'::jsonb),
  ('sp_4', 'بطن وظهر', true, 4, '{"id":"sp_4","label":"بطن وظهر","active":true,"order":4}'::jsonb),
  ('sp_5', 'أخرى', true, 5, '{"id":"sp_5","label":"أخرى","active":true,"order":5}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 6. Private RBAC Functions & Strict Row Level Security (RLS)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.is_active_staff()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles
    WHERE auth_user_id = (SELECT auth.uid())
      AND active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.has_permission(p_perm text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_profiles
    WHERE auth_user_id = (SELECT auth.uid())
      AND active = true
      AND (role = 'admin' OR permissions ? p_perm)
  );
$$;

GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION private.is_active_staff() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_permission(text) TO authenticated, service_role;

ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_position_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.code_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_brokers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'staff_profiles' AND policyname = 'staff_profiles_select') THEN
    CREATE POLICY staff_profiles_select ON public.staff_profiles FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()) OR auth_user_id = (SELECT auth.uid()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'staff_profiles' AND policyname = 'staff_profiles_insert') THEN
    CREATE POLICY staff_profiles_insert ON public.staff_profiles FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('users.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'staff_profiles' AND policyname = 'staff_profiles_update') THEN
    CREATE POLICY staff_profiles_update ON public.staff_profiles FOR UPDATE TO authenticated USING ((SELECT private.has_permission('users.manage'))) WITH CHECK ((SELECT private.has_permission('users.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'staff_profiles' AND policyname = 'staff_profiles_delete') THEN
    CREATE POLICY staff_profiles_delete ON public.staff_profiles FOR DELETE TO authenticated USING ((SELECT private.has_permission('users.manage')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_settings' AND policyname = 'app_settings_select') THEN
    CREATE POLICY app_settings_select ON public.app_settings FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_settings' AND policyname = 'app_settings_insert') THEN
    CREATE POLICY app_settings_insert ON public.app_settings FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('settings.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_settings' AND policyname = 'app_settings_update') THEN
    CREATE POLICY app_settings_update ON public.app_settings FOR UPDATE TO authenticated USING ((SELECT private.has_permission('settings.manage'))) WITH CHECK ((SELECT private.has_permission('settings.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_settings' AND policyname = 'app_settings_delete') THEN
    CREATE POLICY app_settings_delete ON public.app_settings FOR DELETE TO authenticated USING ((SELECT private.has_permission('settings.manage')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'property_types' AND policyname = 'property_types_select') THEN
    CREATE POLICY property_types_select ON public.property_types FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'property_types' AND policyname = 'property_types_insert') THEN
    CREATE POLICY property_types_insert ON public.property_types FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('property_types.manage')) OR (SELECT private.has_permission('settings.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'property_types' AND policyname = 'property_types_update') THEN
    CREATE POLICY property_types_update ON public.property_types FOR UPDATE TO authenticated USING ((SELECT private.has_permission('property_types.manage')) OR (SELECT private.has_permission('settings.manage'))) WITH CHECK ((SELECT private.has_permission('property_types.manage')) OR (SELECT private.has_permission('settings.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'property_types' AND policyname = 'property_types_delete') THEN
    CREATE POLICY property_types_delete ON public.property_types FOR DELETE TO authenticated USING ((SELECT private.has_permission('property_types.manage')) OR (SELECT private.has_permission('settings.manage')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'site_position_options' AND policyname = 'site_positions_select') THEN
    CREATE POLICY site_positions_select ON public.site_position_options FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'site_position_options' AND policyname = 'site_positions_insert') THEN
    CREATE POLICY site_positions_insert ON public.site_position_options FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('property_types.manage')) OR (SELECT private.has_permission('settings.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'site_position_options' AND policyname = 'site_positions_update') THEN
    CREATE POLICY site_positions_update ON public.site_position_options FOR UPDATE TO authenticated USING ((SELECT private.has_permission('property_types.manage')) OR (SELECT private.has_permission('settings.manage'))) WITH CHECK ((SELECT private.has_permission('property_types.manage')) OR (SELECT private.has_permission('settings.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'site_position_options' AND policyname = 'site_positions_delete') THEN
    CREATE POLICY site_positions_delete ON public.site_position_options FOR DELETE TO authenticated USING ((SELECT private.has_permission('property_types.manage')) OR (SELECT private.has_permission('settings.manage')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'code_counters' AND policyname = 'code_counters_select') THEN
    CREATE POLICY code_counters_select ON public.code_counters FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'code_counters' AND policyname = 'code_counters_insert') THEN
    CREATE POLICY code_counters_insert ON public.code_counters FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('properties.create')) OR (SELECT private.has_permission('property_types.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'code_counters' AND policyname = 'code_counters_update') THEN
    CREATE POLICY code_counters_update ON public.code_counters FOR UPDATE TO authenticated USING ((SELECT private.has_permission('properties.create')) OR (SELECT private.has_permission('property_types.manage'))) WITH CHECK ((SELECT private.has_permission('properties.create')) OR (SELECT private.has_permission('property_types.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'code_counters' AND policyname = 'code_counters_delete') THEN
    CREATE POLICY code_counters_delete ON public.code_counters FOR DELETE TO authenticated USING ((SELECT private.has_permission('settings.manage')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'properties' AND policyname = 'properties_select') THEN
    CREATE POLICY properties_select ON public.properties FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'properties' AND policyname = 'properties_insert') THEN
    CREATE POLICY properties_insert ON public.properties FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'properties' AND policyname = 'properties_update') THEN
    CREATE POLICY properties_update ON public.properties FOR UPDATE TO authenticated USING ((SELECT private.has_permission('properties.create'))) WITH CHECK ((SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'properties' AND policyname = 'properties_delete') THEN
    CREATE POLICY properties_delete ON public.properties FOR DELETE TO authenticated USING ((SELECT private.has_permission('properties.delete')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'customer_requests' AND policyname = 'customer_requests_select') THEN
    CREATE POLICY customer_requests_select ON public.customer_requests FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'customer_requests' AND policyname = 'customer_requests_insert') THEN
    CREATE POLICY customer_requests_insert ON public.customer_requests FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('requests.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'customer_requests' AND policyname = 'customer_requests_update') THEN
    CREATE POLICY customer_requests_update ON public.customer_requests FOR UPDATE TO authenticated USING ((SELECT private.has_permission('requests.create'))) WITH CHECK ((SELECT private.has_permission('requests.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'customer_requests' AND policyname = 'customer_requests_delete') THEN
    CREATE POLICY customer_requests_delete ON public.customer_requests FOR DELETE TO authenticated USING ((SELECT private.has_permission('requests.create')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'partners' AND policyname = 'partners_select') THEN
    CREATE POLICY partners_select ON public.partners FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'partners' AND policyname = 'partners_insert') THEN
    CREATE POLICY partners_insert ON public.partners FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('partners.manage')) OR (SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'partners' AND policyname = 'partners_update') THEN
    CREATE POLICY partners_update ON public.partners FOR UPDATE TO authenticated USING ((SELECT private.has_permission('partners.manage'))) WITH CHECK ((SELECT private.has_permission('partners.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'partners' AND policyname = 'partners_delete') THEN
    CREATE POLICY partners_delete ON public.partners FOR DELETE TO authenticated USING ((SELECT private.has_permission('partners.manage')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'external_brokers' AND policyname = 'external_brokers_select') THEN
    CREATE POLICY external_brokers_select ON public.external_brokers FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'external_brokers' AND policyname = 'external_brokers_insert') THEN
    CREATE POLICY external_brokers_insert ON public.external_brokers FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('partners.manage')) OR (SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'external_brokers' AND policyname = 'external_brokers_update') THEN
    CREATE POLICY external_brokers_update ON public.external_brokers FOR UPDATE TO authenticated USING ((SELECT private.has_permission('partners.manage')) OR (SELECT private.has_permission('properties.create'))) WITH CHECK ((SELECT private.has_permission('partners.manage')) OR (SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'external_brokers' AND policyname = 'external_brokers_delete') THEN
    CREATE POLICY external_brokers_delete ON public.external_brokers FOR DELETE TO authenticated USING ((SELECT private.has_permission('partners.manage')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'share_links' AND policyname = 'share_links_select') THEN
    CREATE POLICY share_links_select ON public.share_links FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'share_links' AND policyname = 'share_links_insert') THEN
    CREATE POLICY share_links_insert ON public.share_links FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('partners.manage')) OR (SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'share_links' AND policyname = 'share_links_update') THEN
    CREATE POLICY share_links_update ON public.share_links FOR UPDATE TO authenticated USING ((SELECT private.has_permission('partners.manage')) OR (SELECT private.has_permission('properties.create'))) WITH CHECK ((SELECT private.has_permission('partners.manage')) OR (SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'share_links' AND policyname = 'share_links_delete') THEN
    CREATE POLICY share_links_delete ON public.share_links FOR DELETE TO authenticated USING ((SELECT private.has_permission('partners.manage')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'notifications_select') THEN
    CREATE POLICY notifications_select ON public.notifications FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'notifications_insert') THEN
    CREATE POLICY notifications_insert ON public.notifications FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'notifications_update') THEN
    CREATE POLICY notifications_update ON public.notifications FOR UPDATE TO authenticated USING ((SELECT private.is_active_staff())) WITH CHECK ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'notifications_delete') THEN
    CREATE POLICY notifications_delete ON public.notifications FOR DELETE TO authenticated USING ((SELECT private.has_permission('settings.manage')) OR (SELECT private.has_permission('notifications.view')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'media_assets' AND policyname = 'media_assets_select') THEN
    CREATE POLICY media_assets_select ON public.media_assets FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'media_assets' AND policyname = 'media_assets_insert') THEN
    CREATE POLICY media_assets_insert ON public.media_assets FOR INSERT TO authenticated WITH CHECK ((SELECT private.has_permission('properties.create')) OR (SELECT private.has_permission('settings.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'media_assets' AND policyname = 'media_assets_update') THEN
    CREATE POLICY media_assets_update ON public.media_assets FOR UPDATE TO authenticated USING ((SELECT private.has_permission('properties.create')) OR (SELECT private.has_permission('settings.manage'))) WITH CHECK ((SELECT private.has_permission('properties.create')) OR (SELECT private.has_permission('settings.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'media_assets' AND policyname = 'media_assets_delete') THEN
    CREATE POLICY media_assets_delete ON public.media_assets FOR DELETE TO authenticated USING ((SELECT private.has_permission('properties.delete')) OR (SELECT private.has_permission('properties.create')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'audit_logs' AND policyname = 'audit_logs_select') THEN
    CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT TO authenticated USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'audit_logs' AND policyname = 'audit_logs_insert') THEN
    CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_active_staff()) AND actor_auth_id = (SELECT auth.uid()));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 7. Realtime Publication Configuration
-- ---------------------------------------------------------------------------
ALTER TABLE public.staff_profiles REPLICA IDENTITY FULL;
ALTER TABLE public.app_settings REPLICA IDENTITY FULL;
ALTER TABLE public.property_types REPLICA IDENTITY FULL;
ALTER TABLE public.site_position_options REPLICA IDENTITY FULL;
ALTER TABLE public.code_counters REPLICA IDENTITY FULL;
ALTER TABLE public.partners REPLICA IDENTITY FULL;
ALTER TABLE public.external_brokers REPLICA IDENTITY FULL;
ALTER TABLE public.properties REPLICA IDENTITY FULL;
ALTER TABLE public.customer_requests REPLICA IDENTITY FULL;
ALTER TABLE public.share_links REPLICA IDENTITY FULL;
ALTER TABLE public.notifications REPLICA IDENTITY FULL;
ALTER TABLE public.media_assets REPLICA IDENTITY FULL;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'staff_profiles',
    'app_settings',
    'property_types',
    'site_position_options',
    'code_counters',
    'partners',
    'external_brokers',
    'properties',
    'customer_requests',
    'share_links',
    'notifications',
    'media_assets'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 8. Supabase Storage Bucket & Policies (property-media)
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-media',
  'property-media',
  true,
  52428800,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/svg+xml',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'application/pdf'
  ]
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'villa_media_select') THEN
    CREATE POLICY villa_media_select ON storage.objects
      FOR SELECT TO authenticated
      USING (bucket_id = 'property-media' AND (SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'villa_media_insert') THEN
    CREATE POLICY villa_media_insert ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'property-media' AND (SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'villa_media_update') THEN
    CREATE POLICY villa_media_update ON storage.objects
      FOR UPDATE TO authenticated
      USING (bucket_id = 'property-media' AND (SELECT private.is_active_staff()))
      WITH CHECK (bucket_id = 'property-media' AND (SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'villa_media_delete') THEN
    CREATE POLICY villa_media_delete ON storage.objects
      FOR DELETE TO authenticated
      USING (
        bucket_id = 'property-media'
        AND (
          (SELECT private.has_permission('properties.delete'))
          OR (SELECT private.has_permission('properties.create'))
        )
      );
  END IF;
END $$;
