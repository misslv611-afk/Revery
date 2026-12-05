
import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, X } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AvatarCustomizerPage } from './features/avatar/pages/AvatarCustomizerPage';
import { EcosystemPage } from './features/ecosystem/pages/EcosystemPage';
import { FindRidePage } from './features/rides/pages/FindRidePage';
import { MyRidesPage } from './features/rides/pages/MyRidesPage';
import { OfferRidePage } from './features/rides/pages/OfferRidePage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { AuthPage } from './pages/AuthPage';
import { CommunityPage } from './pages/CommunityPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExploreMapPage } from './pages/ExploreMapPage';
import { ProfilePage } from './pages/ProfilePage';
import { RewardsPage } from './pages/RewardsPage';
import { WorldPage } from './pages/WorldPage';

class AppErrorBoundary extends React.Component<React.PropsWithChildren, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[Revery] App render failed:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, color: '#f3f5e8', background: 'radial-gradient(circle at 50% 35%, #294737, #07110d 70%)', fontFamily: 'Inter, system-ui, sans-serif' }}>
          <section style={{ width: 'min(560px, 100%)', padding: 24, borderRadius: 20, border: '1px solid rgba(210,241,175,.25)', background: 'rgba(8,22,16,.88)', boxShadow: '0 24px 70px rgba(0,0,0,.4)' }}>
            <p style={{ color: '#bfe57d', fontSize: 11, letterSpacing: '.18em', fontWeight: 700 }}>REVERY · STARTUP RECOVERY</p>
            <h1 style={{ margin: '8px 0', fontSize: 24 }}>The world could not load.</h1>
            <p style={{ color: '#c1cec2', fontSize: 13, lineHeight: 1.6 }}>A rendering error stopped the app. Reload after checking the error below.</p>
            <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: 12, borderRadius: 12, color: '#ffd6bd', background: 'rgba(0,0,0,.28)', fontSize: 11 }}>{this.state.error.message}</pre>
            <button onClick={() => window.location.reload()} style={{ marginTop: 12, padding: '11px 16px', border: 0, borderRadius: 10, color: '#102117', background: '#bfe57d', fontWeight: 700, cursor: 'pointer' }}>Reload Revery</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

function FeaturePortal({ title, subtitle, children, className = '' }: { title: string; subtitle: string; children: React.ReactNode; className?: string }) {
  const navigate = useNavigate();
  return (
    <motion.section
      className={`immersive-feature-shell ${className}`}
      initial={{ opacity: 0, y: 24, rotateX: 5, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 180, damping: 24 }}
      aria-label={title}
    >
      <header className="immersive-feature-header">
        <button className="feature-back" onClick={() => navigate('/')} aria-label="Return to world"><ArrowLeft size={18} /></button>
        <div><span>REVERY · FIELD PORTAL</span><h1>{title}</h1><p>{subtitle}</p></div>
        <button className="feature-close" onClick={() => navigate('/')} aria-label="Close feature"><X size={18} /></button>
      </header>
      <div className="immersive-feature-content">{children}</div>
    </motion.section>
  );
}

function AboutPage() {
  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div>
        <h2 style={{ margin: 0 }}>Discover Revery</h2>
        <p style={{ lineHeight: 1.7 }}>
          Revery brings real-world exploration, shared mobility,
          and environmental awareness together in one experience.
        </p>
      </div>

      <video
        controls
        playsInline
        preload="metadata"
        style={{
          width: '100%',
          maxHeight: '70vh',
          borderRadius: 16,
          background: '#000',
          display: 'block',
        }}
      >
        <source src="/videos/about.mp4" type="video/mp4" />
        Your browser does not support HTML video.
      </video>
    </div>
  );
}

function ProtectedShell() {
  const { user, loading, isSupabaseConfigured } = useAuth();
  if (loading) return <div className="app-loading"><div className="loading-orb" /><span>Entering Revery…</span></div>;
  if (isSupabaseConfigured && !user) return <AuthPage />;

  return (
    <div className="revery-experience">
      {/* The live 3D world remains mounted while feature portals open above it. */}
      <WorldPage />
      <Routes>
        <Route path="/" element={null} />
        <Route path="/world" element={<Navigate to="/" replace />} />
        <Route path="/rides/find" element={<FeaturePortal title="Book a ride" subtitle="Find a real ride through the Revery mobility network."><FindRidePage /></FeaturePortal>} />
        <Route path="/rides/my" element={<FeaturePortal title="My rides" subtitle="Your ride requests, accepted journeys and ride history."><MyRidesPage /></FeaturePortal>} />
        <Route path="/rides/offer" element={<FeaturePortal title="Offer a ride" subtitle="Share an available seat on your route."><OfferRidePage /></FeaturePortal>} />
        <Route path="/about" element={<FeaturePortal title="About Revery" subtitle="Discover the idea, vision and purpose behind Revery."><AboutPage /></FeaturePortal>} />
        <Route path="/map" element={<FeaturePortal title="Living mobility map" subtitle="Real roads, building footprints and location-aware routes."><ExploreMapPage /></FeaturePortal>} />
        <Route path="/ecosystem" element={<FeaturePortal className="ecosystem-portal" title="My ecosystem" subtitle="A separate living island — plant, decorate, and grow your own world."><EcosystemPage /></FeaturePortal>} />
        <Route path="/rewards" element={<FeaturePortal title="Rewards & vouchers" subtitle="Your wallet, achievements, rewards and available vouchers."><RewardsPage /></FeaturePortal>} />
        <Route path="/avatar" element={<FeaturePortal title="Avatar workshop" subtitle="Customise the character that explores your world."><AvatarCustomizerPage /></FeaturePortal>} />
        <Route path="/activities" element={<FeaturePortal title="Activities" subtitle="Your sustainable travel activity and progress."><ActivitiesPage /></FeaturePortal>} />
        <Route path="/leaderboard" element={<FeaturePortal title="Community" subtitle="Explore community activity and shared progress."><CommunityPage /></FeaturePortal>} />
        <Route path="/community" element={<FeaturePortal title="Community" subtitle="Explore community activity and shared progress."><CommunityPage /></FeaturePortal>} />
        <Route path="/dashboard" element={<FeaturePortal title="Impact dashboard" subtitle="Your travel impact and sustainability progress."><DashboardPage /></FeaturePortal>} />
        <Route path="/profile" element={<FeaturePortal title="Explorer profile" subtitle="Your account, settings and Revery identity."><ProfilePage /></FeaturePortal>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export function App() {
  return <AppErrorBoundary><AuthProvider><BrowserRouter><ProtectedShell /></BrowserRouter></AuthProvider></AppErrorBoundary>;
}

export default App;
