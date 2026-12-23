import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  KeyRound,
  Loader2,
  PlugZap,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { buildRobloxPluginLua } from '../lib/robloxPluginTemplate';

interface RobloxStudioModalProps {
  open: boolean;
  getIdToken: () => Promise<string>;
  onClose: () => void;
  onStatusChange?: (connected: boolean) => void;
}

interface StudioStatus {
  hasToken: boolean;
  connected: boolean;
  lastSeenAt: number | null;
  queuedCount: number;
}

export function RobloxStudioModal({
  open,
  getIdToken,
  onClose,
  onStatusChange,
}: RobloxStudioModalProps) {
  const [status, setStatus] = useState<StudioStatus>({
    hasToken: false,
    connected: false,
    lastSeenAt: null,
    queuedCount: 0,
  });
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedPlugin, setCopiedPlugin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaultOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-portxgpt-url';
  const [serverUrl, setServerUrl] = useState(defaultOrigin);
  const trimmedUrl = serverUrl.trim().replace(/\/+$/, '');
  const isPrivatePreviewUrl =
    /^https?:\/\/(ais-dev-|localhost|127\.0\.0\.1)/i.test(trimmedUrl);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/roblox/status', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) throw new Error('Could not check Roblox Studio status.');
      const data = (await res.json()) as StudioStatus;
      setStatus(data);
      onStatusChange?.(data.connected);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check status.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken, onStatusChange]);

  useEffect(() => {
    if (!open) return;
    void fetchStatus();
    const interval = window.setInterval(() => {
      void fetchStatus();
    }, 5000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, fetchStatus, onClose]);

  if (!open) return null;

  const handleGenerateToken = async () => {
    setBusy(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/roblox/token', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error || 'Could not generate connection code.');
      }
      const data = (await res.json()) as { token: string };
      setGeneratedToken(data.token);
      setStatus((prev) => ({ ...prev, hasToken: true, connected: false }));
      onStatusChange?.(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate code.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      await fetch('/api/roblox/token', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      setGeneratedToken(null);
      setStatus({ hasToken: false, connected: false, lastSeenAt: null, queuedCount: 0 });
      onStatusChange?.(false);
    } catch {
      setError('Could not revoke connection code.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyToken = async () => {
    if (!generatedToken) return;
    try {
      await navigator.clipboard.writeText(generatedToken);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const pluginSource = buildRobloxPluginLua(trimmedUrl || defaultOrigin);

  const handleCopyPlugin = async () => {
    try {
      await navigator.clipboard.writeText(pluginSource);
      setCopiedPlugin(true);
      setTimeout(() => setCopiedPlugin(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadPlugin = () => {
    const blob = new Blob([pluginSource], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'PortXGPT_Bridge.lua';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="roblox-bridge-title"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/72 backdrop-blur-xs animate-portx-fade-in"
      />

      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0D1120] border border-[#263057] shadow-2xl animate-portx-modal-in">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-[radial-gradient(ellipse_75%_90%_at_50%_0%,rgba(59,130,246,0.22),rgba(124,58,237,0.14)_55%,transparent_100%)]"
        />

        <div className="relative p-6 sm:p-7 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#93C5FD]">
                <PlugZap className="w-4 h-4" />
                Direct Script Sync
              </div>
              <h2
                id="roblox-bridge-title"
                className="font-display text-2xl font-semibold text-white tracking-tight"
              >
                Connect to Roblox Studio
              </h2>
              <p className="text-sm text-[#9DA9C9] leading-relaxed">
                Push any script generated by PortXGPT straight into Roblox Studio with one click — no manual copying needed.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close Roblox Studio dialog"
              onClick={onClose}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[#8D99BC] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-sm text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
              <span>{error}</span>
            </div>
          )}

          {/* Live Connection Status */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#11162B] border border-[#222B4D] px-4 py-3">
            <div className="flex items-center gap-3 text-sm">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  status.connected
                    ? 'bg-emerald-400'
                    : status.hasToken
                      ? 'bg-amber-400'
                      : 'bg-[#5A678D]'
                }`}
              />
              <div>
                <div className="font-medium text-white">
                  {status.connected
                    ? 'Roblox Studio Connected'
                    : status.hasToken
                      ? 'Waiting for Roblox Studio plugin'
                      : 'Not connected yet'}
                </div>
                <div className="text-xs text-[#8492B8] tabular-nums">
                  {status.queuedCount > 0
                    ? `${status.queuedCount} script${status.queuedCount === 1 ? '' : 's'} waiting in queue`
                    : status.connected
                      ? 'Click "Send to Studio" on any code block in chat'
                      : 'Follow the 3 quick steps below to connect'}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchStatus()}
              className="portx-btn-surface inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#19203A] hover:bg-[#212A4C] border border-[#2B355C] text-xs font-medium text-[#D6DDF0] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Check
            </button>
          </div>

          {/* Preview URL warning */}
          {isPrivatePreviewUrl && (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/12 border border-amber-400/35 p-3.5 text-xs text-amber-100 leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
              <div className="space-y-1">
                <div className="font-semibold text-amber-200">
                  Why Studio can&apos;t connect to this link
                </div>
                <p>
                  You&apos;re viewing the private preview link (<span className="font-mono text-amber-100">{trimmedUrl}</span>), which requires your browser login. Roblox Studio can&apos;t log in to it — please <strong>Publish</strong> PortXGPT first, then open and download the plugin from your live public link (or paste your live URL below).
                </p>
              </div>
            </div>
          )}

          {/* Step 1: Download plugin */}
          <div className="space-y-2.5">
            <div className="text-sm font-semibold text-white">
              1. Install the PortXGPT Plugin in Roblox Studio
            </div>
            <p className="text-xs text-[#98A4C4] leading-relaxed">
              Download <span className="font-mono text-[#C4B5FD]">PortXGPT_Bridge.lua</span> and place it in your Plugins folder (Windows: <span className="font-mono text-[#C5CEE6]">%LOCALAPPDATA%\Roblox\Plugins</span> · Mac: <span className="font-mono text-[#C5CEE6]">~/Documents/Roblox/Plugins</span>), then turn ON <strong className="text-white">Allow HTTP Requests</strong> in Game Settings → Security.
            </p>
            <div className="space-y-1.5 pt-1">
              <label htmlFor="roblox-server-url" className="block text-[11px] font-medium text-[#98A4C4]">
                Server URL saved inside the plugin
              </label>
              <input
                id="roblox-server-url"
                type="url"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="https://your-published-portxgpt-url"
                className="w-full h-9 rounded-lg bg-[#090C17] border border-[#263159] px-3 font-mono text-xs text-[#C5D2F7] placeholder-[#5A678D] focus:outline-none focus:border-[#6366F1] transition-colors"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDownloadPlugin}
                className="portx-btn-primary h-10 px-4 inline-flex items-center gap-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download PortXGPT_Bridge.lua
              </button>
              <button
                type="button"
                onClick={() => void handleCopyPlugin()}
                className="portx-btn-surface h-10 px-4 inline-flex items-center gap-2 rounded-xl bg-[#151C36] hover:bg-[#1C2545] border border-[#263159] text-xs font-medium text-[#D6DDF0] cursor-pointer"
              >
                {copiedPlugin ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-300" />
                    Copied Plugin Code
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Plugin Code
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Step 2: Generate Connection Code */}
          <div className="space-y-2.5 pt-4 border-t border-[#1D2542]">
            <div className="text-sm font-semibold text-white">
              2. Generate Your Connection Code
            </div>
            <p className="text-xs text-[#98A4C4] leading-relaxed">
              Your private code connects only your Roblox Studio session to your PortXGPT queue — your AI key stays safely on the server.
            </p>

            {generatedToken && (
              <div className="flex items-center gap-2 rounded-xl bg-[#090C17] border border-[#4F46E5]/55 px-3.5 py-2.5">
                <code className="flex-1 font-mono text-xs text-[#C4B5FD] truncate select-all">
                  {generatedToken}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyToken()}
                  className="portx-btn-surface inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#1D2445] hover:bg-[#27315C] text-xs font-medium text-white shrink-0 cursor-pointer"
                >
                  {copiedToken ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGenerateToken()}
                className="portx-btn-surface h-10 px-4 inline-flex items-center gap-2 rounded-xl bg-[#19203D] hover:bg-[#232D54] border border-[#323E70] text-xs font-medium text-white disabled:opacity-60 cursor-pointer"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4 text-[#A78BFA]" />
                )}
                {status.hasToken ? 'Generate New Code' : 'Generate Connection Code'}
              </button>
              {status.hasToken && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRevoke()}
                  className="portx-btn-surface h-10 px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-medium text-rose-200 disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Disconnect &amp; Revoke
                </button>
              )}
            </div>
          </div>

          {/* Step 3: Paste & Send */}
          <div className="space-y-2 pt-4 border-t border-[#1D2542]">
            <div className="text-sm font-semibold text-white">
              3. Paste into Studio &amp; Send Scripts Live
            </div>
            <p className="text-xs text-[#98A4C4] leading-relaxed">
              Open Roblox Studio, click <strong className="text-white">PortXGPT</strong> in the Plugins toolbar, paste your code, and click <strong className="text-white">Connect</strong>. Then hit <strong className="text-white">Send to Studio</strong> on any code block in chat!
            </p>
            <div className="rounded-xl bg-[#11162B] border border-[#1E2747] p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-[#CBD5F5]">Still not connecting? Quick checklist:</div>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-[#94A3C8]">
                <li>Make sure you are using your <strong className="text-white">published</strong> PortXGPT URL (not <span className="font-mono">ais-dev-...</span>).</li>
                <li>Check that Windows didn&apos;t save the plugin as <span className="font-mono">PortXGPT_Bridge.lua.txt</span>.</li>
                <li>Generate a <strong className="text-white">new Connection Code</strong> on the same published site you pasted into the plugin.</li>
                <li>Look at the bottom log box in the Roblox Studio plugin — it now shows the exact error if something blocks the request.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
