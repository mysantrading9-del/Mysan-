import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ADMIN_FILE = path.resolve(DATA_DIR, 'admin.json');

// Ephemeral in-memory HMAC signing secret if SESSION_SECRET is not provided
const SESSION_KEY = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

export function getSessionKey(): Buffer {
  return SESSION_KEY;
}

interface StoredAdmin {
  salt: string;
  hash: string;
  claimedAt: string;
}

const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readStoredAdmin(): StoredAdmin | null {
  try {
    if (!fs.existsSync(ADMIN_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoredAdmin>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return parsed as StoredAdmin;
    }
  } catch {
    return null;
  }
  return null;
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function getAdminAuthStatus(): {
  configuredViaEnv: boolean;
  claimed: boolean;
  requiresSetup: boolean;
} {
  const envPass = (process.env.MYSAN_ADMIN_PASSCODE || '').trim();
  const configuredViaEnv = envPass.length > 0;
  const claimed = Boolean(readStoredAdmin());
  return {
    configuredViaEnv,
    claimed,
    requiresSetup: !configuredViaEnv && !claimed,
  };
}

export function claimAdminPasscode(passcode: string): string {
  const status = getAdminAuthStatus();
  if (!status.requiresSetup) {
    throw new Error('Le compte administrateur est déjà configuré.');
  }
  const clean = passcode.trim();
  if (clean.length < 8 || clean.length > 128) {
    throw new Error('Le mot de passe administrateur doit contenir entre 8 et 128 caractères.');
  }
  ensureDir();
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(clean, salt);
  const tmpFile = path.resolve(DATA_DIR, `admin.${Date.now()}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Chemin invalide.');
  }
  fs.writeFileSync(
    tmpFile,
    JSON.stringify({ salt, hash, claimedAt: new Date().toISOString() }, null, 2),
    'utf-8'
  );
  fs.renameSync(tmpFile, ADMIN_FILE);
  return issueAdminToken();
}

export function verifyAdminPasscode(passcode: string, clientIp: string): string {
  const now = Date.now();
  const entry = failedAttempts.get(clientIp);
  if (entry && entry.resetAt > now && entry.count >= 5) {
    throw new Error('Trop de tentatives. Réessayez dans 5 minutes.');
  }

  const clean = passcode.trim();
  const envPass = (process.env.MYSAN_ADMIN_PASSCODE || '').trim();
  let ok = false;

  if (envPass.length > 0) {
    ok = timingSafeEqualStr(clean, envPass);
  } else {
    const stored = readStoredAdmin();
    if (!stored) {
      throw new Error('Administrateur non encore initialisé.');
    }
    const candidateHash = hashPassword(clean, stored.salt);
    ok = timingSafeEqualHex(candidateHash, stored.hash);
  }

  if (!ok) {
    const prev = entry && entry.resetAt > now ? entry : { count: 0, resetAt: now + 5 * 60 * 1000 };
    failedAttempts.set(clientIp, { count: prev.count + 1, resetAt: prev.resetAt });
    throw new Error('Mot de passe administrateur incorrect.');
  }

  failedAttempts.delete(clientIp);
  return issueAdminToken();
}

export function issueAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      iat: Date.now(),
      exp: Date.now() + 12 * 60 * 60 * 1000, // 12h
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_KEY).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAdminToken(authHeader?: string): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = crypto.createHmac('sha256', SESSION_KEY).update(payload).digest('base64url');

  if (!timingSafeEqualStr(sig, expectedSig)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}
