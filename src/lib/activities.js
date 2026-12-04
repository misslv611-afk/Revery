
import { getSupabaseClient } from './supabaseClient.js';

// Save a completed activity
export async function saveActivity(activity) {
  const supabase = getSupabaseClient();

  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error('Please log in first');

  const { data: existing, error: checkError } = await supabase
    .from('user_activities')
    .select('id')
    .eq('user_id', user.id)
    .eq('activity_id', activity.id)
    .maybeSingle();

  if (checkError) throw checkError;

  if (existing) {
    throw new Error('You have already completed this activity.');
  }

  const { data, error } = await supabase
    .from('user_activities')
    .insert({
      user_id: user.id,
      activity_id: activity.id,
      activity_name: activity.name,
      points: activity.points,
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

// Load completed activities
export async function getMyActivities() {
  const supabase = getSupabaseClient();

  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error('Please log in first');

  const { data, error } = await supabase
    .from('user_activities')
    .select('*')
    .eq('user_id', user.id)
    .order('completed_at', { ascending: false });

  if (error) throw error;

  return data;
}

// Calculate total eco points
export async function getMyEcoPoints() {
  const activities = await getMyActivities();

  return activities.reduce(
    (total, activity) => total + activity.points,
    0
  );
}
