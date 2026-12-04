
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'

import { GameWorld } from './components/world/GameWorld'
import { GameHUD } from './components/hud/GameHUD'
import { ViewPanel } from './components/hud/ViewPanel'
import { MobilityMap } from './components/map/MobilityMap'
import { useMobilityController } from './hooks/useMobilityController'
import { useGameStore } from './store/gameStore'

import './App.css'

import { getSupabaseClient } from './lib/supabaseClient'
import {
  signUp,
  signIn,
  signOut,
  onAuthStateChange,
} from './lib/auth'

import {
  getMyProfile,
  updateMyProfile,
} from './lib/profile'

import {
  getMyActivities,
  saveActivity,
} from './lib/activities'

import {
  getRewards,
  getLeaderboard,
  redeemReward,
  getMyRedemptions,
  getAvailablePoints,
} from './lib/rewards'

const ecoActivities = [
  { id: 1, name: 'Recycle Plastic', points: 20, icon: '♻️', description: 'Recycle plastic waste responsibly.' },
  { id: 2, name: 'Walk Instead of Driving', points: 30, icon: '🚶', description: 'Choose walking for short distances.' },
  { id: 3, name: 'Save Water', points: 15, icon: '💧', description: 'Save water in your daily routine.' },
  { id: 4, name: 'Plant a Tree', points: 50, icon: '🌳', description: 'Plant a tree and support nature.' },
  { id: 5, name: 'Use a Reusable Bag', points: 10, icon: '🛍️', description: 'Avoid single-use plastic bags.' },
  { id: 6, name: 'Cycle to College', points: 35, icon: '🚴', description: 'Use a bicycle instead of a vehicle.' },
]

function App() {
  // Original 3D world controls
  useMobilityController()

  const activeView = useGameStore((state) => state.activeView)
  const closeView = useGameStore((state) => state.closeView)

  const [entered, setEntered] = useState(false)

  // Supabase authentication and dashboard states
  const [user, setUser] = useState(null)
  const [page, setPage] = useState('dashboard')
  const [checkingSession, setCheckingSession] = useState(true)
  const [busy, setBusy] = useState(false)

  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')

  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')

  const [profile, setProfile] = useState(null)
  const [activitiesDone, setActivitiesDone] = useState([])
  const [rewards, setRewards] = useState([])
  const [leaderboard, setLeaderboard] = useState([])
  const [redemptions, setRedemptions] = useState([])
  const [availablePoints, setAvailablePoints] = useState(0)

  const [editName, setEditName] = useState('')
  const [editUsername, setEditUsername] = useState('')

  const totalEarned = activitiesDone.reduce(
    (total, activity) => total + Number(activity.points),
    0
  )

  // Original 3D world intro animation
  useEffect(() => {
    const timer = window.setTimeout(() => setEntered(true), 550)
    return () => window.clearTimeout(timer)
  }, [])

  function showMessage(text, type = 'success') {
    setMessage(text)
    setMessageType(type)
  }

  // Load all Supabase data
  async function loadAppData() {
    const results = await Promise.allSettled([
      getMyProfile(),
      getMyActivities(),
      getRewards(),
      getLeaderboard(),
      getAvailablePoints(),
      getMyRedemptions(),
    ])

    if (results[0].status === 'fulfilled') {
      const data = results[0].value
      setProfile(data)
      setEditName(data?.display_name || '')
      setEditUsername(data?.username || '')
    } else {
      showMessage(results[0].reason?.message || 'Could not load profile.', 'error')
    }

    if (results[1].status === 'fulfilled') {
      setActivitiesDone(results[1].value || [])
    } else {
      showMessage(results[1].reason?.message || 'Could not load activities.', 'error')
    }

    if (results[2].status === 'fulfilled') {
      setRewards(results[2].value || [])
    } else {
      showMessage(results[2].reason?.message || 'Could not load rewards.', 'error')
    }

    if (results[3].status === 'fulfilled') {
      setLeaderboard(results[3].value || [])
    } else {
      setLeaderboard([])
    }

    if (results[4].status === 'fulfilled') {
      setAvailablePoints(results[4].value ?? 0)
    } else {
      showMessage(results[4].reason?.message || 'Could not load points.', 'error')
    }

    if (results[5].status === 'fulfilled') {
      setRedemptions(results[5].value || [])
    } else {
      showMessage(results[5].reason?.message || 'Could not load redemption history.', 'error')
    }
  }

  // Check existing login session
  useEffect(() => {
    let mounted = true

    async function checkSession() {
      try {
        const { data, error } = await getSupabaseClient().auth.getSession()

        if (error) throw error

        if (mounted) {
          setUser(data.session?.user ?? null)
        }
      } catch (error) {
        if (mounted) showMessage(error.message, 'error')
      } finally {
        if (mounted) setCheckingSession(false)
      }
    }

    checkSession()

    const unsubscribe = onAuthStateChange(({ user: currentUser }) => {
      if (mounted) setUser(currentUser)
    })

    return () => {
      mounted = false
      unsubscribe()
    }
  }, [])

  // Load data after login
  useEffect(() => {
    if (user) {
      loadAppData()
    } else {
      setProfile(null)
      setActivitiesDone([])
      setRewards([])
      setLeaderboard([])
      setRedemptions([])
      setAvailablePoints(0)
    }
  }, [user])

  // Login and signup
  async function handleAuth(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')

    try {
      if (isLogin) {
        await signIn({ email, password })
      } else {
        await signUp({
          email,
          password,
          username,
          displayName: displayName || username,
        })

        showMessage(
          'Account created! Check your email if confirmation is required.'
        )
      }
    } catch (error) {
      showMessage(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  // Logout
  async function handleLogout() {
    try {
      await signOut()
      setPage('dashboard')
      setMessage('')
    } catch (error) {
      showMessage(error.message, 'error')
    }
  }

  // Complete an eco activity
  async function completeActivity(activity) {
    setBusy(true)
    setMessage('')

    try {
      await saveActivity(activity)

      const [updatedActivities, updatedPoints] = await Promise.all([
        getMyActivities(),
        getAvailablePoints(),
      ])

      setActivitiesDone(updatedActivities)
      setAvailablePoints(updatedPoints)

      showMessage(`Great! You earned ${activity.points} Eco Points!`)
    } catch (error) {
      showMessage(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  // Update profile
  async function saveProfile(event) {
    event.preventDefault()
    setBusy(true)

    try {
      const updatedProfile = await updateMyProfile({
        username: editUsername,
        displayName: editName,
      })

      setProfile(updatedProfile)
      showMessage('Profile updated successfully!')
    } catch (error) {
      showMessage(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  // Redeem reward
  async function handleRedeem(reward) {
    if (availablePoints < reward.points_required) {
      showMessage('You do not have enough Eco Points!', 'error')
      return
    }

    const confirmed = window.confirm(
      `Redeem ${reward.name} for ${reward.points_required} points?`
    )

    if (!confirmed) return

    setBusy(true)
    setMessage('')

    try {
      await redeemReward(reward.id)

      const [newPoints, newRedemptions] = await Promise.all([
        getAvailablePoints(),
        getMyRedemptions(),
      ])

      setAvailablePoints(newPoints)
      setRedemptions(newRedemptions)

      showMessage(`${reward.name} redeemed successfully!`)
    } catch (error) {
      showMessage(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  function changePage(nextPage) {
    setPage(nextPage)
    setMessage('')
  }

  // Loading screen
  if (checkingSession) {
    return (
      <div className="auth-container">
        Loading Revery...
      </div>
    )
  }

  // Login and signup screen
  if (!user) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <div className="brand">🌿 Revery</div>

          <p className="tagline">
            Make every small action count for the planet.
          </p>

          <h2>{isLogin ? 'Welcome Back!' : 'Create Your Account'}</h2>

          <form onSubmit={handleAuth}>
            {!isLogin && (
              <>
                <input
                  type="text"
                  placeholder="Full Name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />

                <input
                  type="text"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </>
            )}

            <input
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button type="submit" disabled={busy}>
              {busy ? 'Please wait...' : isLogin ? 'Login' : 'Sign Up'}
            </button>
          </form>

          <p className="auth-switch">
            {isLogin ? "Don't have an account?" : 'Already have an account?'}

            <button
              type="button"
              className="link-button"
              onClick={() => {
                setIsLogin(!isLogin)
                setMessage('')
              }}
            >
              {isLogin ? 'Sign Up' : 'Login'}
            </button>
          </p>

          {message && (
            <p className={messageType === 'error' ? 'error-message' : 'success-message'}>
              {message}
            </p>
          )}
        </div>
      </div>
    )
  }

  const pageTitles = {
    dashboard: 'Dashboard',
    activities: 'Eco Activities',
    rewards: 'Rewards',
    leaderboard: 'Leaderboard',
    profile: 'My Profile',
    world: '3D Revery World',
  }

  // Original 3D world page
  if (page === 'world') {
    return (
      <main className="game-shell">
        <GameWorld />

        <div className="world-vignette" aria-hidden="true" />

        <GameHUD />
        <MobilityMap />

        <button
          className="world-back-button"
          onClick={() => setPage('dashboard')}
        >
          ← Back to Dashboard
        </button>

        <AnimatePresence>
          {activeView && activeView !== 'explore' && (
            <motion.section
              className="view-panel"
              initial={{ opacity: 0, y: 28, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.99 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            >
              <button
                className="icon-button panel-close"
                onClick={closeView}
                aria-label="Close panel"
              >
                <X size={18} />
              </button>

              <ViewPanel view={activeView} />
            </motion.section>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {!entered && (
            <motion.div
              className="world-intro"
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55 }}
            >
              <motion.div
                className="intro-mark"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <span className="brand-glyph">R</span>
                <div>
                  <strong>REVERY</strong>
                  <small>AWAKENING THE WILD</small>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    )
  }

  // Dashboard pages
  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <h2 className="sidebar-brand">🌿 Revery</h2>

        <p className="sidebar-caption">MAIN MENU</p>

        <button
          className={page === 'dashboard' ? 'nav-active' : ''}
          onClick={() => changePage('dashboard')}
        >
          🏠 Dashboard
        </button>

        <button
          className={page === 'activities' ? 'nav-active' : ''}
          onClick={() => changePage('activities')}
        >
          🌱 Activities
        </button>

        <button
          className={page === 'rewards' ? 'nav-active' : ''}
          onClick={() => changePage('rewards')}
        >
          🏆 Rewards
        </button>

        <button
          className={page === 'leaderboard' ? 'nav-active' : ''}
          onClick={() => changePage('leaderboard')}
        >
          🥇 Leaderboard
        </button>

        <button
          className={page === 'profile' ? 'nav-active' : ''}
          onClick={() => changePage('profile')}
        >
          👤 My Profile
        </button>

        <button
          className={page === 'world' ? 'nav-active' : ''}
          onClick={() => changePage('world')}
        >
          🌍 3D World
        </button>

        <div className="sidebar-bottom">
          <button onClick={handleLogout}>↪ Logout</button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1>{pageTitles[page]}</h1>
            <p>
              Welcome, {profile?.display_name || profile?.username || user.email}
            </p>
          </div>

          <div className="user-avatar">
            {(profile?.display_name || profile?.username || 'R')
              .charAt(0)
              .toUpperCase()}
          </div>
        </header>

        {message && (
          <p className={messageType === 'error' ? 'error-message' : 'success-message'}>
            {message}
          </p>
        )}

        {/* DASHBOARD */}
        {page === 'dashboard' && (
          <>
            <section className="welcome-banner">
              <h2>Make the Planet Greener 🌍</h2>
              <p>Small actions today create a better tomorrow.</p>

              <button
                className="view-button"
                onClick={() => changePage('activities')}
              >
                Explore Activities
              </button>

              <button
                className="view-button"
                onClick={() => changePage('world')}
              >
                Explore 3D World
              </button>
            </section>

            <section className="stats-grid">
              <div className="stat-card">
                <span>🌟</span>
                <h2>{availablePoints}</h2>
                <p>Available Eco Points</p>
              </div>

              <div className="stat-card">
                <span>🌱</span>
                <h2>{activitiesDone.length}</h2>
                <p>Activities Completed</p>
              </div>

              <div className="stat-card">
                <span>🏆</span>
                <h2>{redemptions.length}</h2>
                <p>Rewards Redeemed</p>
              </div>
            </section>

            <section className="content-section">
              <h2>Recent Activities</h2>

              <div className="activity-grid">
                {activitiesDone.slice(0, 3).map((activity) => (
                  <div className="activity-card" key={activity.id}>
                    <div className="activity-icon">🌿</div>
                    <h3>{activity.activity_name}</h3>
                    <p>Activity completed</p>
                    <strong>+{activity.points} Eco Points</strong>
                  </div>
                ))}
              </div>

              {activitiesDone.length === 0 && (
                <p>No activities completed yet. Start your green journey!</p>
              )}
            </section>
          </>
        )}

        {/* ACTIVITIES */}
        {page === 'activities' && (
          <section className="content-section">
            <h2>Choose Your Eco Activity</h2>
            <p>Complete activities and earn Eco Points.</p>

            <div className="activity-grid">
              {ecoActivities.map((activity) => {
                const completed = activitiesDone.some(
                  (item) => Number(item.activity_id) === activity.id
                )

                return (
                  <article className="activity-card" key={activity.id}>
                    <div className="activity-icon">{activity.icon}</div>
                    <h3>{activity.name}</h3>
                    <p>{activity.description}</p>
                    <strong>+{activity.points} Points</strong>

                    <button
                      disabled={completed || busy}
                      onClick={() => completeActivity(activity)}
                    >
                      {completed ? 'Completed ✓' : 'Complete Activity'}
                    </button>
                  </article>
                )
              })}
            </div>
          </section>
        )}

        {/* REWARDS */}
        {page === 'rewards' && (
          <section className="content-section">
            <h2>Unlock Your Rewards 🎁</h2>
            <p>Collect Eco Points to unlock achievements.</p>

            <div className="profile-points">
              <h3>{availablePoints} 🌟</h3>
              <p>Available Eco Points</p>
            </div>

            <div className="activity-grid">
              {rewards.map((reward) => {
                const unlocked = availablePoints >= reward.points_required

                return (
                  <article className="activity-card" key={reward.id}>
                    <div className="activity-icon">
                      {reward.icon || '🏅'}
                    </div>

                    <h3>{reward.name}</h3>
                    <p>{reward.description}</p>

                    <strong>{reward.points_required} Points Required</strong>

                    <p className={unlocked ? 'reward-unlocked' : 'reward-locked'}>
                      {unlocked
                        ? 'Unlocked ✓'
                        : `${reward.points_required - availablePoints} more points needed`}
                    </p>

                    <button
                      disabled={!unlocked || busy}
                      onClick={() => handleRedeem(reward)}
                    >
                      {busy
                        ? 'Please wait...'
                        : unlocked
                          ? 'Redeem Reward'
                          : 'Not Enough Points'}
                    </button>
                  </article>
                )
              })}
            </div>

            <section className="content-section">
              <h2>My Redemption History</h2>

              {redemptions.length === 0 && (
                <p>You haven't redeemed any rewards yet.</p>
              )}

              <div className="leaderboard-list">
                {redemptions.map((item) => (
                  <div className="leaderboard-row" key={item.id}>
                    <div className="leader-avatar">
                      {item.rewards?.icon || '🎁'}
                    </div>

                    <div className="leader-details">
                      <strong>
                        {item.rewards?.name || 'Redeemed Reward'}
                      </strong>

                      <p>
                        {new Date(item.redeemed_at).toLocaleDateString()}
                      </p>
                    </div>

                    <strong className="leader-points">
                      -{item.points_spent} Points
                    </strong>
                  </div>
                ))}
              </div>
            </section>
          </section>
        )}

        {/* LEADERBOARD */}
        {page === 'leaderboard' && (
          <section className="content-section">
            <h2>Green Heroes 🥇</h2>
            <p>See how the Revery community is doing.</p>

            <div className="leaderboard-list">
              {leaderboard.map((person, index) => (
                <div className="leaderboard-row" key={person.id}>
                  <strong className="leader-rank">#{index + 1}</strong>

                  <div className="leader-avatar">🌱</div>

                  <div className="leader-details">
                    <strong>
                      {person.display_name || person.username || 'Eco Member'}
                    </strong>
                    <p>{person.id === user.id ? 'You' : 'Revery Member'}</p>
                  </div>

                  <strong className="leader-points">
                    {person.totalPoints} Points
                  </strong>
                </div>
              ))}
            </div>

            {leaderboard.length === 0 && (
              <p>Leaderboard is empty or unavailable.</p>
            )}
          </section>
        )}

        {/* PROFILE */}
        {page === 'profile' && (
          <section className="content-section">
            <div className="profile-card">
              <h2>My Profile</h2>
              <p>{user.email}</p>

              <form onSubmit={saveProfile}>
                <label>Display Name</label>

                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />

                <label>Username</label>

                <input
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  required
                />

                <button type="submit" disabled={busy}>
                  {busy ? 'Saving...' : 'Save Profile'}
                </button>
              </form>

              <div className="profile-points">
                <h3>{availablePoints} 🌟</h3>
                <p>Available Eco Points</p>
                <p>Total Earned: {totalEarned}</p>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default App
