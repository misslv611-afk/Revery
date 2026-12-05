
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Backpack, BadgeCheck, Bike, CarFront, CircleUserRound, Coins, Compass, Footprints,
  Gift, Info, Leaf, LocateFixed, Map, MapPin, Medal, Sprout, Trees, X, Route, Users,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import {
  getAchievements,
  getWalletAndTransactions,
} from '../../features/sustainability/sustainabilityService'
import { useGameStore } from '../../store/gameStore'

const navItems = [
  ['/world', Compass, 'Explore'],
  ['/rides/find', Bike, 'Book ride'],
  ['/rides/offer', CarFront, 'Offer ride'],
  ['/rides/my', Route, 'My ride'],
  ['/about', Info, 'About'],
  ['/community', Users, 'Community'],
  ['/ecosystem', Trees, 'Ecosystem'],
  ['/rewards', Gift, 'Rewards'],
  ['/profile', CircleUserRound, 'Profile'],
]

export function GameHUD() {
  const navigate = useNavigate()
  const location = useLocation()
  const { activeUserId, isSupabaseConfigured } = useAuth()
  const {
    gpsStatus, gpsError, trackingEnabled, locationLabel, osmSummary,
    gpsReading, requestLocation, stopLocation, setMapOpen,
    worldInteraction, setWorldInteraction,
  } = useGameStore()
  const [wallet, setWallet] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [walletOpen, setWalletOpen] = useState(false)
  const [stats, setStats] = useState({ rides: 0, co2_kg: 0 })
  const [achievements, setAchievements] = useState([])
  const [unlockedIds, setUnlockedIds] = useState([])
  const locating = gpsStatus === 'requesting' || gpsStatus === 'loading-map'

  useEffect(() => {
    if (!activeUserId) return undefined
    let cancelled = false
    getWalletAndTransactions(activeUserId)
      .then(async (result) => {
        if (cancelled) return
        setWallet(result.wallet)
        setTransactions(result.transactions)
        setStats(result.stats)
        const achievementResult = await getAchievements(activeUserId, {
          rides: result.stats.rides,
          co2Kg: result.stats.co2_kg,
          plantsCount: 0,
        })
        if (!cancelled) {
          setAchievements(achievementResult.achievements)
          setUnlockedIds(achievementResult.unlockedIds)
        }
      })
      .catch(() => {
        if (!cancelled) setWallet(null)
      })
    return () => {
      cancelled = true
    }
  }, [activeUserId])

  const mission = useMemo(
    () => achievements.find((item) => !unlockedIds.includes(item.id)) ?? achievements[0] ?? null,
    [achievements, unlockedIds],
  )
  const missionValue = mission?.metric === 'rides'
    ? stats.rides
    : mission?.metric === 'co2_kg'
      ? stats.co2_kg
      : 0
  const missionProgress = mission
    ? Math.min(100, Math.round((missionValue / Math.max(1, mission.threshold)) * 100))
    : 0
  const level = Math.max(1, Math.floor((wallet?.lifetime_earned ?? 0) / 100) + 1)
  const xp = (wallet?.lifetime_earned ?? 0) % 100

  return (
    <div className="hud">
      <header className="top-bar">
        <div>
          <div className="brand-lockup">
            <span className="brand-glyph">R</span>
            <div className="brand-copy">
              <strong>REVERY</strong>
              <small>AWAKENING THE WILD</small>
            </div>
          </div>
          <div className="level-wrap">
            <span className="level-pill">LV {level}</span>
            <div className="xp-track"><div className="xp-fill" style={{ width: `${xp}%` }} /></div>
          </div>
        </div>
        <div className="player-stats">
          <button className="stat-chip glass-panel" onClick={() => setWalletOpen((open) => !open)}>
            <Coins size={15} />
            {wallet?.balance ?? '—'} {isSupabaseConfigured ? 'RC' : 'Preview RC'}
          </button>
          <button className="stat-chip glass-panel ecosystem-shortcut" onClick={() => navigate('/ecosystem')}>
            <Leaf size={15} /> Ecosystem
          </button>
          <button className="avatar-chip" onClick={() => navigate('/avatar')} aria-label="Customise avatar">
            <CircleUserRound size={22} />
          </button>
        </div>
      </header>

      <aside className="side-panel left-panel glass-panel interactive">
        <p className="panel-eyebrow"><Footprints size={12} /> Current mission</p>
        <h2 className="quest-title">{mission?.title ?? 'Explore your surroundings'}</h2>
        <p className="quest-copy">
          {mission?.description ?? 'Enable GPS to load verified OpenStreetMap geography around you.'}
        </p>
        <div className="quest-row">
          <div className="quest-progress"><span style={{ width: `${missionProgress}%` }} /></div>
          <b>{mission ? `${Math.min(missionValue, mission.threshold).toFixed(mission.metric === 'co2_kg' ? 1 : 0)} / ${mission.threshold}` : 'GPS'}</b>
        </div>
        <div className="divider" />
        <div className="location-status">
          <MapPin size={17} />
          <div>
            <strong>{locationLabel}</strong>
            <small>
              {osmSummary
                ? `${osmSummary.roads} roads · ${osmSummary.buildings} buildings · ${osmSummary.parks} green spaces · ${osmSummary.waters} water`
                : gpsError || 'Enable GPS to replace the marked preview'}
            </small>
            <small className={`world-mode ${trackingEnabled ? 'live' : ''}`}>
              {trackingEnabled && gpsReading
                ? `Live GPS · ±${Math.round(gpsReading.accuracyMeters)} m accuracy`
                : 'Marked preview world'}
            </small>
          </div>
          <button
            className={`gps-button ${trackingEnabled ? 'tracking' : ''}`}
            disabled={locating}
            onClick={trackingEnabled ? stopLocation : requestLocation}
          >
            {locating ? 'Locating…' : <><LocateFixed size={11} /> {trackingEnabled ? 'Stop' : 'GPS'}</>}
          </button>
        </div>
      </aside>

      {(walletOpen || worldInteraction) && (
        <section className="world-context glass-panel interactive" aria-live="polite">
          <button
            type="button"
            className="context-close"
            aria-label="Close contextual panel"
            onClick={() => {
              setWalletOpen(false)
              setWorldInteraction(null)
            }}
          >
            <X size={15} />
          </button>
          {worldInteraction ? (
            <>
              <p className="panel-eyebrow"><MapPin size={12} /> Verified map landmark</p>
              <h2>{worldInteraction.name}</h2>
              <p className="context-copy">
                {String(worldInteraction.category).replaceAll('_', ' ')} from OpenStreetMap near your live location.
                No discovery reward is issued because the current backend has no exploration ledger.
              </p>
              <button className="context-action" type="button" onClick={() => setMapOpen(true)}>
                <Map size={14} /> Open mobility map
              </button>
            </>
          ) : (
            <>
              <p className="panel-eyebrow"><Coins size={12} /> Revery wallet</p>
              <h2>{wallet?.balance ?? '—'} {isSupabaseConfigured ? 'RC' : 'Preview RC'}</h2>
              <div className="wallet-totals">
                <span>Earned <b>{wallet?.lifetime_earned ?? 0}</b></span>
                <span>Spent <b>{wallet?.lifetime_spent ?? 0}</b></span>
              </div>
              <p className="context-label">Recent confirmed transactions</p>
              <div className="context-transactions">
                {transactions.slice(0, 3).map((transaction) => (
                  <div key={transaction.id}>
                    <span>{transaction.description}</span>
                    <b className={transaction.amount >= 0 ? 'positive' : ''}>
                      {transaction.amount >= 0 ? '+' : ''}{transaction.amount}
                    </b>
                  </div>
                ))}
                {transactions.length === 0 && <small>No transactions yet.</small>}
              </div>
              <button className="context-action" type="button" onClick={() => navigate('/rewards')}>
                <Gift size={14} /> Open rewards and vouchers
              </button>
            </>
          )}
        </section>
      )}

      <aside className="side-panel right-panel glass-panel interactive">
        <div className="tool-stack">
          <button className="tool-button" onClick={() => setMapOpen(true)} aria-label="Open real-world map">
            <Map size={18} />
          </button>
          <button className="tool-button" onClick={() => navigate('/rewards')} aria-label="Open wallet and rewards">
            <Backpack size={18} />
          </button>
          <button className="tool-button" onClick={() => navigate('/ecosystem')} aria-label="Open plant collection">
            <Sprout size={18} />
          </button>
          <button className="tool-button" onClick={() => navigate('/rewards')} aria-label="Open achievements">
            <Medal size={18} />
          </button>
          <button className="tool-button" onClick={() => navigate('/activities')} aria-label="Open activities">
            <Footprints size={18} />
          </button>
          <button className="tool-button" onClick={() => navigate('/dashboard')} aria-label="Open impact dashboard">
            <BadgeCheck size={18} />
          </button>
          <button className="tool-button" onClick={() => navigate('/rewards')} aria-label="Open rewards center">
            <Gift size={18} />
          </button>
        </div>
      </aside>

      <nav className="bottom-nav glass-panel" aria-label="Game navigation">
        {navItems.map(([path, Icon, label]) => (
          <button
            key={path}
            className={`nav-button ${location.pathname === path || (path === '/world' && location.pathname === '/') ? 'active' : ''}`}
            onClick={() => navigate(path)}
          >
            <Icon size={17} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
