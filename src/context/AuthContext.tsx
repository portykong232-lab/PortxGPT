import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, testConnection } from '../lib/firebase';
import { ensureUserProfile } from '../lib/firestoreService';
import { isBootstrapAdminEmail, clampText, LIMITS } from '../lib/validation';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isBootstrapAdmin: boolean;
  profileLoading: boolean;
  profileError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
  updateLocalProfile: (patch: Partial<UserProfile>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadProfileForUser = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) {
      setProfile(null);
      setIsAdmin(false);
      setProfileError(null);
      return;
    }
    setProfileLoading(true);
    setProfileError(null);
    try {
      const { profile: loaded, isAdmin: adminFlag } = await ensureUserProfile(firebaseUser);
      setProfile(loaded);
      setIsAdmin(adminFlag);
    } catch (err) {
      console.error('Failed to initialize user profile:', err);
      setProfileError(
        'Could not load your account profile right now. Please refresh or try again shortly.'
      );
      setIsAdmin(isBootstrapAdminEmail(firebaseUser.email));
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void loadProfileForUser(firebaseUser);
      } else {
        setProfile(null);
        setIsAdmin(false);
        setProfileError(null);
      }
    });
    return unsub;
  }, [loadProfileForUser]);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanedName = clampText(name, LIMITS.DISPLAY_NAME_MAX);
    if (cleanedName) {
      await updateProfile(cred.user, { displayName: cleanedName });
    }
    await sendEmailVerification(cred.user);
    setUser(cred.user);
  }, []);

  const sendReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshVerification = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const updated = auth.currentUser;
    await updated.getIdToken(true);
    setUser(updated);
    if (updated.emailVerified) {
      await loadProfileForUser(updated);
      return true;
    }
    return false;
  }, [loadProfileForUser]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setIsAdmin(false);
  }, []);

  const updateLocalProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value: AuthContextValue = {
    user,
    profile,
    authReady,
    isAdmin,
    isBootstrapAdmin: isBootstrapAdminEmail(user?.email),
    profileLoading,
    profileError,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendReset,
    resendVerification,
    refreshVerification,
    logout,
    updateLocalProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
