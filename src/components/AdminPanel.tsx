import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Gift,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { AppSettings, Conversation, UserPlan, UserProfile } from '../types';
import {
  deleteConversationWithMessages,
  fetchAdminOverview,
  saveAppSettings,
  setUserDisabledAdmin,
  setUserPlanAdmin,
  setUserRoleAdmin,
  type AdminOverviewStats,
} from '../lib/firestoreService';
import { formatRelativeTime, isBootstrapAdminEmail, LIMITS } from '../lib/validation';

interface AdminPanelProps {
  adminUid: string;
  adminLabel: string;
  adminHasV10: boolean;
  initialTab?: AdminTab;
  settings: AppSettings;
  onSettingsUpdated: (next: AppSettings) => void;
  onAdminPlanChanged: (plan: UserPlan, grantedBy: string) => void;
  onBackToChat: () => void;
}

export type AdminTab = 'overview' | 'v10' | 'users' | 'settings';

export function AdminPanel({
  adminUid,
  adminLabel,
  adminHasV10,
  initialTab = 'overview',
  settings,
  onSettingsUpdated,
  onAdminPlanChanged,
  onBackToChat,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [stats, setStats] = useState<AdminOverviewStats>({
    totalUsers: 0,
    totalConversations: 0,
    totalMessagesSampled: 0,
  });
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [giftQuery, setGiftQuery] = useState('');
  const [giftingBusy, setGiftingBusy] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [busyConvId, setBusyConvId] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Settings form state
  const [appName, setAppName] = useState(settings.appName);
  const [welcomeHeadline, setWelcomeHeadline] = useState(settings.welcomeHeadline);
  const [welcomeSubtitle, setWelcomeSubtitle] = useState(settings.welcomeSubtitle);
  const [announcement, setAnnouncement] = useState(settings.announcement);
  const [announcementEnabled, setAnnouncementEnabled] = useState(settings.announcementEnabled);
  const [systemPrompt, setSystemPrompt] = useState(settings.systemPrompt);
  const [starterPrompts, setStarterPrompts] = useState<string[]>(settings.starterPrompts);
  const [newPrompt, setNewPrompt] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminOverview();
      setStats(data.stats);
      setUsers(data.users);
      setConversations(data.conversations);
    } catch (err) {
      console.error('Admin overview failed:', err);
      setError('Could not load admin data. Confirm your account is verified as an admin.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.email.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const v10Users = useMemo(() => users.filter((u) => u.plan === 'v10'), [users]);

  const giftMatches = useMemo(() => {
    const q = giftQuery.trim().toLowerCase().replace(/^@/, '');
    if (!q) return [];
    return users
      .filter(
        (u) =>
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [users, giftQuery]);

  const handleSetPlan = async (target: UserProfile, nextPlan: UserPlan, label?: string) => {
    setBusyUid(target.uid);
    setError(null);
    setNotice(null);
    const grantedLabel = label || adminLabel;
    try {
      await setUserPlanAdmin(target.uid, nextPlan, grantedLabel);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid
            ? { ...u, plan: nextPlan, v10GrantedBy: nextPlan === 'v10' ? grantedLabel : '' }
            : u
        )
      );
      if (target.uid === adminUid) {
        onAdminPlanChanged(nextPlan, nextPlan === 'v10' ? grantedLabel : '');
      }
      setNotice(
        nextPlan === 'v10'
          ? `Gifted PORTXGPT - V10 to ${target.displayName}.`
          : `Removed PORTXGPT - V10 from ${target.displayName}.`
      );
    } catch {
      setError('Could not update PORTXGPT - V10 access right now.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleClaimSelfFree = async () => {
    setGiftingBusy(true);
    setError(null);
    setNotice(null);
    try {
      await setUserPlanAdmin(adminUid, 'v10', 'Free Admin Access');
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === adminUid
            ? { ...u, plan: 'v10', v10GrantedBy: 'Free Admin Access' }
            : u
        )
      );
      onAdminPlanChanged('v10', 'Free Admin Access');
      setNotice('PORTXGPT - V10 is now unlocked free on your admin account.');
    } catch {
      setError('Could not activate PORTXGPT - V10 on your account right now.');
    } finally {
      setGiftingBusy(false);
    }
  };

  const handleGiftByUsername = async (explicitUser?: UserProfile) => {
    setError(null);
    setNotice(null);

    let target = explicitUser ?? null;
    if (!target) {
      const cleaned = giftQuery.trim().toLowerCase().replace(/^@/, '');
      if (!cleaned) {
        setError('Enter a username or email to gift PORTXGPT - V10.');
        return;
      }
      const exactMatches = users.filter(
        (u) => u.displayName.toLowerCase() === cleaned || u.email.toLowerCase() === cleaned
      );
      if (exactMatches.length === 1) {
        target = exactMatches[0];
      } else if (exactMatches.length > 1) {
        setError('Multiple users share that username. Click the exact account from the suggestions below.');
        return;
      } else if (giftMatches.length === 1) {
        target = giftMatches[0];
      } else if (giftMatches.length > 1) {
        setError('Please click the exact user you want to gift from the suggestions below.');
        return;
      } else {
        setError(`No registered user found matching "${giftQuery.trim()}".`);
        return;
      }
    }

    setGiftingBusy(true);
    try {
      await setUserPlanAdmin(target.uid, 'v10', adminLabel);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target!.uid
            ? { ...u, plan: 'v10', v10GrantedBy: adminLabel }
            : u
        )
      );
      if (target.uid === adminUid) {
        onAdminPlanChanged('v10', adminLabel);
      }
      setGiftQuery('');
      setNotice(`PORTXGPT - V10 gifted to ${target.displayName} (${target.email}).`);
    } catch {
      setError('Could not gift PORTXGPT - V10 right now. Please try again.');
    } finally {
      setGiftingBusy(false);
    }
  };

  const handleToggleDisabled = async (target: UserProfile) => {
    if (isBootstrapAdminEmail(target.email)) return;
    setBusyUid(target.uid);
    setError(null);
    setNotice(null);
    try {
      const next = !target.disabled;
      await setUserDisabledAdmin(target.uid, next);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, disabled: next } : u))
      );
      setNotice(`${target.displayName} has been ${next ? 'paused' : 're-enabled'}.`);
    } catch {
      setError('Could not update user status.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleRole = async (target: UserProfile) => {
    if (isBootstrapAdminEmail(target.email)) return;
    setBusyUid(target.uid);
    setError(null);
    setNotice(null);
    try {
      const nextRole = target.role === 'admin' ? 'user' : 'admin';
      await setUserRoleAdmin(adminUid, target, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, role: nextRole } : u))
      );
      setNotice(`${target.displayName} is now ${nextRole === 'admin' ? 'an Admin' : 'a Member'}.`);
    } catch {
      setError('Only primary administrators can change admin privileges.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeleteConversation = async (conv: Conversation) => {
    setBusyConvId(conv.id);
    setError(null);
    setNotice(null);
    try {
      await deleteConversationWithMessages(conv.id);
      setConversations((prev) => prev.filter((c) => c.id !== conv.id));
      setStats((prev) => ({
        ...prev,
        totalConversations: Math.max(0, prev.totalConversations - 1),
        totalMessagesSampled: Math.max(0, prev.totalMessagesSampled - conv.messageCount),
      }));
      setNotice(`Deleted "${conv.title}".`);
    } catch {
      setError('Could not delete that conversation.');
    } finally {
      setBusyConvId(null);
    }
  };

  const handleAddPrompt = () => {
    const cleaned = newPrompt.trim().slice(0, LIMITS.STARTER_PROMPT_LEN_MAX);
    if (!cleaned || starterPrompts.length >= LIMITS.STARTER_PROMPTS_MAX) return;
    setStarterPrompts((prev) => [...prev, cleaned]);
    setNewPrompt('');
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setError(null);
    setNotice(null);
    const payload = {
      appName: appName.trim() || 'PortXGPT',
      welcomeHeadline: welcomeHeadline.trim() || settings.welcomeHeadline,
      welcomeSubtitle: welcomeSubtitle.trim() || settings.welcomeSubtitle,
      announcement: announcement.trim(),
      announcementEnabled,
      systemPrompt: systemPrompt.trim() || settings.systemPrompt,
      starterPrompts: starterPrompts.map((s) => s.trim()).filter(Boolean).slice(0, LIMITS.STARTER_PROMPTS_MAX),
    };
    try {
      await saveAppSettings(adminUid, payload);
      onSettingsUpdated({
        ...payload,
        updatedAt: settings.updatedAt,
        updatedBy: adminUid,
      });
      setNotice('PortXGPT settings saved and applied to all users.');
    } catch {
      setError('Could not save settings. Please try again.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#080A12] px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#1C2340]">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBackToChat}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#93C5FD] hover:text-white transition-colors mb-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Chat
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
              Admin Panel
            </h1>
            <p className="text-sm text-[#8F9CC0]">
              Manage PortXGPT users, recent conversations, announcements, and assistant behavior.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData()}
            className="self-start sm:self-center inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#12172B] hover:bg-[#19203A] border border-[#232C4F] text-sm font-medium text-[#D6DDF0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Sliding Animated Tabs */}
        <div className="relative inline-grid grid-cols-4 p-1 rounded-xl bg-[#0E1324] border border-[#1E2646] w-full sm:w-auto sm:min-w-[440px]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(25%-2px)] rounded-lg bg-gradient-to-r from-[#6D28D9] to-[#2563EB] shadow-md transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{
              transform: `translate3d(${
                (['overview', 'v10', 'users', 'settings'] as const).indexOf(tab) * 100
              }%, 0, 0)`,
            }}
          />
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'v10', label: 'V10 & Gifts' },
              { id: 'users', label: 'Users' },
              { id: 'settings', label: 'Settings' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setError(null);
                setNotice(null);
              }}
              className={`relative z-10 px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id ? 'text-white' : 'text-[#95A2C6] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-sm text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div role="status" className="flex items-start gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-sm text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
            <span>{notice}</span>
          </div>
        )}

        {tab === 'overview' && (
          <div key="tab-overview" className="space-y-6 animate-portx-tab-in">
            {/* 4 KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl bg-[#0F1426] border border-[#1E2646] p-5 space-y-1">
                <div className="text-xs font-medium text-[#8492B8]">Registered Users</div>
                <div className="font-display text-3xl font-semibold text-white tabular-nums">
                  {loading ? '—' : stats.totalUsers.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[#0F1426] border border-[#1E2646] p-5 space-y-1">
                <div className="text-xs font-medium text-[#8492B8]">V10 Members</div>
                <div className="font-display text-3xl font-semibold text-[#C4B5FD] tabular-nums">
                  {loading ? '—' : v10Users.length.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[#0F1426] border border-[#1E2646] p-5 space-y-1">
                <div className="text-xs font-medium text-[#8492B8]">Saved Conversations</div>
                <div className="font-display text-3xl font-semibold text-white tabular-nums">
                  {loading ? '—' : stats.totalConversations.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[#0F1426] border border-[#1E2646] p-5 space-y-1">
                <div className="text-xs font-medium text-[#8492B8]">Messages Recorded</div>
                <div className="font-display text-3xl font-semibold text-white tabular-nums">
                  {loading ? '—' : stats.totalMessagesSampled.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Recent Conversations Table */}
            <div className="rounded-xl bg-[#0F1426] border border-[#1E2646] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#1C2340]">
                <h2 className="font-display text-base font-semibold text-white">Recent Conversations</h2>
                <p className="text-xs text-[#7D8AB0] mt-0.5">
                  Latest threads across PortXGPT (metadata only for user privacy).
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#0B0F1E] text-xs text-[#8492B8] border-b border-[#1C2340]">
                    <tr>
                      <th className="py-3 px-5 font-medium">Title</th>
                      <th className="py-3 px-4 font-medium">Owner</th>
                      <th className="py-3 px-4 font-medium text-right">Messages</th>
                      <th className="py-3 px-4 font-medium">Updated</th>
                      <th className="py-3 px-5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A213C]">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#7D8AB0]">
                          <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                          Loading conversations...
                        </td>
                      </tr>
                    ) : conversations.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#7D8AB0]">
                          No conversations created yet.
                        </td>
                      </tr>
                    ) : (
                      conversations.slice(0, 30).map((conv) => (
                        <tr key={conv.id} className="hover:bg-[#131930]/60 transition-colors">
                          <td className="py-3 px-5 font-medium text-white max-w-[260px] truncate">
                            {conv.title}
                          </td>
                          <td className="py-3 px-4 text-[#9AA6C8] truncate max-w-[220px]">
                            {conv.ownerEmail}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-[#B9C4E2] tabular-nums">
                            {conv.messageCount}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#8A96B8] whitespace-nowrap">
                            {formatRelativeTime(conv.updatedAt?.toDate?.() ?? null)}
                          </td>
                          <td className="py-3 px-5 text-right">
                            <button
                              type="button"
                              disabled={busyConvId === conv.id}
                              onClick={() => void handleDeleteConversation(conv)}
                              className="inline-flex items-center gap-1 text-xs text-rose-300 hover:text-rose-200 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'v10' && (
          <div key="tab-v10" className="space-y-6 animate-portx-tab-in">
            {/* Free Admin Access + Gift by Username */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-xl bg-gradient-to-b from-[#1A163A] to-[#0F1426] border border-[#5B21B6]/55 p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#C4B5FD]">
                    <Zap className="w-4 h-4" />
                    PORTXGPT - V10
                  </div>
                  <h2 className="font-display text-xl font-semibold text-white">
                    {adminHasV10 ? 'V10 is active on your account' : 'Get PORTXGPT - V10 Free'}
                  </h2>
                  <p className="text-sm text-[#B7C2DE] leading-relaxed">
                    Faster low-latency replies optimized for scripting across Luau, Python, JavaScript, TypeScript, Bash, and SQL.
                  </p>
                </div>

                {adminHasV10 ? (
                  <div className="inline-flex items-center gap-2 text-sm font-medium text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Unlocked free for admin
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={giftingBusy}
                    onClick={() => void handleClaimSelfFree()}
                    className="self-start h-11 px-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#2563EB] hover:from-[#7C3AED] hover:to-[#3B82F6] text-sm font-medium text-white transition-all disabled:opacity-60 cursor-pointer"
                  >
                    {giftingBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Zap className="w-4 h-4" />
                    )}
                    Get V10 Free
                  </button>
                )}
              </div>

              <div className="rounded-xl bg-[#0F1426] border border-[#1E2646] p-6 space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#93C5FD]">
                    <Gift className="w-4 h-4" />
                    Gift by Username
                  </div>
                  <h2 className="font-display text-xl font-semibold text-white">
                    Gift PORTXGPT - V10 to someone
                  </h2>
                  <p className="text-sm text-[#95A2C6]">
                    Type a registered user&apos;s username (display name) or email to unlock V10 for them instantly.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={giftQuery}
                    onChange={(e) => setGiftQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleGiftByUsername();
                      }
                    }}
                    placeholder="Enter username or email..."
                    aria-label="Username or email to gift V10"
                    className="flex-1 h-11 rounded-xl bg-[#0A0E1B] border border-[#222B4B] px-3.5 text-sm text-white placeholder-[#626F94] focus:outline-none focus:border-[#6366F1]"
                  />
                  <button
                    type="button"
                    disabled={giftingBusy || !giftQuery.trim()}
                    onClick={() => void handleGiftByUsername()}
                    className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#2563EB] hover:from-[#7C3AED] hover:to-[#3B82F6] text-sm font-medium text-white disabled:opacity-45 whitespace-nowrap cursor-pointer"
                  >
                    {giftingBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Gift className="w-4 h-4" />
                    )}
                    Gift V10
                  </button>
                </div>

                {giftMatches.length > 0 && (
                  <div className="divide-y divide-[#1A213C] rounded-lg border border-[#1E2646] bg-[#0B0F1E] overflow-hidden">
                    {giftMatches.map((m) => (
                      <div
                        key={m.uid}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-white truncate">{m.displayName}</div>
                          <div className="text-[#7D8AB0] truncate">{m.email}</div>
                        </div>
                        {m.plan === 'v10' ? (
                          <span className="text-[#C4B5FD] shrink-0">Already V10</span>
                        ) : (
                          <button
                            type="button"
                            disabled={giftingBusy}
                            onClick={() => void handleGiftByUsername(m)}
                            className="px-3 py-1.5 rounded-lg bg-[#1D2547] hover:bg-[#273261] text-white font-medium shrink-0 cursor-pointer"
                          >
                            Gift
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Active V10 Holders */}
            <div className="rounded-xl bg-[#0F1426] border border-[#1E2646] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#1C2340]">
                <h3 className="font-display text-base font-semibold text-white">
                  Users with PORTXGPT - V10 ({v10Users.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#0B0F1E] text-xs text-[#8492B8] border-b border-[#1C2340]">
                    <tr>
                      <th className="py-3 px-5 font-medium">User</th>
                      <th className="py-3 px-4 font-medium">Unlocked By</th>
                      <th className="py-3 px-4 font-medium">Last Active</th>
                      <th className="py-3 px-5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A213C]">
                    {loading ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-[#7D8AB0]">
                          <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                          Loading V10 members...
                        </td>
                      </tr>
                    ) : v10Users.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-[#7D8AB0]">
                          Nobody has V10 yet. Claim it free above or gift it by username.
                        </td>
                      </tr>
                    ) : (
                      v10Users.map((u) => (
                        <tr key={u.uid} className="hover:bg-[#131930]/60 transition-colors">
                          <td className="py-3.5 px-5">
                            <div className="font-medium text-white truncate max-w-[240px]">
                              {u.displayName}
                            </div>
                            <div className="text-xs text-[#8895B8] truncate max-w-[260px]">
                              {u.email}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#B7C2DE]">
                            {u.v10GrantedBy || 'Admin'}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#8A96B8] whitespace-nowrap">
                            {formatRelativeTime(u.lastActiveAt?.toDate?.() ?? null)}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <button
                              type="button"
                              disabled={busyUid === u.uid}
                              onClick={() => void handleSetPlan(u, 'free')}
                              className="text-xs text-rose-300 hover:text-rose-200 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                            >
                              Revoke
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div key="tab-users" className="rounded-xl bg-[#0F1426] border border-[#1E2646] overflow-hidden animate-portx-tab-in">
            <div className="p-5 border-b border-[#1C2340] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-white">User Accounts</h2>
                <p className="text-xs text-[#7D8AB0] mt-0.5">
                  Primary owner emails (including realporty@proton.me) are protected admins.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#68759C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Filter by name or email"
                  className="w-full h-9 rounded-lg bg-[#0A0E1B] border border-[#222B4B] pl-8.5 pr-3 text-xs text-white placeholder-[#626F94] focus:outline-none focus:border-[#6366F1]"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0B0F1E] text-xs text-[#8492B8] border-b border-[#1C2340]">
                  <tr>
                    <th className="py-3 px-5 font-medium">User</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Plan</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Last Active</th>
                    <th className="py-3 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A213C]">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#7D8AB0]">
                        <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                        Loading users...
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#7D8AB0]">
                        No matching users found.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const protectedOwner = isBootstrapAdminEmail(u.email);
                      const isBusy = busyUid === u.uid;
                      const isV10 = u.plan === 'v10';
                      return (
                        <tr key={u.uid} className="hover:bg-[#131930]/60 transition-colors">
                          <td className="py-3.5 px-5">
                            <div className="font-medium text-white truncate max-w-[240px]">
                              {u.displayName}
                            </div>
                            <div className="text-xs text-[#8895B8] truncate max-w-[260px]">
                              {u.email}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#C7D2FE]">
                            {protectedOwner ? 'Owner Admin' : u.role === 'admin' ? 'Admin' : 'Member'}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span className={isV10 ? 'text-[#C4B5FD] font-medium' : 'text-[#8895B8]'}>
                              {isV10 ? 'V10' : 'Free'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span className={u.disabled ? 'text-rose-300' : 'text-emerald-300'}>
                              {u.disabled ? 'Paused' : 'Active'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#8A96B8] whitespace-nowrap">
                            {formatRelativeTime(u.lastActiveAt?.toDate?.() ?? null)}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleSetPlan(
                                    u,
                                    isV10 ? 'free' : 'v10',
                                    u.uid === adminUid ? 'Free Admin Access' : adminLabel
                                  )
                                }
                                className={`text-xs disabled:opacity-50 whitespace-nowrap cursor-pointer ${
                                  isV10
                                    ? 'text-[#B5A8FA] hover:text-white'
                                    : 'text-[#60A5FA] hover:text-white'
                                }`}
                              >
                                {isV10 ? 'Revoke V10' : 'Gift V10'}
                              </button>
                              {protectedOwner ? (
                                <span className="text-xs text-[#6F7CA3]">Protected</span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleToggleRole(u)}
                                    className="text-xs text-[#93C5FD] hover:text-white disabled:opacity-50 whitespace-nowrap cursor-pointer"
                                  >
                                    {u.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleToggleDisabled(u)}
                                    className={`text-xs disabled:opacity-50 whitespace-nowrap cursor-pointer ${
                                      u.disabled
                                        ? 'text-emerald-300 hover:text-emerald-200'
                                        : 'text-rose-300 hover:text-rose-200'
                                    }`}
                                  >
                                    {u.disabled ? 'Enable' : 'Pause'}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div key="tab-settings" className="rounded-xl bg-[#0F1426] border border-[#1E2646] p-5 sm:p-7 space-y-6 animate-portx-tab-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label htmlFor="set-appname" className="block text-xs font-medium text-[#B7C2DE]">
                  App name
                </label>
                <input
                  id="set-appname"
                  type="text"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  maxLength={LIMITS.APP_NAME_MAX}
                  className="w-full h-10 rounded-lg bg-[#0A0E1B] border border-[#222B4B] px-3 text-sm text-white focus:outline-none focus:border-[#6366F1]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-headline" className="block text-xs font-medium text-[#B7C2DE]">
                  Welcome headline
                </label>
                <input
                  id="set-headline"
                  type="text"
                  value={welcomeHeadline}
                  onChange={(e) => setWelcomeHeadline(e.target.value)}
                  maxLength={LIMITS.WELCOME_HEADLINE_MAX}
                  className="w-full h-10 rounded-lg bg-[#0A0E1B] border border-[#222B4B] px-3 text-sm text-white focus:outline-none focus:border-[#6366F1]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-subtitle" className="block text-xs font-medium text-[#B7C2DE]">
                Welcome subtitle
              </label>
              <textarea
                id="set-subtitle"
                rows={2}
                value={welcomeSubtitle}
                onChange={(e) => setWelcomeSubtitle(e.target.value)}
                maxLength={LIMITS.WELCOME_SUBTITLE_MAX}
                className="w-full rounded-lg bg-[#0A0E1B] border border-[#222B4B] px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6366F1] resize-none"
              />
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#1C2340]">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-[#B7C2DE]">Top announcement banner</div>
                  <div className="text-xs text-[#7380A6]">Show a short notice across the top of the chat screen.</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={announcementEnabled}
                  onClick={() => setAnnouncementEnabled((v) => !v)}
                  className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                    announcementEnabled ? 'bg-[#6D28D9]' : 'bg-[#252E4E]'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                      announcementEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <input
                type="text"
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                maxLength={LIMITS.ANNOUNCEMENT_MAX}
                placeholder="Example: Welcome to PortXGPT! Ask a question below to get started."
                className="w-full h-10 rounded-lg bg-[#0A0E1B] border border-[#222B4B] px-3 text-sm text-white placeholder-[#5D6A8F] focus:outline-none focus:border-[#6366F1]"
              />
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[#1C2340]">
              <label htmlFor="set-system" className="block text-xs font-medium text-[#B7C2DE]">
                AI assistant instructions
              </label>
              <p className="text-xs text-[#7380A6]">
                Guides how PortXGPT answers every user (tone, clarity, and beginner friendliness).
              </p>
              <textarea
                id="set-system"
                rows={4}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                maxLength={LIMITS.SYSTEM_PROMPT_MAX}
                className="w-full rounded-lg bg-[#0A0E1B] border border-[#222B4B] px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6366F1] resize-y"
              />
            </div>

            <div className="space-y-3 pt-2 border-t border-[#1C2340]">
              <div>
                <div className="text-xs font-medium text-[#B7C2DE]">
                  Starter prompts ({starterPrompts.length}/{LIMITS.STARTER_PROMPTS_MAX})
                </div>
                <div className="text-xs text-[#7380A6]">
                  Quick clickable ideas shown on the empty chat screen for beginners.
                </div>
              </div>

              <div className="space-y-2">
                {starterPrompts.map((p, idx) => (
                  <div key={`${p}-${idx}`} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={p}
                      maxLength={LIMITS.STARTER_PROMPT_LEN_MAX}
                      onChange={(e) =>
                        setStarterPrompts((prev) =>
                          prev.map((item, i) => (i === idx ? e.target.value : item))
                        )
                      }
                      className="flex-1 h-9 rounded-lg bg-[#0A0E1B] border border-[#222B4B] px-3 text-sm text-white focus:outline-none focus:border-[#6366F1]"
                    />
                    <button
                      type="button"
                      aria-label="Remove prompt"
                      onClick={() => setStarterPrompts((prev) => prev.filter((_, i) => i !== idx))}
                      className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[#8492B8] hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {starterPrompts.length < LIMITS.STARTER_PROMPTS_MAX && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newPrompt}
                    maxLength={LIMITS.STARTER_PROMPT_LEN_MAX}
                    onChange={(e) => setNewPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddPrompt();
                      }
                    }}
                    placeholder="Add a beginner-friendly starter prompt..."
                    className="flex-1 h-9 rounded-lg bg-[#0A0E1B] border border-[#222B4B] px-3 text-sm text-white placeholder-[#5D6A8F] focus:outline-none focus:border-[#6366F1]"
                  />
                  <button
                    type="button"
                    disabled={!newPrompt.trim()}
                    onClick={handleAddPrompt}
                    className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-[#1A2240] hover:bg-[#232D54] text-xs font-medium text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#1C2340] flex justify-end">
              <button
                type="button"
                disabled={savingSettings}
                onClick={() => void handleSaveSettings()}
                className="h-11 px-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#2563EB] hover:from-[#7C3AED] hover:to-[#3B82F6] text-sm font-medium text-white disabled:opacity-60 cursor-pointer"
              >
                {savingSettings ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Save Changes
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
