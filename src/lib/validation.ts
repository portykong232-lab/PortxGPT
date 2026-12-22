// Constants synchronized verbatim with firebase-blueprint.json and firestore.rules
export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export const LIMITS = {
  UID_MAX: 128,
  EMAIL_MIN: 3,
  EMAIL_MAX: 254,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 80,
  TITLE_MIN: 1,
  TITLE_MAX: 120,
  MESSAGE_MIN: 1,
  MESSAGE_MAX: 32000,
  MESSAGE_COUNT_MAX: 5000,
  APP_NAME_MAX: 60,
  WELCOME_HEADLINE_MAX: 120,
  WELCOME_SUBTITLE_MAX: 240,
  ANNOUNCEMENT_MAX: 300,
  SYSTEM_PROMPT_MAX: 2000,
  STARTER_PROMPTS_MAX: 6,
  STARTER_PROMPT_LEN_MAX: 120,
  V10_GRANTED_BY_MAX: 128,
} as const;

export const BOOTSTRAP_ADMIN_EMAILS = [
  'realporty@proton.me',
  'portykong232@gmail.com',
] as const;

export function isBootstrapAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return BOOTSTRAP_ADMIN_EMAILS.includes(email.trim().toLowerCase() as (typeof BOOTSTRAP_ADMIN_EMAILS)[number]);
}

export function clampText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function makeSafeId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`
      : `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128);
}

export function deriveConversationTitle(firstPrompt: string): string {
  const singleLine = firstPrompt.replace(/\s+/g, ' ').trim();
  if (!singleLine) return 'New Chat';
  if (singleLine.length <= 56) return singleLine;
  return `${singleLine.slice(0, 53).trimEnd()}...`;
}

export function formatRelativeTime(date: Date | null): string {
  if (!date) return 'Just now';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
