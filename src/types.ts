import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'user' | 'admin';
export type UserPlan = 'free' | 'v10';
export type ModelMode = 'standard' | 'v10';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  disabled: boolean;
  plan?: UserPlan;
  v10GrantedBy?: string;
  createdAt: Timestamp | null;
  lastActiveAt: Timestamp | null;
}

export interface Conversation {
  id: string;
  ownerId: string;
  ownerEmail: string;
  title: string;
  messageCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatImageAttachment {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  data: string; // base64 without data: prefix
  previewUrl: string; // data URL for local session rendering only
  name?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: Timestamp | null;
  streaming?: boolean;
  imagePreviewUrl?: string;
}

export type RobloxTargetService =
  | 'ServerScriptService'
  | 'StarterPlayerScripts'
  | 'StarterCharacterScripts'
  | 'StarterGui'
  | 'ReplicatedStorage'
  | 'ServerStorage'
  | 'Workspace';

export type RobloxScriptType = 'Script' | 'LocalScript' | 'ModuleScript';

export interface AppSettings {
  appName: string;
  welcomeHeadline: string;
  welcomeSubtitle: string;
  announcement: string;
  announcementEnabled: boolean;
  systemPrompt: string;
  starterPrompts: string[];
  updatedAt: Timestamp | null;
  updatedBy: string;
}
