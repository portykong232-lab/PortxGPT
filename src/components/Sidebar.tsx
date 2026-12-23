import { useMemo, useState } from 'react';
import {
  Check,
  LogOut,
  MessageSquare,
  Pencil,
  PlugZap,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { Conversation } from '../types';
import { formatRelativeTime } from '../lib/validation';
import { PortXLogo } from './PortXLogo';
import { InstallAppButton } from './InstallAppButton';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  activeView: 'chat' | 'admin';
  isAdmin: boolean;
  hasV10: boolean;
  studioConnected: boolean;
  displayName: string;
  email: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onOpenUpgrade: () => void;
  onOpenStudioModal: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  onOpenAdmin: () => void;
  onLogout: () => Promise<void>;
}

export function Sidebar({
  conversations,
  activeConversationId,
  activeView,
  isAdmin,
  hasV10,
  studioConnected,
  displayName,
  email,
  mobileOpen,
  onCloseMobile,
  onNewChat,
  onOpenUpgrade,
  onOpenStudioModal,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onOpenAdmin,
  onLogout,
}: SidebarProps) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, search]);

  const startRename = (conv: Conversation) => {
    setConfirmDeleteId(null);
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const commitRename = async () => {
    if (!editingId) return;
    const trimmed = editTitle.trim();
    const targetId = editingId;
    setEditingId(null);
    if (trimmed) {
      await onRenameConversation(targetId, trimmed);
    }
  };

  const commitDelete = async (id: string) => {
    setConfirmDeleteId(null);
    await onDeleteConversation(id);
  };

  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const content = (
    <aside className="flex flex-col h-full w-[276px] max-w-[85vw] bg-[#0C0F1C] border-r border-[#1C2340] select-none">
      {/* Top brand + mobile close */}
      <div className="flex items-center justify-between px-4 h-16 shrink-0 border-b border-[#181E36]">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded-lg cursor-pointer"
        >
          <PortXLogo size={26} />
        </button>
        <button
          type="button"
          aria-label="Close menu"
          onClick={onCloseMobile}
          className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary New Chat button + Search */}
      <div className="p-3.5 space-y-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="portx-btn-primary w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl text-sm font-medium text-white whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          New Chat
        </button>

        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={() => {
              onOpenUpgrade();
              onCloseMobile();
            }}
            className={`portx-btn-surface w-full h-9 inline-flex items-center justify-center gap-2 rounded-xl border text-xs font-semibold tracking-wide whitespace-nowrap cursor-pointer ${
              hasV10
                ? 'bg-[#171636] hover:bg-[#201D47] border-[#6D28D9]/55 text-[#C4B5FD]'
                : 'bg-[#13172C] hover:bg-[#1B2040] border-[#4F46E5]/50 text-[#DBE4FF]'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
            {hasV10 ? 'PORTXGPT - V10' : 'UPGRADE TO V10'}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenStudioModal();
              onCloseMobile();
            }}
            className="portx-btn-surface w-full h-9 inline-flex items-center justify-center gap-2 rounded-xl bg-[#10162B] hover:bg-[#17203D] border border-[#222E54] text-xs font-medium text-[#BFD2FF] hover:text-white whitespace-nowrap cursor-pointer"
          >
            <PlugZap
              className={`w-3.5 h-3.5 shrink-0 ${studioConnected ? 'text-emerald-400' : 'text-[#60A5FA]'}`}
            />
            {studioConnected ? 'Studio Connected' : 'Connect Roblox Studio'}
          </button>

          <InstallAppButton variant="sidebar" onAfterAction={onCloseMobile} />
        </div>

        {conversations.length > 0 && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#667399] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chat history"
              aria-label="Search chat history"
              className="w-full h-9 rounded-lg bg-[#12172A] border border-[#1E2645] pl-8.5 pr-3 text-xs text-white placeholder-[#5F6C90] focus:outline-none focus:border-[#6366F1] transition-colors"
            />
          </div>
        )}
      </div>

      {/* History List */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-1">
        <div className="px-2 py-1.5 text-xs font-medium text-[#707EA5]">Chat History</div>

        {filtered.length === 0 ? (
          <div className="px-3 py-6 text-center space-y-1">
            <MessageSquare className="w-5 h-5 mx-auto text-[#4E5A7D]" />
            <p className="text-xs text-[#7D89AD]">
              {search.trim() ? 'No chats match your search.' : 'Your saved chats will appear here.'}
            </p>
          </div>
        ) : (
          filtered.map((conv) => {
            const isActive = activeView === 'chat' && conv.id === activeConversationId;
            const isEditing = editingId === conv.id;
            const isConfirmingDelete = confirmDeleteId === conv.id;
            const updatedDate = conv.updatedAt?.toDate?.() ?? null;

            return (
              <div
                key={conv.id}
                className={`group relative rounded-lg transition-colors ${
                  isActive
                    ? 'bg-[#171E38] text-white'
                    : 'text-[#B3BEDA] hover:bg-[#13182B] hover:text-white'
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1.5 px-2.5 py-2">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void commitRename();
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      maxLength={120}
                      className="flex-1 min-w-0 h-8 rounded-md bg-[#0A0D18] border border-[#6366F1] px-2 text-xs text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Save title"
                      onClick={() => void commitRename()}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-md text-emerald-300 hover:bg-emerald-500/15 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel rename"
                      onClick={() => setEditingId(null)}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[#8A96B8] hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : isConfirmingDelete ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                    <span className="text-rose-200 truncate">Delete this chat?</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void commitDelete(conv.id)}
                        className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-medium cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-white/15 text-[#D6DDF0] cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center pr-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onCloseMobile();
                      }}
                      className="flex-1 min-w-0 text-left px-3 py-2.5 focus-visible:outline-none cursor-pointer"
                    >
                      <div className="text-[13px] font-medium truncate leading-snug">
                        {conv.title}
                      </div>
                      <div className="text-[11px] text-[#6F7CA3] tabular-nums mt-0.5 truncate">
                        {formatRelativeTime(updatedDate)}
                        <span aria-hidden="true"> · </span>
                        {conv.messageCount} {conv.messageCount === 1 ? 'msg' : 'msgs'}
                      </div>
                    </button>
                    <div className="flex items-center gap-0.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        aria-label="Rename chat"
                        onClick={() => startRename(conv)}
                        className="h-7 w-7 inline-flex items-center justify-center rounded-md text-[#7B88AD] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete chat"
                        onClick={() => {
                          setEditingId(null);
                          setConfirmDeleteId(conv.id);
                        }}
                        className="h-7 w-7 inline-flex items-center justify-center rounded-md text-[#7B88AD] hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer: Admin Panel (admin only) + Account */}
      <div className="p-3 border-t border-[#181E36] space-y-2 shrink-0">
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              onOpenAdmin();
              onCloseMobile();
            }}
            className={`w-full h-10 inline-flex items-center gap-2.5 px-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              activeView === 'admin'
                ? 'bg-[#6D28D9]/25 text-white border border-[#7C3AED]/50'
                : 'bg-[#12172B] text-[#C4B5FD] hover:bg-[#19203A] hover:text-white border border-[#222B4D]'
            }`}
          >
            <Shield className="w-4 h-4 shrink-0" />
            Admin Panel
          </button>
        )}

        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6D28D9] to-[#2563EB] flex items-center justify-center text-xs font-semibold text-white shrink-0">
            {initials || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-white truncate">{displayName}</div>
            <div className="text-[11px] text-[#7583AA] truncate">
              {isAdmin ? 'Admin' : 'Member'}
              <span aria-hidden="true"> · </span>
              {email}
            </div>
          </div>
          <button
            type="button"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void onLogout()}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[#7E8BB0] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block h-full shrink-0">{content}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs animate-portx-fade-in"
          />
          <div className="relative z-10 h-full animate-portx-drawer-in">{content}</div>
        </div>
      )}
    </>
  );
}
