import { getSupabaseClient } from './supabaseClient.js';

// Get the logged-in user's profile
export async function getMyProfile() {
  const supabase = getSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error('Please log in first');

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw error;
  if (data) return data;

  // Create initial profile row if auth trigger didn't create one
  const fallbackUsername = (
    user.user_metadata?.username ||
    user.email?.split('@')[0] ||
    `revery_${user.id.slice(0, 6)}`
  )
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .slice(0, 30);
  const fallbackName =
    user.user_metadata?.display_name ||
    user.user_metadata?.full_name ||
    fallbackUsername;

  const { data: created, error: insertError } = await supabase
    .from('profiles')
    .upsert({
      id: user.id,
      username: fallbackUsername,
      display_name: fallbackName,
      full_name: fallbackName,
    })
    .select('*')
    .single();

  if (insertError) throw insertError;
  return created;
}

// Update the logged-in user's profile
export async function updateMyProfile({
  username,
  displayName,
  vehicleModel,
  vehicleColor,
}) {
  const supabase = getSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error('Please log in first');

  const payload = {
    username,
    display_name: displayName,
    full_name: displayName,
  };
  if (vehicleModel !== undefined) payload.vehicle_model = vehicleModel || null;
  if (vehicleColor !== undefined) payload.vehicle_color = vehicleColor || null;

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', user.id)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}
