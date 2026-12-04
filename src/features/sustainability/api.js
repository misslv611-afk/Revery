import { getSupabaseClient } from '../../lib/supabaseClient.js'

function unwrap({ data, error }) {
  if (error) throw error
  return data
}

export function createRequestId() {
  return crypto.randomUUID()
}

export async function getProfile() {
  return unwrap(await getSupabaseClient().rpc('get_profile'))
}

export async function updateProfile(profile) {
  const client = getSupabaseClient()
  const { data: userData, error: userError } = await client.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Authentication required')

  return unwrap(
    await client
      .from('profiles')
      .update({
        username: profile.username,
        display_name: profile.displayName,
        avatar_url: profile.avatarUrl,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userData.user.id)
      .select()
      .single(),
  )
}

export async function getWallet() {
  return unwrap(
    await getSupabaseClient().from('wallets').select('user_id,balance,updated_at').single(),
  )
}

export async function getCoinTransactions({ limit = 50, before } = {}) {
  let query = getSupabaseClient()
    .from('coin_transactions')
    .select('id,amount,transaction_type,reference_type,reference_id,metadata,created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (before) query = query.lt('created_at', before)
  return unwrap(await query)
}

export async function getRewardRules() {
  return unwrap(
    await getSupabaseClient()
      .from('reward_rules')
      .select('reward_code,coin_amount,enabled,settings,updated_at')
      .order('reward_code'),
  )
}

export async function updateRewardRule(rewardCode, { coinAmount, enabled, settings }) {
  return unwrap(
    await getSupabaseClient()
      .from('reward_rules')
      .update({
        coin_amount: coinAmount,
        enabled,
        settings,
        updated_at: new Date().toISOString(),
      })
      .eq('reward_code', rewardCode)
      .select()
      .single(),
  )
}

export async function getRides({ limit = 25 } = {}) {
  return unwrap(
    await getSupabaseClient()
      .from('rides')
      .select('*,ride_members(user_id,status,eligible)')
      .order('created_at', { ascending: false })
      .limit(limit),
  )
}

export async function createRide({
  title,
  travelMode = 'cycling',
  startedAt,
  memberLimit = null,
} = {}) {
  const client = getSupabaseClient()
  const { data: userData, error: userError } = await client.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Authentication required')

  return unwrap(
    await client
      .from('rides')
      .insert({
        created_by: userData.user.id,
        title: title ?? '',
        member_limit: memberLimit,
        travel_mode: travelMode,
        started_at: startedAt ?? new Date().toISOString(),
      })
      .select()
      .single(),
  )
}

export async function joinRide(rideId) {
  return unwrap(await getSupabaseClient().rpc('join_ride', { p_ride_id: rideId }))
}

export async function respondToRideRequest(rideId, memberId, status) {
  return unwrap(
    await getSupabaseClient().rpc('respond_to_ride_request', {
      p_ride_id: rideId,
      p_member_id: memberId,
      p_status: status,
    }),
  )
}

export async function completeRide({
  rideId,
  distanceKm,
  travelMode,
  routeEfficiency = null,
  missionCompleted = false,
}) {
  return unwrap(
    await getSupabaseClient().rpc('complete_ride', {
      p_ride_id: rideId,
      p_distance_km: distanceKm,
      p_travel_mode: travelMode,
      p_route_efficiency: routeEfficiency,
      p_mission_completed: missionCompleted,
    }),
  )
}

export async function getCO2Estimate(distanceKm, travelMode) {
  return unwrap(
    await getSupabaseClient().rpc('estimate_co2_avoided', {
      p_distance_km: distanceKm,
      p_travel_mode: travelMode,
    }),
  )
}

export async function getVouchers() {
  return unwrap(
    await getSupabaseClient()
      .from('vouchers')
      .select('id,code,title,description,coin_price,stock_limit,expires_at')
      .eq('active', true)
      .order('coin_price'),
  )
}

export async function redeemVoucher(voucherId, requestId) {
  if (!requestId) throw new Error('Provide and reuse a request ID when retrying a voucher redemption')
  return unwrap(
    await getSupabaseClient().rpc('redeem_voucher', {
      p_voucher_id: voucherId,
      p_request_id: requestId,
    }),
  )
}

export async function getVoucherRedemptions({ limit = 25 } = {}) {
  return unwrap(
    await getSupabaseClient()
      .from('voucher_redemptions')
      .select(
        'id,voucher_id,request_id,status,redemption_code,created_at,redeemed_at,vouchers(code,title)',
      )
      .order('created_at', { ascending: false })
      .limit(limit),
  )
}

export async function markVoucherRedeemed(redemptionId) {
  return unwrap(
    await getSupabaseClient().rpc('mark_voucher_redeemed', {
      p_redemption_id: redemptionId,
    }),
  )
}

export async function getAchievements() {
  return unwrap(
    await getSupabaseClient()
      .from('achievements')
      .select('id,achievement_key,name,description,icon,requirement,reward_coins')
      .eq('enabled', true),
  )
}

export async function getUserAchievements() {
  return unwrap(
    await getSupabaseClient()
      .from('user_achievements')
      .select('achievement_id,progress,unlocked_at,achievements(name,description,icon)'),
  )
}

export async function refreshAchievements() {
  return unwrap(await getSupabaseClient().rpc('refresh_user_achievements'))
}

export async function getFriendships() {
  return unwrap(
    await getSupabaseClient()
      .from('friendships')
      .select('user_id,friend_id,status,created_at,updated_at'),
  )
}

export async function sendFriendRequest(friendId) {
  const client = getSupabaseClient()
  const { data: userData, error: userError } = await client.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Authentication required')

  return unwrap(
    await client
      .from('friendships')
      .insert({ user_id: userData.user.id, friend_id: friendId })
      .select()
      .single(),
  )
}

export async function respondToFriendRequest(requesterId, status) {
  return unwrap(
    await getSupabaseClient().rpc('respond_to_friend_request', {
      p_requester_id: requesterId,
      p_status: status,
    }),
  )
}

export async function getPlantCatalog() {
  return unwrap(
    await getSupabaseClient()
      .from('plant_catalog')
      .select('id,slug,name,description,coin_cost,contribution_amount,is_special')
      .eq('active', true)
      .order('coin_cost'),
  )
}

export async function getEcosystemInventory() {
  return unwrap(
    await getSupabaseClient()
      .from('user_ecosystem_items')
      .select('plant_id,quantity,updated_at,plant_catalog(name,slug,is_special)'),
  )
}

export async function purchasePlant(plantId, requestId) {
  if (!requestId) throw new Error('Provide and reuse a request ID when retrying a plant purchase')
  return unwrap(
    await getSupabaseClient().rpc('purchase_plant', {
      p_plant_id: plantId,
      p_request_id: requestId,
    }),
  )
}

export async function getPlantingFundTotals() {
  return unwrap(
    await getSupabaseClient()
      .from('planting_fund_totals')
      .select('simulated_total,received_total,allocated_total,verified_total')
      .single(),
  )
}

export async function recordPlantingFundReceived(fundId, paymentReference) {
  return unwrap(
    await getSupabaseClient().rpc('record_planting_fund_received', {
      p_fund_id: fundId,
      p_payment_reference: paymentReference,
    }),
  )
}

export async function allocatePlantingFund(fundId, reference) {
  return unwrap(
    await getSupabaseClient().rpc('allocate_planting_fund', {
      p_fund_id: fundId,
      p_reference: reference,
    }),
  )
}

export async function verifyPlantingFund(fundId, reference) {
  return unwrap(
    await getSupabaseClient().rpc('verify_planting_fund', {
      p_fund_id: fundId,
      p_reference: reference,
    }),
  )
}

export async function getCommunityChallenges() {
  return unwrap(
    await getSupabaseClient()
      .from('community_challenges')
      .select(
        'id,title,description,metric,goal,reward_code,current_progress,completed_at,starts_at,ends_at',
      )
      .eq('active', true)
      .order('ends_at'),
  )
}

export async function getChallengeProgress() {
  return unwrap(
    await getSupabaseClient()
      .from('community_challenge_members')
      .select('challenge_id,progress,completed_at,updated_at'),
  )
}

export async function refreshChallengeProgress(challengeId) {
  return unwrap(
    await getSupabaseClient().rpc('refresh_community_challenge_progress', {
      p_challenge_id: challengeId,
    }),
  )
}

export async function getAvatarLoadout() {
  return unwrap(
    await getSupabaseClient()
      .from('avatar_loadouts')
      .select('loadout,updated_at')
      .maybeSingle(),
  )
}

export async function saveAvatarLoadout(loadout) {
  const client = getSupabaseClient()
  const { data: userData, error: userError } = await client.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Authentication required')

  return unwrap(
    await client
      .from('avatar_loadouts')
      .upsert(
        {
          user_id: userData.user.id,
          loadout,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      )
      .select()
      .single(),
  )
}

export async function getPlantPurchases({ limit = 25 } = {}) {
  return unwrap(
    await getSupabaseClient()
      .from('plant_purchases')
      .select('id,plant_id,coin_cost,contribution_amount,created_at,plant_catalog(name)')
      .order('created_at', { ascending: false })
      .limit(limit),
  )
}
