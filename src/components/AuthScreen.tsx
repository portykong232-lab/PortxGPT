import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PortXLogo } from './PortXLogo';
import { InstallAppButton } from './InstallAppButton';

const AUTH_IMAGE = '/src/assets/images/portxgpt_auth_visual_1797714655648.jpg';

type AuthMode = 'login' | 'register' | 'reset';

function mapAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const msg = error instanceof Error ? error.message : String(error);

  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password. Please double-check and try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a stronger password (at least 6 characters).';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not turned on yet in Firebase Console. You can use Google Sign-In right now, or enable Email/Password under Authentication > Sign-in method.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts right now. Please wait a minute and try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network connection error. Please check your internet and try again.';
  }
  return msg || 'Could not complete sign-in. Please try again.';
}

export function AuthScreen() {
  const { signInWithGoogle, signInWithEmail, registerWithEmail, sendReset } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else if (mode === 'register') {
        if (!name.trim()) {
          setError('Please enter your name so PortXGPT can greet you.');
          setBusy(false);
          return;
        }
        if (password.length < 6) {
          setError('Please use a password with at least 6 characters.');
          setBusy(false);
          return;
        }
        await registerWithEmail(name, email, password);
      } else {
        await sendReset(email);
        setNotice('Password reset link sent. Please check your inbox (and spam folder).');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080A12] text-[#EDF0F7] flex flex-col lg:flex-row lg:items-stretch">
      {/* Left architectural showcase panel (desktop) */}
      <div className="hidden lg:flex lg:w-[48%] xl:w-[50%] relative overflow-hidden bg-[#0B0F1E] border-r border-[#1C2340]">
        {!imageFailed ? (
          <img
            src={AUTH_IMAGE}
            alt="Minimal dark glass architectural ribbons illuminated in deep blue and violet"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(124,58,237,0.32),transparent_55%),radial-gradient(circle_at_75%_75%,rgba(37,99,235,0.28),transparent_55%)]"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#080A12]/95 via-[#080A12]/35 to-[#080A12]/55"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-20 w-80 h-80 rounded-full bg-[#7C3AED]/20 blur-3xl animate-portx-float-slow"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#2563EB]/20 blur-3xl animate-portx-float-slow"
          style={{ animationDelay: '-5s' }}
        />

        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <div className="animate-portx-fade-up">
            <PortXLogo size={32} />
          </div>

          <div className="max-w-md space-y-6 animate-portx-fade-up" style={{ animationDelay: '90ms' }}>
            <h1
              className="font-display text-4xl xl:text-[2.75rem] font-semibold tracking-tight text-white leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Build legendary scripts in seconds.
            </h1>
            <p className="text-[15px] text-[#C5CEE6] leading-relaxed">
              Ask any question or build complete Roblox Luau scripts, animated UI, and game systems with instant Roblox Studio sync.
            </p>
            <div className="pt-4 border-t border-white/10 grid grid-cols-1 gap-3 text-sm text-[#D6DDF0]">
              <p>Connect directly to Roblox Studio with one-click script push</p>
              <p>Send screenshots of errors or UI mockups for exact fixes</p>
              <p>Unlock PORTXGPT - V10 for elite full-system scripting</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right auth form panel */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 py-10 sm:px-10 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-56 bg-[radial-gradient(ellipse_55%_80%_at_50%_0%,rgba(109,40,217,0.16),transparent_75%)] lg:hidden"
        />
        <div className="relative z-10 w-full max-w-[420px] space-y-7 animate-portx-fade-up">
          {/* Mobile brand mark */}
          <div className="lg:hidden flex justify-center">
            <PortXLogo size={30} />
          </div>

          <div className="space-y-2 text-center lg:text-left">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
              {mode === 'login' && 'Welcome back'}
              {mode === 'register' && 'Create your account'}
              {mode === 'reset' && 'Reset your password'}
            </h2>
            <p className="text-sm text-[#98A4C4]">
              {mode === 'login' && 'Sign in to continue your saved chats on PortXGPT.'}
              {mode === 'register' && 'Start chatting with AI in less than a minute.'}
              {mode === 'reset' && 'Enter your email and we will send you a reset link.'}
            </p>
          </div>

          {/* Sliding Login / Register segmented switch */}
          {mode !== 'reset' && (
            <div className="relative grid grid-cols-2 p-1 rounded-xl bg-[#111629] border border-[#202847]">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-gradient-to-r from-[#6D28D9] to-[#2563EB] shadow-md transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{
                  transform: mode === 'register' ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)',
                }}
              />
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`relative z-10 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'login' ? 'text-white' : 'text-[#98A4C4] hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`relative z-10 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'register' ? 'text-white' : 'text-[#98A4C4] hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-sm text-rose-200 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-sm text-emerald-200 leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
              <span>{notice}</span>
            </div>
          )}

          {/* Google Sign-In */}
          {mode !== 'reset' && (
            <>
              <button
                type="button"
                disabled={googleBusy || busy}
                onClick={handleGoogle}
                className="portx-btn-surface w-full h-11 inline-flex items-center justify-center gap-3 rounded-xl bg-[#13192E] hover:bg-[#19213C] border border-[#252F52] hover:border-[#39467A] text-sm font-medium text-white disabled:opacity-60 cursor-pointer"
              >
                {googleBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#A78BFA]" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.1-1.6H12z"
                    />
                  </svg>
                )}
                Continue with Google
              </button>

              <div className="flex items-center gap-3 text-xs text-[#6E7BA0]">
                <span className="h-px flex-1 bg-[#1F2744]" />
                <span>or with email</span>
                <span className="h-px flex-1 bg-[#1F2744]" />
              </div>
            </>
          )}

          {/* Email / Password Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#B7C2DE]">
                  Your name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  maxLength={80}
                  className="w-full h-11 rounded-xl bg-[#0E1324] border border-[#232B4A] px-3.5 text-sm text-white placeholder-[#5B678A] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/60 focus:border-[#7C3AED] transition-all"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#B7C2DE]">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 rounded-xl bg-[#0E1324] border border-[#232B4A] px-3.5 text-sm text-white placeholder-[#5B678A] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/60 focus:border-[#7C3AED] transition-all"
              />
            </div>

            {mode !== 'reset' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-[#B7C2DE]">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs text-[#93C5FD] hover:text-[#BFDBFE] transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                    className="w-full h-11 rounded-xl bg-[#0E1324] border border-[#232B4A] pl-3.5 pr-11 text-sm text-white placeholder-[#5B678A] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/60 focus:border-[#7C3AED] transition-all"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-0 top-0 h-11 w-11 inline-flex items-center justify-center text-[#7E8BB0] hover:text-white transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy || googleBusy}
              className="portx-btn-primary w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl text-sm font-medium text-white disabled:opacity-60 cursor-pointer"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>
                    {mode === 'login' && 'Sign In'}
                    {mode === 'register' && 'Create Account'}
                    {mode === 'reset' && 'Send Reset Link'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full text-center text-sm text-[#93C5FD] hover:text-[#BFDBFE] transition-colors cursor-pointer"
            >
              Back to Sign In
            </button>
          )}

          <div className="pt-2 border-t border-[#181E36]">
            <InstallAppButton variant="auth" />
          </div>
        </div>
      </div>
    </div>
  );
}
