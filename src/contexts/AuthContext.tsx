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
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [demoUser, setDemoUser] = useState<ProfileSummary | null>(
    isSupabaseConfigured ? null : DEMO_PERSONAS['demo-student-1']
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const loadProfile = async (uid: string, email?: string, metaName?: string) => {
      if (!supabase) return;
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url, university_email, vehicle_model, vehicle_color, rating')
        .eq('id', uid)
        .maybeSingle();

      if (!mounted) return;
      if (data) {
        setProfile(data as ProfileSummary);
      } else {
        setProfile({
          id: uid,
          full_name: metaName || email?.split('@')[0] || 'REVERY Rider',
          university_email: email || null,
        });
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        loadProfile(
          data.session.user.id,
          data.session.user.email,
          data.session.user.user_metadata?.full_name
        );
      }
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        loadProfile(
          nextSession.user.id,
          nextSession.user.email,
          nextSession.user.user_metadata?.full_name
        );
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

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
    vehicleColor?: string
  ) => {
    if (!supabase) {
      return { error: 'Supabase environment variables are not configured.' };
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    });
    if (error) return { error: error.message };

    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName,
        university_email: email,
        vehicle_model: vehicleModel || null,
        vehicle_color: vehicleColor || null,
      });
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
