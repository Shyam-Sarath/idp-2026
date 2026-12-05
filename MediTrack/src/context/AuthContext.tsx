import React, {createContext, useContext, useEffect, useState, useCallback} from 'react';
import {Session, User} from '@supabase/supabase-js';
import {supabase, isSupabaseConfigured} from '../services/supabase';
import {UserProfile, UserRole} from '../types/events';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  profileLoading: boolean;
  needsProfileSetup: boolean;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<{error: string | null}>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<{error: string | null}>;
  resetPasswordForEmail: (email: string) => Promise<{error: string | null}>;
  upsertProfile: (updates: {
    full_name: string;
    role?: Extract<UserRole, 'patient' | 'caregiver'>;
  }) => Promise<{error: string | null}>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function formatAuthError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = String((err as {message: unknown}).message);
    if (msg.toLowerCase().includes('network request failed')) {
      return 'Network unavailable. Please check your internet connection and try again.';
    }
    return msg;
  }
  return fallback;
}

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const fetchProfile = useCallback(async (userId: string) => {
    if (!supabase) return;
    setProfileLoading(true);
    try {
      const {data, error} = await supabase
        .from('profiles')
        .select('id, full_name, role, created_at')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        setAuthError(formatAuthError(error, 'Unable to load user profile.'));
        setProfile(null);
      } else {
        setProfile((data as UserProfile | null) ?? null);
        setAuthError(null);
      }
    } catch (err) {
      setAuthError(formatAuthError(err, 'Network error while loading profile.'));
      setProfile(null);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({data: {session: initialSession}, error}) => {
        if (!mounted) return;
        if (error) {
          setAuthError(formatAuthError(error, 'Session expired. Please sign in again.'));
          setSession(null);
          setUser(null);
          setProfile(null);
          setLoading(false);
          return;
        }
        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        if (initialSession?.user) {
          await fetchProfile(initialSession.user.id);
        }
        if (mounted) {
          setLoading(false);
        }
      })
      .catch(err => {
        if (!mounted) return;
        setAuthError(formatAuthError(err, 'Unable to restore session.'));
        setLoading(false);
      });

    const {
      data: {subscription},
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        await fetchProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  async function signIn(email: string, password: string) {
    if (!supabase) {
      return {
        error:
          'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env.',
      };
    }
    try {
      setAuthError(null);
      const {error} = await supabase.auth.signInWithPassword({email, password});
      if (error) {
        return {error: formatAuthError(error, 'Invalid email or password.')};
      }
      return {error: null};
    } catch (err) {
      return {error: formatAuthError(err, 'Network error during sign in.')};
    }
  }

  async function signUp(email: string, password: string, fullName: string) {
    if (!supabase) {
      return {
        error:
          'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env.',
      };
    }
    try {
      setAuthError(null);
      const {error} = await supabase.auth.signUp({
        email,
        password,
        options: {data: {full_name: fullName}},
      });
      if (error) {
        return {error: formatAuthError(error, 'Could not create account.')};
      }
      return {error: null};
    } catch (err) {
      return {error: formatAuthError(err, 'Network error during registration.')};
    }
  }

  async function resetPasswordForEmail(email: string) {
    if (!supabase) {
      return {
        error:
          'Supabase is not configured. Password reset requires valid Supabase credentials.',
      };
    }
    try {
      const {error} = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'meditrack://reset-password',
      });
      if (error) {
        return {error: formatAuthError(error, 'Failed to send password reset email.')};
      }
      return {error: null};
    } catch (err) {
      return {error: formatAuthError(err, 'Network error while requesting reset.')};
    }
  }

  async function upsertProfile(updates: {
    full_name: string;
    role?: Extract<UserRole, 'patient' | 'caregiver'>;
  }) {
    if (!supabase || !user) {
      return {error: 'You must be signed in to update your profile.'};
    }
    try {
      const payload: {
        id: string;
        full_name: string;
        role?: Extract<UserRole, 'patient' | 'caregiver'>;
      } = {
        id: user.id,
        full_name: updates.full_name.trim(),
      };
      if (updates.role) {
        payload.role = updates.role;
      }

      if (profile) {
        const {data, error} = await supabase
          .from('profiles')
          .update({
            full_name: payload.full_name,
            ...(payload.role ? {role: payload.role} : {}),
          })
          .eq('id', user.id)
          .select('id, full_name, role, created_at')
          .single();

        if (error) {
          return {error: formatAuthError(error, 'Failed to update profile.')};
        }
        setProfile(data as UserProfile);
        return {error: null};
      }

      const {data, error} = await supabase
        .from('profiles')
        .upsert(payload, {onConflict: 'id'})
        .select('id, full_name, role, created_at')
        .single();

      if (error) {
        return {error: formatAuthError(error, 'Failed to save profile.')};
      }
      setProfile(data as UserProfile);
      return {error: null};
    } catch (err) {
      return {error: formatAuthError(err, 'Network error while saving profile.')};
    }
  }

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  }, [user, fetchProfile]);

  async function signOut() {
    if (!supabase) {
      setSession(null);
      setUser(null);
      setProfile(null);
      return;
    }
    try {
      await supabase.auth.signOut();
    } finally {
      setSession(null);
      setUser(null);
      setProfile(null);
      setAuthError(null);
    }
  }

  const needsProfileSetup = Boolean(
    user && !profileLoading && (!profile || !profile.full_name?.trim()),
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        profileLoading,
        needsProfileSetup,
        authError,
        signIn,
        signUp,
        resetPasswordForEmail,
        upsertProfile,
        refreshProfile,
        signOut,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
