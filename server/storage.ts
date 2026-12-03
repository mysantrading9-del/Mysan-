import fs from 'fs';
import path from 'path';

export interface GroundingSource {
  title: string;
  url: string;
}

export interface AttachmentMeta {
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf' | 'docx' | 'text';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  model?: string;
  mode?: string;
  sources?: GroundingSource[];
  searchQueries?: string[];
  attachments?: AttachmentMeta[];
  error?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  mode: string;
  modelPresetId: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'conversations.json');

function ensureDb(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ conversations: [] }, null, 2), 'utf-8');
  }
}

function readDb(): { conversations: Conversation[] } {
  ensureDb();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.conversations)) {
      return { conversations: parsed.conversations };
    }
  } catch {
    // Fallback to empty store if file was corrupted
  }
  return { conversations: [] };
}

function writeDb(data: { conversations: Conversation[] }): void {
  ensureDb();
  const tmpPath = path.resolve(DATA_DIR, `conversations.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_FILE);
}

export function isValidConversationId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,64}$/.test(id);
}

export function listConversations(): Array<{
  id: string;
  title: string;
  mode: string;
  modelPresetId: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  preview: string;
}> {
  const db = readDb();
  return db.conversations
    .slice()
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map((c) => {
      const lastMsg = c.messages[c.messages.length - 1];
      return {
        id: c.id,
        title: c.title,
        mode: c.mode,
        modelPresetId: c.modelPresetId,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        messageCount: c.messages.length,
        preview: lastMsg ? lastMsg.content.slice(0, 100) : '',
      };
    });
}

export function getConversation(id: string): Conversation | null {
  if (!isValidConversationId(id)) return null;
  const db = readDb();
  return db.conversations.find((c) => c.id === id) || null;
}

export function saveConversation(conv: Conversation): Conversation {
  if (!isValidConversationId(conv.id)) {
    throw new Error('Identifiant de conversation invalide.');
  }
  const db = readDb();
  const idx = db.conversations.findIndex((c) => c.id === conv.id);
  const sanitized: Conversation = {
    id: conv.id,
    title: String(conv.title || 'Nouvelle discussion').slice(0, 140),
    mode: String(conv.mode || 'general').slice(0, 40),
    modelPresetId: String(conv.modelPresetId || 'mysan-balanced').slice(0, 40),
    createdAt: conv.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: Array.isArray(conv.messages) ? conv.messages.slice(-100) : [],
  };
  if (idx >= 0) {
    db.conversations[idx] = sanitized;
  } else {
    db.conversations.unshift(sanitized);
  }
  // Keep latest 100 conversations
  db.conversations = db.conversations.slice(0, 100);
  writeDb(db);
  return sanitized;
}

export function deleteConversation(id: string): boolean {
  if (!isValidConversationId(id)) return false;
  const db = readDb();
  const before = db.conversations.length;
  db.conversations = db.conversations.filter((c) => c.id !== id);
  if (db.conversations.length !== before) {
    writeDb(db);
    return true;
  }
  return false;
}
