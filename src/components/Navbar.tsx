import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Compass,
  Database,
  Gift,
  Globe2,
  LayoutDashboard,
  Leaf,
  ListChecks,
  LogIn,
  LogOut,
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
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/world', label: '3D World', icon: Globe2 },
  { to: '/rides/find', label: 'Find Ride', icon: Compass },
  { to: '/rides/offer', label: 'Offer Ride', icon: PlusCircle },
  { to: '/rides/my', label: 'My Rides', icon: ListChecks },
  { to: '/activities', label: 'Activities', icon: Leaf },
  { to: '/rewards', label: 'Rewards', icon: Gift },
  { to: '/community', label: 'Community', icon: Users },
  { to: '/avatar', label: 'Avatar', icon: UserCircle2 },
  { to: '/ecosystem', label: 'Ecosystem', icon: Trees },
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
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          {/* Brand */}
          <NavLink to="/world" className="flex shrink-0 items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/20">
              <MapPin className="h-4 w-4 stroke-[2.4]" />
            </div>
            <div>
              <span className="font-display text-base font-extrabold tracking-tight text-white">
                Revery
              </span>
            </div>
          </NavLink>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-0.5 xl:flex">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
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

          {/* Auth / Profile / Environment Status */}
          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            {isSupabaseConfigured ? (
              user ? (
                <div className="flex items-center gap-2">
                  <NavLink
                    to="/profile"
                    className="flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 hover:border-emerald-400"
                  >
                    <Database className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="max-w-[100px] truncate text-xs font-medium text-emerald-200">
                      {activeProfile?.display_name || activeProfile?.full_name || user.email}
                    </span>
                  </NavLink>
                  <button
                    type="button"
                    onClick={signOut}
                    className="flex items-center gap-1 rounded-xl border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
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
                <NavLink
                  to="/profile"
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-200"
                >
                  Profile
                </NavLink>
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

          {/* Mobile / Tablet Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-xl border border-slate-800 p-2 text-slate-300 xl:hidden"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="revery-mobile-navigation"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile / Tablet Drawer */}
        {mobileMenuOpen && (
          <div id="revery-mobile-navigation" className="border-t border-slate-800 bg-slate-950 px-4 py-3 xl:hidden">
            <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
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
              <NavLink
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'text-slate-300 hover:bg-slate-800/70'
                  }`
                }
              >
                <UserCircle2 className="h-4 w-4" />
                My Profile
              </NavLink>
            </nav>
            <div className="mt-3 border-t border-slate-800 pt-3">
              {isSupabaseConfigured ? (
                user ? (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-emerald-300">
                      {activeProfile?.display_name || activeProfile?.full_name || user.email}
                    </span>
                    <button
                      type="button"
                      onClick={signOut}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                    >
                      Logout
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
