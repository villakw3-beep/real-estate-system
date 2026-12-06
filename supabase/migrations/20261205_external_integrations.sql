-- Villa Real Estate Platform — External Integrations Vault & Execution Logs
-- Non-destructive & idempotent migration (purely additive, no DROP / TRUNCATE).

-- ---------------------------------------------------------------------------
-- 1. Server-Only Integration Secrets Vault
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.integration_secrets (
  id text PRIMARY KEY DEFAULT 'default',
  paci_api_key text NOT NULL DEFAULT '',
  paci_api_endpoint text NOT NULL DEFAULT '',
  gemini_api_key text NOT NULL DEFAULT '',
  gemini_model text NOT NULL DEFAULT 'gemini-3.8-flash',
  whatsapp_token text NOT NULL DEFAULT '',
  whatsapp_phone_id text NOT NULL DEFAULT '',
  whatsapp_waba_id text NOT NULL DEFAULT '',
  whatsapp_default_template text NOT NULL DEFAULT 'hello_world',
  whatsapp_template_lang text NOT NULL DEFAULT 'en_US',
  whatsapp_send_mode text NOT NULL DEFAULT 'auto' CHECK (whatsapp_send_mode IN ('auto', 'cloud_api', 'wa_me')),
  webhook_url text NOT NULL DEFAULT '',
  webhook_secret text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

INSERT INTO public.integration_secrets (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- Strict lock-down: browser clients (anon / authenticated) can NEVER read or mutate API secrets directly.
-- Only Vercel server routes using service_role (which bypasses RLS) read/update this table.
REVOKE ALL ON TABLE public.integration_secrets FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.integration_secrets TO service_role;

ALTER TABLE public.integration_secrets ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'integration_secrets'
      AND policyname = 'integration_secrets_deny_clients'
  ) THEN
    CREATE POLICY integration_secrets_deny_clients
      ON public.integration_secrets
      FOR ALL TO anon, authenticated
      USING (false)
      WITH CHECK (false);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. External Integration Execution & Diagnostic Logs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.integration_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service text NOT NULL,
  action text NOT NULL,
  status text NOT NULL,
  http_status integer,
  latency_ms integer,
  summary text NOT NULL DEFAULT '',
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor_profile_id text REFERENCES public.staff_profiles(id) ON UPDATE CASCADE ON DELETE SET NULL,
  actor_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS integration_logs_created_idx
  ON public.integration_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS integration_logs_service_idx
  ON public.integration_logs (service, created_at DESC);
CREATE INDEX IF NOT EXISTS integration_logs_actor_profile_id_idx
  ON public.integration_logs (actor_profile_id);

REVOKE ALL ON TABLE public.integration_logs FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.integration_logs TO authenticated;
GRANT ALL ON TABLE public.integration_logs TO service_role;

ALTER TABLE public.integration_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'integration_logs'
      AND policyname = 'integration_logs_select'
  ) THEN
    CREATE POLICY integration_logs_select
      ON public.integration_logs
      FOR SELECT TO authenticated
      USING ((SELECT private.has_permission('settings.manage')));
  END IF;
END $$;
