import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  ArrowRight,
  ArrowUp,
  Ban,
  Check,
  Code2,
  Copy,
  ImagePlus,
  Loader2,
  PlugZap,
  Send,
  Square,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppSettings,
  ChatImageAttachment,
  ChatMessage,
  ModelMode,
  RobloxScriptType,
  RobloxTargetService,
} from '../types';
import { PortXLogo } from './PortXLogo';

interface ChatViewProps {
  messages: ChatMessage[];
  settings: AppSettings;
  activeMode: ModelMode;
  loadingMessages: boolean;
  isStreaming: boolean;
  isDisabledUser: boolean;
  chatError: string | null;
  studioConnected: boolean;
  onDismissError: () => void;
  onSendMessage: (content: string, image?: ChatImageAttachment) => void;
  onStopStreaming: () => void;
  onSendToStudio: (payload: {
    name: string;
    targetService: RobloxTargetService;
    scriptType: RobloxScriptType;
    source: string;
  }) => Promise<{ connected: boolean; hasToken: boolean }>;
  onOpenStudioModal: () => void;
}

const TARGET_SERVICES: RobloxTargetService[] = [
  'ServerScriptService',
  'StarterPlayerScripts',
  'StarterCharacterScripts',
  'StarterGui',
  'ReplicatedStorage',
  'ServerStorage',
  'Workspace',
];

const SCRIPT_TYPES: RobloxScriptType[] = ['Script', 'LocalScript', 'ModuleScript'];

function safeUrlTransform(url: string): string {
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('mailto:')) {
    return url;
  }
  return '';
}

function guessScriptDefaults(code: string, lang: string): {
  name: string;
  scriptType: RobloxScriptType;
  targetService: RobloxTargetService;
} {
  const lower = code.toLowerCase();
  let scriptType: RobloxScriptType = 'Script';
  let targetService: RobloxTargetService = 'ServerScriptService';

  if (lower.includes('localplayer') || lower.includes('userinputservice') || lower.includes('playergui') || lower.includes('tweenservice') && lower.includes('frame')) {
    scriptType = 'LocalScript';
    targetService = lower.includes('screengui') || lower.includes('playergui')
      ? 'StarterGui'
      : 'StarterPlayerScripts';
  } else if (lower.includes('return ') && (lower.includes('module') || lower.includes('config') || lower.includes('function '))) {
    if (lower.startsWith('local config') || lower.startsWith('local module') || lang === 'luau' && /return\s+\w+\s*$/.test(code.trim())) {
      scriptType = 'ModuleScript';
      targetService = 'ReplicatedStorage';
    }
  }

  let name = 'PortXScript';
  const commentMatch = code.match(/--\s*([A-Za-z][A-Za-z0-9_]{2,32})/);
  if (commentMatch?.[1]) {
    name = commentMatch[1];
  } else if (scriptType === 'LocalScript') {
    name = 'PortXClient';
  } else if (scriptType === 'ModuleScript') {
    name = 'PortXModule';
  } else {
    name = 'PortXServer';
  }

  return { name, scriptType, targetService };
}

function CodeBlock({
  code,
  language,
  onSendToStudio,
  onOpenStudioModal,
}: {
  code: string;
  language: string;
  onSendToStudio: ChatViewProps['onSendToStudio'];
  onOpenStudioModal: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [showStudioForm, setShowStudioForm] = useState(false);
  const defaults = guessScriptDefaults(code, language);
  const [scriptName, setScriptName] = useState(defaults.name);
  const [scriptType, setScriptType] = useState<RobloxScriptType>(defaults.scriptType);
  const [targetService, setTargetService] = useState<RobloxTargetService>(defaults.targetService);
  const [sending, setSending] = useState(false);
  const [sentState, setSentState] = useState<'idle' | 'sent' | 'queued-no-token'>('idle');
  const [sendError, setSendError] = useState<string | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handlePush = async () => {
    setSending(true);
    setSendError(null);
    try {
      const result = await onSendToStudio({
        name: scriptName.trim() || defaults.name,
        targetService,
        scriptType,
        source: code,
      });
      setSentState(result.hasToken ? 'sent' : 'queued-no-token');
      if (result.hasToken) {
        setTimeout(() => {
          setSentState('idle');
          setShowStudioForm(false);
        }, 2000);
      }
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Could not send to Studio.');
    } finally {
      setSending(false);
    }
  };

  const isLuaLike = !language || ['lua', 'luau', 'roblox', 'text', 'plaintext'].includes(language.toLowerCase());

  return (
    <div className="my-3 rounded-xl bg-[#0B0E1A] border border-[#222A48] overflow-hidden shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#11162B] border-b border-[#1E2646]">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#A5B4FC]">
          <Code2 className="w-3.5 h-3.5 text-[#8B5CF6]" />
          {language || 'code'}
        </span>

        <div className="flex items-center gap-1.5">
          {isLuaLike && (
            <button
              type="button"
              onClick={() => {
                setSentState('idle');
                setSendError(null);
                setShowStudioForm((v) => !v);
              }}
              className="portx-btn-surface inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-[#1D2448] hover:bg-[#273161] border border-[#36447A] text-[11px] font-medium text-[#DCE5FF] whitespace-nowrap cursor-pointer"
            >
              <PlugZap className="w-3 h-3 text-[#60A5FA]" />
              Send to Studio
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="portx-btn-surface inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-white/5 hover:bg-white/10 text-[11px] font-medium text-[#CBD5E1] hover:text-white whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-300" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {showStudioForm && (
        <div className="px-3.5 py-3 bg-[#10152B] border-b border-[#222B4D] space-y-2.5 animate-portx-tab-in">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={scriptName}
              onChange={(e) => setScriptName(e.target.value)}
              placeholder="Script name"
              maxLength={64}
              aria-label="Roblox script name"
              className="h-8 rounded-lg bg-[#090C16] border border-[#27325B] px-2.5 text-xs text-white focus:outline-none focus:border-[#6366F1]"
            />
            <select
              value={scriptType}
              onChange={(e) => setScriptType(e.target.value as RobloxScriptType)}
              aria-label="Script type"
              className="h-8 rounded-lg bg-[#090C16] border border-[#27325B] px-2 text-xs text-white focus:outline-none focus:border-[#6366F1]"
            >
              {SCRIPT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={targetService}
              onChange={(e) => setTargetService(e.target.value as RobloxTargetService)}
              aria-label="Roblox target service"
              className="h-8 rounded-lg bg-[#090C16] border border-[#27325B] px-2 text-xs text-white focus:outline-none focus:border-[#6366F1]"
            >
              {TARGET_SERVICES.map((svc) => (
                <option key={svc} value={svc}>
                  {svc}
                </option>
              ))}
            </select>
          </div>

          {sendError && <p className="text-xs text-rose-300">{sendError}</p>}

          {sentState === 'queued-no-token' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
              <span>Script queued! Connect your Roblox Studio plugin to receive it.</span>
              <button
                type="button"
                onClick={onOpenStudioModal}
                className="text-[#93C5FD] hover:text-white font-medium underline cursor-pointer"
              >
                Open Connect Setup
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowStudioForm(false)}
                className="h-8 px-3 rounded-lg text-xs text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void handlePush()}
                className="portx-btn-primary h-8 px-3.5 inline-flex items-center gap-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-60 cursor-pointer"
              >
                {sending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : sentState === 'sent' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Sent to Studio
                  </>
                ) : (
                  <>
                    <Send className="w-3 h-3" />
                    Push to Studio
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function MessageBubble({
  message,
  onSendToStudio,
  onOpenStudioModal,
}: {
  message: ChatMessage;
  onSendToStudio: ChatViewProps['onSendToStudio'];
  onOpenStudioModal: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked
    }
  };

  if (message.role === 'user') {
    return (
      <div className="flex justify-end animate-portx-fade-up">
        <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl bg-gradient-to-br from-[#2E2761] to-[#1D2D5A] border border-[#3F4280]/85 px-4 py-3 text-[15px] leading-relaxed text-[#F5F7FF] space-y-2.5 shadow-md">
          {message.imagePreviewUrl && (
            <img
              src={message.imagePreviewUrl}
              alt="Uploaded scripting reference"
              className="max-h-64 w-auto rounded-xl border border-white/10 object-contain"
            />
          )}
          <div className="whitespace-pre-wrap break-words">{message.content}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 sm:gap-3.5 group animate-portx-fade-up">
      <div className="mt-0.5 shrink-0">
        <PortXLogo size={26} showWordmark={false} />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        {message.content ? (
          <div className="portx-prose">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              urlTransform={safeUrlTransform}
              components={{
                pre({ children }: { children?: ReactNode }) {
                  return <>{children}</>;
                },
                code({ className, children, ...props }) {
                  const match = /language-(\w+)/.exec(className || '');
                  const rawText = String(children).replace(/\n$/, '');
                  const isBlock = Boolean(match) || rawText.includes('\n');
                  if (isBlock) {
                    return (
                      <CodeBlock
                        code={rawText}
                        language={match?.[1] || ''}
                        onSendToStudio={onSendToStudio}
                        onOpenStudioModal={onOpenStudioModal}
                      />
                    );
                  }
                  return (
                    <code className={className} {...props}>
                      {children}
                    </code>
                  );
                },
              }}
            >
              {message.content}
            </ReactMarkdown>
            {message.streaming && (
              <span
                aria-hidden="true"
                className="inline-block w-2 h-4 ml-1 align-middle rounded-xs bg-[#818CF8] animate-portx-caret"
              />
            )}
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 text-sm text-[#A5B4FC] py-1">
            <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
            <span>Crafting script...</span>
          </div>
        )}

        {!message.streaming && message.content && (
          <div className="flex items-center gap-2 pt-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="portx-btn-surface inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-[#8A96B8] hover:text-white hover:bg-white/8 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy reply</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

async function processImageFile(file: File): Promise<ChatImageAttachment> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image is too large (max 10 MB).');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const targetMime: 'image/jpeg' | 'image/png' | 'image/webp' =
          file.type === 'image/png' && file.size < 1_500_000 ? 'image/png' : 'image/jpeg';
        const outUrl = canvas.toDataURL(targetMime, targetMime === 'image/jpeg' ? 0.86 : undefined);
        const base64 = outUrl.replace(/^data:image\/[a-z]+;base64,/i, '');
        resolve({
          mimeType: targetMime,
          data: base64,
          previewUrl: outUrl,
          name: file.name,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function ChatView({
  messages,
  settings,
  activeMode,
  loadingMessages,
  isStreaming,
  isDisabledUser,
  chatError,
  studioConnected,
  onDismissError,
  onSendMessage,
  onStopStreaming,
  onSendToStudio,
  onOpenStudioModal,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<ChatImageAttachment | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [draft]);

  const handleFile = async (file: File) => {
    setAttachError(null);
    try {
      const processed = await processImageFile(file);
      setAttachment(processed);
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Could not attach image.');
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) {
          e.preventDefault();
          void handleFile(f);
          break;
        }
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const f = e.dataTransfer?.files?.[0];
    if (f && f.type.startsWith('image/')) {
      void handleFile(f);
    }
  };

  const submit = () => {
    const trimmed = draft.trim();
    if ((!trimmed && !attachment) || isStreaming || isDisabledUser) return;
    const textToSend = trimmed || 'Inspect this screenshot and build or fix the script for me.';
    const imageToSend = attachment ?? undefined;
    setDraft('');
    setAttachment(null);
    setAttachError(null);
    onSendMessage(textToSend, imageToSend);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const showEmpty = !loadingMessages && messages.length === 0;

  return (
    <div
      className="flex-1 flex flex-col min-h-0 bg-[#080A12] relative"
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragActive) setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
    >
      {/* Subtle architectural top gradient wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_62%_75%_at_50%_0%,rgba(109,40,217,0.18),rgba(37,99,235,0.08)_48%,transparent_80%)] animate-portx-float-slow"
      />

      {/* Drag overlay */}
      {dragActive && (
        <div className="pointer-events-none absolute inset-3 z-30 rounded-2xl border-2 border-dashed border-[#8B5CF6] bg-[#121633]/85 backdrop-blur-xs flex items-center justify-center animate-portx-fade-in">
          <div className="text-center space-y-2">
            <ImagePlus className="w-8 h-8 mx-auto text-[#A78BFA]" />
            <div className="font-display text-lg font-semibold text-white">
              Drop screenshot to analyze
            </div>
            <div className="text-xs text-[#A5B4FC]">
              Roblox Studio errors, UI mockups, or Explorer layouts
            </div>
          </div>
        </div>
      )}

      {/* Optional admin announcement banner */}
      {settings.announcementEnabled && settings.announcement.trim() && (
        <div className="relative z-10 px-4 sm:px-6 py-2.5 bg-[#12172E] border-b border-[#252E54] text-center text-xs sm:text-sm text-[#D6DDF5]">
          {settings.announcement}
        </div>
      )}

      {/* Message scroll viewport */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto py-6 sm:py-8 space-y-6">
          {loadingMessages ? (
            <div className="space-y-5 py-4">
              <div className="flex justify-end">
                <div className="h-12 w-56 rounded-2xl bg-[#13182E] animate-pulse" />
              </div>
              <div className="flex items-start gap-3">
                <div className="h-7 w-7 rounded-lg bg-[#13182E] animate-pulse shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-4/5 rounded bg-[#13182E] animate-pulse" />
                  <div className="h-4 w-3/5 rounded bg-[#13182E] animate-pulse" />
                </div>
              </div>
            </div>
          ) : showEmpty ? (
            <div className="flex flex-col items-center justify-center pt-5 sm:pt-12 pb-4 text-center space-y-7">
              <div className="space-y-3.5 max-w-xl animate-portx-fade-up">
                <div className="flex justify-center">
                  <PortXLogo size={46} showWordmark={false} />
                </div>
                {activeMode === 'v10' && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4B5FD]">
                    <Zap className="w-3.5 h-3.5" />
                    PORTXGPT - V10 Active
                  </div>
                )}
                <h1
                  className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >
                  {settings.welcomeHeadline}
                </h1>
                <p className="text-[15px] text-[#9AA6C8] leading-relaxed">
                  {settings.welcomeSubtitle}
                </p>
              </div>

              {settings.starterPrompts.length > 0 && (
                <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  {settings.starterPrompts.slice(0, 6).map((prompt, idx) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isDisabledUser}
                      style={{ animationDelay: `${idx * 45}ms` }}
                      onClick={() => onSendMessage(prompt)}
                      className="animate-portx-fade-up group flex items-center justify-between gap-3 rounded-xl bg-[#0F1426] hover:bg-[#161D39] border border-[#1E2646] hover:border-[#6366F1]/70 px-4 py-3.5 text-sm text-[#D6DDF0] hover:text-white transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 text-left disabled:opacity-50 cursor-pointer"
                    >
                      <span className="line-clamp-2 leading-snug">{prompt}</span>
                      <ArrowRight className="w-4 h-4 text-[#6B789E] group-hover:text-[#93C5FD] shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={onOpenStudioModal}
                className="portx-btn-surface inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#11162B] hover:bg-[#18203D] border border-[#242E54] text-xs font-medium text-[#C7D2FE] hover:text-white cursor-pointer animate-portx-fade-up"
              >
                <PlugZap className={`w-3.5 h-3.5 ${studioConnected ? 'text-emerald-400' : 'text-[#60A5FA]'}`} />
                {studioConnected ? 'Connected to Roblox Studio' : 'Connect to Roblox Studio Plugin'}
              </button>
            </div>
          ) : (
            messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                onSendToStudio={onSendToStudio}
                onOpenStudioModal={onOpenStudioModal}
              />
            ))
          )}

          {chatError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-200 animate-portx-fade-up"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span>{chatError}</span>
              </div>
              <button
                type="button"
                onClick={onDismissError}
                className="text-xs text-rose-300 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Bottom Composer */}
      <div className="relative z-10 px-4 sm:px-6 lg:px-8 pb-4 pt-2 shrink-0 bg-gradient-to-t from-[#080A12] via-[#080A12] to-transparent">
        <div className="max-w-3xl mx-auto space-y-2">
          {attachError && (
            <div className="text-xs text-rose-300 px-1">{attachError}</div>
          )}

          {isDisabledUser ? (
            <div className="flex items-center justify-center gap-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 px-4 py-3.5 text-sm text-rose-200">
              <Ban className="w-4 h-4 shrink-0" />
              <span>Your account has been paused by an administrator. Contact support for help.</span>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#101528] border border-[#242D4F] focus-within:border-[#6366F1] focus-within:ring-2 focus-within:ring-[#6D28D9]/28 transition-all shadow-lg">
              {/* Image Attachment Preview */}
              {attachment && (
                <div className="px-3.5 pt-3 flex items-center gap-3 animate-portx-fade-up">
                  <div className="relative group">
                    <img
                      src={attachment.previewUrl}
                      alt="Selected upload preview"
                      className="h-16 w-16 rounded-xl object-cover border border-[#323E70]"
                    />
                    <button
                      type="button"
                      aria-label="Remove image"
                      onClick={() => setAttachment(null)}
                      className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-[#1C2240] hover:bg-rose-600 border border-[#3D4B82] text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-xs text-[#9AA6C8] truncate">
                    <div className="text-white font-medium truncate">{attachment.name || 'Image attached'}</div>
                    <div>Ready to analyze for scripting</div>
                  </div>
                </div>
              )}

              <div className="flex items-end gap-2 px-3 py-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  aria-label="Attach image"
                  title="Send image or paste screenshot (Ctrl+V)"
                  onClick={() => fileInputRef.current?.click()}
                  className="portx-btn-surface h-10 w-10 inline-flex items-center justify-center rounded-xl text-[#8D99BC] hover:text-white hover:bg-white/8 shrink-0 cursor-pointer"
                >
                  <ImagePlus className="w-5 h-5" />
                </button>

                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  placeholder={
                    activeMode === 'v10'
                      ? 'Ask PORTXGPT - V10 anything or drop a screenshot...'
                      : 'Ask any question, request a script, or drop a screenshot...'
                  }
                  aria-label="Message PortXGPT"
                  maxLength={32000}
                  className="flex-1 bg-transparent text-[15px] text-white placeholder-[#68759C] resize-none focus:outline-none leading-relaxed py-1.5 max-h-[180px]"
                />
                {isStreaming ? (
                  <button
                    type="button"
                    aria-label="Stop generating"
                    onClick={onStopStreaming}
                    className="portx-btn-surface h-10 w-10 inline-flex items-center justify-center rounded-xl bg-[#242D4F] hover:bg-[#2E3A64] text-white shrink-0 cursor-pointer"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label="Send message"
                    disabled={!draft.trim() && !attachment}
                    onClick={submit}
                    className="portx-btn-primary h-10 w-10 inline-flex items-center justify-center rounded-xl text-white disabled:opacity-35 disabled:cursor-not-allowed shrink-0 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          <p className="text-center text-[11px] text-[#667399]">
            {activeMode === 'v10'
              ? 'PORTXGPT - V10 active · Ultra-fast answers & elite scripting · Paste or attach images anytime'
              : 'Ask any question or script · Attach or paste screenshots · Press Enter to send'}
          </p>
        </div>
      </div>
    </div>
  );
}
