-- Villa Real Estate Platform — Stage 1: Unified Contracts, Accounting Transactions, Granular Permissions & Backend Validation
-- Non-destructive & idempotent migration (purely additive).

-- ---------------------------------------------------------------------------
-- 1. Extend public.contracts for exchange deals, under_review status, dates & approval audit
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  c_name text;
BEGIN
  FOR c_name IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.contracts'::regclass
      AND contype = 'c'
      AND (pg_get_constraintdef(oid) LIKE '%deal_type%' OR pg_get_constraintdef(oid) LIKE '%status%')
  LOOP
    EXECUTE format('ALTER TABLE public.contracts DROP CONSTRAINT IF EXISTS %I', c_name);
  END LOOP;
END $$;

ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS end_date date,
  ADD COLUMN IF NOT EXISTS approved_by_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

ALTER TABLE public.contracts
  ADD CONSTRAINT contracts_deal_type_chk CHECK (deal_type IN ('sale', 'rent', 'exchange')),
  ADD CONSTRAINT contracts_status_chk CHECK (status IN ('draft', 'under_review', 'active', 'completed', 'cancelled'));

-- Backend validation trigger for contracts
CREATE OR REPLACE FUNCTION public.validate_contract_record()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF COALESCE(NEW.deal_amount, 0) < 0 THEN
    RAISE EXCEPTION 'قيمة الصفقة لا يمكن أن تكون سالبة';
  END IF;
  IF COALESCE(NEW.gross_commission, 0) < 0 OR COALESCE(NEW.collected_amount, 0) < 0 THEN
    RAISE EXCEPTION 'قيم العمولات والتحصيل لا يمكن أن تكون سالبة';
  END IF;
  IF NEW.start_date IS NOT NULL AND NEW.end_date IS NOT NULL AND NEW.end_date < NEW.start_date THEN
    RAISE EXCEPTION 'تاريخ نهاية العقد يجب أن يكون بعد تاريخ البداية';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_contract_record ON public.contracts;
CREATE TRIGGER trg_validate_contract_record
  BEFORE INSERT OR UPDATE ON public.contracts
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_contract_record();

-- ---------------------------------------------------------------------------
-- 2. Extend public.properties with purpose & backend validation trigger
-- ---------------------------------------------------------------------------
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'sale',
  ADD COLUMN IF NOT EXISTS house_number text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS plot_number text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION public.validate_property_record()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF COALESCE(NEW.purpose, 'sale') NOT IN ('sale', 'rent', 'exchange') THEN
    RAISE EXCEPTION 'نوع المعاملة غير صالح (يجب أن يكون بيع أو إيجار أو مقايضة)';
  END IF;

  IF COALESCE(NEW.is_draft, false) = false THEN
    IF btrim(COALESCE(NEW.governorate, '')) = '' OR btrim(COALESCE(NEW.area, '')) = '' THEN
      RAISE EXCEPTION 'المحافظة والمنطقة حقول إلزامية لحفظ العقار';
    END IF;
    -- Enforce house_number & plot_number on new non-draft inserts (preserve legacy rows on update)
    IF TG_OP = 'INSERT' THEN
      IF btrim(COALESCE(NEW.plot_number, NEW.data->>'plotNumber', '')) = ''
         OR btrim(COALESCE(NEW.house_number, NEW.data->>'houseNumber', '')) = '' THEN
        RAISE EXCEPTION 'رقم المنزل ورقم القسيمة حقول إلزامية عند إضافة عقار جديد';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_property_record ON public.properties;
CREATE TRIGGER trg_validate_property_record
  BEFORE INSERT OR UPDATE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_property_record();

-- ---------------------------------------------------------------------------
-- 3. Unified Accounting Transactions Table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.accounting_transactions (
  id text PRIMARY KEY,
  code text NOT NULL,
  contract_id text REFERENCES public.contracts(id) ON UPDATE CASCADE ON DELETE SET NULL,
  property_id text REFERENCES public.properties(id) ON UPDATE CASCADE ON DELETE SET NULL,
  request_id text REFERENCES public.customer_requests(id) ON UPDATE CASCADE ON DELETE SET NULL,
  staff_id text REFERENCES public.staff_profiles(id) ON UPDATE CASCADE ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'income' CHECK (kind IN ('income', 'expense', 'payment', 'tax', 'fee')),
  category text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0 CHECK (amount >= 0),
  tx_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  status text NOT NULL DEFAULT 'due' CHECK (status IN ('draft', 'under_review', 'due', 'paid', 'cancelled')),
  payment_method text NOT NULL DEFAULT '',
  reference_no text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS accounting_tx_code_uidx
  ON public.accounting_transactions (upper(code))
  WHERE status <> 'draft' AND code <> '';
CREATE INDEX IF NOT EXISTS accounting_tx_contract_idx ON public.accounting_transactions (contract_id);
CREATE INDEX IF NOT EXISTS accounting_tx_property_idx ON public.accounting_transactions (property_id);
CREATE INDEX IF NOT EXISTS accounting_tx_date_status_idx ON public.accounting_transactions (tx_date DESC, status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_accounting_transactions_version'
      AND tgrelid = 'public.accounting_transactions'::regclass
  ) THEN
    CREATE TRIGGER trg_accounting_transactions_version
      BEFORE UPDATE ON public.accounting_transactions
      FOR EACH ROW
      EXECUTE FUNCTION public.bump_row_version();
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.allocate_transaction_code(p_prefix text DEFAULT 'TX')
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_next bigint;
  v_clean text := upper(regexp_replace(COALESCE(NULLIF(trim(p_prefix), ''), 'TX'), '[^A-Za-z0-9]', '', 'g'));
BEGIN
  IF NOT private.is_active_staff() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF v_clean = '' THEN v_clean := 'TX'; END IF;

  INSERT INTO public.code_counters (type_id, prefix, next_number)
  VALUES ('tx_' || lower(v_clean), v_clean, 1)
  ON CONFLICT (type_id) DO NOTHING;

  UPDATE public.code_counters
  SET next_number = next_number + 1, updated_at = now()
  WHERE type_id = 'tx_' || lower(v_clean)
  RETURNING next_number - 1 INTO v_next;

  RETURN v_clean || '-' || lpad(v_next::text, 4, '0');
END;
$$;

ALTER TABLE public.accounting_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "accounting_select_authorized" ON public.accounting_transactions;
CREATE POLICY "accounting_select_authorized"
  ON public.accounting_transactions FOR SELECT TO authenticated
  USING (
    private.has_permission('accounting.view')
    OR private.has_permission('accounting.manage')
    OR private.has_permission('contracts.view')
  );

DROP POLICY IF EXISTS "accounting_insert_authorized" ON public.accounting_transactions;
CREATE POLICY "accounting_insert_authorized"
  ON public.accounting_transactions FOR INSERT TO authenticated
  WITH CHECK (
    private.has_permission('accounting.manage')
    OR private.has_permission('contracts.manage')
  );

DROP POLICY IF EXISTS "accounting_update_authorized" ON public.accounting_transactions;
CREATE POLICY "accounting_update_authorized"
  ON public.accounting_transactions FOR UPDATE TO authenticated
  USING (
    private.has_permission('accounting.manage')
    OR private.has_permission('accounting.approve')
    OR private.has_permission('contracts.manage')
  )
  WITH CHECK (
    private.has_permission('accounting.manage')
    OR private.has_permission('accounting.approve')
    OR private.has_permission('contracts.manage')
  );

DROP POLICY IF EXISTS "accounting_delete_authorized" ON public.accounting_transactions;
CREATE POLICY "accounting_delete_authorized"
  ON public.accounting_transactions FOR DELETE TO authenticated
  USING (
    private.has_permission('accounting.manage')
    OR private.has_permission('contracts.delete')
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.accounting_transactions;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Backfill new granular permissions on admin & sales_manager (safe, additive)
-- ---------------------------------------------------------------------------
UPDATE public.staff_profiles
SET permissions = (
  SELECT jsonb_agg(DISTINCT x)
  FROM jsonb_array_elements_text(
    COALESCE(permissions, '[]'::jsonb) ||
    '["contracts.approve","contracts.export","accounting.view","accounting.manage","accounting.approve","accounting.export","commissions.view","commissions.manage","commissions.approve","properties.edit","properties.export"]'::jsonb
  ) AS x
)
WHERE role IN ('admin', 'sales_manager') AND active = true;

REVOKE ALL ON FUNCTION public.allocate_transaction_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.allocate_transaction_code(text) TO authenticated;
