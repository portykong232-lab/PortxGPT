import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { DEFAULT_SETTINGS } from './defaults';
import { clampText, isBootstrapAdminEmail, LIMITS, makeSafeId } from './validation';
import type { AppSettings, ChatMessage, Conversation, UserPlan, UserProfile, UserRole } from '../types';

export async function ensureUserProfile(user: User): Promise<{ profile: UserProfile; isAdmin: boolean }> {
  const userRef = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  const bootstrapAdmin = isBootstrapAdminEmail(user.email);

  let profile: UserProfile;
  try {
    const snap = await getDoc(userRef);
    const fallbackName =
      clampText(user.displayName || user.email?.split('@')[0] || 'PortXGPT User', LIMITS.DISPLAY_NAME_MAX) ||
      'PortXGPT User';

    if (!snap.exists()) {
      const role: UserRole = bootstrapAdmin ? 'admin' : 'user';
      await setDoc(userRef, {
        uid: user.uid,
        email: (user.email || '').trim().toLowerCase().slice(0, LIMITS.EMAIL_MAX),
        displayName: fallbackName,
        role,
        disabled: false,
        plan: 'free',
        v10GrantedBy: '',
        createdAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
      });
      const created = await getDoc(userRef);
      profile = created.data() as UserProfile;
    } else {
      const existingData = snap.data() as UserProfile;
      await updateDoc(userRef, {
        displayName: existingData.displayName || fallbackName,
        lastActiveAt: serverTimestamp(),
      });
      profile = { ...existingData };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  let isAdmin = bootstrapAdmin;
  if (!isAdmin) {
    try {
      const adminDoc = await getDoc(doc(db, 'admins', user.uid));
      isAdmin = adminDoc.exists();
    } catch {
      isAdmin = false;
    }
  }

  return { profile, isAdmin };
}

export async function loadAppSettings(): Promise<AppSettings> {
  const path = 'settings/global';
  try {
    const snap = await getDoc(doc(db, 'settings', 'global'));
    if (!snap.exists()) {
      return DEFAULT_SETTINGS;
    }
    const data = snap.data() as Partial<AppSettings>;
    return {
      appName: data.appName || DEFAULT_SETTINGS.appName,
      welcomeHeadline: data.welcomeHeadline || DEFAULT_SETTINGS.welcomeHeadline,
      welcomeSubtitle: data.welcomeSubtitle || DEFAULT_SETTINGS.welcomeSubtitle,
      announcement: typeof data.announcement === 'string' ? data.announcement : '',
      announcementEnabled: Boolean(data.announcementEnabled),
      systemPrompt: data.systemPrompt || DEFAULT_SETTINGS.systemPrompt,
      starterPrompts:
        Array.isArray(data.starterPrompts) && data.starterPrompts.length > 0
          ? data.starterPrompts.slice(0, LIMITS.STARTER_PROMPTS_MAX)
          : DEFAULT_SETTINGS.starterPrompts,
      updatedAt: data.updatedAt ?? null,
      updatedBy: data.updatedBy || 'system',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAppSettings(
  adminUid: string,
  next: Omit<AppSettings, 'updatedAt' | 'updatedBy'>
): Promise<void> {
  const path = 'settings/global';
  const cleanedPrompts = next.starterPrompts
    .map((p) => clampText(p, LIMITS.STARTER_PROMPT_LEN_MAX))
    .filter((p) => p.length > 0)
    .slice(0, LIMITS.STARTER_PROMPTS_MAX);

  try {
    await setDoc(doc(db, 'settings', 'global'), {
      appName: clampText(next.appName, LIMITS.APP_NAME_MAX) || 'PortXGPT',
      welcomeHeadline: clampText(next.welcomeHeadline, LIMITS.WELCOME_HEADLINE_MAX) || DEFAULT_SETTINGS.welcomeHeadline,
      welcomeSubtitle: clampText(next.welcomeSubtitle, LIMITS.WELCOME_SUBTITLE_MAX) || DEFAULT_SETTINGS.welcomeSubtitle,
      announcement: clampText(next.announcement, LIMITS.ANNOUNCEMENT_MAX),
      announcementEnabled: Boolean(next.announcementEnabled),
      systemPrompt: clampText(next.systemPrompt, LIMITS.SYSTEM_PROMPT_MAX) || DEFAULT_SETTINGS.systemPrompt,
      starterPrompts: cleanedPrompts,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeConversations(
  uid: string,
  onData: (conversations: Conversation[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'conversations';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Conversation[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Conversation, 'id'>),
      }));
      items.sort((a, b) => {
        const at = a.updatedAt?.toMillis() ?? 0;
        const bt = b.updatedAt?.toMillis() ?? 0;
        return bt - at;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function loadConversationMessages(conversationId: string): Promise<ChatMessage[]> {
  const path = `conversations/${conversationId}/messages`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ChatMessage, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createConversation(
  uid: string,
  email: string,
  title: string
): Promise<string> {
  const conversationId = makeSafeId('chat');
  const path = `conversations/${conversationId}`;
  try {
    await setDoc(doc(db, 'conversations', conversationId), {
      ownerId: uid,
      ownerEmail: email.trim().toLowerCase().slice(0, LIMITS.EMAIL_MAX),
      title: clampText(title, LIMITS.TITLE_MAX) || 'New Chat',
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return conversationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function appendMessageAtomically(
  conversationId: string,
  uid: string,
  role: 'user' | 'assistant',
  content: string,
  nextTitle?: string
): Promise<string> {
  const messageId = makeSafeId('msg');
  const path = `conversations/${conversationId}/messages/${messageId}`;
  const trimmed = content.trim().slice(0, LIMITS.MESSAGE_MAX);
  if (!trimmed) {
    throw new Error('Message content cannot be empty.');
  }

  try {
    const batch = writeBatch(db);
    const msgRef = doc(db, 'conversations', conversationId, 'messages', messageId);
    const convRef = doc(db, 'conversations', conversationId);

    batch.set(msgRef, {
      conversationId,
      ownerId: uid,
      role,
      content: trimmed,
      createdAt: serverTimestamp(),
    });

    const convUpdate: Record<string, unknown> = {
      messageCount: increment(1),
      updatedAt: serverTimestamp(),
    };
    if (nextTitle) {
      convUpdate.title = clampText(nextTitle, LIMITS.TITLE_MAX) || 'New Chat';
    }
    batch.update(convRef, convUpdate);

    await batch.commit();
    return messageId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function renameConversation(conversationId: string, newTitle: string): Promise<void> {
  const path = `conversations/${conversationId}`;
  const cleaned = clampText(newTitle, LIMITS.TITLE_MAX);
  if (!cleaned) return;
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      title: cleaned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversationWithMessages(conversationId: string): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    // Delete child messages first while parent exists so rule parent checks pass
    const msgsRef = collection(db, 'conversations', conversationId, 'messages');
    let hasMore = true;
    while (hasMore) {
      const snap = await getDocs(query(msgsRef, limit(200)));
      if (snap.empty) {
        hasMore = false;
        break;
      }
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      if (snap.size < 200) {
        hasMore = false;
      }
    }
    await deleteDoc(doc(db, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Admin Panel Helpers ---

export interface AdminOverviewStats {
  totalUsers: number;
  totalConversations: number;
  totalMessagesSampled: number;
}

export async function fetchAdminOverview(): Promise<{
  stats: AdminOverviewStats;
  users: UserProfile[];
  conversations: Conversation[];
}> {
  try {
    const [usersCountSnap, convsCountSnap, usersSnap, convsSnap] = await Promise.all([
      getCountFromServer(collection(db, 'users')),
      getCountFromServer(collection(db, 'conversations')),
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'conversations'), limit(100))),
    ]);

    const users = usersSnap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => (b.lastActiveAt?.toMillis() ?? 0) - (a.lastActiveAt?.toMillis() ?? 0));

    const conversations = convsSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Conversation, 'id'>),
      }))
      .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));

    const totalMessagesSampled = conversations.reduce(
      (sum, c) => sum + (typeof c.messageCount === 'number' ? c.messageCount : 0),
      0
    );

    return {
      stats: {
        totalUsers: usersCountSnap.data().count,
        totalConversations: convsCountSnap.data().count,
        totalMessagesSampled,
      },
      users,
      conversations,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin/overview');
  }
}

export async function setUserDisabledAdmin(targetUid: string, disabled: boolean): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      disabled,
      lastActiveAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setUserRoleAdmin(
  adminUid: string,
  target: UserProfile,
  nextRole: UserRole
): Promise<void> {
  const path = `users/${target.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), {
      role: nextRole,
      lastActiveAt: serverTimestamp(),
    });

    const adminRef = doc(db, 'admins', target.uid);
    if (nextRole === 'admin') {
      batch.set(adminRef, {
        uid: target.uid,
        email: target.email,
        grantedBy: adminUid,
        createdAt: serverTimestamp(),
      });
    } else if (!isBootstrapAdminEmail(target.email)) {
      batch.delete(adminRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setUserPlanAdmin(
  targetUid: string,
  plan: UserPlan,
  grantedByLabel: string
): Promise<void> {
  const path = `users/${targetUid}`;
  const cleanedLabel =
    plan === 'v10'
      ? clampText(grantedByLabel || 'Admin', LIMITS.V10_GRANTED_BY_MAX)
      : '';
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      plan,
      v10GrantedBy: cleanedLabel,
      lastActiveAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
