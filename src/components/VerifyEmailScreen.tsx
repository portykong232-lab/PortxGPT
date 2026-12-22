import { useState } from 'react';
import { MailCheck, RefreshCw, LogOut, Send, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PortXLogo } from './PortXLogo';

export function VerifyEmailScreen() {
  const { user, resendVerification, refreshVerification, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheck = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const verified = await refreshVerification();
      if (!verified) {
        setMessage('Not verified yet. Please click the link inside the email we sent you, then tap again.');
      }
    } catch {
      setError('Could not check your verification status right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await resendVerification();
      setSent(true);
      setMessage('A fresh verification link has been sent to your email address.');
    } catch {
      setError('Please wait a moment before requesting another verification email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080A12] text-[#EDF0F7] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-[#101425] border border-[#232B4A] p-7 space-y-6">
        <PortXLogo size={30} />

        <div className="space-y-2">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#6D28D9]/20 border border-[#7C3AED]/30 text-[#C4B5FD] mb-1">
            <MailCheck className="w-5 h-5" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-white">Verify your email</h1>
          <p className="text-sm text-[#9DA9C9] leading-relaxed">
            We sent a confirmation link to <strong className="text-white">{user?.email}</strong>. Click that link to activate your saved chat history and start using PortXGPT.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-sm text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="flex items-start gap-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 text-sm text-blue-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleCheck}
            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#2563EB] hover:from-[#7C3AED] hover:to-[#3B82F6] text-sm font-medium text-white transition-all disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            I&apos;ve Verified — Continue
          </button>
          <button
            type="button"
            disabled={busy || sent}
            onClick={handleResend}
            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#151B30] hover:bg-[#1C2440] border border-[#262F50] text-sm font-medium text-[#D6DDF0] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {sent ? 'Verification Email Sent' : 'Resend Verification Email'}
          </button>
        </div>

        <div className="pt-4 border-t border-[#1D2440] flex items-center justify-between text-xs text-[#8A96B8]">
          <span>Wrong email address?</span>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 text-[#93C5FD] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
