import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './contexts/AuthContext';
import { FindRidePage } from './features/rides/pages/FindRidePage';
import { MyRidesPage } from './features/rides/pages/MyRidesPage';
import { OfferRidePage } from './features/rides/pages/OfferRidePage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-[#070d12] text-slate-100">
          <Navbar />
          <main className="pb-12">
            <Routes>
              <Route path="/" element={<Navigate to="/rides/find" replace />} />
              <Route path="/rides/find" element={<FindRidePage />} />
              <Route path="/rides/offer" element={<OfferRidePage />} />
              <Route path="/rides/my" element={<MyRidesPage />} />
              <Route path="*" element={<Navigate to="/rides/find" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
