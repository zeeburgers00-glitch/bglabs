import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
  testFirestoreConnection,
} from '../firebase.ts';
import { getCurrentDeviceMetadata } from '../utils/device.ts';

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
  status: 'active' | 'blocked';
  deviceCount: number;
  lastDeviceLabel: string;
  createdAt?: Timestamp | null;
  lastSeenAt?: Timestamp | null;
}

export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.compose',
];

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfileDoc | null;
  isAdmin: boolean;
  isBlocked: boolean;
  needsEmailVerification: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  gmailAccessToken: string | null;
  gmailConnected: boolean;
  gmailEmail: string | null;
  connectGmail: () => Promise<boolean>;
  disconnectGmail: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [signInProvider, setSignInProvider] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(null);
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);

  // Startup Firestore connectivity check
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  const syncUserAndDevice = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) {
      setProfile(null);
      return;
    }

    const uid = firebaseUser.uid;
    const email = (firebaseUser.email || '').trim().toLowerCase();
    const displayName = (
      firebaseUser.displayName ||
      email.split('@')[0] ||
      'User'
    ).slice(0, 120);
    const photoUrl =
      firebaseUser.photoURL && firebaseUser.photoURL.startsWith('https://')
        ? firebaseUser.photoURL.slice(0, 500)
        : '';

    const device = getCurrentDeviceMetadata();
    const userRef = doc(db, 'users', uid);
    const deviceRef = doc(db, 'users', uid, 'devices', device.deviceId);

    let existingStatus: 'active' | 'blocked' = 'active';
    let deviceCount = 1;

    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const payload: Record<string, unknown> = {
          uid,
          email,
          displayName,
          status: 'active',
          deviceCount: 1,
          lastDeviceLabel: device.label,
          createdAt: serverTimestamp(),
          lastSeenAt: serverTimestamp(),
        };
        if (photoUrl) payload.photoUrl = photoUrl;
        await setDoc(userRef, payload);
      } else {
        const data = snap.data() as UserProfileDoc;
        existingStatus = data.status === 'blocked' ? 'blocked' : 'active';
        deviceCount = typeof data.deviceCount === 'number' ? data.deviceCount : 1;
        setProfile({ ...data, uid });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }

    // Admin role is strictly enforced via Google Sign-In email + sign_in_provider claim

    // If user is blocked, do NOT attempt writes to user/device docs (rules also deny)
    if (existingStatus === 'blocked') {
      return;
    }

    // Register or refresh current device metadata
    try {
      const devSnap = await getDoc(deviceRef);
      if (!devSnap.exists()) {
        await setDoc(deviceRef, {
          deviceId: device.deviceId,
          userId: uid,
          label: device.label,
          platform: device.platform,
          browser: device.browser,
          userAgentSummary: device.userAgentSummary,
          screen: device.screen,
          timezone: device.timezone,
          createdAt: serverTimestamp(),
          lastSeenAt: serverTimestamp(),
        });
      } else {
        await updateDoc(deviceRef, {
          label: device.label,
          platform: device.platform,
          browser: device.browser,
          userAgentSummary: device.userAgentSummary,
          screen: device.screen,
          timezone: device.timezone,
          lastSeenAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/devices/${device.deviceId}`);
    }

    // Refresh accurate device count and update lastSeenAt
    try {
      const countSnap = await getCountFromServer(collection(db, 'users', uid, 'devices'));
      deviceCount = countSnap.data().count || 1;
    } catch {
      // keep previous deviceCount
    }

    try {
      const updatePayload: Record<string, unknown> = {
        displayName,
        deviceCount,
        lastDeviceLabel: device.label,
        lastSeenAt: serverTimestamp(),
      };
      if (photoUrl) updatePayload.photoUrl = photoUrl;
      await updateDoc(userRef, updatePayload);
      const latest = await getDoc(userRef);
      if (latest.exists()) {
        setProfile({ ...(latest.data() as UserProfileDoc), uid });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void firebaseUser
          .getIdTokenResult()
          .then((res) => {
            setSignInProvider(res.signInProvider ?? null);
          })
          .catch(() => {
            setSignInProvider(null);
          });
        void syncUserAndDevice(firebaseUser).catch((err) => {
          console.error('Failed syncing user profile:', err);
        });
      } else {
        setProfile(null);
        setSignInProvider(null);
        setGmailAccessToken(null);
        setGmailEmail(null);
      }
    });
    return () => unsub();
  }, [syncUserAndDevice]);

  const connectGmail = useCallback(async (): Promise<boolean> => {
    const provider = new GoogleAuthProvider();
    for (const scope of GMAIL_SCOPES) {
      provider.addScope(scope);
    }
    provider.setCustomParameters({ prompt: 'consent select_account' });
    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Google did not return a Gmail access token. Please allow requested permissions.');
      }
      setGmailAccessToken(credential.accessToken);
      setGmailEmail(result.user.email ?? null);
      setAuthModalOpen(false);
      return true;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err ?? '');
      if (/access_denied|403|verification|test(ing|er)/i.test(raw)) {
        throw new Error(
          'Google blocked access (Error 403: access_denied). Because this app is in Testing mode, add your Gmail address under Google Cloud Console → APIs & Services → OAuth consent screen → Test users (or publish the app), then try again.',
        );
      }
      if (/popup-blocked/i.test(raw)) {
        throw new Error('Pop-up blocked by browser. Please allow pop-ups for this site and retry.');
      }
      if (/popup-closed-by-user|cancelled/i.test(raw)) {
        throw new Error(
          'Sign-in window closed before completing. If Google showed Error 403 (access_denied), add your Gmail to Test users in Google Cloud Console → OAuth consent screen.',
        );
      }
      throw err instanceof Error ? err : new Error('Could not connect Gmail. Please try again.');
    }
  }, []);

  const disconnectGmail = useCallback(() => {
    setGmailAccessToken(null);
    setGmailEmail(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
    setAuthModalOpen(false);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
    setAuthModalOpen(false);
  }, []);

  const registerWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim().slice(0, 120) });
    }
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // user can resend later
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshAuthUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    // Force ID token refresh so email_verified updates in Firestore rules
    const tokenRes = await refreshed.getIdTokenResult(true);
    setSignInProvider(tokenRes.signInProvider ?? null);
    setUser(Object.assign(Object.create(Object.getPrototypeOf(refreshed)), refreshed));
    await syncUserAndDevice(refreshed);
  }, [syncUserAndDevice]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setProfile(null);
    setSignInProvider(null);
    setGmailAccessToken(null);
    setGmailEmail(null);
  }, []);

  const isAdmin = useMemo(() => {
    if (!user || !user.emailVerified) return false;
    return (
      signInProvider === 'google.com' &&
      (user.email || '').trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    );
  }, [user, signInProvider]);

  const isBlocked = Boolean(profile && profile.status === 'blocked');
  const needsEmailVerification = Boolean(user && !user.emailVerified);

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      user,
      profile,
      isAdmin,
      isBlocked,
      needsEmailVerification,
      authModalOpen,
      setAuthModalOpen,
      gmailAccessToken,
      gmailConnected: Boolean(gmailAccessToken),
      gmailEmail,
      connectGmail,
      disconnectGmail,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      resendVerificationEmail,
      refreshAuthUser,
      signOut,
    }),
    [
      authReady,
      user,
      profile,
      isAdmin,
      isBlocked,
      needsEmailVerification,
      authModalOpen,
      gmailAccessToken,
      gmailEmail,
      connectGmail,
      disconnectGmail,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      resendVerificationEmail,
      refreshAuthUser,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
