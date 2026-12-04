
import { getSupabaseClient } from './supabaseClient.js';

// Get the logged-in user's profile
export async function getMyProfile() {
  const supabase = getSupabaseClient();

  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error('Please log in first');

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (error) throw error;

  return data;
}

// Update the logged-in user's profile
export async function updateMyProfile({ username, displayName }) {
  const supabase = getSupabaseClient();

  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error('Please log in first');

  const { data, error } = await supabase
    .from('profiles')
    .update({
      username,
      display_name: displayName,
    })
    .eq('id', user.id)
    .select()
    .single();

  if (error) throw error;

  return data;
}
