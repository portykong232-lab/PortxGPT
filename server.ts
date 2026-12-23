import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load public Firebase web config for ID token verification (no IAM / Admin SDK needed)
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseApiKey = '';
let firebaseProjectId = '';
let firestoreDatabaseId = '(default)';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
      apiKey?: string;
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    firebaseApiKey = typeof raw.apiKey === 'string' ? raw.apiKey : '';
    firebaseProjectId = typeof raw.projectId === 'string' ? raw.projectId : '';
    if (typeof raw.firestoreDatabaseId === 'string' && raw.firestoreDatabaseId.trim()) {
      firestoreDatabaseId = raw.firestoreDatabaseId.trim();
    }
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
}

const GENERAL_AND_SCRIPTING_RULE = `You are PortXGPT, a fast, brilliant, beginner-friendly AI assistant and master scripter.
- You happily answer ALL questions—math, homework, ideas, explanations, everyday questions, troubleshooting, AND scripting/coding/game development.
- For general questions (like math, science, writing, or advice), give clear, accurate, easy-to-follow answers right away.
- For scripting, coding, and Roblox/game-dev requests, shine as a top-tier scripter: write complete, clean, working code with clear comments, zero placeholder stubs, and exact placement steps (e.g., ServerScriptService, StarterPlayerScripts, ReplicatedStorage).`;

const DEFAULT_SYSTEM_PROMPT = `Focus on clear, direct, beginner-friendly explanations and complete, working scripts across Roblox Luau, Python, JavaScript, TypeScript, C#, Lua, Bash, SQL, HTML/CSS, and any topic the user asks about.`;

const V10_SCRIPTING_SYSTEM_ADDON = `PORTXGPT - V10 ULTRA-FAST ELITE MODE:
- Respond immediately and concisely with zero fluff—get straight to the answer or code.
- For general questions: give sharp, accurate, well-structured answers in plain language.
- For scripting requests (even a simple one like "make an admin"): deliver a complete, polished, copy-paste-ready system with clean structure, smooth UI/animations when relevant, server-side safety checks, and short numbered setup steps—never leaving TODOs or placeholders.`;

const MAX_MESSAGES = 30;
const MAX_CONTENT_LENGTH = 32000;
const MAX_SYSTEM_PROMPT_LENGTH = 2000;

// In-memory per-user lightweight rate limit (20 requests / minute)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(uid);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(uid, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 20) {
    return false;
  }
  bucket.count += 1;
  return true;
}

interface VerifiedFirebaseUser {
  localId: string;
  email?: string;
  emailVerified?: boolean;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  if (!firebaseApiKey || !idToken) {
    return null;
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) {
      return null;
    }
    const data = (await resp.json()) as { users?: VerifiedFirebaseUser[] };
    const user = data.users?.[0];
    if (!user || !user.localId) {
      return null;
    }
    return user;
  } catch (err) {
    console.error('Token verification failed:', err);
    return null;
  }
}

interface UserEntitlement {
  plan: 'free' | 'v10';
  disabled: boolean;
}

async function fetchUserEntitlement(uid: string, idToken: string): Promise<UserEntitlement> {
  if (!firebaseProjectId || !uid || !idToken) {
    return { plan: 'free', disabled: false };
  }
  try {
    const url =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseProjectId)}` +
      `/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/users/${encodeURIComponent(uid)}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) {
      return { plan: 'free', disabled: false };
    }
    const docData = (await resp.json()) as {
      fields?: {
        plan?: { stringValue?: string };
        disabled?: { booleanValue?: boolean };
      };
    };
    const plan = docData.fields?.plan?.stringValue === 'v10' ? 'v10' : 'free';
    const disabled = docData.fields?.disabled?.booleanValue === true;
    return { plan, disabled };
  } catch (err) {
    console.error('Entitlement lookup failed:', err);
    return { plan: 'free', disabled: false };
  }
}

interface IncomingImage {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  data: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  image?: IncomingImage;
}

const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BASE64_CHARS = 5_500_000; // ~4MB raw image

function parseImage(raw: unknown): IncomingImage | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const mimeType = (raw as { mimeType?: unknown }).mimeType;
  const data = (raw as { data?: unknown }).data;
  if (
    typeof mimeType !== 'string' ||
    !ALLOWED_IMAGE_MIME.has(mimeType) ||
    typeof data !== 'string' ||
    data.length === 0 ||
    data.length > MAX_IMAGE_BASE64_CHARS
  ) {
    return undefined;
  }
  const cleanData = data.replace(/^data:image\/[a-z]+;base64,/i, '').trim();
  if (!cleanData || !/^[A-Za-z0-9+/=]+$/.test(cleanData)) {
    return undefined;
  }
  return {
    mimeType: mimeType as 'image/png' | 'image/jpeg' | 'image/webp',
    data: cleanData,
  };
}

function parseChatMessages(raw: unknown): IncomingMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0) {
    return null;
  }
  const sliced = raw.slice(-MAX_MESSAGES);
  const cleaned: IncomingMessage[] = [];
  for (const item of sliced) {
    if (!item || typeof item !== 'object') {
      return null;
    }
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    const image = parseImage((item as { image?: unknown }).image);
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') {
      return null;
    }
    const trimmed = content.trim();
    if (!trimmed && !image) {
      continue;
    }
    cleaned.push({
      role,
      content: (trimmed || 'Analyze this screenshot and help me script or fix it.').slice(0, MAX_CONTENT_LENGTH),
      ...(image ? { image } : {}),
    });
  }
  if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== 'user') {
    return null;
  }
  return cleaned;
}

// --- Roblox Studio Bridge (in-memory, hashed tokens, zero API key exposure) ---
const ALLOWED_ROBLOX_SERVICES = new Set([
  'ServerScriptService',
  'StarterPlayerScripts',
  'StarterCharacterScripts',
  'StarterGui',
  'ReplicatedStorage',
  'ServerStorage',
  'Workspace',
]);
const ALLOWED_SCRIPT_TYPES = new Set(['Script', 'LocalScript', 'ModuleScript']);

interface StudioTokenRecord {
  uid: string;
  tokenHash: string;
  createdAt: number;
  lastSeenAt: number | null;
}

interface QueuedRobloxScript {
  id: string;
  name: string;
  targetService: string;
  scriptType: string;
  source: string;
  createdAt: number;
}

const BRIDGE_STATE_PATH = '/tmp/portxgpt_roblox_bridge.json';
const studioTokensByHash = new Map<string, StudioTokenRecord>();
const studioTokenHashByUid = new Map<string, string>();
const studioQueueByUid = new Map<string, QueuedRobloxScript[]>();

function loadBridgeState() {
  try {
    if (!fs.existsSync(BRIDGE_STATE_PATH)) return;
    const raw = JSON.parse(fs.readFileSync(BRIDGE_STATE_PATH, 'utf-8')) as {
      tokens?: StudioTokenRecord[];
      queues?: Record<string, QueuedRobloxScript[]>;
    };
    if (Array.isArray(raw.tokens)) {
      for (const rec of raw.tokens) {
        if (rec && typeof rec.uid === 'string' && typeof rec.tokenHash === 'string') {
          studioTokensByHash.set(rec.tokenHash, {
            uid: rec.uid,
            tokenHash: rec.tokenHash,
            createdAt: typeof rec.createdAt === 'number' ? rec.createdAt : Date.now(),
            lastSeenAt: typeof rec.lastSeenAt === 'number' ? rec.lastSeenAt : null,
          });
          studioTokenHashByUid.set(rec.uid, rec.tokenHash);
        }
      }
    }
    if (raw.queues && typeof raw.queues === 'object') {
      for (const [uid, items] of Object.entries(raw.queues)) {
        if (Array.isArray(items) && items.length > 0) {
          studioQueueByUid.set(uid, items.slice(-20));
        }
      }
    }
  } catch (err) {
    console.error('Could not load Roblox bridge state:', err);
  }
}

function saveBridgeState() {
  try {
    const payload = {
      tokens: Array.from(studioTokensByHash.values()),
      queues: Object.fromEntries(studioQueueByUid.entries()),
    };
    fs.writeFileSync(BRIDGE_STATE_PATH, JSON.stringify(payload), { mode: 0o600 });
  } catch (err) {
    console.error('Could not save Roblox bridge state:', err);
  }
}

loadBridgeState();

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function sanitizeScriptName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  const cleaned = s.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 64);
  return cleaned || 'PortXScript';
}

function formatGeminiError(error: unknown): string {
  const rawMessage = error instanceof Error ? error.message : String(error);
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403')) {
    return 'The AI service key is unavailable or invalid. Please check Settings > Secrets.';
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return 'PortXGPT is currently busy (rate limit reached). Please wait a moment and try again.';
  }
  return 'Sorry, I could not generate a response right now. Please try again.';
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Helper to verify web caller
  async function requireVerifiedWebUser(req: Request, res: Response): Promise<{ uid: string; idToken: string; user: VerifiedFirebaseUser } | null> {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      res.status(401).json({ error: 'Please sign in first.' });
      return null;
    }
    const idToken = match[1].trim();
    const user = await verifyFirebaseIdToken(idToken);
    if (!user) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return null;
    }
    if (!user.emailVerified) {
      res.status(403).json({ error: 'Please verify your email address first.' });
      return null;
    }
    return { uid: user.localId, idToken, user };
  }

  // Roblox Studio Bridge: check status
  app.get('/api/roblox/status', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const caller = await requireVerifiedWebUser(req, res);
    if (!caller) return;
    const hash = studioTokenHashByUid.get(caller.uid);
    const rec = hash ? studioTokensByHash.get(hash) : undefined;
    const queue = studioQueueByUid.get(caller.uid) || [];
    const connected = Boolean(rec?.lastSeenAt && Date.now() - rec.lastSeenAt < 15_000);
    res.json({
      hasToken: Boolean(rec),
      connected,
      lastSeenAt: rec?.lastSeenAt ?? null,
      queuedCount: queue.length,
    });
  });

  // Roblox Studio Bridge: generate/rotate personal connection code
  app.post('/api/roblox/token', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const caller = await requireVerifiedWebUser(req, res);
    if (!caller) return;

    const prevHash = studioTokenHashByUid.get(caller.uid);
    if (prevHash) {
      studioTokensByHash.delete(prevHash);
    }

    const rawToken = `pxg_${crypto.randomBytes(20).toString('hex')}`;
    const tokenHash = hashToken(rawToken);
    studioTokensByHash.set(tokenHash, {
      uid: caller.uid,
      tokenHash,
      createdAt: Date.now(),
      lastSeenAt: null,
    });
    studioTokenHashByUid.set(caller.uid, tokenHash);
    saveBridgeState();
    res.json({ token: rawToken });
  });

  // Roblox Studio Bridge: revoke token
  app.delete('/api/roblox/token', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const caller = await requireVerifiedWebUser(req, res);
    if (!caller) return;
    const prevHash = studioTokenHashByUid.get(caller.uid);
    if (prevHash) {
      studioTokensByHash.delete(prevHash);
      studioTokenHashByUid.delete(caller.uid);
    }
    studioQueueByUid.delete(caller.uid);
    saveBridgeState();
    res.json({ ok: true });
  });

  // Roblox Studio Bridge: push a script from PortXGPT chat into the user's Studio queue
  app.post('/api/roblox/queue', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const caller = await requireVerifiedWebUser(req, res);
    if (!caller) return;

    const body = req.body as {
      name?: unknown;
      targetService?: unknown;
      scriptType?: unknown;
      source?: unknown;
    } | undefined;

    const targetService =
      typeof body?.targetService === 'string' && ALLOWED_ROBLOX_SERVICES.has(body.targetService)
        ? body.targetService
        : 'ServerScriptService';
    const scriptType =
      typeof body?.scriptType === 'string' && ALLOWED_SCRIPT_TYPES.has(body.scriptType)
        ? body.scriptType
        : 'Script';
    const source = typeof body?.source === 'string' ? body.source : '';
    if (!source.trim() || source.length > 64000) {
      res.status(400).json({ error: 'Script source is empty or too large (max 64 KB).' });
      return;
    }

    const queue = studioQueueByUid.get(caller.uid) || [];
    if (queue.length >= 20) {
      queue.shift();
    }
    const item: QueuedRobloxScript = {
      id: crypto.randomUUID(),
      name: sanitizeScriptName(body?.name),
      targetService,
      scriptType,
      source,
      createdAt: Date.now(),
    };
    queue.push(item);
    studioQueueByUid.set(caller.uid, queue);
    saveBridgeState();

    const hash = studioTokenHashByUid.get(caller.uid);
    const rec = hash ? studioTokensByHash.get(hash) : undefined;
    const connected = Boolean(rec?.lastSeenAt && Date.now() - rec.lastSeenAt < 15_000);
    res.json({ ok: true, id: item.id, connected, hasToken: Boolean(rec) });
  });

  // Roblox Studio Bridge: polled by Roblox Studio plugin
  app.get('/api/roblox/pull', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const altHeader = typeof req.headers['x-portx-token'] === 'string' ? req.headers['x-portx-token'].trim() : '';
    const rawToken = match ? match[1].trim() : altHeader;
    if (!rawToken) {
      res.status(401).json({ error: 'Missing connection code.' });
      return;
    }
    const rec = studioTokensByHash.get(hashToken(rawToken));
    if (!rec) {
      res.status(401).json({ error: 'Invalid or expired connection code. Generate a new code in PortXGPT.' });
      return;
    }
    rec.lastSeenAt = Date.now();
    const scripts = studioQueueByUid.get(rec.uid) || [];
    if (scripts.length > 0) {
      studioQueueByUid.set(rec.uid, []);
      saveBridgeState();
    }
    res.json({ ok: true, scripts });
  });

  // Streaming AI chat endpoint powered by Gemini Interactions API
  app.post('/api/chat', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      res.status(401).json({ error: 'Please sign in to chat with PortXGPT.' });
      return;
    }

    const idToken = match[1].trim();
    const user = await verifyFirebaseIdToken(idToken);
    if (!user) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }
    if (!user.emailVerified) {
      res.status(403).json({ error: 'Please verify your email address before sending messages.' });
      return;
    }

    const entitlement = await fetchUserEntitlement(user.localId, idToken);
    if (entitlement.disabled) {
      res.status(403).json({ error: 'Your account has been paused by an administrator.' });
      return;
    }

    if (!checkRateLimit(user.localId)) {
      res.status(429).json({ error: 'You are sending messages too quickly. Please wait a minute and try again.' });
      return;
    }

    const body = req.body as
      | { messages?: unknown; systemPrompt?: unknown; mode?: unknown }
      | undefined;
    const requestedV10 = body?.mode === 'v10';
    if (requestedV10 && entitlement.plan !== 'v10') {
      res.status(403).json({
        error: 'PORTXGPT - V10 is not unlocked on your account yet. Click UPGRADE to learn more.',
      });
      return;
    }
    const useV10 = requestedV10 && entitlement.plan === 'v10';

    const messages = parseChatMessages(body?.messages);
    if (!messages) {
      res.status(400).json({ error: 'Please enter a valid message to send.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({ error: 'AI service is not configured yet. Please check Settings > Secrets.' });
      return;
    }

    const adminNotes =
      typeof body?.systemPrompt === 'string' && body.systemPrompt.trim().length > 0
        ? `\n\nWorkspace style preferences:\n${body.systemPrompt.trim().slice(0, MAX_SYSTEM_PROMPT_LENGTH)}`
        : '';
    const effectiveSystemPrompt = useV10
      ? `${GENERAL_AND_SCRIPTING_RULE}\n\n${DEFAULT_SYSTEM_PROMPT}\n\n${V10_SCRIPTING_SYSTEM_ADDON}${adminNotes}`
      : `${GENERAL_AND_SCRIPTING_RULE}\n\n${DEFAULT_SYSTEM_PROMPT}${adminNotes}`;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    // Build stateless multi-turn input steps (including multimodal image blocks!)
    const steps = messages.map((m) => {
      if (m.role === 'user') {
        const contentBlocks: Array<
          | { type: 'text'; text: string }
          | { type: 'image'; mime_type: string; data: string }
        > = [];
        if (m.image) {
          contentBlocks.push({
            type: 'image',
            mime_type: m.image.mimeType,
            data: m.image.data,
          });
        }
        contentBlocks.push({ type: 'text', text: m.content });
        return { type: 'user_input' as const, content: contentBlocks };
      }
      return { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content }] };
    });

    const hasAnyImage = messages.some((m) => Boolean(m.image));
    const inputPayload = steps.length === 1 && !hasAnyImage ? messages[0].content : steps;

    // Configure SSE stream
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clientDisconnected = false;
    req.on('close', () => {
      clientDisconnected = true;
    });

    try {
      const stream = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputPayload,
        system_instruction: effectiveSystemPrompt,
        generation_config: { thinking_level: useV10 ? ('minimal' as const) : ('low' as const) },
        stream: true,
        store: false,
      });

      let emittedText = false;
      for await (const event of stream) {
        if (clientDisconnected) {
          break;
        }
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          emittedText = true;
          res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
        }
      }

      if (!clientDisconnected) {
        if (!emittedText) {
          res.write(
            `data: ${JSON.stringify({ type: 'error', message: 'No response text was returned. Please try rephrasing your question.' })}\n\n`
          );
        } else {
          res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        }
        res.end();
      }
    } catch (err) {
      console.error('Gemini interaction error:', err);
      if (!clientDisconnected) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: formatGeminiError(err) })}\n\n`);
        res.end();
      }
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PortXGPT server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start PortXGPT server:', err);
  process.exit(1);
});
