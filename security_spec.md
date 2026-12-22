# PortXGPT Security Specification

## 1. Data Invariants
1. **Owner & Verified Identity**: Only signed-in users with `email_verified == true` can create profiles, conversations, or messages.
2. **PII Isolation**: User profile documents (`/users/{userId}`) contain `email` and can only be read by the document owner or a verified admin.
3. **Privilege Escalation Guard**: Non-admin users cannot set `role: 'admin'`, cannot modify `disabled`, and cannot write to `/admins/{userId}` or `/settings/{settingId}`.
4. **Admin Bootstrap**: Admin access is granted to verified accounts matching `realporty@proton.me` or `portykong232@gmail.com`, or listed in `/admins/{userId}`.
5. **Relational Sync & Atomicity**: Every message in `/conversations/{conversationId}/messages/{messageId}` must belong to the parent conversation's owner, and its write must atomically update the parent conversation's `updatedAt` to `request.time`.
6. **Immutable Metadata**: `uid`, `email`, `ownerId`, `ownerEmail`, `conversationId`, and `createdAt` cannot be modified after creation.
7. **Strict Boundaries**: All string fields have `.size()` caps, IDs match `^[a-zA-Z0-9_\-]+$`, `starterPrompts` is capped at 6 entries, and `messageCount` is bounded between 0 and 5000.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Unverified Admin Spoof**: `auth.email = "realporty@proton.me", email_verified = false` attempts to list `/users`. -> Denied.
2. **Self-Promotion on Create**: Regular user creates `/users/{uid}` with `{ role: "admin" }`. -> Denied.
3. **Self-Promotion on Update**: Regular user updates `/users/{uid}` changing `role` to `"admin"`. -> Denied.
4. **Shadow Field Injection**: User creates `/conversations/c1` with extra field `isFeatured: true`. -> Denied.
5. **Cross-User Conversation Read**: User A reads or lists User B's `/conversations/c2`. -> Denied.
6. **Cross-User Message Injection**: User A creates a message inside User B's `/conversations/c2/messages/m1`. -> Denied.
7. **Fake Timestamp**: User creates `/conversations/c1` with `createdAt: "2020-01-01T00:00:00Z"` instead of server time. -> Denied.
8. **ID Poisoning**: User creates `/conversations/<1500-char-invalid-id>`. -> Denied.
9. **Oversized Prompt Payload**: User creates a message with `content` of 50,000 characters. -> Denied.
10. **Non-Admin Settings Overwrite**: Regular user updates `/settings/global` `systemPrompt`. -> Denied.
11. **Unban Self**: Suspended user (`disabled: true`) updates `/users/{uid}` with `disabled: false`. -> Denied.
12. **Orphaned Message Write**: User creates `/conversations/nonexistent/messages/m1` without parent conversation. -> Denied.
