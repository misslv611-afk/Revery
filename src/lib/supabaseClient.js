import { createClient } from '@supabase/supabase-js';

let client = null;

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export function getSupabaseClient() {
  if (client) return client;

  if (!isSupabaseConfigured) {
    throw new Error('Supabase credentials missing');
  }

  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  return client;
}

export const supabase = isSupabaseConfigured ? getSupabaseClient() : null;
