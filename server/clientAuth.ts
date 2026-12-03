import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getSessionKey, timingSafeEqualStr } from './adminAuth.ts';
import { readBtpStore } from './btpStorage.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CLIENT_AUTH_FILE = path.resolve(DATA_DIR, 'clientAuth.json');

interface ClientCredentialRecord {
  salt: string;
  hash: string;
  updatedAt: string;
}

type ClientAuthMap = Record<string, ClientCredentialRecord>;

const clientFailedAttempts = new Map<string, { count: number; resetAt: number }>();

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readAuthMap(): ClientAuthMap {
  ensureDir();
  try {
    if (!fs.existsSync(CLIENT_AUTH_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(CLIENT_AUTH_FILE, 'utf-8')) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as ClientAuthMap;
    }
  } catch {
    // Fallback
  }
  return {};
}

function writeAuthMap(map: ClientAuthMap): void {
  ensureDir();
  const tmpFile = path.resolve(DATA_DIR, `clientAuth.${Date.now()}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Chemin invalide.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(map, null, 2), 'utf-8');
  fs.renameSync(tmpFile, CLIENT_AUTH_FILE);
}

function hashPasscode(passcode: string, saltHex: string): string {
  return crypto.scryptSync(passcode, saltHex, 64).toString('hex');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function listClientAccessStatus(): Record<string, { configured: boolean; updatedAt?: string }> {
  const map = readAuthMap();
  const status: Record<string, { configured: boolean; updatedAt?: string }> = {};
  for (const [clientId, rec] of Object.entries(map)) {
    if (rec && typeof rec.hash === 'string') {
      status[clientId] = { configured: true, updatedAt: rec.updatedAt };
    }
  }
  return status;
}

export function setClientAccessPasscode(clientId: string, passcode: string): void {
  if (!/^[a-zA-Z0-9_-]{3,64}$/.test(clientId)) {
    throw new Error('Identifiant client invalide.');
  }
  const clean = passcode.trim();
  if (clean.length < 6 || clean.length > 64) {
    throw new Error('Le code d’accès client doit contenir entre 6 et 64 caractères.');
  }
  const store = readBtpStore();
  const clientExists = store.clients.some((c) => !c.deleted && c.id === clientId);
  if (!clientExists) {
    throw new Error('Client introuvable sur le serveur. Synchronisez d’abord la fiche client.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPasscode(clean, salt);
  const map = readAuthMap();
  map[clientId] = {
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
  writeAuthMap(map);
}

export function revokeClientAccess(clientId: string): void {
  const map = readAuthMap();
  if (clientId in map) {
    delete map[clientId];
    writeAuthMap(map);
  }
}

export function issueClientToken(clientId: string, clientName: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'client',
      clientId,
      clientName,
      iat: Date.now(),
      exp: Date.now() + 12 * 60 * 60 * 1000, // 12h
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionKey()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyClientToken(authHeader?: string): { clientId: string; clientName: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = crypto.createHmac('sha256', getSessionKey()).update(payload).digest('base64url');
  if (!timingSafeEqualStr(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      clientId?: string;
      clientName?: string;
      exp?: number;
    };
    if (
      decoded.role === 'client' &&
      typeof decoded.clientId === 'string' &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    ) {
      return { clientId: decoded.clientId, clientName: decoded.clientName || 'Client' };
    }
    return null;
  } catch {
    return null;
  }
}

function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-().]/g, '').toLowerCase();
}

export function verifyClientLogin(
  identifier: string,
  passcode: string,
  clientIp: string
): { token: string; clientId: string; clientName: string } {
  const now = Date.now();
  const rateKey = `${clientIp}:client`;
  const entry = clientFailedAttempts.get(rateKey);
  if (entry && entry.resetAt > now && entry.count >= 5) {
    throw new Error('Trop de tentatives. Réessayez dans 5 minutes.');
  }

  const cleanId = identifier.trim().toLowerCase();
  const cleanPhone = normalizePhone(identifier);
  const cleanPass = passcode.trim();

  if (!cleanId || !cleanPass) {
    throw new Error('Identifiant (email, téléphone ou code client) et code d’accès requis.');
  }

  const store = readBtpStore();
  const authMap = readAuthMap();

  const matches = store.clients.filter((c) => {
    if (c.deleted) return false;
    const byCode = c.clientCode && c.clientCode.trim().toLowerCase() === cleanId;
    const byEmail = c.email && c.email.trim().toLowerCase() === cleanId;
    const byPhone = c.phone && cleanPhone.length >= 6 && normalizePhone(c.phone) === cleanPhone;
    return Boolean(byCode || byEmail || byPhone);
  });

  let authenticatedClient: { id: string; name: string } | null = null;
  for (const candidate of matches) {
    const cred = authMap[candidate.id];
    if (!cred) continue;
    const candidateHash = hashPasscode(cleanPass, cred.salt);
    if (timingSafeEqualHex(candidateHash, cred.hash)) {
      authenticatedClient = { id: candidate.id, name: candidate.name };
      break;
    }
  }

  if (!authenticatedClient) {
    const prev = entry && entry.resetAt > now ? entry : { count: 0, resetAt: now + 5 * 60 * 1000 };
    clientFailedAttempts.set(rateKey, { count: prev.count + 1, resetAt: prev.resetAt });
    throw new Error('Identifiant ou code d’accès client incorrect.');
  }

  clientFailedAttempts.delete(rateKey);
  return {
    token: issueClientToken(authenticatedClient.id, authenticatedClient.name),
    clientId: authenticatedClient.id,
    clientName: authenticatedClient.name,
  };
}
