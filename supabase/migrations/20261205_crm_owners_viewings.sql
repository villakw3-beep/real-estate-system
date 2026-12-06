-- Villa Real Estate Platform — Owners Directory (RBAC-Protected) & Property Viewings Calendar
-- Non-destructive & idempotent migration (purely additive, no DROP / TRUNCATE).

-- ---------------------------------------------------------------------------
-- 1. Owners Table (Strict RBAC: only staff with owners.view / owners.manage)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.owners (
  id text PRIMARY KEY,
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  civil_id text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid
);

CREATE INDEX IF NOT EXISTS owners_updated_at_idx ON public.owners (updated_at DESC);
CREATE INDEX IF NOT EXISTS owners_name_idx ON public.owners (name);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_owners_version'
      AND tgrelid = 'public.owners'::regclass
  ) THEN
    CREATE TRIGGER trg_owners_version
      BEFORE UPDATE ON public.owners
      FOR EACH ROW
      EXECUTE FUNCTION public.bump_row_version();
  END IF;
END $$;

REVOKE ALL ON TABLE public.owners FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.owners TO authenticated;
GRANT ALL ON TABLE public.owners TO service_role;

ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'owners' AND policyname = 'owners_select') THEN
    CREATE POLICY owners_select ON public.owners
      FOR SELECT TO authenticated
      USING ((SELECT private.has_permission('owners.view')) OR (SELECT private.has_permission('owners.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'owners' AND policyname = 'owners_insert') THEN
    CREATE POLICY owners_insert ON public.owners
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT private.has_permission('owners.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'owners' AND policyname = 'owners_update') THEN
    CREATE POLICY owners_update ON public.owners
      FOR UPDATE TO authenticated
      USING ((SELECT private.has_permission('owners.manage')))
      WITH CHECK ((SELECT private.has_permission('owners.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'owners' AND policyname = 'owners_delete') THEN
    CREATE POLICY owners_delete ON public.owners
      FOR DELETE TO authenticated
      USING ((SELECT private.has_permission('owners.manage')));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Property Viewings & Appointments Calendar Table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.viewings (
  id text PRIMARY KEY,
  property_id text REFERENCES public.properties(id) ON UPDATE CASCADE ON DELETE SET NULL,
  request_id text REFERENCES public.customer_requests(id) ON UPDATE CASCADE ON DELETE SET NULL,
  marketer_id text REFERENCES public.staff_profiles(id) ON UPDATE CASCADE ON DELETE SET NULL,
  client_name text NOT NULL DEFAULT '',
  client_phone text NOT NULL DEFAULT '',
  viewing_date date NOT NULL DEFAULT CURRENT_DATE,
  viewing_time text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'interested', 'negotiating', 'not_suitable', 'cancelled')),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid
);

CREATE INDEX IF NOT EXISTS viewings_property_id_idx ON public.viewings (property_id);
CREATE INDEX IF NOT EXISTS viewings_request_id_idx ON public.viewings (request_id);
CREATE INDEX IF NOT EXISTS viewings_marketer_id_idx ON public.viewings (marketer_id);
CREATE INDEX IF NOT EXISTS viewings_date_status_idx ON public.viewings (viewing_date DESC, status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_viewings_version'
      AND tgrelid = 'public.viewings'::regclass
  ) THEN
    CREATE TRIGGER trg_viewings_version
      BEFORE UPDATE ON public.viewings
      FOR EACH ROW
      EXECUTE FUNCTION public.bump_row_version();
  END IF;
END $$;

REVOKE ALL ON TABLE public.viewings FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.viewings TO authenticated;
GRANT ALL ON TABLE public.viewings TO service_role;

ALTER TABLE public.viewings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'viewings' AND policyname = 'viewings_select') THEN
    CREATE POLICY viewings_select ON public.viewings
      FOR SELECT TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'viewings' AND policyname = 'viewings_insert') THEN
    CREATE POLICY viewings_insert ON public.viewings
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT private.has_permission('requests.create')) OR (SELECT private.has_permission('properties.create')) OR (SELECT private.has_permission('contracts.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'viewings' AND policyname = 'viewings_update') THEN
    CREATE POLICY viewings_update ON public.viewings
      FOR UPDATE TO authenticated
      USING ((SELECT private.has_permission('requests.create')) OR (SELECT private.has_permission('properties.create')) OR (SELECT private.has_permission('contracts.manage')))
      WITH CHECK ((SELECT private.has_permission('requests.create')) OR (SELECT private.has_permission('properties.create')) OR (SELECT private.has_permission('contracts.manage')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'viewings' AND policyname = 'viewings_delete') THEN
    CREATE POLICY viewings_delete ON public.viewings
      FOR DELETE TO authenticated
      USING ((SELECT private.has_permission('requests.create')) OR (SELECT private.has_permission('properties.delete')) OR (SELECT private.has_permission('contracts.delete')));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Backfill Owners Permissions for Admin & Sales Manager Only
-- ---------------------------------------------------------------------------
UPDATE public.staff_profiles sp
SET permissions = (
  SELECT COALESCE(jsonb_agg(DISTINCT elem ORDER BY elem), '[]'::jsonb)
  FROM (
    SELECT jsonb_array_elements_text(COALESCE(sp.permissions, '[]'::jsonb)) AS elem
    UNION ALL
    SELECT unnest(ARRAY['owners.view', 'owners.manage']) AS elem
  ) s
)
WHERE sp.role IN ('admin', 'sales_manager')
  AND NOT (COALESCE(sp.permissions, '[]'::jsonb) @> '["owners.view","owners.manage"]'::jsonb);

-- ---------------------------------------------------------------------------
-- 4. Realtime Publication Configuration
-- ---------------------------------------------------------------------------
ALTER TABLE public.owners REPLICA IDENTITY FULL;
ALTER TABLE public.viewings REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'owners'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.owners;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'viewings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.viewings;
  END IF;
END $$;
