
import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { ProfileSummary } from '../features/rides/types';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: ProfileSummary | null;
  loading: boolean;
  isSupabaseConfigured: boolean;
  demoUser: ProfileSummary | null;
  activeUserId: string | null;
  activeProfile: ProfileSummary | null;
  signInWithPassword: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithPassword: (
    email: string,
    password: string,
    fullName: string,
    vehicleModel?: string,
    vehicleColor?: string
  ) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  switchDemoUser: (personaId: 'demo-student-1' | 'demo-student-2') => void;
}

export const DEMO_PERSONAS: Record<'demo-student-1' | 'demo-student-2', ProfileSummary> = {
  'demo-student-1': {
    id: 'demo-student-1',
    full_name: 'Aarav Menon (Preview Rider)',
    university_email: 'aarav.menon@campus.edu',
    vehicle_model: 'Hyundai Ioniq 5',
    vehicle_color: 'Sage Green',
    rating: 4.9,
  },
  'demo-student-2': {
    id: 'demo-student-2',
    full_name: 'Maya Krishnan (Preview Driver)',
    university_email: 'maya.k@campus.edu',
    vehicle_model: 'Tata Nexon EV',
    vehicle_color: 'Teal Mist',
    rating: 4.95,
  },
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [demoUser, setDemoUser] = useState<ProfileSummary | null>(
    isSupabaseConfigured ? null : DEMO_PERSONAS['demo-student-1']
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const loadProfile = async (currentUser: User) => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name')
        .eq('id', currentUser.id)
        .maybeSingle();

      if (!mounted) return;

      if (error) {
        console.error('Profile loading error:', error.message);
      }

      setProfile({
        id: currentUser.id,
        full_name:
          data?.display_name ||
          currentUser.user_metadata?.display_name ||
          currentUser.user_metadata?.full_name ||
          currentUser.email?.split('@')[0] ||
          'Revery Rider',
        university_email: currentUser.email || null,
        avatar_url: null,
        vehicle_model: null,
        vehicle_color: null,
        rating: null,
      });
    };

    const initializeSession = async () => {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        console.error('Session loading error:', error.message);
      }

      const currentUser = data.session?.user ?? null;

      setSession(data.session);
      setUser(currentUser);

      if (currentUser) {
        await loadProfile(currentUser);
      }

      if (mounted) setLoading(false);
    };

    initializeSession();

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
        setUser(nextSession?.user ?? null);

        if (!nextSession?.user) {
          setProfile(null);
        } else {
          setTimeout(() => {
            if (mounted) loadProfile(nextSession.user);
          }, 0);
        }

        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signInWithPassword = async (email: string, password: string) => {
    if (!supabase) {
      return { error: 'Supabase environment variables are not configured.' };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    return { error: error?.message ?? null };
  };

  const signUpWithPassword = async (
    email: string,
    password: string,
    fullName: string,
    _vehicleModel?: string,
    _vehicleColor?: string
  ) => {
    if (!supabase) {
      return { error: 'Supabase environment variables are not configured.' };
    }

    const username = email.split('@')[0];

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
          display_name: fullName,
          full_name: fullName,
        },
      },
    });

    if (error) return { error: error.message };

    if (data.user) {
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
          id: data.user.id,
          username,
          display_name: fullName,
        });

      if (profileError) {
        return { error: profileError.message };
      }
    }

    return { error: null };
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }

    setUser(null);
    setSession(null);
    setProfile(null);
  };

  const switchDemoUser = (
    personaId: 'demo-student-1' | 'demo-student-2'
  ) => {
    if (!isSupabaseConfigured) {
      setDemoUser(DEMO_PERSONAS[personaId]);
    }
  };

  const activeUserId =
    user?.id ?? (!isSupabaseConfigured ? demoUser?.id ?? null : null);

  const activeProfile =
    profile ?? (!isSupabaseConfigured ? demoUser : null);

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
