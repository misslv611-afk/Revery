import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Compass,
  Database,
  Gift,
  LayoutDashboard,
  ListChecks,
  LogIn,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  PlusCircle,
  Trees,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AuthModal } from './AuthModal';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/rides/find', label: 'Find Ride', icon: Compass },
  { to: '/rides/offer', label: 'Offer Ride', icon: PlusCircle },
  { to: '/rides/my', label: 'My Rides', icon: ListChecks },
  { to: '/map', label: '3D Map', icon: MapIcon },
  { to: '/avatar', label: 'Avatar', icon: UserCircle2 },
  { to: '/ecosystem', label: 'Ecosystem', icon: Trees },
  { to: '/community', label: 'Community', icon: Users },
  { to: '/rewards', label: 'Rewards', icon: Gift },
];

export function Navbar() {
  const {
    user,
    activeProfile,
    isSupabaseConfigured,
    signOut,
    demoUser,
    switchDemoUser,
  } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <NavLink to="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/20">
              <MapPin className="h-5 w-5 stroke-[2.4]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-extrabold tracking-tight text-white">
                  Revery
                </span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  Eco Platform
                </span>
              </div>
              <p className="hidden text-[10px] text-slate-400 xl:block">
                Smart Mobility, 3D World &amp; Sustainability
              </p>
            </div>
          </NavLink>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Auth / Environment Status */}
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            {isSupabaseConfigured ? (
              user ? (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5">
                    <Database className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="max-w-[110px] truncate text-xs font-medium text-emerald-200">
                      {activeProfile?.full_name || user.email}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={signOut}
                    className="flex items-center gap-1 rounded-xl border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
              )
            ) : (
              <div className="flex items-center gap-2">
                <span
                  title="Supabase env vars not set; running local preview dataset"
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-200"
                >
                  Preview
                </span>
                <select
                  aria-label="Switch preview persona"
                  value={demoUser?.id ?? 'demo-student-1'}
                  onChange={(e) =>
                    switchDemoUser(e.target.value as 'demo-student-1' | 'demo-student-2')
                  }
                  className="rounded-xl border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 outline-none focus:border-emerald-500"
                >
                  <option value="demo-student-1">Aarav (Rider)</option>
                  <option value="demo-student-2">Maya (Driver)</option>
                </select>
              </div>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-xl border border-slate-800 p-2 text-slate-300 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-800 bg-slate-950 px-4 py-3 lg:hidden">
            <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                      isActive
                        ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40'
                        : 'text-slate-300 hover:bg-slate-800/70'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-3 border-t border-slate-800 pt-3">
              {isSupabaseConfigured ? (
                user ? (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-emerald-300">
                      {activeProfile?.full_name || user.email}
                    </span>
                    <button
                      type="button"
                      onClick={signOut}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                    >
                      Sign out
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="w-full rounded-xl bg-emerald-500 py-2 text-xs font-semibold text-slate-950"
                  >
                    Sign In
                  </button>
                )
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-amber-300">Preview Mode (Sample DB)</span>
                  <select
                    aria-label="Switch preview persona mobile"
                    value={demoUser?.id ?? 'demo-student-1'}
                    onChange={(e) =>
                      switchDemoUser(e.target.value as 'demo-student-1' | 'demo-student-2')
                    }
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                  >
                    <option value="demo-student-1">Aarav (Rider)</option>
                    <option value="demo-student-2">Maya (Driver)</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </>
  );
}
