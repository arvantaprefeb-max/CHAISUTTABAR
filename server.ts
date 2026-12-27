import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type Request, type Response, type NextFunction } from 'express';
import {
  deleteCategory,
  deleteMenuItem,
  deleteOffer,
  deleteTrack,
  loadMenuState,
  reorderAllCategories,
  resetMenuStateToOfficial,
  saveUploadedMedia,
  updateSettings,
  UPLOADS_DIR,
  upsertCategory,
  upsertMenuItem,
  upsertOffer,
  upsertTrack,
} from './server/menuStore.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// ---- Strict Session & Rate-Limit Configuration ----
const SESSION_IDLE_MS = 15 * 60 * 1000; // 15 minutes sliding inactivity timeout
const SESSION_MAX_MS = 2 * 60 * 60 * 1000; // 2 hours absolute session lifetime
const RATE_WINDOW_MS = 15 * 60 * 1000; // 15-minute brute-force window
const RATE_MAX_ATTEMPTS = 5; // Max failed attempts per IP per window
const MIN_PASSWORD_LEN = 8;

interface AdminSession {
  tokenHash: string;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  ip: string;
}

interface RateBucket {
  attempts: number;
  resetAt: number;
}

interface StoredCredential {
  salt: string;
  hash: string;
  updatedAt: number;
}

const AUTH_DATA_DIR = path.resolve(process.cwd(), 'data');
const AUTH_CREDENTIAL_FILE = path.join(AUTH_DATA_DIR, 'admin-auth.json');

// In-memory security state (never written as plaintext or exposed to clients)
const activeSessions = new Map<string, AdminSession>();
const loginRateLimits = new Map<string, RateBucket>();
let claimedCredential: StoredCredential | null = loadClaimedCredential();

function loadClaimedCredential(): StoredCredential | null {
  try {
    if (!fs.existsSync(AUTH_CREDENTIAL_FILE)) return null;
    const raw = fs.readFileSync(AUTH_CREDENTIAL_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredCredential>;
    if (
      typeof parsed.salt === 'string' &&
      /^[a-f0-9]{32}$/.test(parsed.salt) &&
      typeof parsed.hash === 'string' &&
      /^[a-f0-9]{128}$/.test(parsed.hash) &&
      typeof parsed.updatedAt === 'number'
    ) {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        updatedAt: parsed.updatedAt,
      };
    }
  } catch {
    // Ignore unreadable credential file and fall back to env/setup state
  }
  return null;
}

function saveClaimedCredential(cred: StoredCredential): void {
  try {
    if (!fs.existsSync(AUTH_DATA_DIR)) {
      fs.mkdirSync(AUTH_DATA_DIR, { recursive: true });
    }
    const tmpFile = `${AUTH_CREDENTIAL_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(cred, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, AUTH_CREDENTIAL_FILE);
  } catch (err) {
    console.warn('Could not persist hashed admin credential:', err instanceof Error ? err.message : 'unknown error');
  }
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function safeEqualUtf8(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function verifyAdminPassword(candidate: string): boolean {
  if (typeof candidate !== 'string' || candidate.length === 0 || candidate.length > 256) {
    return false;
  }

  // Configured environment passcode always takes precedence over any claimed runtime hash.
  const envPasscode = getEnvPasscode();
  if (envPasscode.length > 0) {
    return safeEqualUtf8(candidate, envPasscode);
  }

  if (claimedCredential) {
    const { hash } = hashPassword(candidate, claimedCredential.salt);
    return safeEqualHex(hash, claimedCredential.hash);
  }

  return false;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = loginRateLimits.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (bucket.attempts >= RATE_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailedAttempt(ip: string): { remaining: number; locked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = loginRateLimits.get(ip);
  if (!existing || now >= existing.resetAt) {
    loginRateLimits.set(ip, { attempts: 1, resetAt: now + RATE_WINDOW_MS });
    return { remaining: RATE_MAX_ATTEMPTS - 1, locked: false, retryAfterSec: 0 };
  }
  existing.attempts += 1;
  loginRateLimits.set(ip, existing);
  if (existing.attempts >= RATE_MAX_ATTEMPTS) {
    return {
      remaining: 0,
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { remaining: RATE_MAX_ATTEMPTS - existing.attempts, locked: false, retryAfterSec: 0 };
}

function clearRateLimit(ip: string): void {
  loginRateLimits.delete(ip);
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (token.length < 32 || token.length > 256) return null;
  return token;
}

function getValidSession(req: Request): AdminSession | null {
  const rawToken = extractBearerToken(req);
  if (!rawToken) return null;
  const key = hashToken(rawToken);
  const session = activeSessions.get(key);
  if (!session) return null;

  const now = Date.now();
  const idleExpired = now - session.lastActivityAt > SESSION_IDLE_MS;
  const absoluteExpired = now > session.expiresAt;
  if (idleExpired || absoluteExpired) {
    activeSessions.delete(key);
    return null;
  }

  session.lastActivityAt = now;
  activeSessions.set(key, session);
  return session;
}

function createSession(ip: string): { token: string; idleTimeoutSec: number; expiresAt: number } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const key = hashToken(rawToken);
  const now = Date.now();
  const expiresAt = now + SESSION_MAX_MS;

  activeSessions.set(key, {
    tokenHash: key,
    createdAt: now,
    lastActivityAt: now,
    expiresAt,
    ip,
  });

  return {
    token: rawToken,
    idleTimeoutSec: Math.floor(SESSION_IDLE_MS / 1000),
    expiresAt,
  };
}

function revokeAllOtherSessions(keepTokenHash?: string): void {
  for (const key of activeSessions.keys()) {
    if (key !== keepTokenHash) {
      activeSessions.delete(key);
    }
  }
}

function requireAdminSession(req: Request, res: Response, next: NextFunction): void {
  const session = getValidSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  (req as Request & { adminSession?: AdminSession }).adminSession = session;
  next();
}

// Periodic cleanup of expired sessions & stale rate-limit buckets
setInterval(() => {
  const now = Date.now();
  for (const [key, session] of activeSessions.entries()) {
    if (now - session.lastActivityAt > SESSION_IDLE_MS || now > session.expiresAt) {
      activeSessions.delete(key);
    }
  }
  for (const [ip, bucket] of loginRateLimits.entries()) {
    if (now >= bucket.resetAt) {
      loginRateLimits.delete(ip);
    }
  }
}, 60 * 1000).unref();

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(express.json({ limit: '512kb' }));

  // Baseline security headers (iframe-compatible: no X-Frame-Options)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ---- Public Read-Only Menu & Safe Uploaded Media Serving ----
  app.get('/api/menu', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const state = loadMenuState();
    res.json(state);
  });

  app.get('/uploads/:filename', (req, res) => {
    const rawName = String(req.params.filename || '');
    if (!/^[a-f0-9\-]{36}\.(jpg|png|webp|mp3|wav|ogg|m4a)$/.test(rawName)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // ---- Private Admin Auth API (Strictly Same-Origin, No Wildcard CORS) ----
  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/admin/status', (_req, res) => {
    const envConfigured = getEnvPasscode().length > 0;
    const claimed = claimedCredential !== null;
    res.json({
      configured: envConfigured || claimed,
      mode: envConfigured ? 'env' : claimed ? 'claimed' : 'setup',
      idleTimeoutSec: Math.floor(SESSION_IDLE_MS / 1000),
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (getEnvPasscode().length > 0 || claimedCredential !== null) {
      res.status(403).json({ error: 'Admin setup is locked.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (password.length < MIN_PASSWORD_LEN || password.length > 128) {
      res.status(400).json({ error: `Password must be between ${MIN_PASSWORD_LEN} and 128 characters.` });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    claimedCredential = { salt, hash, updatedAt: Date.now() };
    saveClaimedCredential(claimedCredential);

    const session = createSession(getClientIp(req));
    res.status(201).json({
      token: session.token,
      idleTimeoutSec: session.idleTimeoutSec,
      expiresAt: session.expiresAt,
      mode: 'claimed',
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const envConfigured = getEnvPasscode().length > 0;
    if (!envConfigured && claimedCredential === null) {
      res.status(409).json({ error: 'Admin password has not been set up yet.' });
      return;
    }

    const ip = getClientIp(req);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: 'Too many failed attempts. Please wait before trying again.',
        retryAfterSec: rate.retryAfterSec,
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const valid = verifyAdminPassword(password);

    if (!valid) {
      const outcome = recordFailedAttempt(ip);
      if (outcome.locked) {
        res.setHeader('Retry-After', String(outcome.retryAfterSec));
        res.status(429).json({
          error: 'Too many failed attempts. Please wait before trying again.',
          retryAfterSec: outcome.retryAfterSec,
        });
        return;
      }
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    clearRateLimit(ip);
    const session = createSession(ip);
    res.json({
      token: session.token,
      idleTimeoutSec: session.idleTimeoutSec,
      expiresAt: session.expiresAt,
      mode: envConfigured ? 'env' : 'claimed',
    });
  });

  app.get('/api/admin/session', requireAdminSession, (req, res) => {
    const session = (req as Request & { adminSession?: AdminSession }).adminSession!;
    const envConfigured = getEnvPasscode().length > 0;
    const remainingIdleSec = Math.max(
      0,
      Math.floor((SESSION_IDLE_MS - (Date.now() - session.lastActivityAt)) / 1000)
    );
    res.json({
      authenticated: true,
      mode: envConfigured ? 'env' : 'claimed',
      idleTimeoutSec: remainingIdleSec,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    const rawToken = extractBearerToken(req);
    if (rawToken) {
      activeSessions.delete(hashToken(rawToken));
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/change-password', requireAdminSession, (req, res) => {
    const envConfigured = getEnvPasscode().length > 0;
    if (envConfigured) {
      res.status(409).json({
        error:
          'Password is managed via the ADMIN_PASSCODE secret in Settings -> Secrets. Update it there and restart the app to rotate permanently.',
      });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (!verifyAdminPassword(currentPassword)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LEN || newPassword.length > 128) {
      res.status(400).json({
        error: `New password must be between ${MIN_PASSWORD_LEN} and 128 characters.`,
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New passwords do not match.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    claimedCredential = { salt, hash, updatedAt: Date.now() };
    saveClaimedCredential(claimedCredential);

    const session = (req as Request & { adminSession?: AdminSession }).adminSession;
    revokeAllOtherSessions(session?.tokenHash);

    res.json({ ok: true, message: 'Admin password updated and other sessions revoked.' });
  });

  // ---- Password-Authenticated Menu CRUD (Works on ANY Public Device!) ----
  app.post('/api/admin/settings', requireAdminSession, (req, res) => {
    try {
      const state = updateSettings((req.body || {}) as Record<string, unknown>);
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid settings.' });
    }
  });

  app.post('/api/admin/categories', requireAdminSession, (req, res) => {
    try {
      const state = upsertCategory((req.body || {}) as Record<string, unknown>);
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid category.' });
    }
  });

  app.put('/api/admin/categories/reorder', requireAdminSession, (req, res) => {
    try {
      const state = reorderAllCategories(req.body?.orderedIds);
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not reorder.' });
    }
  });

  app.delete('/api/admin/categories/:id', requireAdminSession, (req, res) => {
    try {
      const state = deleteCategory(String(req.params.id || ''));
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid category ID.' });
    }
  });

  app.post('/api/admin/items', requireAdminSession, (req, res) => {
    try {
      const state = upsertMenuItem((req.body || {}) as Record<string, unknown>);
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid menu item.' });
    }
  });

  app.delete('/api/admin/items/:id', requireAdminSession, (req, res) => {
    try {
      const state = deleteMenuItem(String(req.params.id || ''));
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid item ID.' });
    }
  });

  app.post('/api/admin/offers', requireAdminSession, (req, res) => {
    try {
      const state = upsertOffer((req.body || {}) as Record<string, unknown>);
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid offer.' });
    }
  });

  app.delete('/api/admin/offers/:id', requireAdminSession, (req, res) => {
    try {
      const state = deleteOffer(String(req.params.id || ''));
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid offer ID.' });
    }
  });

  app.post('/api/admin/tracks', requireAdminSession, (req, res) => {
    try {
      const state = upsertTrack((req.body || {}) as Record<string, unknown>);
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid music track.' });
    }
  });

  app.delete('/api/admin/tracks/:id', requireAdminSession, (req, res) => {
    try {
      const state = deleteTrack(String(req.params.id || ''));
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid track ID.' });
    }
  });

  app.post('/api/admin/sync-official', requireAdminSession, (_req, res) => {
    const state = resetMenuStateToOfficial();
    res.json(state);
  });

  app.post(
    '/api/admin/upload',
    requireAdminSession,
    express.raw({ type: ['image/*', 'audio/*'], limit: '15mb' }),
    (req, res) => {
      try {
        const contentType = String(req.headers['content-type'] || '');
        const body = req.body as Buffer;
        const url = saveUploadedMedia(contentType, body);
        res.status(201).json({ url });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
      }
    }
  );

  // Reject any unknown /api/admin/* route safely
  app.all('/api/admin/*', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  // ---- Vite Middleware in Development / Static Build in Production ----
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('App build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chai Sutta Bar server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
