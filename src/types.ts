export type AssistantMode =
  | 'general'
  | 'deep_research'
  | 'code'
  | 'math'
  | 'translate'
  | 'document';

export type PrimarySpace = 'ai' | 'btp';

export interface GroundingSource {
  title: string;
  url: string;
}

export interface AttachmentMeta {
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf' | 'docx' | 'text';
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  model?: string;
  mode?: string;
  detectedLang?: string;
  sources?: GroundingSource[];
  searchQueries?: string[];
  attachments?: AttachmentMeta[];
  error?: boolean;
}

export interface VoicePreferences {
  preferredLang: string;
  customLangName: string;
  voiceName: 'Kore' | 'Zephyr' | 'Puck' | 'Charon';
  speechRate: number;
  voiceEnabled: boolean;
  autoSpeakReplies: boolean;
  showSubtitles: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  mode: AssistantMode;
  modelPresetId: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  mode: string;
  modelPresetId: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  preview: string;
}

export interface ModelPreset {
  id: string;
  model: string;
  thinkingLevel?: string;
  labelFr: string;
  labelWo: string;
  descriptionFr: string;
  descriptionWo: string;
}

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

export interface ClientPortalPayload {
  client: BtpClient;
  projects: BtpProject[];
  documents: BtpDocument[];
  contracts: BtpContract[];
  payments: BtpPayment[];
}

export interface AppConfig {
  version: string;
  appName: string;
  companyName: string;
  signature: string;
  companyPhone: string;
  companyEmail: string;
  companyAddress: string;
  companyWebsite: string;
  companyRccm: string;
  companyNinea: string;
  companyServices: string[];
  defaultTvaPercent: number;
  currency: string;
  accentTheme: 'blue-orange' | 'navy-amber' | 'slate-orange';
  defaultModelPresetId: string;
  welcomeHeadlineFr: string;
  welcomeHeadlineWo: string;
  customSystemAddendum: string;
  features: {
    webSearch: boolean;
    translator: boolean;
    voice: boolean;
    btpCalculators: boolean;
    btpBilling: boolean;
    btpClientsProjects: boolean;
  };
  updatedAt: string;
  changelog: Array<{ version: string; date: string; summary: string }>;
}
