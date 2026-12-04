import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './contexts/AuthContext';
import { AvatarCustomizerPage } from './features/avatar/pages/AvatarCustomizerPage';
import { EcosystemPage } from './features/ecosystem/pages/EcosystemPage';
import { FindRidePage } from './features/rides/pages/FindRidePage';
import { MyRidesPage } from './features/rides/pages/MyRidesPage';
import { OfferRidePage } from './features/rides/pages/OfferRidePage';
import { CommunityPage } from './pages/CommunityPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExploreMapPage } from './pages/ExploreMapPage';
import { RewardsPage } from './pages/RewardsPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-[#070d12] text-slate-100">
          <Navbar />
          <main className="pb-12">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/rides/find" element={<FindRidePage />} />
              <Route path="/rides/offer" element={<OfferRidePage />} />
              <Route path="/rides/my" element={<MyRidesPage />} />
              <Route path="/map" element={<ExploreMapPage />} />
              <Route path="/avatar" element={<AvatarCustomizerPage />} />
              <Route path="/ecosystem" element={<EcosystemPage />} />
              <Route path="/community" element={<CommunityPage />} />
              <Route path="/rewards" element={<RewardsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
