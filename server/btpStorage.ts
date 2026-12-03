import fs from 'fs';
import path from 'path';

export interface BtpClient {
  id: string;
  clientCode?: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  ninea: string;
  gpsLat?: number;
  gpsLng?: number;
  gpsAddress?: string;
  gpsConsentGranted?: boolean;
  notes: string;
  updatedAt: string;
  deleted?: boolean;
}

export interface BtpProject {
  id: string;
  name: string;
  clientId: string;
  clientName: string;
  location: string;
  gpsLat?: number;
  gpsLng?: number;
  gpsAddress?: string;
  gpsConsentGranted?: boolean;
  status: 'planifie' | 'en_cours' | 'en_pause' | 'termine';
  progress: number;
  budgetEstimate: number;
  startDate: string;
  notes: string;
  updatedAt: string;
  deleted?: boolean;
}

export interface BtpLineItem {
  id: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
}

export interface BtpDocument {
  id: string;
  docType: 'devis' | 'facture';
  number: string;
  title: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  projectId: string;
  projectName: string;
  issueDate: string;
  dueDate: string;
  status: 'brouillon' | 'envoye' | 'accepte' | 'paye' | 'partiel' | 'annule';
  tvaPercent: number;
  discountPercent: number;
  paidAmount: number;
  notes: string;
  items: BtpLineItem[];
  updatedAt: string;
  deleted?: boolean;
}

export interface BtpContract {
  id: string;
  number: string;
  title: string;
  clientId: string;
  clientName: string;
  projectId: string;
  projectName: string;
  amount: number;
  startDate: string;
  endDate: string;
  status: 'brouillon' | 'signe' | 'en_cours' | 'termine' | 'resilie';
  signedBy: string;
  terms: string;
  updatedAt: string;
  deleted?: boolean;
}

export interface BtpPayment {
  id: string;
  reference: string;
  clientId: string;
  clientName: string;
  documentId: string;
  documentNumber: string;
  projectId: string;
  projectName: string;
  amount: number;
  paymentDate: string;
  method: 'especes' | 'wave' | 'orange_money' | 'virement' | 'cheque';
  notes: string;
  updatedAt: string;
  deleted?: boolean;
}

export interface BtpCalculation {
  id: string;
  category: 'beton' | 'maconnerie' | 'carrelage_peinture';
  title: string;
  summary: string;
  inputs: Record<string, string | number>;
  results: Array<{ label: string; value: string }>;
  suggestedItems: Array<{ description: string; unit: string; quantity: number; unitPrice: number }>;
  updatedAt: string;
  deleted?: boolean;
}

export interface BtpStorePayload {
  clients: BtpClient[];
  projects: BtpProject[];
  documents: BtpDocument[];
  contracts: BtpContract[];
  payments: BtpPayment[];
  calculations: BtpCalculation[];
  lastSyncedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const BTP_FILE = path.resolve(DATA_DIR, 'btp.json');

function ensureBtpFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(BTP_FILE)) {
    const initial: BtpStorePayload = {
      clients: [],
      projects: [],
      documents: [],
      contracts: [],
      payments: [],
      calculations: [],
      lastSyncedAt: new Date().toISOString(),
    };
    fs.writeFileSync(BTP_FILE, JSON.stringify(initial, null, 2), 'utf-8');
  }
}

export function readBtpStore(): BtpStorePayload {
  ensureBtpFile();
  try {
    const parsed = JSON.parse(fs.readFileSync(BTP_FILE, 'utf-8')) as Partial<BtpStorePayload>;
    return {
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      contracts: Array.isArray(parsed.contracts) ? parsed.contracts : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      calculations: Array.isArray(parsed.calculations) ? parsed.calculations : [],
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : new Date().toISOString(),
    };
  } catch {
    return {
      clients: [],
      projects: [],
      documents: [],
      contracts: [],
      payments: [],
      calculations: [],
      lastSyncedAt: new Date().toISOString(),
    };
  }
}

function writeBtpStore(data: BtpStorePayload): void {
  ensureBtpFile();
  const tmpFile = path.resolve(DATA_DIR, `btp.${Date.now()}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Chemin invalide.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, BTP_FILE);
}

function isSafeId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(id);
}

function validLat(v: unknown): number | undefined {
  const n = Number(v);
  return typeof v === 'number' && Number.isFinite(n) && n >= -90 && n <= 90 ? n : undefined;
}

function validLng(v: unknown): number | undefined {
  const n = Number(v);
  return typeof v === 'number' && Number.isFinite(n) && n >= -180 && n <= 180 ? n : undefined;
}

function mergeByUpdatedAt<T extends { id: string; updatedAt: string }>(
  serverList: T[],
  incomingList: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of serverList) {
    if (isSafeId(item.id)) map.set(item.id, item);
  }
  for (const inc of incomingList) {
    if (!isSafeId(inc.id)) continue;
    const existing = map.get(inc.id);
    if (!existing) {
      map.set(inc.id, inc);
    } else {
      const tInc = Date.parse(inc.updatedAt || '') || 0;
      const tEx = Date.parse(existing.updatedAt || '') || 0;
      if (tInc >= tEx) {
        map.set(inc.id, inc);
      }
    }
  }
  return Array.from(map.values()).slice(0, 500);
}

function sanitizeClients(list: unknown): BtpClient[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((x): x is BtpClient => Boolean(x && typeof x === 'object' && isSafeId((x as BtpClient).id)))
    .map((c) => {
      const consent = Boolean(c.gpsConsentGranted);
      return {
        id: c.id,
        clientCode: typeof c.clientCode === 'string' ? c.clientCode.slice(0, 40) : undefined,
        name: String(c.name || '').slice(0, 140),
        phone: String(c.phone || '').slice(0, 40),
        email: String(c.email || '').slice(0, 120),
        address: String(c.address || '').slice(0, 200),
        ninea: String(c.ninea || '').slice(0, 80),
        gpsLat: consent ? validLat(c.gpsLat) : undefined,
        gpsLng: consent ? validLng(c.gpsLng) : undefined,
        gpsAddress: consent && typeof c.gpsAddress === 'string' ? c.gpsAddress.slice(0, 220) : undefined,
        gpsConsentGranted: consent,
        notes: String(c.notes || '').slice(0, 1000),
        updatedAt: String(c.updatedAt || new Date().toISOString()),
        deleted: Boolean(c.deleted),
      };
    });
}

function sanitizeProjects(list: unknown): BtpProject[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((x): x is BtpProject => Boolean(x && typeof x === 'object' && isSafeId((x as BtpProject).id)))
    .map((p) => {
      const consent = Boolean(p.gpsConsentGranted);
      return {
        id: p.id,
        name: String(p.name || '').slice(0, 160),
        clientId: String(p.clientId || '').slice(0, 64),
        clientName: String(p.clientName || '').slice(0, 140),
        location: String(p.location || '').slice(0, 180),
        gpsLat: consent ? validLat(p.gpsLat) : undefined,
        gpsLng: consent ? validLng(p.gpsLng) : undefined,
        gpsAddress: consent && typeof p.gpsAddress === 'string' ? p.gpsAddress.slice(0, 220) : undefined,
        gpsConsentGranted: consent,
        status:
          p.status === 'planifie' || p.status === 'en_cours' || p.status === 'en_pause' || p.status === 'termine'
            ? p.status
            : 'en_cours',
        progress: Math.max(0, Math.min(100, Number(p.progress) || 0)),
        budgetEstimate: Math.max(0, Number(p.budgetEstimate) || 0),
        startDate: String(p.startDate || '').slice(0, 30),
        notes: String(p.notes || '').slice(0, 2000),
        updatedAt: String(p.updatedAt || new Date().toISOString()),
        deleted: Boolean(p.deleted),
      };
    });
}

function sanitizeDocuments(list: unknown): BtpDocument[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((x): x is BtpDocument => Boolean(x && typeof x === 'object' && isSafeId((x as BtpDocument).id)))
    .map((d) => ({
      id: d.id,
      docType: d.docType === 'facture' ? 'facture' : 'devis',
      number: String(d.number || '').slice(0, 50),
      title: String(d.title || '').slice(0, 180),
      clientId: String(d.clientId || '').slice(0, 64),
      clientName: String(d.clientName || '').slice(0, 140),
      clientPhone: String(d.clientPhone || '').slice(0, 40),
      projectId: String(d.projectId || '').slice(0, 64),
      projectName: String(d.projectName || '').slice(0, 160),
      issueDate: String(d.issueDate || '').slice(0, 30),
      dueDate: String(d.dueDate || '').slice(0, 30),
      status:
        d.status === 'brouillon' ||
        d.status === 'envoye' ||
        d.status === 'accepte' ||
        d.status === 'paye' ||
        d.status === 'partiel' ||
        d.status === 'annule'
          ? d.status
          : 'brouillon',
      tvaPercent: Math.max(0, Math.min(50, Number(d.tvaPercent) || 0)),
      discountPercent: Math.max(0, Math.min(100, Number(d.discountPercent) || 0)),
      paidAmount: Math.max(0, Number(d.paidAmount) || 0),
      notes: String(d.notes || '').slice(0, 2000),
      items: Array.isArray(d.items)
        ? d.items.slice(0, 100).map((it) => ({
            id: isSafeId(it?.id) ? it.id : `li_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            description: String(it?.description || '').slice(0, 220),
            unit: String(it?.unit || 'u').slice(0, 24),
            quantity: Math.max(0, Number(it?.quantity) || 0),
            unitPrice: Math.max(0, Number(it?.unitPrice) || 0),
          }))
        : [],
      updatedAt: String(d.updatedAt || new Date().toISOString()),
      deleted: Boolean(d.deleted),
    }));
}

function sanitizeContracts(list: unknown): BtpContract[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((x): x is BtpContract => Boolean(x && typeof x === 'object' && isSafeId((x as BtpContract).id)))
    .map((ct) => ({
      id: ct.id,
      number: String(ct.number || '').slice(0, 50),
      title: String(ct.title || '').slice(0, 180),
      clientId: String(ct.clientId || '').slice(0, 64),
      clientName: String(ct.clientName || '').slice(0, 140),
      projectId: String(ct.projectId || '').slice(0, 64),
      projectName: String(ct.projectName || '').slice(0, 160),
      amount: Math.max(0, Number(ct.amount) || 0),
      startDate: String(ct.startDate || '').slice(0, 30),
      endDate: String(ct.endDate || '').slice(0, 30),
      status:
        ct.status === 'brouillon' ||
        ct.status === 'signe' ||
        ct.status === 'en_cours' ||
        ct.status === 'termine' ||
        ct.status === 'resilie'
          ? ct.status
          : 'brouillon',
      signedBy: String(ct.signedBy || '').slice(0, 120),
      terms: String(ct.terms || '').slice(0, 3000),
      updatedAt: String(ct.updatedAt || new Date().toISOString()),
      deleted: Boolean(ct.deleted),
    }));
}

function sanitizePayments(list: unknown): BtpPayment[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((x): x is BtpPayment => Boolean(x && typeof x === 'object' && isSafeId((x as BtpPayment).id)))
    .map((pm) => ({
      id: pm.id,
      reference: String(pm.reference || '').slice(0, 60),
      clientId: String(pm.clientId || '').slice(0, 64),
      clientName: String(pm.clientName || '').slice(0, 140),
      documentId: String(pm.documentId || '').slice(0, 64),
      documentNumber: String(pm.documentNumber || '').slice(0, 50),
      projectId: String(pm.projectId || '').slice(0, 64),
      projectName: String(pm.projectName || '').slice(0, 160),
      amount: Math.max(0, Number(pm.amount) || 0),
      paymentDate: String(pm.paymentDate || '').slice(0, 30),
      method:
        pm.method === 'especes' ||
        pm.method === 'wave' ||
        pm.method === 'orange_money' ||
        pm.method === 'virement' ||
        pm.method === 'cheque'
          ? pm.method
          : 'especes',
      notes: String(pm.notes || '').slice(0, 1000),
      updatedAt: String(pm.updatedAt || new Date().toISOString()),
      deleted: Boolean(pm.deleted),
    }));
}

function sanitizeCalculations(list: unknown): BtpCalculation[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((x): x is BtpCalculation => Boolean(x && typeof x === 'object' && isSafeId((x as BtpCalculation).id)))
    .map((c) => ({
      id: c.id,
      category:
        c.category === 'maconnerie' || c.category === 'carrelage_peinture' ? c.category : 'beton',
      title: String(c.title || '').slice(0, 160),
      summary: String(c.summary || '').slice(0, 300),
      inputs: c.inputs && typeof c.inputs === 'object' ? c.inputs : {},
      results: Array.isArray(c.results)
        ? c.results.slice(0, 20).map((r) => ({
            label: String(r?.label || '').slice(0, 80),
            value: String(r?.value || '').slice(0, 80),
          }))
        : [],
      suggestedItems: Array.isArray(c.suggestedItems)
        ? c.suggestedItems.slice(0, 20).map((s) => ({
            description: String(s?.description || '').slice(0, 160),
            unit: String(s?.unit || 'u').slice(0, 24),
            quantity: Math.max(0, Number(s?.quantity) || 0),
            unitPrice: Math.max(0, Number(s?.unitPrice) || 0),
          }))
        : [],
      updatedAt: String(c.updatedAt || new Date().toISOString()),
      deleted: Boolean(c.deleted),
    }));
}

export function syncBtpStore(incoming: Partial<BtpStorePayload>): BtpStorePayload {
  const current = readBtpStore();
  const merged: BtpStorePayload = {
    clients: mergeByUpdatedAt(current.clients, sanitizeClients(incoming.clients)),
    projects: mergeByUpdatedAt(current.projects, sanitizeProjects(incoming.projects)),
    documents: mergeByUpdatedAt(current.documents, sanitizeDocuments(incoming.documents)),
    contracts: mergeByUpdatedAt(current.contracts, sanitizeContracts(incoming.contracts)),
    payments: mergeByUpdatedAt(current.payments, sanitizePayments(incoming.payments)),
    calculations: mergeByUpdatedAt(current.calculations, sanitizeCalculations(incoming.calculations)),
    lastSyncedAt: new Date().toISOString(),
  };
  writeBtpStore(merged);
  return merged;
}

export function restoreBtpStore(incoming: Partial<BtpStorePayload>): BtpStorePayload {
  const next: BtpStorePayload = {
    clients: sanitizeClients(incoming.clients),
    projects: sanitizeProjects(incoming.projects),
    documents: sanitizeDocuments(incoming.documents),
    contracts: sanitizeContracts(incoming.contracts),
    payments: sanitizePayments(incoming.payments),
    calculations: sanitizeCalculations(incoming.calculations),
    lastSyncedAt: new Date().toISOString(),
  };
  writeBtpStore(next);
  return next;
}

export function getClientScopedRecords(clientId: string): {
  client: BtpClient | null;
  projects: BtpProject[];
  documents: BtpDocument[];
  contracts: BtpContract[];
  payments: BtpPayment[];
} {
  const store = readBtpStore();
  const client = store.clients.find((c) => !c.deleted && c.id === clientId) || null;
  if (!client) {
    return { client: null, projects: [], documents: [], contracts: [], payments: [] };
  }
  return {
    client,
    projects: store.projects.filter((p) => !p.deleted && p.clientId === clientId),
    documents: store.documents.filter((d) => !d.deleted && d.clientId === clientId),
    contracts: store.contracts.filter((c) => !c.deleted && c.clientId === clientId),
    payments: store.payments.filter((pm) => !pm.deleted && pm.clientId === clientId),
  };
}

export function updateClientGpsLocation(
  clientId: string,
  payload: { gpsConsentGranted: boolean; gpsLat?: number; gpsLng?: number; gpsAddress?: string }
): BtpClient | null {
  const store = readBtpStore();
  const idx = store.clients.findIndex((c) => !c.deleted && c.id === clientId);
  if (idx === -1) return null;
  const current = store.clients[idx];
  const consent = Boolean(payload.gpsConsentGranted);
  const updated: BtpClient = {
    ...current,
    gpsConsentGranted: consent,
    gpsLat: consent ? validLat(payload.gpsLat) : undefined,
    gpsLng: consent ? validLng(payload.gpsLng) : undefined,
    gpsAddress: consent && typeof payload.gpsAddress === 'string' ? payload.gpsAddress.slice(0, 220) : undefined,
    updatedAt: new Date().toISOString(),
  };
  store.clients[idx] = updated;
  writeBtpStore(store);
  return updated;
}
