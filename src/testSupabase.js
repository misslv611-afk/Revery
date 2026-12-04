import { getSupabaseClient } from './lib/supabaseClient.js';

export async function testConnection() {
  try {
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from('connection_test')
      .select('*');

    if (error) {
      console.error('Supabase error:', error.message);
      return;
    }

    console.log('SUCCESS! Revery connected to Supabase!');
    console.log('Database data:', data);

  } catch (error) {
    console.error('Connection failed:', error.message);
  }
}