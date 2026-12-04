import type { SupabaseClient } from '@supabase/supabase-js';
import {
  getSupabaseClient as getJsClient,
  isSupabaseConfigured as configured,
  supabase as jsSupabase,
} from './supabaseClient.js';

export const isSupabaseConfigured: boolean = configured;
export const supabase: SupabaseClient | null = jsSupabase as SupabaseClient | null;

export function getSupabaseClient(): SupabaseClient {
  return getJsClient() as SupabaseClient;
}
