import { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Gift,
  Loader2,
  Shield,
  X,
  Zap,
} from 'lucide-react';
import type { ModelMode } from '../types';

interface UpgradeModalProps {
  open: boolean;
  hasV10: boolean;
  isAdmin: boolean;
  activeMode: ModelMode;
  displayName: string;
  email: string;
  grantedBy?: string;
  claiming: boolean;
  onClose: () => void;
  onClaimFreeAdmin: () => Promise<void>;
  onSelectMode: (mode: ModelMode) => void;
  onOpenAdminGifts: () => void;
}

export function UpgradeModal({
  open,
  hasV10,
  isAdmin,
  activeMode,
  displayName,
  email,
  grantedBy,
  claiming,
  onClose,
  onClaimFreeAdmin,
  onSelectMode,
  onOpenAdminGifts,
}: UpgradeModalProps) {
  const [copiedUser, setCopiedUser] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyUsername = async () => {
    try {
      await navigator.clipboard.writeText(displayName || email);
      setCopiedUser(true);
      setTimeout(() => setCopiedUser(false), 1800);
    } catch {
      // Clipboard may be unavailable inside restricted iframes
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-v10-title"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-xs animate-portx-fade-in"
      />

      <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-[#0D1120] border border-[#263057] overflow-hidden shadow-2xl animate-portx-modal-in">
        {/* Subtle purple-blue header accent wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-[radial-gradient(ellipse_75%_90%_at_50%_0%,rgba(124,58,237,0.28),rgba(37,99,235,0.12)_55%,transparent_100%)]"
        />

        <div className="relative p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <h2
                id="upgrade-v10-title"
                className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white"
              >
                PORTXGPT -{' '}
                <span className="bg-gradient-to-r from-[#A78BFA] to-[#60A5FA] bg-clip-text text-transparent">
                  V10
                </span>
              </h2>
              <p className="text-sm text-[#A5B1D1] max-w-md leading-relaxed">
                Built to be smarter for scripting and noticeably faster when you need clean, ready-to-run answers.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close upgrade dialog"
              onClick={onClose}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[#8D99BC] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Comparison Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Standard Plan */}
            <div className="rounded-xl bg-[#101528] border border-[#1E2646] p-5 space-y-4">
              <div>
                <div className="font-display text-base font-semibold text-white">Standard</div>
                <div className="text-xs text-[#8390B5] mt-0.5">Everyday beginner assistant</div>
              </div>
              <ul className="space-y-2.5 text-sm text-[#B7C2DE]">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#7D8AB0] shrink-0 mt-0.5" />
                  <span>Plain-English answers for daily questions</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#7D8AB0] shrink-0 mt-0.5" />
                  <span>Saved chat history with search and rename</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#7D8AB0] shrink-0 mt-0.5" />
                  <span>Standard response speed</span>
                </li>
              </ul>
              {hasV10 && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectMode('standard');
                    onClose();
                  }}
                  className={`w-full h-10 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeMode === 'standard'
                      ? 'bg-[#1F2747] text-white border border-[#344070]'
                      : 'bg-[#151C36] hover:bg-[#1C2545] text-[#C5CEE6]'
                  }`}
                >
                  {activeMode === 'standard' ? 'Currently Selected' : 'Switch to Standard'}
                </button>
              )}
            </div>

            {/* V10 Plan */}
            <div className="rounded-xl bg-gradient-to-b from-[#1B183D] to-[#111936] border border-[#6D28D9]/60 p-5 space-y-4">
              <div>
                <div className="font-display text-base font-semibold text-white">
                  PORTXGPT - V10
                </div>
                <div className="text-xs text-[#C4B5FD] mt-0.5">
                  {hasV10
                    ? grantedBy
                      ? `Unlocked · Granted by ${grantedBy}`
                      : 'Unlocked on your account'
                    : isAdmin
                      ? 'Free for administrators'
                      : 'Available via Admin gift'}
                </div>
              </div>
              <ul className="space-y-2.5 text-sm text-[#E4E9FA]">
                <li className="flex items-start gap-2.5">
                  <Code2 className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
                  <span>Smarter for scripting (Luau, Python, JS, TS, Bash, SQL)</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Zap className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
                  <span>Faster low-latency responses</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#93C5FD] shrink-0 mt-0.5" />
                  <span>Clean copy-paste code with quick debugging tips</span>
                </li>
              </ul>

              {hasV10 ? (
                <button
                  type="button"
                  onClick={() => {
                    onSelectMode('v10');
                    onClose();
                  }}
                  className="portx-btn-primary w-full h-10 rounded-lg text-xs font-medium text-white cursor-pointer"
                >
                  {activeMode === 'v10' ? 'V10 Active' : 'Use PORTXGPT - V10'}
                </button>
              ) : isAdmin ? (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => void onClaimFreeAdmin()}
                  className="portx-btn-primary w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg text-xs font-medium text-white disabled:opacity-60 cursor-pointer"
                >
                  {claiming ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Zap className="w-3.5 h-3.5" />
                      Get V10 Free (Admin)
                    </>
                  )}
                </button>
              ) : (
                <div className="pt-1 space-y-2">
                  <div className="text-xs text-[#B7C2DE] leading-relaxed">
                    Share your username with an admin to receive PORTXGPT - V10 as a gift.
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyUsername()}
                    className="w-full h-9 inline-flex items-center justify-center gap-2 rounded-lg bg-[#1C2345] hover:bg-[#242D57] border border-[#344075] text-xs font-medium text-white transition-colors cursor-pointer"
                  >
                    {copiedUser ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        Copied &quot;{displayName}&quot;
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Username: {displayName}
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Admin shortcut footer */}
          {isAdmin && (
            <div className="pt-4 border-t border-[#1D2542] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#9AA6C8]">
              <span className="inline-flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#A78BFA] shrink-0" />
                As an admin, you can claim V10 free and gift it to any username.
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdminGifts();
                }}
                className="inline-flex items-center gap-1.5 text-[#93C5FD] hover:text-white font-medium whitespace-nowrap cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5" />
                Open Gift Panel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
