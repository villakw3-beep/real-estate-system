import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY!;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables');
}

/* Client بعامل الصلاحيات الخاصة بالمستخدم الحالي (المستخدم المسجل الدخول) */
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

/* عميل بـ service_role للعمليات الإدارية (يتجاوز RLS) — يُستخدم بعناية داخل المسارات المحمية */
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

export interface SupabaseUser {
  id: string;
  email: string | null;
  user_metadata?: Record<string, unknown>;
}
