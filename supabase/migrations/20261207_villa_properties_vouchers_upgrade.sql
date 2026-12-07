-- Villa Real Estate Platform — Non-Destructive Properties & Vouchers Upgrade
-- Rollback instructions (manual only if ever needed, never auto-run):
--   ALTER PUBLICATION supabase_realtime DROP TABLE IF EXISTS public.vouchers;
--   DROP FUNCTION IF EXISTS public.cancel_voucher(text, text, text);
--   DROP FUNCTION IF EXISTS public.issue_voucher(jsonb);
--   DROP TRIGGER IF EXISTS trg_vouchers_immutability ON public.vouchers;
--   DROP FUNCTION IF EXISTS public.enforce_voucher_immutability();
--   DROP TABLE IF EXISTS public.vouchers;
--   DROP TABLE IF EXISTS public.voucher_counters;
--   DROP INDEX IF EXISTS public.properties_plot_no_unique_idx;
--   ALTER TABLE public.properties
--     DROP CONSTRAINT IF EXISTS properties_plot_no_digits_chk,
--     DROP COLUMN IF EXISTS kroki_file_type,
--     DROP COLUMN IF EXISTS kroki_file_url,
--     DROP COLUMN IF EXISTS property_image_url,
--     DROP COLUMN IF EXISTS exchange_target_specs,
--     DROP COLUMN IF EXISTS exchange_offered_specs,
--     DROP COLUMN IF EXISTS rent_unit_type,
--     DROP COLUMN IF EXISTS owner_phone,
--     DROP COLUMN IF EXISTS owner_or_contact_name,
--     DROP COLUMN IF EXISTS property_category,
--     DROP COLUMN IF EXISTS plot_no;

-- 1) Additive columns on public.properties (preserving all existing rows)
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS plot_no text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS property_category text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS owner_or_contact_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS owner_phone text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS rent_unit_type text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS exchange_offered_specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS exchange_target_specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS property_image_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS kroki_file_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS kroki_file_type text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'properties_plot_no_digits_chk'
      AND conrelid = 'public.properties'::regclass
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_plot_no_digits_chk
      CHECK (plot_no = '' OR plot_no ~ '^[0-9]{1,8}$');
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS properties_plot_no_unique_idx
  ON public.properties (plot_no)
  WHERE plot_no IS NOT NULL AND plot_no <> '' AND is_draft = false;

-- 2) Independent server-safe sequential counters for receipt & payment vouchers
CREATE TABLE IF NOT EXISTS public.voucher_counters (
  voucher_type text PRIMARY KEY CHECK (voucher_type IN ('receipt', 'payment')),
  prefix text NOT NULL,
  last_number integer NOT NULL DEFAULT 0 CHECK (last_number >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.voucher_counters (voucher_type, prefix, last_number)
VALUES
  ('receipt', 'ق', 0),
  ('payment', 'ص', 0)
ON CONFLICT (voucher_type) DO NOTHING;

-- 3) Vouchers table (سند قبض / سند صرف)
CREATE TABLE IF NOT EXISTS public.vouchers (
  id text PRIMARY KEY,
  voucher_type text NOT NULL CHECK (voucher_type IN ('receipt', 'payment')),
  voucher_number text NOT NULL UNIQUE,
  seq_number integer NOT NULL CHECK (seq_number > 0),
  voucher_date date NOT NULL DEFAULT CURRENT_DATE,
  amount numeric(14, 3) NOT NULL CHECK (amount > 0),
  amount_words text NOT NULL CHECK (btrim(amount_words) <> ''),
  party_name text NOT NULL CHECK (btrim(party_name) <> ''),
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'cheque', 'bank_transfer')),
  cheque_number text NOT NULL DEFAULT '',
  bank_name text NOT NULL DEFAULT '',
  reference_number text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  linked_type text NOT NULL DEFAULT 'none' CHECK (linked_type IN ('none', 'property', 'contract', 'commission')),
  linked_id text,
  linked_label text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'cancelled')),
  cancel_reason text NOT NULL DEFAULT '',
  cancelled_at timestamptz,
  cancelled_by uuid,
  cancelled_by_name text NOT NULL DEFAULT '',
  issued_by uuid,
  issued_by_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vouchers_cheque_fields_chk CHECK (
    payment_method <> 'cheque' OR (btrim(cheque_number) <> '' AND btrim(bank_name) <> '')
  ),
  CONSTRAINT vouchers_bank_ref_chk CHECK (
    payment_method <> 'bank_transfer' OR btrim(reference_number) <> ''
  ),
  CONSTRAINT vouchers_cancel_reason_chk CHECK (
    status <> 'cancelled' OR btrim(cancel_reason) <> ''
  )
);

CREATE INDEX IF NOT EXISTS vouchers_type_seq_idx ON public.vouchers (voucher_type, seq_number DESC);
CREATE INDEX IF NOT EXISTS vouchers_date_idx ON public.vouchers (voucher_date DESC);
CREATE INDEX IF NOT EXISTS vouchers_status_idx ON public.vouchers (status);

-- 4) Immutability trigger: forbid DELETE and forbid UPDATE except issued -> cancelled with reason
CREATE OR REPLACE FUNCTION public.enforce_voucher_immutability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'حذف السندات غير مسموح به نهائياً؛ يمكن إلغاء السند فقط مع ذكر السبب.';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'cancelled' THEN
      RAISE EXCEPTION 'لا يمكن تعديل سند ملغي.';
    END IF;

    IF NEW.status <> 'cancelled' THEN
      RAISE EXCEPTION 'لا يمكن تعديل بيانات السند بعد إصداره؛ يمكن إلغاؤه فقط.';
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.voucher_type IS DISTINCT FROM OLD.voucher_type
       OR NEW.voucher_number IS DISTINCT FROM OLD.voucher_number
       OR NEW.seq_number IS DISTINCT FROM OLD.seq_number
       OR NEW.voucher_date IS DISTINCT FROM OLD.voucher_date
       OR NEW.amount IS DISTINCT FROM OLD.amount
       OR NEW.amount_words IS DISTINCT FROM OLD.amount_words
       OR NEW.party_name IS DISTINCT FROM OLD.party_name
       OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
       OR NEW.cheque_number IS DISTINCT FROM OLD.cheque_number
       OR NEW.bank_name IS DISTINCT FROM OLD.bank_name
       OR NEW.reference_number IS DISTINCT FROM OLD.reference_number
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.linked_type IS DISTINCT FROM OLD.linked_type
       OR NEW.linked_id IS DISTINCT FROM OLD.linked_id
       OR NEW.linked_label IS DISTINCT FROM OLD.linked_label
       OR NEW.issued_by IS DISTINCT FROM OLD.issued_by
       OR NEW.issued_by_name IS DISTINCT FROM OLD.issued_by_name
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'لا يمكن تعديل الحقول الأساسية للسند عند الإلغاء.';
    END IF;

    IF btrim(coalesce(NEW.cancel_reason, '')) = '' THEN
      RAISE EXCEPTION 'يجب إدخال سبب إلغاء السند.';
    END IF;

    NEW.cancelled_at := COALESCE(NEW.cancelled_at, now());
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_vouchers_immutability'
      AND tgrelid = 'public.vouchers'::regclass
  ) THEN
    CREATE TRIGGER trg_vouchers_immutability
      BEFORE UPDATE OR DELETE ON public.vouchers
      FOR EACH ROW
      EXECUTE FUNCTION public.enforce_voucher_immutability();
  END IF;
END $$;

-- 5) Server-safe atomic RPCs for issuing and cancelling vouchers
CREATE OR REPLACE FUNCTION public.issue_voucher(p_payload jsonb)
RETURNS public.vouchers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_type text;
  v_prefix text;
  v_seq integer;
  v_voucher_number text;
  v_id text;
  v_date date;
  v_amount numeric(14, 3);
  v_amount_words text;
  v_party_name text;
  v_method text;
  v_cheque_no text;
  v_bank_name text;
  v_ref_no text;
  v_desc text;
  v_linked_type text;
  v_linked_id text;
  v_linked_label text;
  v_issued_by_name text;
  v_row public.vouchers;
BEGIN
  IF NOT private.is_active_staff() THEN
    RAISE EXCEPTION 'غير مصرح بإصدار السندات.';
  END IF;

  v_type := lower(btrim(coalesce(p_payload->>'voucher_type', '')));
  IF v_type NOT IN ('receipt', 'payment') THEN
    RAISE EXCEPTION 'نوع السند غير صالح.';
  END IF;

  v_date := COALESCE(NULLIF(btrim(coalesce(p_payload->>'voucher_date', '')), '')::date, CURRENT_DATE);
  v_amount := ROUND(COALESCE(NULLIF(btrim(coalesce(p_payload->>'amount', '')), '')::numeric, 0), 3);
  IF v_amount <= 0 THEN
    RAISE EXCEPTION 'المبلغ يجب أن يكون أكبر من صفر.';
  END IF;

  v_amount_words := btrim(coalesce(p_payload->>'amount_words', ''));
  IF v_amount_words = '' THEN
    RAISE EXCEPTION 'تفقيط المبلغ مطلوب.';
  END IF;

  v_party_name := btrim(coalesce(p_payload->>'party_name', ''));
  IF v_party_name = '' THEN
    RAISE EXCEPTION 'اسم الطرف الآخر مطلوب.';
  END IF;

  v_method := lower(btrim(coalesce(p_payload->>'payment_method', 'cash')));
  IF v_method NOT IN ('cash', 'cheque', 'bank_transfer') THEN
    RAISE EXCEPTION 'طريقة الدفع غير صالحة.';
  END IF;

  v_cheque_no := btrim(coalesce(p_payload->>'cheque_number', ''));
  v_bank_name := btrim(coalesce(p_payload->>'bank_name', ''));
  v_ref_no := btrim(coalesce(p_payload->>'reference_number', ''));
  IF v_method = 'cheque' AND (v_cheque_no = '' OR v_bank_name = '') THEN
    RAISE EXCEPTION 'رقم الشيك واسم البنك مطلوبان عند الدفع بشيك.';
  END IF;
  IF v_method = 'bank_transfer' AND v_ref_no = '' THEN
    RAISE EXCEPTION 'رقم المرجع مطلوب عند التحويل البنكي.';
  END IF;

  v_desc := btrim(coalesce(p_payload->>'description', ''));
  v_linked_type := lower(btrim(coalesce(p_payload->>'linked_type', 'none')));
  IF v_linked_type NOT IN ('none', 'property', 'contract', 'commission') THEN
    v_linked_type := 'none';
  END IF;
  v_linked_id := NULLIF(btrim(coalesce(p_payload->>'linked_id', '')), '');
  v_linked_label := btrim(coalesce(p_payload->>'linked_label', ''));
  v_issued_by_name := btrim(coalesce(p_payload->>'issued_by_name', ''));

  UPDATE public.voucher_counters
  SET last_number = last_number + 1,
      updated_at = now()
  WHERE voucher_type = v_type
  RETURNING prefix, last_number INTO v_prefix, v_seq;

  IF v_seq IS NULL THEN
    RAISE EXCEPTION 'تعذر توليد الرقم التسلسلي للسند.';
  END IF;

  v_voucher_number := v_prefix || '-' || lpad(v_seq::text, 4, '0');
  v_id := 'vch_' || replace(gen_random_uuid()::text, '-', '');

  INSERT INTO public.vouchers (
    id, voucher_type, voucher_number, seq_number, voucher_date,
    amount, amount_words, party_name, payment_method,
    cheque_number, bank_name, reference_number, description,
    linked_type, linked_id, linked_label,
    status, issued_by, issued_by_name
  ) VALUES (
    v_id, v_type, v_voucher_number, v_seq, v_date,
    v_amount, v_amount_words, v_party_name, v_method,
    v_cheque_no, v_bank_name, v_ref_no, v_desc,
    v_linked_type, v_linked_id, v_linked_label,
    'issued', auth.uid(), v_issued_by_name
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_voucher(
  p_id text,
  p_reason text,
  p_cancelled_by_name text DEFAULT ''
)
RETURNS public.vouchers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  v_reason text;
  v_row public.vouchers;
BEGIN
  IF NOT private.is_active_staff() THEN
    RAISE EXCEPTION 'غير مصرح بإلغاء السندات.';
  END IF;

  v_reason := btrim(coalesce(p_reason, ''));
  IF v_reason = '' THEN
    RAISE EXCEPTION 'يجب إدخال سبب إلغاء السند.';
  END IF;

  UPDATE public.vouchers
  SET status = 'cancelled',
      cancel_reason = v_reason,
      cancelled_at = now(),
      cancelled_by = auth.uid(),
      cancelled_by_name = btrim(coalesce(p_cancelled_by_name, '')),
      updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'السند المطلوب غير موجود.';
  END IF;

  RETURN v_row;
END;
$$;

-- 6) RLS policies & grants
ALTER TABLE public.voucher_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vouchers ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'voucher_counters' AND policyname = 'voucher_counters_select'
  ) THEN
    CREATE POLICY voucher_counters_select
      ON public.voucher_counters
      FOR SELECT
      TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'vouchers' AND policyname = 'vouchers_select'
  ) THEN
    CREATE POLICY vouchers_select
      ON public.vouchers
      FOR SELECT
      TO authenticated
      USING ((SELECT private.is_active_staff()));
  END IF;
END $$;

GRANT SELECT ON public.voucher_counters TO authenticated;
GRANT SELECT ON public.vouchers TO authenticated;
GRANT EXECUTE ON FUNCTION public.issue_voucher(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_voucher(text, text, text) TO authenticated;

-- 7) Realtime for vouchers
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.vouchers;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
