import { getSupabaseClient } from './supabaseClient.js'

function unwrap({ data, error }) {
  if (error) throw error
  return data
}

export async function signUp({ email, password, username, displayName }) {
  return unwrap(
    await getSupabaseClient().auth.signUp({
      email,
      password,
      options: {
        data: { username, display_name: displayName },
      },
    }),
  )
}

export async function signIn({ email, password }) {
  return unwrap(await getSupabaseClient().auth.signInWithPassword({ email, password }))
}

export async function signOut() {
  return unwrap(await getSupabaseClient().auth.signOut())
}

export async function getCurrentUser() {
  const { data, error } = await getSupabaseClient().auth.getUser()
  if (error) throw error
  return data.user
}

export function onAuthStateChange(callback) {
  const { data, error } = getSupabaseClient().auth.onAuthStateChange((event, session) => {
    callback({ event, session, user: session?.user ?? null })
  })
  if (error) throw error
  return () => data.subscription.unsubscribe()
}
