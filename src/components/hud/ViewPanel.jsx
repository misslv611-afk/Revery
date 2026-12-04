import {
  Award, BadgeCheck, CircleUserRound, Coins, Droplets, Footprints,
  Gift, Leaf, LockKeyhole, Medal, Palette, ShieldCheck, Sparkles,
  Sprout, TreePine, Trees, Trophy, Users, Wind,
} from 'lucide-react'
import { useGameStore } from '../../store/gameStore'

const plants = [
  ['✦', 'Moonbell Fern', 'Rare · Stage III'],
  ['♧', 'Silver Moss', 'Common · Mature'],
  ['❋', 'Sunspore Lily', 'Epic · Seedling'],
  ['♢', 'Glassleaf', 'Rare · Stage II'],
  ['⌁', 'River Reed', 'Common · Mature'],
  ['?', 'Undiscovered', 'Explore to reveal'],
]

function Header({ kicker, title, children }) {
  return (
    <header className="view-header">
      <span className="view-kicker">{kicker}</span>
      <h1>{title}</h1>
      <p>{children}</p>
    </header>
  )
}

function ForestView() {
  const trees = useGameStore((state) => state.trees)
  return (
    <>
      <Header kicker="Private ecosystem" title="My Forest">
        Nurture your collected species and watch this virtual sanctuary grow through exploration.
      </Header>
      <div className="metrics-grid">
        <div className="metric"><Trees size={18} /><strong>{trees}</strong><small>Virtual trees</small></div>
        <div className="metric"><Droplets size={18} /><strong>84%</strong><small>Forest health</small></div>
        <div className="metric"><Sprout size={18} /><strong>6</strong><small>Species</small></div>
      </div>
      <h2 className="section-label">Growing now</h2>
      <div className="plant-grid">
        {plants.slice(0, 3).map(([art, name, status]) => (
          <div className="plant-card" key={name}>
            <div className="plant-art">{art}</div><strong>{name}</strong><small>{status}</small>
          </div>
        ))}
      </div>
    </>
  )
}

function CollectionView() {
  return (
    <>
      <Header kicker="Field journal" title="Plant Collection">
        Species are unlocked through real exploration and care. Rare discoveries appear only after collection.
      </Header>
      <div className="plant-grid" style={{ marginTop: 24 }}>
        {plants.map(([art, name, status]) => (
          <div className="plant-card" key={name}>
            <div className="plant-art">{art}</div><strong>{name}</strong><small>{status}</small>
          </div>
        ))}
      </div>
    </>
  )
}

function InventoryView() {
  const seeds = useGameStore((state) => state.seeds)
  const items = [
    [Sprout, 'Wild seeds', `${seeds} collected`],
    [Droplets, 'Spring water', '4 uses'],
    [Gift, 'Explorer cache', '1 unopened'],
    [Sparkles, 'Lumen dust', '28 fragments'],
    [ShieldCheck, 'Trail permit', 'Sanctuary access'],
    [LockKeyhole, 'Ancient token', 'Origin unknown'],
  ]
  return (
    <>
      <Header kicker="Expedition pack" title="Inventory">Resources collected from trails, quests and community events.</Header>
      <div className="item-grid" style={{ marginTop: 24 }}>
        {items.map(([Icon, name, count]) => (
          <div className="item-card" key={name}><Icon size={22} /><strong>{name}</strong><small>{count}</small></div>
        ))}
      </div>
    </>
  )
}

function QuestsView({ achievements = false }) {
  const quests = achievements
    ? [
        [Medal, 'First Light', 'Discover your first rare plant', 'Completed'],
        [Award, 'Canopy Keeper', 'Grow five virtual trees to maturity', '4 / 5'],
        [Trophy, 'Pathfinder', 'Explore 10 verified walking routes', '6 / 10'],
      ]
    : [
        [Footprints, 'Whispers of the Old Grove', 'Discover 8 glowing flora', '5 / 8'],
        [Leaf, 'City in Bloom', 'Visit two mapped public parks', '0 / 2'],
        [Users, 'Roots Together', 'Join a community trail walk', 'New'],
      ]
  return (
    <>
      <Header kicker={achievements ? 'Explorer legacy' : 'Field assignments'} title={achievements ? 'Achievements' : 'Quest Centre'}>
        {achievements ? 'Milestones earned through exploration and ecosystem stewardship.' : 'Daily and seasonal objectives designed around meaningful outdoor exploration.'}
      </Header>
      <div className="community-list" style={{ marginTop: 24 }}>
        {quests.map(([Icon, name, copy, status]) => (
          <div className="list-card" key={name}>
            <div className="list-row">
              <span className="list-icon"><Icon size={18} /></span>
              <div><strong>{name}</strong><small>{copy}</small><div className="tag">{status}</div></div>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

function CommunityView() {
  return (
    <>
      <Header kicker="Shared expeditions" title="Community">Meet nearby explorers without exposing precise live locations.</Header>
      <div className="metrics-grid">
        <div className="metric"><Users size={18} /><strong>248</strong><small>Local explorers</small></div>
        <div className="metric"><TreePine size={18} /><strong>3</strong><small>Public events</small></div>
        <div className="metric"><Wind size={18} /><strong>12 km</strong><small>Community trails</small></div>
      </div>
      <div className="community-list">
        <div className="list-card"><strong>Sunday Canopy Walk</strong><small>Cubbon Park · 09:00 · 14 joined</small><div className="tag">Public route</div></div>
        <div className="list-card"><strong>Lake Edge Survey</strong><small>Community biodiversity observation · 8 joined</small><div className="tag">No planting claim</div></div>
      </div>
    </>
  )
}

function ImpactView() {
  return (
    <>
      <Header kicker="Transparent contribution" title="Environmental Impact">
        Virtual ownership and verified real-world planting are tracked separately.
      </Header>
      <div className="metrics-grid">
        <div className="metric"><Trees size={18} /><strong>18</strong><small>Virtual trees</small></div>
        <div className="metric"><BadgeCheck size={18} /><strong>0</strong><small>Verified plantings</small></div>
        <div className="metric"><Coins size={18} /><strong>₹0</strong><small>Verified fund</small></div>
      </div>
      <div className="impact-note">
        No real-world planting or CO₂ impact is claimed until a record is verified by an identified conservation partner. Optional virtual purchases are capped at ₹10 per transaction.
      </div>
      <h2 className="section-label">Verification ledger</h2>
      <div className="list-card">
        <div className="list-row">
          <span className="list-icon"><ShieldCheck size={18} /></span>
          <div><strong>No verified planting records yet</strong><small>Partner evidence and location-level verification will appear here.</small></div>
        </div>
      </div>
    </>
  )
}

function ProfileView({ avatar = false }) {
  return (
    <>
      <Header kicker={avatar ? 'Explorer workshop' : 'Explorer identity'} title={avatar ? 'Avatar Customisation' : 'Aarav · Level 12'}>
        {avatar ? 'Style your in-world character with unlocked, non-stat-changing cosmetics.' : 'Trail naturalist · Sanctuary Circle · 68% to the next level.'}
      </Header>
      <div className="metrics-grid">
        <div className="metric"><Footprints size={18} /><strong>42 km</strong><small>Explored</small></div>
        <div className="metric"><Sprout size={18} /><strong>31</strong><small>Discoveries</small></div>
        <div className="metric"><Trophy size={18} /><strong>9</strong><small>Achievements</small></div>
      </div>
      {avatar && (
        <div className="item-grid">
          {[[Palette, 'Outfit', 'Forest Ranger'], [CircleUserRound, 'Hair', 'Windswept'], [Sparkles, 'Accessory', 'Lumen satchel']].map(([Icon, name, value]) => (
            <div className="item-card" key={name}><Icon size={22} /><strong>{name}</strong><small>{value}</small></div>
          ))}
        </div>
      )}
    </>
  )
}

export function ViewPanel({ view }) {
  if (view === 'forest') return <ForestView />
  if (view === 'collection') return <CollectionView />
  if (view === 'inventory') return <InventoryView />
  if (view === 'quests') return <QuestsView />
  if (view === 'achievements') return <QuestsView achievements />
  if (view === 'community') return <CommunityView />
  if (view === 'impact') return <ImpactView />
  if (view === 'avatar') return <ProfileView avatar />
  return <ProfileView />
}
