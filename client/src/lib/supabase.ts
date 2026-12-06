import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase URL/ANON_KEY غير محدّدة في متغيرات البيئة (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)');
}

export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '');

export type Database = {
  public: {
    Tables: {
      properties: { Row: any; Insert: any; Update: any };
      customer_requests: { Row: any; Insert: any; Update: any };
      property_matches: { Row: any; Insert: any; Update: any };
      appointments: { Row: any; Insert: any; Update: any };
      deals: { Row: any; Insert: any; Update: any };
      government_renewals: { Row: any; Insert: any; Update: any };
      staff_profiles: { Row: any; Insert: any; Update: any };
    };
  };
};
