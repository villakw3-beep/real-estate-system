-- Villa Real Estate Platform — Additive schema for matching, appointments, deals, government renewals
-- Idempotent (no DROP / REVOKE). Compatible with 20261203_villa_multi_user_sync.sql.

-- ---------------------------------------------------------------------------
-- 1. Matching (المطابقة بين العقارات وطلبات العملاء)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.property_matches (
  id text PRIMARY KEY,
  property_id text NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  client_request_id text NOT NULL REFERENCES public.customer_requests(id) ON DELETE CASCADE,
  score numeric NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  match_reason text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'suggested' CHECK (status IN ('suggested','contacted','accepted','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS property_matches_unique_idx
  ON public.property_matches (property_id, client_request_id);
CREATE INDEX IF NOT EXISTS property_matches_property_idx ON public.property_matches (property_id);
CREATE INDEX IF NOT EXISTS property_matches_client_idx ON public.property_matches (client_request_id);
CREATE INDEX IF NOT EXISTS property_matches_status_idx ON public.property_matches (status);
CREATE INDEX IF NOT EXISTS property_matches_updated_at_idx ON public.property_matches (updated_at DESC);

-- ---------------------------------------------------------------------------
-- 2. Appointments (المواعيد)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.appointments (
  id text PRIMARY KEY,
  property_id text NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  client_request_id text REFERENCES public.customer_requests(id) ON DELETE SET NULL,
  staff_id text REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','cancelled','no_show')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE INDEX IF NOT EXISTS appointments_property_idx ON public.appointments (property_id);
CREATE INDEX IF NOT EXISTS appointments_staff_idx ON public.appointments (staff_id);
CREATE INDEX IF NOT EXISTS appointments_scheduled_at_idx ON public.appointments (scheduled_at);
CREATE INDEX IF NOT EXISTS appointments_status_idx ON public.appointments (status);
CREATE INDEX IF NOT EXISTS appointments_updated_at_idx ON public.appointments (updated_at DESC);

-- ---------------------------------------------------------------------------
-- 3. Deals (الصفقات)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.deals (
  id text PRIMARY KEY,
  property_id text NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  client_request_id text REFERENCES public.customer_requests(id) ON DELETE SET NULL,
  staff_id text REFERENCES public.staff_profiles(id) ON DELETE SET NULL,
  type text NOT NULL DEFAULT 'sale' CHECK (type IN ('sale','rent')),
  price numeric NOT NULL DEFAULT 0,
  commission numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'KWD',
  contract_date date,
  expiry_date date,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','completed','cancelled')),
  contract_url text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE INDEX IF NOT EXISTS deals_property_idx ON public.deals (property_id);
CREATE INDEX IF NOT EXISTS deals_staff_idx ON public.deals (staff_id);
CREATE INDEX IF NOT EXISTS deals_status_idx ON public.deals (status);
CREATE INDEX IF NOT EXISTS deals_type_idx ON public.deals (type);
CREATE INDEX IF NOT EXISTS deals_updated_at_idx ON public.deals (updated_at DESC);

-- ---------------------------------------------------------------------------
-- 4. Government Renewals (التجديدات الحكومية)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.government_renewals (
  id text PRIMARY KEY,
  deal_id text NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  renewal_type text NOT NULL CHECK (renewal_type IN ('residency','commercial_registration','municipality','trade_license','other')),
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','overdue')),
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'KWD',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE INDEX IF NOT EXISTS government_renewals_deal_idx ON public.government_renewals (deal_id);
CREATE INDEX IF NOT EXISTS government_renewals_due_date_idx ON public.government_renewals (due_date);
CREATE INDEX IF NOT EXISTS government_renewals_status_idx ON public.government_renewals (status);
CREATE INDEX IF NOT EXISTS government_renewals_updated_at_idx ON public.government_renewals (updated_at DESC);


-- ---------------------------------------------------------------------------
-- 5. Row versioning triggers (same bump function as existing migration)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  rec record;
BEGIN
  FOR rec IN
    SELECT * FROM (VALUES
      ('property_matches', 'trg_property_matches_version'),
      ('appointments', 'trg_appointments_version'),
      ('deals', 'trg_deals_version'),
      ('government_renewals', 'trg_government_renewals_version')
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

-- ---------------------------------------------------------------------------
-- 6. Grants & Row Level Security (RLS)
-- ---------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

ALTER TABLE public.property_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.government_renewals ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='property_matches' AND policyname='property_matches_select') THEN
    CREATE POLICY property_matches_select ON public.property_matches FOR SELECT TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='property_matches' AND policyname='property_matches_insert') THEN
    CREATE POLICY property_matches_insert ON public.property_matches FOR INSERT TO authenticated
      WITH CHECK ((SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='property_matches' AND policyname='property_matches_update') THEN
    CREATE POLICY property_matches_update ON public.property_matches FOR UPDATE TO authenticated
      USING ((SELECT private.has_permission('properties.create')))
      WITH CHECK ((SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='property_matches' AND policyname='property_matches_delete') THEN
    CREATE POLICY property_matches_delete ON public.property_matches FOR DELETE TO authenticated
      USING ((SELECT private.has_permission('properties.delete')));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='appointments' AND policyname='appointments_select') THEN
    CREATE POLICY appointments_select ON public.appointments FOR SELECT TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='appointments' AND policyname='appointments_insert') THEN
    CREATE POLICY appointments_insert ON public.appointments FOR INSERT TO authenticated
      WITH CHECK ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='appointments' AND policyname='appointments_update') THEN
    CREATE POLICY appointments_update ON public.appointments FOR UPDATE TO authenticated
      USING ((SELECT private.is_active_staff()))
      WITH CHECK ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='appointments' AND policyname='appointments_delete') THEN
    CREATE POLICY appointments_delete ON public.appointments FOR DELETE TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='deals' AND policyname='deals_select') THEN
    CREATE POLICY deals_select ON public.deals FOR SELECT TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='deals' AND policyname='deals_insert') THEN
    CREATE POLICY deals_insert ON public.deals FOR INSERT TO authenticated
      WITH CHECK ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='deals' AND policyname='deals_update') THEN
    CREATE POLICY deals_update ON public.deals FOR UPDATE TO authenticated
      USING ((SELECT private.is_active_staff()))
      WITH CHECK ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='deals' AND policyname='deals_delete') THEN
    CREATE POLICY deals_delete ON public.deals FOR DELETE TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='government_renewals' AND policyname='government_renewals_select') THEN
    CREATE POLICY government_renewals_select ON public.government_renewals FOR SELECT TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='government_renewals' AND policyname='government_renewals_insert') THEN
    CREATE POLICY government_renewals_insert ON public.government_renewals FOR INSERT TO authenticated
      WITH CHECK ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='government_renewals' AND policyname='government_renewals_update') THEN
    CREATE POLICY government_renewals_update ON public.government_renewals FOR UPDATE TO authenticated
      USING ((SELECT private.is_active_staff()))
      WITH CHECK ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='government_renewals' AND policyname='government_renewals_delete') THEN
    CREATE POLICY government_renewals_delete ON public.government_renewals FOR DELETE TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;
END $$;


-- ---------------------------------------------------------------------------
-- 7. Realtime publication
-- ---------------------------------------------------------------------------
ALTER TABLE public.property_matches REPLICA IDENTITY FULL;
ALTER TABLE public.appointments REPLICA IDENTITY FULL;
ALTER TABLE public.deals REPLICA IDENTITY FULL;
ALTER TABLE public.government_renewals REPLICA IDENTITY FULL;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'property_matches',
    'appointments',
    'deals',
    'government_renewals'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

