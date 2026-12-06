-- Villa Real Estate Platform — Contracts, Deals & Commissions Module
-- Non-destructive & idempotent migration (purely additive, no DROP / TRUNCATE).

-- ---------------------------------------------------------------------------
-- 1. Contracts & Commissions Table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contracts (
  id text PRIMARY KEY,
  code text NOT NULL,
  deal_type text NOT NULL DEFAULT 'sale' CHECK (deal_type IN ('sale', 'rent')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'completed', 'cancelled')),
  collection_status text NOT NULL DEFAULT 'pending' CHECK (collection_status IN ('pending', 'partial', 'collected')),
  contract_date date NOT NULL DEFAULT CURRENT_DATE,
  property_id text REFERENCES public.properties(id) ON UPDATE CASCADE ON DELETE SET NULL,
  request_id text REFERENCES public.customer_requests(id) ON UPDATE CASCADE ON DELETE SET NULL,
  marketer_id text REFERENCES public.staff_profiles(id) ON UPDATE CASCADE ON DELETE SET NULL,
  partner_id text REFERENCES public.partners(id) ON UPDATE CASCADE ON DELETE SET NULL,
  external_broker_id text REFERENCES public.external_brokers(id) ON UPDATE CASCADE ON DELETE SET NULL,
  deal_amount numeric NOT NULL DEFAULT 0,
  gross_commission numeric NOT NULL DEFAULT 0,
  office_net_share numeric NOT NULL DEFAULT 0,
  marketer_share numeric NOT NULL DEFAULT 0,
  partner_share numeric NOT NULL DEFAULT 0,
  collected_amount numeric NOT NULL DEFAULT 0,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS contracts_code_active_uidx
  ON public.contracts (upper(code))
  WHERE status <> 'draft' AND code <> '';
CREATE INDEX IF NOT EXISTS contracts_property_id_idx ON public.contracts (property_id);
CREATE INDEX IF NOT EXISTS contracts_request_id_idx ON public.contracts (request_id);
CREATE INDEX IF NOT EXISTS contracts_marketer_id_idx ON public.contracts (marketer_id);
CREATE INDEX IF NOT EXISTS contracts_partner_id_idx ON public.contracts (partner_id);
CREATE INDEX IF NOT EXISTS contracts_external_broker_id_idx ON public.contracts (external_broker_id);
CREATE INDEX IF NOT EXISTS contracts_date_status_idx ON public.contracts (contract_date DESC, status);

-- ---------------------------------------------------------------------------
-- 2. Optimistic Row Versioning Trigger & Atomic Contract Code Allocation
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_contracts_version'
      AND tgrelid = 'public.contracts'::regclass
  ) THEN
    CREATE TRIGGER trg_contracts_version
      BEFORE UPDATE ON public.contracts
      FOR EACH ROW
      EXECUTE FUNCTION public.bump_row_version();
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.allocate_contract_code(p_prefix text DEFAULT 'CN')
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_prefix text := upper(trim(COALESCE(NULLIF(p_prefix, ''), 'CN')));
  v_max_existing integer := 0;
  v_next integer;
BEGIN
  SELECT COALESCE(MAX((substring(upper(code) FROM '^' || v_prefix || '-(\d+)$'))::integer), 0)
    INTO v_max_existing
  FROM public.contracts
  WHERE status <> 'draft'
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

GRANT EXECUTE ON FUNCTION public.allocate_contract_code(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Table Privileges & Row Level Security (RLS)
-- ---------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.contracts TO authenticated;
GRANT ALL ON TABLE public.contracts TO service_role;

ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'contracts' AND policyname = 'contracts_select') THEN
    CREATE POLICY contracts_select ON public.contracts
      FOR SELECT TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'contracts' AND policyname = 'contracts_insert') THEN
    CREATE POLICY contracts_insert ON public.contracts
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT private.has_permission('contracts.manage')) OR (SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'contracts' AND policyname = 'contracts_update') THEN
    CREATE POLICY contracts_update ON public.contracts
      FOR UPDATE TO authenticated
      USING ((SELECT private.has_permission('contracts.manage')) OR (SELECT private.has_permission('properties.create')))
      WITH CHECK ((SELECT private.has_permission('contracts.manage')) OR (SELECT private.has_permission('properties.create')));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'contracts' AND policyname = 'contracts_delete') THEN
    CREATE POLICY contracts_delete ON public.contracts
      FOR DELETE TO authenticated
      USING ((SELECT private.has_permission('contracts.delete')) OR (SELECT private.has_permission('properties.delete')));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Backfill Contract Permissions on Existing Staff Profiles
-- ---------------------------------------------------------------------------
UPDATE public.staff_profiles sp
SET permissions = (
  SELECT COALESCE(jsonb_agg(DISTINCT elem ORDER BY elem), '[]'::jsonb)
  FROM (
    SELECT jsonb_array_elements_text(COALESCE(sp.permissions, '[]'::jsonb)) AS elem
    UNION ALL
    SELECT unnest(
      CASE
        WHEN sp.role = 'admin' THEN ARRAY['contracts.view', 'contracts.manage', 'contracts.delete']
        WHEN sp.role IN ('sales_manager', 'broker') THEN ARRAY['contracts.view', 'contracts.manage']
        WHEN sp.role = 'viewer' THEN ARRAY['contracts.view']
        ELSE ARRAY[]::text[]
      END
    ) AS elem
  ) s
)
WHERE (sp.role = 'admin' AND NOT (COALESCE(sp.permissions, '[]'::jsonb) @> '["contracts.view","contracts.manage","contracts.delete"]'::jsonb))
   OR (sp.role IN ('sales_manager', 'broker') AND NOT (COALESCE(sp.permissions, '[]'::jsonb) @> '["contracts.view","contracts.manage"]'::jsonb))
   OR (sp.role = 'viewer' AND NOT (COALESCE(sp.permissions, '[]'::jsonb) ? 'contracts.view'));

-- ---------------------------------------------------------------------------
-- 5. Realtime Publication Configuration
-- ---------------------------------------------------------------------------
ALTER TABLE public.contracts REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'contracts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.contracts;
  END IF;
END $$;
