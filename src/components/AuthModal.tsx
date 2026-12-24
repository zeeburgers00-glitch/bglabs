import { useState, type FormEvent } from 'react';
import { LogOut, MailCheck, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { useAuth } from './AuthContext.tsx';

function friendlyAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Use Google Sign-In now or enable Email/Password there.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Use a password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function AuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    needsEmailVerification,
    resendVerificationEmail,
    refreshAuthUser,
    signOut,
    user,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!authModalOpen && !needsEmailVerification) return null;

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (tab === 'login') {
        await signInWithEmail(email, password);
      } else {
        await registerWithEmail(name, email, password);
        setNotice('Account created! Check your email inbox and click the verification link, then click Refresh below.');
      }
      setPassword('');
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={() => !needsEmailVerification && setAuthModalOpen(false)}
    >
      <div
        className="w-full max-w-md glass-popover rounded-2xl p-6 space-y-5 animate-popover-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-semibold text-slate-900 dark:text-white tracking-tight">
              {needsEmailVerification
                ? 'Verify your email'
                : tab === 'login'
                  ? 'Sign in to BG AI'
                  : 'Create your account'}
            </h2>
            <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-1">
              {needsEmailVerification
                ? `We sent a verification link to ${user?.email ?? 'your email'}.`
                : 'Sync your profile and registered devices securely across sessions.'}
            </p>
          </div>
          {!needsEmailVerification && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Close sign-in dialog"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {needsEmailVerification ? (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl glass-surface flex items-start gap-2.5 text-[13px] text-slate-700 dark:text-slate-200">
              <MailCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
              <span>
                Please click the link in your inbox to verify your email address and unlock your
                account.
              </span>
            </div>
            {notice && <p className="text-[12.5px] text-emerald-600 dark:text-emerald-400">{notice}</p>}
            {error && <p className="text-[12.5px] text-rose-600 dark:text-rose-400">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await refreshAuthUser();
                  } catch (err) {
                    setError(friendlyAuthError(err));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium glass-btn-primary cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                <span>I&apos;ve Verified</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await resendVerificationEmail();
                    setNotice('Verification email sent again.');
                  } catch (err) {
                    setError(friendlyAuthError(err));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3.5 py-2 rounded-xl text-[13px] font-medium glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                Resend
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="px-3.5 py-2 rounded-xl text-[13px] font-medium glass-surface text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogle()}
              className="w-full py-2.5 px-4 rounded-xl text-[13.5px] font-medium glass-btn-primary cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-3 text-[11.5px] text-slate-400">
              <div className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
              <span>or with email</span>
              <div className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl glass-surface">
              {(['login', 'register'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setTab(mode);
                    setError(null);
                    setNotice(null);
                  }}
                  className={`flex-1 py-1.5 rounded-lg text-[12.5px] font-medium capitalize cursor-pointer transition-colors ${
                    tab === mode
                      ? 'glass-active text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {mode === 'login' ? 'Login' : 'Register'}
                </button>
              ))}
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              {tab === 'register' && (
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 characters)"
                className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
              />

              {notice && <p className="text-[12.5px] text-emerald-600 dark:text-emerald-400">{notice}</p>}
              {error && <p className="text-[12.5px] text-rose-600 dark:text-rose-400">{error}</p>}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl text-[13.5px] font-medium glass-surface glass-surface-interactive text-slate-900 dark:text-white cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Please wait...' : tab === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export function BlockedAccountScreen() {
  const { user, signOut } = useAuth();
  return (
    <div className="h-screen w-screen flex items-center justify-center p-6 bg-slate-950 text-slate-100">
      <div className="w-full max-w-md glass-panel rounded-2xl p-6 text-center space-y-4">
        <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <h1 className="text-[20px] font-semibold">Account Blocked</h1>
        <p className="text-[13.5px] text-slate-400 leading-relaxed">
          Your account ({user?.email || 'user'}) has been blocked by an administrator. Contact the
          workspace admin if you believe this is a mistake.
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium glass-surface glass-surface-interactive cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
