import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getMyProfile, updateMyProfile } from '../lib/profile.js';
import type { ProfileSummary } from '../features/rides/types';

export interface ExtendedProfileSummary extends ProfileSummary {
  username?: string | null;
  display_name?: string | null;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: ExtendedProfileSummary | null;
  loading: boolean;
  isSupabaseConfigured: boolean;
  demoUser: ExtendedProfileSummary | null;
  activeUserId: string | null;
  activeProfile: ExtendedProfileSummary | null;
  signInWithPassword: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithPassword: (
    email: string,
    password: string,
    fullName: string,
    vehicleModel?: string,
    vehicleColor?: string,
    username?: string
  ) => Promise<{ error: string | null }>;
  updateProfileData: (updates: {
    username: string;
    displayName: string;
    vehicleModel?: string;
    vehicleColor?: string;
  }) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  switchDemoUser: (personaId: 'demo-student-1' | 'demo-student-2') => void;
}

export const DEMO_PERSONAS: Record<'demo-student-1' | 'demo-student-2', ExtendedProfileSummary> = {
  'demo-student-1': {
    id: 'demo-student-1',
    username: 'aarav_m',
    display_name: 'Aarav Menon',
    full_name: 'Aarav Menon (Preview Rider)',
    university_email: 'aarav.menon@campus.edu',
    vehicle_model: 'Hyundai Ioniq 5',
    vehicle_color: 'Sage Green',
    rating: 4.9,
  },
  'demo-student-2': {
    id: 'demo-student-2',
    username: 'maya_k',
    display_name: 'Maya Krishnan',
    full_name: 'Maya Krishnan (Preview Driver)',
    university_email: 'maya.k@campus.edu',
    vehicle_model: 'Tata Nexon EV',
    vehicle_color: 'Teal Mist',
    rating: 4.95,
  },
};

function normalizeProfileRow(
  row: Record<string, unknown>,
  fallbackEmail?: string | null
): ExtendedProfileSummary {
  const displayName = (row.display_name as string) || '';
  const fullName = (row.full_name as string) || '';
  const username = (row.username as string) || '';
  const resolvedName =
    displayName || fullName || username || fallbackEmail?.split('@')[0] || 'Revery Rider';

  return {
    id: String(row.id),
    username: username || null,
    display_name: displayName || resolvedName,
    full_name: resolvedName,
    avatar_url: (row.avatar_url as string) ?? null,
    university_email: (row.university_email as string) ?? fallbackEmail ?? null,
    vehicle_model: (row.vehicle_model as string) ?? null,
    vehicle_color: (row.vehicle_color as string) ?? null,
    rating: row.rating != null ? Number(row.rating) : null,
  };
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ExtendedProfileSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [demoUser, setDemoUser] = useState<ExtendedProfileSummary | null>(
    isSupabaseConfigured ? null : DEMO_PERSONAS['demo-student-1']
  );

  const loadProfileForUser = useCallback(async (u: User) => {
    try {
      const data = await getMyProfile();
      if (data) {
        setProfile(normalizeProfileRow(data as Record<string, unknown>, u.email));
        return;
      }
    } catch {
      // Fallback safely to auth metadata if profile query fails
    }

    const fallbackName =
      (u.user_metadata?.display_name as string) ||
      (u.user_metadata?.full_name as string) ||
      (u.user_metadata?.username as string) ||
      u.email?.split('@')[0] ||
      'Revery Rider';

    setProfile({
      id: u.id,
      username: (u.user_metadata?.username as string) || null,
      display_name: fallbackName,
      full_name: fallbackName,
      university_email: u.email || null,
    });
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    // Never let an unavailable auth endpoint keep the whole app on its boot screen.
    const startupTimeout = window.setTimeout(() => {
      if (mounted) setLoading(false);
    }, 8000);

    const finishStartup = () => {
      window.clearTimeout(startupTimeout);
      if (mounted) setLoading(false);
    };

    // Subscribe first so a refreshed or restored session is not missed while getSession runs.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        // Profile lookup is intentionally non-blocking for the initial world render.
        void loadProfileForUser(nextSession.user).catch(() => undefined);
      } else {
        setProfile(null);
      }
      finishStartup();
    });

    void supabase.auth.getSession()
      .then(async ({ data, error }) => {
        if (!mounted) return;
        if (error) throw error;
        setSession(data.session);
        setUser(data.session?.user ?? null);
        if (data.session?.user) {
          // Do not block app startup on a slow profile query.
          void loadProfileForUser(data.session.user).catch(() => undefined);
        }
      })
      .catch((error) => {
        console.warn('[Revery] Session restore failed; continuing to the app shell.', error);
        if (mounted) {
          setSession(null);
          setUser(null);
          setProfile(null);
        }
      })
      .finally(finishStartup);

    return () => {
      mounted = false;
      window.clearTimeout(startupTimeout);
      sub.subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  const signInWithPassword = async (email: string, password: string) => {
    if (!supabase) {
      return { error: 'Supabase environment variables are not configured.' };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  };

  const signUpWithPassword = async (
    email: string,
    password: string,
    fullName: string,
    vehicleModel?: string,
    vehicleColor?: string,
    username?: string
  ) => {
    if (!supabase) {
      return { error: 'Supabase environment variables are not configured.' };
    }

    const cleanUsername = (
      username?.trim() ||
      email.split('@')[0] ||
      `revery_${Date.now()}`
    )
      .replace(/[^a-zA-Z0-9_]/g, '_')
      .slice(0, 30);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: cleanUsername,
          display_name: fullName,
          full_name: fullName,
        },
      },
    });
    if (error) return { error: error.message };

    if (data.user && data.session) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        username: cleanUsername,
        display_name: fullName,
        full_name: fullName,
        university_email: email,
        vehicle_model: vehicleModel || null,
        vehicle_color: vehicleColor || null,
      });
    }
    return { error: null };
  };

  const updateProfileData = async (updates: {
    username: string;
    displayName: string;
    vehicleModel?: string;
    vehicleColor?: string;
  }) => {
    if (!supabase || !user) {
      if (!isSupabaseConfigured && demoUser) {
        const next: ExtendedProfileSummary = {
          ...demoUser,
          username: updates.username,
          display_name: updates.displayName,
          full_name: updates.displayName,
          vehicle_model: updates.vehicleModel ?? demoUser.vehicle_model,
          vehicle_color: updates.vehicleColor ?? demoUser.vehicle_color,
        };
        setDemoUser(next);
        return { error: null };
      }
      return { error: 'Please sign in first.' };
    }

    try {
      const updated = await updateMyProfile({
        username: updates.username,
        displayName: updates.displayName,
        vehicleModel: updates.vehicleModel ?? '',
        vehicleColor: updates.vehicleColor ?? '',
      });
      setProfile(normalizeProfileRow(updated as Record<string, unknown>, user.email));
      return { error: null };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Failed to update profile.' };
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await loadProfileForUser(user);
    }
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setSession(null);
    setProfile(null);
  };

  const switchDemoUser = (personaId: 'demo-student-1' | 'demo-student-2') => {
    if (!isSupabaseConfigured) {
      setDemoUser(DEMO_PERSONAS[personaId]);
    }
  };

  const activeUserId = user?.id ?? (!isSupabaseConfigured ? demoUser?.id ?? null : null);
  const activeProfile = profile ?? (!isSupabaseConfigured ? demoUser : null);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isSupabaseConfigured,
        demoUser,
        activeUserId,
        activeProfile,
        signInWithPassword,
        signUpWithPassword,
        updateProfileData,
        refreshProfile,
        signOut,
        switchDemoUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
