import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Navbar } from './components/Navbar';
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

function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { user, loading, isSupabaseConfigured } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d12] text-sm text-slate-300">
        Loading Revery...
      </div>
    );
  }

  if (isSupabaseConfigured && !user) {
    return <AuthPage />;
  }

  const isWorldRoute = location.pathname === '/' || location.pathname === '/world';

  return (
    <div className="min-h-screen bg-[#070d12] text-slate-100">
      {!isWorldRoute && <Navbar />}
      <main className={isWorldRoute ? '' : 'pb-12'}>{children}</main>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ProtectedShell>
          <Routes>
            <Route path="/" element={<WorldPage />} />
            <Route path="/world" element={<WorldPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/rides/find" element={<FindRidePage />} />
            <Route path="/rides/offer" element={<OfferRidePage />} />
            <Route path="/rides/my" element={<MyRidesPage />} />
            <Route path="/map" element={<ExploreMapPage />} />
            <Route path="/activities" element={<ActivitiesPage />} />
            <Route path="/rewards" element={<RewardsPage />} />
            <Route path="/leaderboard" element={<CommunityPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/avatar" element={<AvatarCustomizerPage />} />
            <Route path="/ecosystem" element={<EcosystemPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ProtectedShell>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
