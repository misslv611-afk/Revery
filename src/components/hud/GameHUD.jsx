import {
  Backpack, BadgeCheck, CircleUserRound, Coins, Compass, Footprints,
  Leaf, LocateFixed, Map, MapPin, Medal, MessageCircleMore, Sprout, Trees, Trophy,
} from 'lucide-react'
import { useGameStore } from '../../store/gameStore'

const navItems = [
  ['explore', Compass, 'Explore'],
  ['forest', Trees, 'My Forest'],
  ['quests', Trophy, 'Quests'],
  ['community', MessageCircleMore, 'Community'],
  ['profile', CircleUserRound, 'Profile'],
]

export function GameHUD() {
  const {
    activeView, setView, coins, xp, trees, gpsStatus, gpsError, trackingEnabled,
    locationLabel, osmSummary, requestLocation, stopLocation, setMapOpen,
  } = useGameStore()
  const locating = gpsStatus === 'requesting' || gpsStatus === 'loading-map'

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
            <span className="level-pill">LV 12</span>
            <div className="xp-track"><div className="xp-fill" style={{ width: `${xp}%` }} /></div>
          </div>
        </div>
        <div className="player-stats">
          <div className="stat-chip glass-panel"><Coins size={15} /> {coins.toLocaleString()}</div>
          <button className="stat-chip glass-panel" onClick={() => setView('impact')}>
            <Leaf size={15} /> {trees} trees
          </button>
          <button className="avatar-chip" onClick={() => setView('avatar')} aria-label="Customise avatar">
            <CircleUserRound size={22} />
          </button>
        </div>
      </header>

      <aside className="side-panel left-panel glass-panel interactive">
        <p className="panel-eyebrow"><Footprints size={12} /> Current expedition</p>
        <h2 className="quest-title">Whispers of the Old Grove</h2>
        <p className="quest-copy">Discover glowing flora along the sanctuary trail.</p>
        <div className="quest-row">
          <div className="quest-progress"><span /></div>
          <b>5 / 8</b>
        </div>
        <div className="divider" />
        <div className="location-status">
          <MapPin size={17} />
          <div>
            <strong>{locationLabel}</strong>
            <small>
              {osmSummary
                ? `${osmSummary.roads} roads · ${osmSummary.buildings} buildings · ${osmSummary.parks} parks`
                : gpsError || 'Enable GPS to replace the marked preview'}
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

      <aside className="side-panel right-panel glass-panel interactive">
        <div className="tool-stack">
          <button className="tool-button" onClick={() => setMapOpen(true)} aria-label="Open real-world map">
            <Map size={18} />
          </button>
          <button className="tool-button has-alert" onClick={() => setView('inventory')} aria-label="Inventory">
            <Backpack size={18} />
          </button>
          <button className="tool-button" onClick={() => setView('collection')} aria-label="Plant collection">
            <Sprout size={18} />
          </button>
          <button className="tool-button" onClick={() => setView('achievements')} aria-label="Achievements">
            <Medal size={18} />
          </button>
          <button className="tool-button" onClick={() => setView('impact')} aria-label="Verified impact">
            <BadgeCheck size={18} />
          </button>
        </div>
      </aside>

      <nav className="bottom-nav glass-panel" aria-label="Game navigation">
        {navItems.map(([id, Icon, label]) => (
          <button
            key={id}
            className={`nav-button ${activeView === id || (id === 'explore' && !activeView) ? 'active' : ''}`}
            onClick={() => setView(id)}
          >
            <Icon size={17} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
