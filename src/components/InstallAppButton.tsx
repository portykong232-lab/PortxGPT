import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, ExternalLink, Laptop, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallAppButtonProps {
  variant?: 'sidebar' | 'auth';
  onAfterAction?: () => void;
}

export function InstallAppButton({ variant = 'sidebar', onAfterAction }: InstallAppButtonProps) {
  const { isInstallable, isInstalled, isIOS, isMacSafari, isInIframe, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Hide once PortXGPT is already running as an installed desktop/mobile app
  if (isInstalled) {
    return null;
  }

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleClick = async () => {
    if (isInstallable) {
      const installed = await install();
      if (installed) {
        onAfterAction?.();
        return;
      }
      // If user dismissed or prompt unavailable, let them re-open cleanly
      return;
    }
    setGuideOpen(true);
  };

  const handleCopyUrl = async () => {
    if (!currentUrl) return;
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const buttonClasses =
    variant === 'auth'
      ? 'portx-btn-surface w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#10162B] hover:bg-[#17203D] border border-[#222E54] hover:border-[#4F46E5]/60 text-xs font-medium text-[#C8D5FF] hover:text-white whitespace-nowrap cursor-pointer'
      : 'portx-btn-surface w-full h-9 inline-flex items-center justify-center gap-2 rounded-xl bg-[#10162B] hover:bg-[#17203D] border border-[#222E54] hover:border-[#4F46E5]/60 text-xs font-medium text-[#C8D5FF] hover:text-white whitespace-nowrap cursor-pointer';

  const modal =
    guideOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-portx-fade-in"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-portxgpt-title"
          >
            <div
              className="fixed inset-0"
              aria-hidden="true"
              onClick={() => setGuideOpen(false)}
            />
            <div className="relative z-10 w-full max-w-md rounded-2xl bg-[#0D1120] border border-[#242D52] shadow-2xl overflow-hidden animate-portx-fade-up">
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#1B2340]">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="PortXGPT app icon"
                    className="w-10 h-10 rounded-xl border border-[#2A3561] shrink-0"
                  />
                  <div>
                    <h2 id="install-portxgpt-title" className="font-display text-base font-semibold text-white">
                      Download PortXGPT
                    </h2>
                    <p className="text-xs text-[#8D9AC0]">Install it as an app on your device</p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close install guide"
                  onClick={() => setGuideOpen(false)}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[#8D9AC0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-sm text-[#CFD8F2] leading-relaxed">
                {isInIframe && (
                  <div className="rounded-xl bg-[#161A38] border border-[#4F46E5]/45 p-3.5 space-y-2.5">
                    <p className="text-xs text-[#DBE4FF]">
                      Open PortXGPT in its own browser tab first so your browser can show the one-click Install button.
                    </p>
                    <div className="flex items-center gap-2">
                      <a
                        href={currentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="portx-btn-primary flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open in New Tab
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyUrl()}
                        className="portx-btn-surface h-9 px-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10162B] border border-[#26315B] text-xs font-medium text-[#CFD8F2] hover:text-white cursor-pointer"
                      >
                        {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedUrl ? 'Copied' : 'Copy Link'}
                      </button>
                    </div>
                  </div>
                )}

                {isIOS ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-white font-medium">
                      <Smartphone className="w-4 h-4 text-[#A78BFA]" />
                      <span>iPhone &amp; iPad (Safari)</span>
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-xs text-[#B6C2E3]">
                      <li>
                        Tap the <strong className="text-white inline-flex items-center gap-1"><Share2 className="w-3 h-3" /> Share</strong> button in Safari.
                      </li>
                      <li>
                        Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                      </li>
                      <li>
                        Tap <strong className="text-white">Add</strong> to put PortXGPT right on your home screen.
                      </li>
                    </ol>
                  </div>
                ) : isMacSafari ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-white font-medium">
                      <Laptop className="w-4 h-4 text-[#60A5FA]" />
                      <span>Mac (Safari)</span>
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-xs text-[#B6C2E3]">
                      <li>
                        Click <strong className="text-white">File</strong> in the top menu bar (or the Share button).
                      </li>
                      <li>
                        Choose <strong className="text-white">Add to Dock...</strong>
                      </li>
                      <li>
                        Click <strong className="text-white">Add</strong> to launch PortXGPT as its own Mac app.
                      </li>
                    </ol>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-white font-medium">
                      <Laptop className="w-4 h-4 text-[#60A5FA]" />
                      <span>Windows &amp; Mac (Chrome / Edge / Brave)</span>
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-xs text-[#B6C2E3]">
                      <li>
                        Look at the right side of your browser&apos;s address bar for the <strong className="text-white">Install PortXGPT</strong> icon (monitor with a down arrow).
                      </li>
                      <li>
                        Or open the browser menu (<strong className="text-white">⋮</strong> / <strong className="text-white">⋯</strong>) → <strong className="text-white">Cast, save, and share</strong> → <strong className="text-white">Install page as app</strong>.
                      </li>
                      <li>
                        PortXGPT will save to your desktop, taskbar, or Start Menu and open in its own app window.
                      </li>
                    </ol>
                  </div>
                )}

                <p className="text-[11px] text-[#7D89AD] pt-1 border-t border-[#1A223E]">
                  No coding or ZIP setup needed—PortXGPT stays up to date automatically whenever you open it.
                </p>
              </div>

              <div className="px-5 py-3.5 bg-[#0A0D18] border-t border-[#1B2340] flex justify-end">
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  className="portx-btn-surface h-9 px-4 rounded-lg bg-[#161D36] hover:bg-[#1E2747] border border-[#28335E] text-xs font-medium text-white cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button type="button" onClick={() => void handleClick()} className={buttonClasses}>
        <Download className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
        <span>{isInstallable ? 'Install App' : 'Download App'}</span>
      </button>
      {modal}
    </>
  );
}
