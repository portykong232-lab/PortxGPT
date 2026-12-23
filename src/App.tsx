import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Menu, Plus, Shield, Zap } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { VerifyEmailScreen } from './components/VerifyEmailScreen';
import { Sidebar } from './components/Sidebar';
import { ChatView } from './components/ChatView';
import { AdminPanel, type AdminTab } from './components/AdminPanel';
import { UpgradeModal } from './components/UpgradeModal';
import { RobloxStudioModal } from './components/RobloxStudioModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { DEFAULT_SETTINGS } from './lib/defaults';
import {
  appendMessageAtomically,
  createConversation,
  deleteConversationWithMessages,
  loadAppSettings,
  loadConversationMessages,
  renameConversation,
  setUserPlanAdmin,
  subscribeConversations,
} from './lib/firestoreService';
import { deriveConversationTitle, makeSafeId } from './lib/validation';
import type {
  AppSettings,
  ChatImageAttachment,
  ChatMessage,
  Conversation,
  ModelMode,
  RobloxScriptType,
  RobloxTargetService,
  UserPlan,
} from './types';

function Workspace() {
  const { user, profile, authReady, isAdmin, logout, updateLocalProfile } = useAuth();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'chat' | 'admin'>('chat');
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioConnected, setStudioConnected] = useState(false);
  const [claimingV10, setClaimingV10] = useState(false);
  const [activeMode, setActiveMode] = useState<ModelMode>('standard');

  const hasV10 = profile?.plan === 'v10';

  // Keep active mode synchronized with V10 entitlement
  useEffect(() => {
    if (!hasV10 && activeMode === 'v10') {
      setActiveMode('standard');
    }
  }, [hasV10, activeMode]);

  const abortRef = useRef<AbortController | null>(null);
  const uid = user?.uid ?? null;
  const verified = Boolean(user?.emailVerified);

  // Load global PortXGPT settings once signed in
  useEffect(() => {
    if (!authReady || !uid) return;
    let cancelled = false;
    loadAppSettings()
      .then((loaded) => {
        if (!cancelled) setSettings(loaded);
      })
      .catch((err) => {
        console.error('Could not load global settings:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, uid]);

  // Subscribe to user's saved chat history
  useEffect(() => {
    if (!authReady || !uid || !verified) {
      setConversations([]);
      return;
    }
    const unsub = subscribeConversations(
      uid,
      (list) => setConversations(list),
      (err) => {
        console.error('Conversation listener error:', err);
        setChatError('Could not sync your chat history right now.');
      }
    );
    return unsub;
  }, [authReady, uid, verified]);

  const handleNewChat = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setActiveView('chat');
    setActiveConversationId(null);
    setMessages([]);
    setChatError(null);
  }, []);

  const handleSelectConversation = useCallback(
    async (conversationId: string) => {
      if (isStreaming) {
        abortRef.current?.abort();
        setIsStreaming(false);
      }
      setActiveView('chat');
      setActiveConversationId(conversationId);
      setChatError(null);
      setLoadingMessages(true);
      try {
        const loaded = await loadConversationMessages(conversationId);
        setMessages(loaded);
      } catch (err) {
        console.error('Failed to load messages:', err);
        setChatError('Could not load this conversation. Please try again.');
        setMessages([]);
      } finally {
        setLoadingMessages(false);
      }
    },
    [isStreaming]
  );

  const handleRenameConversation = useCallback(async (conversationId: string, title: string) => {
    try {
      await renameConversation(conversationId, title);
    } catch {
      setChatError('Could not rename this chat right now.');
    }
  }, []);

  const handleDeleteConversation = useCallback(
    async (conversationId: string) => {
      try {
        await deleteConversationWithMessages(conversationId);
        if (activeConversationId === conversationId) {
          setActiveConversationId(null);
          setMessages([]);
        }
      } catch {
        setChatError('Could not delete this chat right now.');
      }
    },
    [activeConversationId]
  );

  const handleStopStreaming = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleSendMessage = useCallback(
    async (rawText: string, image?: ChatImageAttachment) => {
      if (!user || !verified || isStreaming || profile?.disabled) return;
      const content = rawText.trim();
      if (!content && !image) return;

      const textForStorage = content
        ? image
          ? `${content}\n\n[Attached screenshot]`
          : content
        : '[Attached screenshot]';
      const textForModel = content || 'Analyze this screenshot and help me script or fix it.';

      setChatError(null);
      const userTempId = makeSafeId('tmpu');
      const assistantTempId = makeSafeId('tmpa');
      const priorMessages = [...messages];

      const userOptimistic: ChatMessage = {
        id: userTempId,
        conversationId: activeConversationId || 'pending',
        ownerId: user.uid,
        role: 'user',
        content: textForModel,
        createdAt: null,
        imagePreviewUrl: image?.previewUrl,
      };
      const assistantOptimistic: ChatMessage = {
        id: assistantTempId,
        conversationId: activeConversationId || 'pending',
        ownerId: user.uid,
        role: 'assistant',
        content: '',
        createdAt: null,
        streaming: true,
      };

      setMessages((prev) => [...prev, userOptimistic, assistantOptimistic]);
      setIsStreaming(true);

      let convId = activeConversationId;
      let isNewConv = false;
      try {
        if (!convId) {
          isNewConv = true;
          const title = deriveConversationTitle(textForModel);
          convId = await createConversation(user.uid, user.email || '', title);
          setActiveConversationId(convId);
        }

        const savedUserMsgId = await appendMessageAtomically(
          convId,
          user.uid,
          'user',
          textForStorage,
          isNewConv ? deriveConversationTitle(textForModel) : undefined
        );

        setMessages((prev) =>
          prev.map((m) =>
            m.id === userTempId ? { ...m, id: savedUserMsgId, conversationId: convId! } : m
          )
        );
      } catch (err) {
        console.error('Failed to save user message:', err);
        setMessages((prev) => prev.filter((m) => m.id !== userTempId && m.id !== assistantTempId));
        setIsStreaming(false);
        setChatError('Could not save your message. Please try again.');
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      let accumulated = '';

      try {
        const idToken = await user.getIdToken();
        const historyPayload = [
          ...priorMessages.map((m) => ({ role: m.role, content: m.content })),
          {
            role: 'user' as const,
            content: textForModel,
            ...(image ? { image: { mimeType: image.mimeType, data: image.data } } : {}),
          },
        ];

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            messages: historyPayload,
            systemPrompt: settings.systemPrompt,
            mode: hasV10 ? activeMode : 'standard',
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errJson = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || 'Could not reach PortXGPT right now.');
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error('Response stream could not be opened.');
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const jsonStr = trimmed.slice(5).trim();
            if (!jsonStr) continue;
            let event: { type: string; text?: string; message?: string } | null = null;
            try {
              event = JSON.parse(jsonStr) as { type: string; text?: string; message?: string };
            } catch {
              // Ignore malformed partial SSE chunk
              continue;
            }
            if (event.type === 'delta' && event.text) {
              accumulated += event.text;
              const snapshot = accumulated;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantTempId ? { ...m, content: snapshot } : m
                )
              );
            } else if (event.type === 'error') {
              throw new Error(event.message || 'AI response interrupted.');
            }
          }
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          const msg = err instanceof Error ? err.message : 'Something went wrong while replying.';
          setChatError(msg);
        }
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }

      if (accumulated.trim() && convId) {
        try {
          const savedAssistantId = await appendMessageAtomically(
            convId,
            user.uid,
            'assistant',
            accumulated
          );
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantTempId
                ? { ...m, id: savedAssistantId, conversationId: convId!, streaming: false }
                : m
            )
          );
        } catch (err) {
          console.error('Failed to persist assistant message:', err);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantTempId ? { ...m, streaming: false } : m
            )
          );
        }
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== assistantTempId));
      }
    },
    [user, verified, isStreaming, profile?.disabled, messages, activeConversationId, settings.systemPrompt, hasV10, activeMode]
  );

  const handleClaimFreeAdmin = useCallback(async () => {
    if (!user || !isAdmin) return;
    setClaimingV10(true);
    setChatError(null);
    try {
      await setUserPlanAdmin(user.uid, 'v10', 'Free Admin Access');
      updateLocalProfile({ plan: 'v10', v10GrantedBy: 'Free Admin Access' });
      setActiveMode('v10');
      setUpgradeOpen(false);
    } catch (err) {
      console.error('Failed to claim V10 free:', err);
      setChatError('Could not activate PORTXGPT - V10 right now. Please try again.');
    } finally {
      setClaimingV10(false);
    }
  }, [user, isAdmin, updateLocalProfile]);

  const handleAdminPlanChanged = useCallback(
    (plan: UserPlan, grantedBy: string) => {
      updateLocalProfile({ plan, v10GrantedBy: grantedBy });
      setActiveMode(plan === 'v10' ? 'v10' : 'standard');
    },
    [updateLocalProfile]
  );

  const getIdToken = useCallback(async () => {
    if (!user) throw new Error('Please sign in first.');
    return user.getIdToken();
  }, [user]);

  const handleSendToStudio = useCallback(
    async (payload: {
      name: string;
      targetService: RobloxTargetService;
      scriptType: RobloxScriptType;
      source: string;
    }) => {
      const idToken = await getIdToken();
      const resp = await fetch('/api/roblox/queue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Failed to queue script for Roblox Studio.');
      }
      const data = (await resp.json()) as { connected: boolean; hasToken: boolean };
      setStudioConnected(data.connected);
      return data;
    },
    [getIdToken]
  );

  // Loading auth state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#080A12] text-[#9AA6C8] flex items-center justify-center gap-3">
        <Loader2 className="w-5 h-5 animate-spin text-[#8B5CF6]" />
        <span className="text-sm">Loading PortXGPT...</span>
      </div>
    );
  }

  // Signed out -> Login / Register
  if (!user) {
    return <AuthScreen />;
  }

  // Email/password account pending email verification
  if (!user.emailVerified) {
    return <VerifyEmailScreen />;
  }

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null;
  const displayName = profile?.displayName || user.displayName || user.email?.split('@')[0] || 'User';

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-[#080A12] text-[#EDF0F7]">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        activeView={activeView}
        isAdmin={isAdmin}
        hasV10={hasV10}
        studioConnected={studioConnected}
        displayName={displayName}
        email={user.email || ''}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNewChat={handleNewChat}
        onOpenUpgrade={() => setUpgradeOpen(true)}
        onOpenStudioModal={() => setStudioOpen(true)}
        onSelectConversation={(id) => void handleSelectConversation(id)}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onOpenAdmin={() => {
          setAdminInitialTab('overview');
          setActiveView('admin');
        }}
        onLogout={logout}
      />

      <main className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Clean compact top bar (<= 15% mobile viewport height) */}
        <header className="h-14 lg:h-16 px-3 sm:px-6 flex items-center justify-between gap-4 border-b border-[#181E36] bg-[#0A0D18]/90 backdrop-blur-sm shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg text-[#B5C0DE] hover:text-white hover:bg-white/8 transition-colors shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="font-display text-sm sm:text-base font-semibold text-white truncate">
              {activeView === 'admin'
                ? `${settings.appName} / Admin Panel`
                : activeConversation?.title || settings.appName}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeView === 'chat' && hasV10 ? (
              <div className="relative inline-grid grid-cols-2 p-0.5 rounded-lg bg-[#12172C] border border-[#232C50] w-[154px]">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-md bg-gradient-to-r from-[#6D28D9] to-[#2563EB] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  style={{
                    transform: activeMode === 'v10' ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setActiveMode('standard')}
                  className={`relative z-10 h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeMode === 'standard' ? 'text-white' : 'text-[#8D99BC] hover:text-white'
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMode('v10')}
                  className={`relative z-10 h-8 inline-flex items-center justify-center gap-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeMode === 'v10' ? 'text-white' : 'text-[#C4B5FD] hover:text-white'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  V10
                </button>
              </div>
            ) : activeView === 'chat' ? (
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className="portx-btn-primary inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold tracking-wide text-white whitespace-nowrap cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                UPGRADE
              </button>
            ) : null}

            {isAdmin && activeView === 'chat' && (
              <button
                type="button"
                onClick={() => {
                  setAdminInitialTab('overview');
                  setActiveView('admin');
                }}
                className="portx-btn-surface hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#13182E] hover:bg-[#1B2240] border border-[#252E52] text-xs font-medium text-[#C4B5FD] hover:text-white whitespace-nowrap cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                Admin
              </button>
            )}
            <button
              type="button"
              onClick={handleNewChat}
              className="portx-btn-surface lg:hidden inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#171E38] border border-[#29335C] text-xs font-medium text-white whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          </div>
        </header>

        {activeView === 'admin' && isAdmin ? (
          <AdminPanel
            adminUid={user.uid}
            adminLabel={displayName}
            adminHasV10={hasV10}
            initialTab={adminInitialTab}
            settings={settings}
            onSettingsUpdated={setSettings}
            onAdminPlanChanged={handleAdminPlanChanged}
            onBackToChat={() => setActiveView('chat')}
          />
        ) : (
          <ChatView
            messages={messages}
            settings={settings}
            activeMode={hasV10 ? activeMode : 'standard'}
            loadingMessages={loadingMessages}
            isStreaming={isStreaming}
            isDisabledUser={Boolean(profile?.disabled)}
            chatError={chatError}
            studioConnected={studioConnected}
            onDismissError={() => setChatError(null)}
            onSendMessage={(text, img) => void handleSendMessage(text, img)}
            onStopStreaming={handleStopStreaming}
            onSendToStudio={handleSendToStudio}
            onOpenStudioModal={() => setStudioOpen(true)}
          />
        )}
      </main>

      <UpgradeModal
        open={upgradeOpen}
        hasV10={hasV10}
        isAdmin={isAdmin}
        activeMode={hasV10 ? activeMode : 'standard'}
        displayName={displayName}
        email={user.email || ''}
        grantedBy={profile?.v10GrantedBy}
        claiming={claimingV10}
        onClose={() => setUpgradeOpen(false)}
        onClaimFreeAdmin={handleClaimFreeAdmin}
        onSelectMode={(next) => setActiveMode(next)}
        onOpenAdminGifts={() => {
          setAdminInitialTab('v10');
          setActiveView('admin');
        }}
      />

      <RobloxStudioModal
        open={studioOpen}
        getIdToken={getIdToken}
        onClose={() => setStudioOpen(false)}
        onStatusChange={setStudioConnected}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Workspace />
        <OfflineIndicator />
      </AuthProvider>
    </ErrorBoundary>
  );
}
