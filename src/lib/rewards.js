
import { getSupabaseClient } from './supabaseClient.js'

// Get all active rewards
export async function getRewards() {
  const supabase = getSupabaseClient()

  const { data, error } = await supabase
    .from('rewards')
    .select('*')
    .eq('is_active', true)
    .order('points_required', { ascending: true })

  if (error) throw error

  return data || []
}

// Get community leaderboard
export async function getLeaderboard() {
  const supabase = getSupabaseClient()

  const { data, error } = await supabase.rpc('get_leaderboard')

  if (error) throw error

  return (data || []).map((person) => ({
    id: person.id,
    username: person.username,
    display_name: person.display_name,
    totalPoints: Number(person.total_points || 0),
  }))
}

// Redeem a reward
export async function redeemReward(rewardId) {
  const supabase = getSupabaseClient()

  const { data, error } = await supabase.rpc('redeem_reward', {
    p_reward_id: rewardId,
  })

  if (error) throw error

  return data
}

// Get redemption history
export async function getMyRedemptions() {
  const supabase = getSupabaseClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) throw userError
  if (!user) throw new Error('Please log in first')

  const { data, error } = await supabase
    .from('reward_redemptions')
    .select(`
      id,
      points_spent,
      redeemed_at,
      rewards (
        name,
        icon
      )
    `)
    .eq('user_id', user.id)
    .order('redeemed_at', { ascending: false })

  if (error) throw error

  return data || []
}

// Calculate available Eco Points
export async function getAvailablePoints() {
  const supabase = getSupabaseClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) throw userError
  if (!user) throw new Error('Please log in first')

  const { data: activities, error: activityError } = await supabase
    .from('user_activities')
    .select('points')
    .eq('user_id', user.id)

  if (activityError) throw activityError

  const { data: redemptions, error: redemptionError } = await supabase
    .from('reward_redemptions')
    .select('points_spent')
    .eq('user_id', user.id)

  if (redemptionError) throw redemptionError

  const earned = (activities || []).reduce(
    (sum, item) => sum + Number(item.points),
    0
  )

  const spent = (redemptions || []).reduce(
    (sum, item) => sum + Number(item.points_spent),
    0
  )

  return earned - spent
}
