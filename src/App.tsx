import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Headphones,
  Image as ImageIcon,
  Languages,
  Loader2,
  Menu,
  Mic,
  Paperclip,
  RotateCcw,
  Send,
  Settings,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Square,
  Subtitles,
  UserCheck,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { AccessibleVoiceOverlay } from './components/AccessibleVoiceOverlay';
import { AdminModal } from './components/AdminModal';
import { AndroidModal } from './components/AndroidModal';
import { MysanMascotAvatar, MysanMonogramSvg, MysanOfficialLogo } from './components/BrandLogo';
import { BtpWorkspace } from './components/BtpWorkspace';
import { ClientPortalModal, type ClientAuthSession } from './components/ClientPortalModal';
import { MarkdownMessage } from './components/MarkdownMessage';
import { Sidebar } from './components/Sidebar';
import { TranslatorModal } from './components/TranslatorModal';
import { VoiceSettingsModal } from './components/VoiceSettingsModal';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import { TRANSLATIONS, type UiLang } from './i18n';
import { SUPPORTED_LANGUAGES } from './languages';
import {
  hasPendingSync,
  loadLocalBtpStore,
  saveLocalBtpStore,
  syncBtpWithServer,
} from './services/btpLocalStore';
import {
  type BrowserSpeechRecHandle,
  speakOfflineIfSupported,
  startOfflineSpeechRecognition,
  stopOfflineSpeech,
} from './services/offlineSpeech';
import type {
  AppConfig,
  AssistantMode,
  AttachmentMeta,
  BtpStorePayload,
  ChatMessage,
  Conversation,
  ConversationSummary,
  GroundingSource,
  ModelPreset,
  PrimarySpace,
  VoicePreferences,
} from './types';

interface PendingFile {
  id: string;
  file: File;
  kind: 'image' | 'pdf' | 'docx' | 'text';
  previewUrl?: string;
}

const DEFAULT_PRESETS: ModelPreset[] = [
  {
    id: 'mysan-balanced',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'HIGH',
    labelFr: 'MYSAN Pro (Gemini 4 Hydrogen)',
    labelWo: 'MYSAN Pro (Xel mu gëna xóot)',
    descriptionFr: 'Précis et polyvalent',
    descriptionWo: 'Baax na ci lépp',
  },
  {
    id: 'mysan-deep',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'XHIGH',
    labelFr: 'MYSAN Analyse Approfondie',
    labelWo: 'MYSAN Gëstu bu Xóot',
    descriptionFr: 'Raisonnement maximal',
    descriptionWo: 'Xalaat bu xóot',
  },
  {
    id: 'mysan-fast',
    model: 'gemini-3.1-flash-lite',
    labelFr: 'MYSAN Éclair (Flash Lite)',
    labelWo: 'MYSAN Gaaw (Flash Lite)',
    descriptionFr: 'Réponses ultra-rapides',
    descriptionWo: 'Tontu yu gaaw',
  },
];

const DEFAULT_CONFIG: AppConfig = {
  version: '2.2.0',
  appName: 'ENTREPRISE MYSAN BÂTIMENT',
  companyName: 'ENTREPRISE MYSAN BÂTIMENT',
  signature: 'DG Cheikhouna Tall',
  companyPhone: '',
  companyEmail: 'entreprisemysanbatiment@gmail.com',
  companyAddress: 'Touba Alieu, Diourbel, Sénégal',
  companyWebsite: 'www.mysanbatiment.com',
  companyRccm: 'SN-DBL-2023-A-4104',
  companyNinea: '010615930',
  companyServices: [
    'Construction de bâtiments résidentiels, villas et immeubles (gros œuvre & second œuvre)',
    'Rénovation, extension, réhabilitation et maintenance de bâtiments',
    'Études techniques, métrés, devis quantitatifs/estimatifs et plans d’exécution',
    'Maçonnerie, béton armé, carrelage, peinture, plomberie et travaux de finition',
    'Gestion et suivi professionnel de chantiers BTP',
  ],
  defaultTvaPercent: 18,
  currency: 'FCFA',
  accentTheme: 'blue-orange',
  defaultModelPresetId: 'mysan-balanced',
  welcomeHeadlineFr: 'Bonjour, je suis MYSAN IA',
  welcomeHeadlineWo: 'Salaamaleekum, man maay MYSAN IA',
  customSystemAddendum: '',
  features: {
    webSearch: true,
    translator: true,
    voice: true,
    btpCalculators: true,
    btpBilling: true,
    btpClientsProjects: true,
  },
  updatedAt: '',
  changelog: [],
};

const LOCAL_CACHE_KEY = 'mysan_ai_conversations_v1';
const LOCAL_CONFIG_KEY = 'mysan_remote_config_v2';
const LOCAL_VOICE_PREFS_KEY = 'mysan_voice_prefs_v1';

const DEFAULT_VOICE_PREFS: VoicePreferences = {
  preferredLang: 'auto',
  customLangName: '',
  voiceName: 'Kore',
  speechRate: 1.0,
  voiceEnabled: true,
  autoSpeakReplies: false,
  showSubtitles: true,
};

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function detectFileKind(file: File): 'image' | 'pdf' | 'docx' | 'text' {
  const name = file.name.toLowerCase();
  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(name)) {
    return 'image';
  }
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  if (name.endsWith('.docx') || file.type.includes('wordprocessingml')) {
    return 'docx';
  }
  return 'text';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export default function App() {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [activeSpace, setActiveSpace] = useState<PrimarySpace>('ai');
  const [uiLang, setUiLang] = useState<UiLang>(() => {
    const saved = localStorage.getItem('mysan_ui_lang');
    return saved === 'wo' ? 'wo' : 'fr';
  });
  const t = TRANSLATIONS[uiLang];

  const [config, setConfig] = useState<AppConfig>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_CONFIG_KEY);
      if (cached) return { ...DEFAULT_CONFIG, ...JSON.parse(cached) };
    } catch {
      // Ignore
    }
    return DEFAULT_CONFIG;
  });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [translatorOpen, setTranslatorOpen] = useState(false);
  const [androidOpen, setAndroidOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [clientPortalOpen, setClientPortalOpen] = useState(false);
  const [voiceSettingsOpen, setVoiceSettingsOpen] = useState(false);
  const [voiceOverlayOpen, setVoiceOverlayOpen] = useState(false);

  // Tokens held strictly in React memory (never persisted in localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [clientSession, setClientSession] = useState<ClientAuthSession | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const [voicePrefs, setVoicePrefs] = useState<VoicePreferences>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_VOICE_PREFS_KEY);
      if (saved) return { ...DEFAULT_VOICE_PREFS, ...JSON.parse(saved) };
    } catch {
      // Ignore
    }
    return DEFAULT_VOICE_PREFS;
  });

  // Offline-first BTP state
  const [btpStore, setBtpStore] = useState<BtpStorePayload>(() => loadLocalBtpStore());
  const [pendingSync, setPendingSync] = useState<boolean>(() => hasPendingSync());
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [presets, setPresets] = useState<ModelPreset[]>(DEFAULT_PRESETS);
  const [modelPresetId, setModelPresetId] = useState('mysan-balanced');
  const [mode, setMode] = useState<AssistantMode>('general');
  const [webSearch, setWebSearch] = useState(true);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [input, setInput] = useState('');
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingStatus, setStreamingStatus] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [sharedMsgId, setSharedMsgId] = useState<string | null>(null);

  // Voice Input (MediaRecorder -> /api/transcribe + offline fallback)
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [lastTranscript, setLastTranscript] = useState('');
  const [lastDetectedLang, setLastDetectedLang] = useState<string | undefined>(undefined);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const offlineRecRef = useRef<BrowserSpeechRecHandle | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);

  // Audio Output (TTS)
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [loadingTtsId, setLoadingTtsId] = useState<string | null>(null);
  const [wolofNotice, setWolofNotice] = useState<string | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    localStorage.setItem('mysan_ui_lang', uiLang);
    document.documentElement.lang = uiLang === 'wo' ? 'wo' : 'fr';
  }, [uiLang]);

  const updateVoicePrefs = (next: VoicePreferences) => {
    setVoicePrefs(next);
    try {
      localStorage.setItem(LOCAL_VOICE_PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
    if (activeAudioRef.current) {
      activeAudioRef.current.playbackRate = next.speechRate;
    }
  };

  const handleSyncBtp = useCallback(
    async (storeOverride?: BtpStorePayload) => {
      if (!navigator.onLine || isSyncing || !adminToken) return;
      setIsSyncing(true);
      setSyncError(null);
      try {
        const merged = await syncBtpWithServer(storeOverride || btpStore, adminToken);
        setBtpStore(merged);
        setPendingSync(false);
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Erreur de synchronisation.');
      } finally {
        setIsSyncing(false);
      }
    },
    [btpStore, isSyncing, adminToken]
  );

  const handleUpdateBtpStore = (next: BtpStorePayload) => {
    setBtpStore(next);
    saveLocalBtpStore(next, true);
    setPendingSync(true);
  };

  // Auto-sync BTP data whenever online and Admin is unlocked
  useEffect(() => {
    if (isOnline && adminToken) {
      void handleSyncBtp();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, adminToken]);

  const loadConversations = useCallback(async () => {
    try {
      const res = await fetch('/api/conversations');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.conversations)) {
          setConversations(data.conversations);
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(data.conversations));
          return;
        }
      }
    } catch {
      // Fallback to localStorage cache when offline
    }
    try {
      const cached = localStorage.getItem(LOCAL_CACHE_KEY);
      if (cached) {
        setConversations(JSON.parse(cached));
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    void loadConversations();
    fetch('/api/models')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.presets && Array.isArray(data.presets)) {
          setPresets(data.presets);
        }
      })
      .catch(() => {});

    fetch('/api/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.config) {
          setConfig(data.config);
          localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify(data.config));
          if (data.config.defaultModelPresetId) {
            setModelPresetId(data.config.defaultModelPresetId);
          }
        }
      })
      .catch(() => {});
  }, [loadConversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const persistConversation = useCallback(
    async (
      convId: string,
      nextMessages: ChatMessage[],
      titleHint: string,
      nextMode: AssistantMode,
      nextPreset: string
    ) => {
      const existingSummary = conversations.find((c) => c.id === convId);
      const convPayload: Conversation = {
        id: convId,
        title: existingSummary?.title || titleHint.slice(0, 72) || 'Nouvelle discussion',
        mode: nextMode,
        modelPresetId: nextPreset,
        createdAt: existingSummary?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: nextMessages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            size: a.size,
            kind: a.kind,
          })),
        })),
      };

      try {
        localStorage.setItem(`mysan_conv_${convId}`, JSON.stringify(convPayload));
        await fetch('/api/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(convPayload),
        });
        await loadConversations();
      } catch {
        // Offline safe: cached locally
      }
    },
    [conversations, loadConversations]
  );

  const handleSelectConversation = async (id: string) => {
    setActiveConvId(id);
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.conversation) {
          setMessages(data.conversation.messages || []);
          setMode((data.conversation.mode as AssistantMode) || 'general');
          if (data.conversation.modelPresetId) {
            setModelPresetId(data.conversation.modelPresetId);
          }
          return;
        }
      }
    } catch {
      // Fallback to localStorage
    }
    try {
      const cached = localStorage.getItem(`mysan_conv_${id}`);
      if (cached) {
        const parsed = JSON.parse(cached) as Conversation;
        setMessages(parsed.messages || []);
      }
    } catch {
      // Ignore
    }
  };

  const handleNewChat = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
    }
    setActiveConvId(null);
    setMessages([]);
    setInput('');
    setPendingFiles([]);
    setVoiceError(null);
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await fetch(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });
      localStorage.removeItem(`mysan_conv_${id}`);
      if (activeConvId === id) {
        handleNewChat();
      }
      await loadConversations();
    } catch {
      // Ignore
    }
  };

  const addFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).slice(0, 5 - pendingFiles.length);
    const mapped: PendingFile[] = incoming.map((file) => {
      const kind = detectFileKind(file);
      return {
        id: createId('att'),
        file,
        kind,
        previewUrl: kind === 'image' ? URL.createObjectURL(file) : undefined,
      };
    });
    setPendingFiles((prev) => [...prev, ...mapped].slice(0, 5));
  };

  const removePendingFile = (id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedImages: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) pastedImages.push(f);
      }
    }
    if (pastedImages.length > 0) {
      addFiles(pastedImages);
    }
  };

  const sendMessage = async (
    overridePrompt?: string,
    overrideMode?: AssistantMode,
    overrideSearch?: boolean
  ) => {
    const textToSend = (overridePrompt ?? input).trim();
    const effectiveMode = overrideMode ?? mode;
    const effectiveSearch = (overrideSearch ?? webSearch) && config.features.webSearch;
    const filesToSend = overridePrompt ? [] : pendingFiles;

    if ((!textToSend && filesToSend.length === 0) || isStreaming) return;

    if (!isOnline) {
      const offlineMsg: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        content: t.offlineAiNotice,
        createdAt: new Date().toISOString(),
        error: true,
      };
      setMessages((prev) => [...prev, offlineMsg]);
      return;
    }

    const convId = activeConvId || createId('conv');
    if (!activeConvId) {
      setActiveConvId(convId);
    }

    const userAttachments: AttachmentMeta[] = filesToSend.map((pf) => ({
      name: pf.file.name,
      mimeType: pf.file.type || 'application/octet-stream',
      size: pf.file.size,
      kind: pf.kind,
      previewUrl: pf.previewUrl,
    }));

    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      content: textToSend || `[${userAttachments.map((a) => a.name).join(', ')}]`,
      createdAt: new Date().toISOString(),
      attachments: userAttachments.length > 0 ? userAttachments : undefined,
    };

    const assistantMsgId = createId('msg');
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
      mode: effectiveMode,
    };

    const historyBefore = messages
      .filter((m) => !m.error && m.content.trim().length > 0)
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content }));

    const nextMessagesWithUser = [...messages, userMsg, assistantPlaceholder];
    setMessages(nextMessagesWithUser);

    if (!overridePrompt) {
      setInput('');
      setPendingFiles([]);
    }
    setIsStreaming(true);
    setStreamingStatus(t.thinking);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let accumulatedText = '';
    let collectedSources: GroundingSource[] = [];
    let collectedQueries: string[] = [];
    let usedModel = '';
    let detectedReplyLang = '';
    let hadError = false;

    const effectivePreferredLang =
      voicePrefs.preferredLang === 'other' && voicePrefs.customLangName.trim()
        ? voicePrefs.customLangName.trim()
        : voicePrefs.preferredLang;

    try {
      const formData = new FormData();
      formData.append('prompt', textToSend);
      formData.append('uiLang', uiLang);
      formData.append('preferredLang', effectivePreferredLang);
      formData.append('mode', effectiveMode);
      formData.append('modelPresetId', modelPresetId);
      formData.append('webSearch', String(effectiveSearch));
      formData.append('deepResearch', String(effectiveMode === 'deep_research'));
      formData.append('history', JSON.stringify(historyBefore));
      for (const pf of filesToSend) {
        formData.append('files', pf.file);
      }

      const activeBearerToken = adminToken || clientSession?.token || null;
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: activeBearerToken ? { Authorization: `Bearer ${activeBearerToken}` } : undefined,
        body: formData,
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error(`Erreur serveur (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const rawEvent of events) {
          const lines = rawEvent.split('\n');
          let eventType = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventType = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLine += line.slice(5).trim();
            }
          }
          if (!dataLine) continue;

          try {
            const payload = JSON.parse(dataLine);
            if (eventType === 'delta' && typeof payload.text === 'string') {
              accumulatedText += payload.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantMsgId ? { ...m, content: accumulatedText } : m))
              );
            } else if (eventType === 'sources') {
              if (Array.isArray(payload.sources)) {
                collectedSources = payload.sources;
              }
              if (Array.isArray(payload.searchQueries)) {
                collectedQueries = payload.searchQueries;
              }
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, sources: collectedSources, searchQueries: collectedQueries }
                    : m
                )
              );
            } else if (eventType === 'done') {
              usedModel = payload.model || '';
              if (typeof payload.detectedLang === 'string' && payload.detectedLang) {
                detectedReplyLang = payload.detectedLang;
                setLastDetectedLang(payload.detectedLang);
              }
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, model: usedModel, detectedLang: detectedReplyLang || m.detectedLang }
                    : m
                )
              );
            } else if (eventType === 'error') {
              hadError = true;
              const errMsg = payload.message || 'Erreur lors de la génération.';
              accumulatedText = errMsg;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: errMsg, error: true } : m
                )
              );
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        hadError = true;
        const message =
          err instanceof Error
            ? err.message
            : 'Connexion interrompue. Vérifiez Internet et réessayez.';
        accumulatedText = message;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, content: message, error: true } : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingStatus('');
      abortControllerRef.current = null;

      if (accumulatedText.trim().length > 0) {
        const resolvedReplyLang =
          detectedReplyLang ||
          (effectivePreferredLang !== 'auto' ? effectivePreferredLang : undefined);

        const completedAssistantMsg: ChatMessage = {
          id: assistantMsgId,
          role: 'assistant',
          content: accumulatedText,
          createdAt: new Date().toISOString(),
          model: usedModel || undefined,
          mode: effectiveMode,
          detectedLang: resolvedReplyLang,
          sources: collectedSources.length > 0 ? collectedSources : undefined,
          searchQueries: collectedQueries.length > 0 ? collectedQueries : undefined,
          error: hadError || undefined,
        };

        const finalMessages: ChatMessage[] = [...messages, userMsg, completedAssistantMsg];
        await persistConversation(
          convId,
          finalMessages,
          textToSend || userAttachments[0]?.name || 'Discussion MYSAN IA',
          effectiveMode,
          modelPresetId
        );

        if (!hadError && voicePrefs.voiceEnabled && (voicePrefs.autoSpeakReplies || voiceOverlayOpen)) {
          void handlePlayTts(completedAssistantMsg, true);
        }
      }
    }
  };

  const handleAskAiFromBtp = (promptText: string) => {
    setActiveSpace('ai');
    setMode('general');
    if (isOnline) {
      void sendMessage(promptText, 'general', false);
    } else {
      setInput(promptText);
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // Ignore
    }
  };

  const handleShareMessage = async (msg: ChatMessage) => {
    const shareText = `${msg.content}\n\n— ${config.companyName} (${config.signature})`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${config.companyName} — MYSAN IA`,
          text: shareText,
        });
        setSharedMsgId(msg.id);
        setTimeout(() => setSharedMsgId(null), 1800);
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setSharedMsgId(msg.id);
      setTimeout(() => setSharedMsgId(null), 1800);
    } catch {
      // Ignore
    }
  };

  const stopAllAudio = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    stopOfflineSpeech();
    setPlayingMsgId(null);
  };

  const handlePlayTts = async (msg: ChatMessage, forcePlay = false) => {
    if (playingMsgId === msg.id && !forcePlay) {
      stopAllAudio();
      return;
    }

    stopAllAudio();
    setWolofNotice(null);

    const resolvedLang =
      msg.detectedLang ||
      (voicePrefs.preferredLang !== 'auto'
        ? voicePrefs.preferredLang
        : uiLang === 'wo'
          ? 'wo'
          : 'fr');

    if (!isOnline) {
      const res = speakOfflineIfSupported(
        msg.content,
        resolvedLang,
        voicePrefs.speechRate,
        () => setPlayingMsgId(null),
        (err) => {
          setPlayingMsgId(null);
          setVoiceError(err);
        }
      );
      if (res.started) {
        setPlayingMsgId(msg.id);
      } else if (res.reason) {
        setVoiceError(res.reason);
      }
      return;
    }

    setLoadingTtsId(msg.id);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: msg.content,
          lang: resolvedLang,
          voice: voicePrefs.voiceName,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Synthèse vocale indisponible.');
      }
      if (data.wolofNotice) {
        setWolofNotice(data.wolofNotice);
      }
      const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
      audio.playbackRate = voicePrefs.speechRate;
      activeAudioRef.current = audio;
      setPlayingMsgId(msg.id);
      audio.onended = () => {
        setPlayingMsgId(null);
        activeAudioRef.current = null;
      };
      audio.onerror = () => {
        setPlayingMsgId(null);
        activeAudioRef.current = null;
      };
      await audio.play();
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Lecture vocale impossible.');
      setTimeout(() => setVoiceError(null), 5000);
    } finally {
      setLoadingTtsId(null);
    }
  };

  const toggleVoiceRecording = async (autoSend = false) => {
    setVoiceError(null);
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      offlineRecRef.current?.stop();
      offlineRecRef.current = null;
      setIsRecording(false);
      if (recordingTimerRef.current) {
        window.clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      return;
    }

    if (!isOnline) {
      const handle = startOfflineSpeechRecognition(
        voicePrefs.preferredLang,
        (text) => {
          setLastTranscript(text);
          setInput((prev) => (prev ? `${prev} ${text}` : text));
        },
        (msg) => setVoiceError(msg),
        () => setIsRecording(false)
      );
      if (handle) {
        offlineRecRef.current = handle;
        setIsRecording(true);
      } else {
        setVoiceError(
          'Hors ligne : la transcription vocale multilingue (et Wolof) nécessite Internet sur cet appareil.'
        );
      }
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone non pris en charge par ce navigateur.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) return;

        setIsTranscribing(true);
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'voice.webm');
          fd.append('preferredLang', voicePrefs.preferredLang);
          const res = await fetch('/api/transcribe', { method: 'POST', body: fd });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Transcription impossible.');
          }
          if (data.text) {
            setLastTranscript(data.text);
            if (data.detectedLang) setLastDetectedLang(data.detectedLang);
            if (autoSend) {
              void sendMessage(data.text);
            } else {
              setInput((prev) => (prev ? `${prev} ${data.text}` : data.text));
            }
          }
        } catch (err) {
          setVoiceError(err instanceof Error ? err.message : 'Erreur transcription vocale.');
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSec(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSec((s) => s + 1);
      }, 1000);
    } catch {
      setVoiceError(
        uiLang === 'wo'
          ? 'Mikoro bi tëj na. May ko ndigal ci paramètres navigateur bi (Autoriser le microphone).'
          : 'Accès au microphone refusé. Autorisez le microphone dans les réglages de votre navigateur ou appareil Android.'
      );
    }
  };

  const handleRetryLast = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      void sendMessage(lastUser.content);
    }
  };

  const modeList: Array<{ id: AssistantMode; label: string }> = [
    { id: 'general', label: t.modes.general },
    { id: 'deep_research', label: t.modes.deep_research },
    { id: 'code', label: t.modes.code },
    { id: 'math', label: t.modes.math },
    { id: 'document', label: t.modes.document },
  ];

  const welcomeTitle =
    uiLang === 'wo'
      ? config.welcomeHeadlineWo || t.welcomeTitle
      : config.welcomeHeadlineFr || t.welcomeTitle;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-slate-50 text-slate-900">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeSpace={activeSpace}
        onChangeSpace={setActiveSpace}
        uiLang={uiLang}
        onChangeLang={setUiLang}
        t={t}
        companyName={config.companyName}
        signature={config.signature}
        companyAddress={config.companyAddress}
        companyRccm={config.companyRccm}
        companyNinea={config.companyNinea}
        version={config.version}
        translatorEnabled={config.features.translator}
        conversations={conversations}
        activeId={activeConvId}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onOpenTranslator={() => setTranslatorOpen(true)}
        onOpenAndroid={() => setAndroidOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
        onOpenClientPortal={() => setClientPortalOpen(true)}
        clientSessionName={clientSession?.clientName || null}
      />

      {/* Main Super App Workspace */}
      <div className="flex min-w-0 flex-1 flex-col bg-slate-50">
        {quotaExceeded && (
          <div className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-2 bg-red-600 px-4 py-2 text-xs font-medium text-white shadow-sm print:hidden">
            <span>
              <strong>Quota Google Maps Platform temporairement atteint</strong> — Les fonctions de carte ou de géocodage peuvent être limitées jusqu’à réinitialisation ou facturation.
            </span>
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-bold hover:text-amber-100"
            >
              En savoir plus
            </a>
          </div>
        )}

        {/* Top Bar (compact <= 56px, executive 3-zone) */}
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-md print:hidden sm:gap-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Ouvrir le menu"
              className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0044A0] lg:hidden">
              <MysanMonogramSvg className="h-5 w-5" />
            </div>

            {/* Primary Two-Space Switcher */}
            <div className="flex items-center rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveSpace('ai')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 sm:px-3 ${
                  activeSpace === 'ai'
                    ? 'bg-[#0044A0] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.spaceAi}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSpace('btp')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 sm:px-3 ${
                  activeSpace === 'btp'
                    ? 'bg-[#D97706] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>{t.spaceBtp}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            {activeSpace === 'ai' && (
              <select
                aria-label="Modèle IA"
                value={modelPresetId}
                onChange={(e) => setModelPresetId(e.target.value)}
                className="min-h-[38px] max-w-[130px] truncate rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#0044A0] focus:bg-white sm:max-w-[210px] sm:px-2.5"
              >
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {uiLang === 'wo' ? p.labelWo : p.labelFr}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setClientPortalOpen(true)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                clientSession
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  : 'border-[#0044A0]/25 bg-[#0044A0]/[0.06] text-[#0044A0] hover:bg-[#0044A0]/[0.12]'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {clientSession ? clientSession.clientName : 'Espace Client'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              aria-label={t.adminTool}
              title={t.adminTool}
              className="hidden min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 sm:inline-flex"
            >
              <Settings className="h-4 w-4" />
            </button>

            {isInstallable && !isInstalled ? (
              <button
                type="button"
                onClick={() => void install()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#D97706] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#B45309] whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Installer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAndroidOpen(true)}
                className="hidden min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-[#D97706]/50 hover:text-[#B45309] whitespace-nowrap shrink-0 md:inline-flex"
              >
                <Download className="h-3.5 w-3.5 text-[#D97706]" />
                <span>Android / APK</span>
              </button>
            )}
          </div>
        </header>

        {/* Offline Connectivity Banner */}
        {!isOnline && (
          <div className="flex items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 print:hidden">
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
              <span>{t.offlineBanner}</span>
            </div>
            {activeSpace === 'ai' && (
              <button
                type="button"
                onClick={() => setActiveSpace('btp')}
                className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white"
              >
                {t.spaceBtp}
              </button>
            )}
          </div>
        )}

        {/* SPACE 2: GESTION ENTREPRISE MYSAN BÂTIMENT */}
        {activeSpace === 'btp' ? (
          <BtpWorkspace
            store={btpStore}
            onUpdateStore={handleUpdateBtpStore}
            isOnline={isOnline}
            pendingSync={pendingSync}
            isSyncing={isSyncing}
            syncError={syncError}
            onSyncNow={() => void handleSyncBtp()}
            config={config}
            onAskAi={handleAskAiFromBtp}
            uiLang={uiLang}
            adminToken={adminToken}
            onOpenAdmin={() => setAdminOpen(true)}
          />
        ) : (
          /* SPACE 1: MYSAN IA */
          <>
            {/* Mode & Multilingual Voice Selector Strip */}
            <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 sm:px-5">
              {modeList.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMode(m.id);
                      if (m.id === 'deep_research' && config.features.webSearch) {
                        setWebSearch(true);
                      }
                    }}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0044A0] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}

              {/* Preferred Language Selector */}
              <select
                aria-label="Langue IA"
                value={voicePrefs.preferredLang}
                onChange={(e) => updateVoicePrefs({ ...voicePrefs, preferredLang: e.target.value })}
                className="min-h-[36px] rounded-lg border border-[#0044A0]/25 bg-[#0044A0]/[0.05] px-2.5 text-xs font-bold text-[#0044A0] outline-none focus:border-[#0044A0] shrink-0"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {uiLang === 'wo' ? l.labelWo : l.labelFr}
                  </option>
                ))}
                <option value="other">Autre langue…</option>
              </select>

              {config.features.voice && (
                <>
                  <button
                    type="button"
                    onClick={() => setVoiceOverlayOpen(true)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#B45309] whitespace-nowrap shrink-0"
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    <span>{uiLang === 'wo' ? 'Wax (Mode Vocal)' : 'Parler (Mode Vocal)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVoiceSettingsOpen(true)}
                    title="Paramètres Voix & Langues"
                    className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#0044A0]" />
                    <span className="hidden sm:inline">{voicePrefs.speechRate}×</span>
                  </button>
                </>
              )}

              {config.features.translator && (
                <button
                  type="button"
                  onClick={() => setTranslatorOpen(true)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-[#0044A0]/20 bg-[#0044A0]/[0.05] px-3 py-1.5 text-xs font-semibold text-[#0044A0] transition-colors hover:bg-[#0044A0]/[0.11] whitespace-nowrap shrink-0"
                >
                  <Languages className="h-3.5 w-3.5" />
                  <span>{uiLang === 'wo' ? 'Tekki (10+ làkk)' : 'Traduire / Corriger'}</span>
                </button>
              )}
            </div>

            {/* Chat Scroll Viewport */}
            <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-6">
              <div className="mx-auto max-w-4xl">
                {messages.length === 0 ? (
                  <div className="space-y-6 py-2 sm:py-5">
                    {/* Executive Brand Hero Showcase */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                      <div className="grid grid-cols-1 items-stretch md:grid-cols-[270px_1fr]">
                        {/* Left Official Cobalt Brand Column */}
                        <div className="flex flex-col items-center justify-between bg-[#0044A0] p-6 text-white">
                          <div className="w-full overflow-hidden rounded-xl border border-white/15 bg-[#0044A0] p-1">
                            <MysanOfficialLogo className="h-36 w-full" />
                          </div>

                          <div className="mt-4 flex w-full items-center gap-3 border-t border-white/15 pt-4">
                            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#FFA100]/60 bg-white">
                              <MysanMascotAvatar className="h-full w-full" alt="MYSAN IA" />
                            </div>
                            <div className="min-w-0 text-left">
                              <div className="truncate text-xs font-bold text-white">
                                {config.signature}
                              </div>
                              <div className="truncate text-[11px] text-[#FFA100]">
                                MYSAN IA · Expert BTP
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Right Executive Welcome & Actions */}
                        <div className="flex flex-col justify-center p-6 sm:p-8">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0044A0]">
                            <span>{config.companyName}</span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-600">{config.companyAddress}</span>
                          </div>

                          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl text-balance">
                            {welcomeTitle}
                          </h1>

                          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                            {t.welcomeDesc}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                            <span>{config.companyWebsite}</span>
                            <span aria-hidden="true">·</span>
                            <span>{config.companyEmail}</span>
                            <span aria-hidden="true">·</span>
                            <span>RCCM {config.companyRccm}</span>
                            <span aria-hidden="true">·</span>
                            <span>NINEA {config.companyNinea}</span>
                          </div>

                          {config.features.voice && (
                            <div className="mt-5 flex flex-wrap items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => setVoiceOverlayOpen(true)}
                                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-[#D97706] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#B45309] sm:text-sm"
                              >
                                <Mic className="h-4 w-4 shrink-0" />
                                <span className="whitespace-nowrap">
                                  {uiLang === 'wo'
                                    ? 'Wax ci Mikoro (Wolof / Faranse)'
                                    : 'Parler à MYSAN IA (Wolof · Français)'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setVoiceSettingsOpen(true)}
                                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:border-[#0044A0]/40 hover:text-[#0044A0]"
                              >
                                <SlidersHorizontal className="h-4 w-4 text-[#0044A0]" />
                                <span className="whitespace-nowrap">
                                  {uiLang === 'wo' ? 'Làkk & Baat' : 'Langue & Voix'}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </section>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {t.starters.map((s, idx) => (
                        <button
                          key={s.title}
                          type="button"
                          onClick={() => {
                            setMode(s.mode);
                            setWebSearch(s.webSearch);
                            void sendMessage(s.prompt, s.mode, s.webSearch);
                          }}
                          className="flex min-h-[96px] flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-[#0044A0] hover:bg-[#0044A0]/[0.02]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-slate-900">
                              <span className="mr-1.5 font-mono text-xs text-[#D97706]">
                                0{idx + 1}.
                              </span>
                              {s.title}
                            </span>
                            <span className="text-[11px] font-semibold text-[#0044A0]">
                              {s.webSearch ? 'Web' : 'IA'}
                            </span>
                          </div>
                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                            {s.prompt}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {messages.map((msg) => {
                      const isUser = msg.role === 'user';
                      return (
                        <div
                          key={msg.id}
                          className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                        >
                          {!isUser && (
                            <div className="mt-0.5 hidden h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#0044A0]/20 bg-white sm:block">
                              <MysanMascotAvatar className="h-full w-full" alt="MYSAN IA" />
                            </div>
                          )}

                          <div
                            className={`max-w-[92%] sm:max-w-[84%] ${
                              isUser
                                ? 'rounded-2xl rounded-tr-sm bg-[#0044A0] px-4 py-3 text-white'
                                : msg.error
                                  ? 'w-full rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-red-900'
                                  : 'w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-slate-900'
                            }`}
                          >
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="mb-2.5 flex flex-wrap gap-2">
                                {msg.attachments.map((att, idx) =>
                                  att.kind === 'image' && att.previewUrl ? (
                                    <img
                                      key={`${att.name}-${idx}`}
                                      src={att.previewUrl}
                                      alt={att.name}
                                      referrerPolicy="no-referrer"
                                      className="h-28 w-28 rounded-xl border border-white/20 object-cover"
                                    />
                                  ) : (
                                    <div
                                      key={`${att.name}-${idx}`}
                                      className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium ${
                                        isUser
                                          ? 'bg-blue-800/80 text-white'
                                          : 'border border-slate-200 bg-slate-50 text-slate-700'
                                      }`}
                                    >
                                      <FileText className="h-3.5 w-3.5 shrink-0" />
                                      <span className="max-w-[160px] truncate">{att.name}</span>
                                      <span className="opacity-70 tabular-nums">
                                        {formatBytes(att.size)}
                                      </span>
                                    </div>
                                  )
                                )}
                              </div>
                            )}

                            {isUser ? (
                              <p
                                dir={/[\u0600-\u06FF]/.test(msg.content) ? 'rtl' : 'ltr'}
                                className="whitespace-pre-wrap text-[15px] leading-relaxed"
                              >
                                {msg.content}
                              </p>
                            ) : msg.error ? (
                              <div className="space-y-2.5">
                                <div className="flex items-start gap-2 text-sm font-medium">
                                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                                  <span>{msg.content}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={handleRetryLast}
                                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  <span>{t.retry}</span>
                                </button>
                              </div>
                            ) : msg.content ? (
                              <div
                                dir={
                                  msg.detectedLang === 'ar' || /[\u0600-\u06FF]/.test(msg.content.slice(0, 120))
                                    ? 'rtl'
                                    : 'ltr'
                                }
                              >
                                <MarkdownMessage content={msg.content} />
                              </div>
                            ) : (
                              <div className="flex items-center gap-2.5 py-1 text-sm text-slate-500">
                                <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                                <span>{streamingStatus || t.thinking}</span>
                              </div>
                            )}

                            {/* Verified Grounding Sources */}
                            {!isUser && msg.sources && msg.sources.length > 0 && (
                              <div className="mt-4 border-t border-slate-100 pt-3">
                                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                                  <Globe className="h-3.5 w-3.5 text-blue-700" />
                                  <span>{t.sourcesTitle}</span>
                                </div>
                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                  {msg.sources.map((src, i) => (
                                    <a
                                      key={`${src.url}-${i}`}
                                      href={src.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-900"
                                    >
                                      <span className="truncate font-medium">{src.title}</span>
                                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                    </a>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Message Actions Bar */}
                            {!isUser && !msg.error && msg.content && !isStreaming && (
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyMessage(msg)}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                  >
                                    {copiedMsgId === msg.id ? (
                                      <Check className="h-3.5 w-3.5 text-orange-600" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                    <span>{copiedMsgId === msg.id ? t.copied : t.copy}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => void handleShareMessage(msg)}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                  >
                                    {sharedMsgId === msg.id ? (
                                      <Check className="h-3.5 w-3.5 text-orange-600" />
                                    ) : (
                                      <Share2 className="h-3.5 w-3.5" />
                                    )}
                                    <span>{sharedMsgId === msg.id ? t.shared : t.share}</span>
                                  </button>

                                  {config.features.voice && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => void handlePlayTts(msg)}
                                        disabled={loadingTtsId === msg.id}
                                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-blue-800 disabled:opacity-60"
                                      >
                                        {loadingTtsId === msg.id ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />
                                        ) : playingMsgId === msg.id ? (
                                          <Square className="h-3.5 w-3.5 text-orange-600" />
                                        ) : (
                                          <Volume2 className="h-3.5 w-3.5" />
                                        )}
                                        <span>
                                          {loadingTtsId === msg.id
                                            ? t.loadingAudio
                                            : playingMsgId === msg.id
                                              ? t.stopAudio
                                              : t.listen}
                                        </span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => void handlePlayTts(msg, true)}
                                        disabled={loadingTtsId === msg.id}
                                        title={uiLang === 'wo' ? 'Waxaat' : 'Répéter la lecture'}
                                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-blue-800 disabled:opacity-60"
                                      >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        <span>{uiLang === 'wo' ? 'Waxaat' : 'Répéter'}</span>
                                      </button>
                                    </>
                                  )}
                                </div>

                                {msg.model && (
                                  <span className="text-[11px] font-medium text-slate-400">
                                    {msg.model}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>
            </main>

            {/* Bottom Thumb-Zone Composer + Live Subtitles & Voice Bar */}
            <footer className="shrink-0 border-t border-slate-200 bg-white px-3 pt-2.5 pb-safe sm:px-6 sm:py-3">
              <div className="mx-auto max-w-4xl space-y-2">
                {/* Active Voice Playback & Subtitles Strip */}
                {(playingMsgId || (voicePrefs.showSubtitles && lastTranscript)) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-950">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <Subtitles className="h-4 w-4 shrink-0 text-blue-700" />
                      <span className="truncate font-medium">
                        {playingMsgId
                          ? wolofNotice ||
                            (uiLang === 'wo'
                              ? `Mi ngi jàng (${voicePrefs.speechRate}×)…`
                              : `Lecture vocale active (${voicePrefs.speechRate}×)`)
                          : `Sous-titre (${(lastDetectedLang || voicePrefs.preferredLang).toUpperCase()}) : "${lastTranscript}"`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const rates = [0.75, 1.0, 1.25, 1.5];
                          const idx = rates.indexOf(voicePrefs.speechRate);
                          const nextRate = rates[(idx + 1) % rates.length];
                          updateVoicePrefs({ ...voicePrefs, speechRate: nextRate });
                        }}
                        className="rounded-lg border border-blue-200 bg-white px-2 py-1 text-[11px] font-bold text-blue-900 tabular-nums"
                      >
                        {voicePrefs.speechRate}×
                      </button>
                      {playingMsgId && (
                        <button
                          type="button"
                          onClick={stopAllAudio}
                          className="inline-flex items-center gap-1 rounded-lg bg-orange-500 px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          <Square className="h-3 w-3" />
                          <span>{t.stopAudio}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (voicePrefs.voiceEnabled) stopAllAudio();
                          updateVoicePrefs({ ...voicePrefs, voiceEnabled: !voicePrefs.voiceEnabled });
                        }}
                        aria-label="Activer ou couper la voix"
                        className="rounded-lg border border-blue-200 bg-white p-1 text-blue-800"
                      >
                        {voicePrefs.voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-red-600" />}
                      </button>
                    </div>
                  </div>
                )}

                {voiceError && (
                  <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <span>{voiceError}</span>
                    <button
                      type="button"
                      onClick={() => setVoiceError(null)}
                      className="ml-2 text-amber-700 hover:text-amber-950"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {pendingFiles.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {pendingFiles.map((pf) => (
                      <div
                        key={pf.id}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-1.5 pl-2.5 text-xs text-slate-700"
                      >
                        {pf.kind === 'image' && pf.previewUrl ? (
                          <img
                            src={pf.previewUrl}
                            alt={pf.file.name}
                            className="h-7 w-7 rounded-md object-cover"
                          />
                        ) : (
                          <FileText className="h-4 w-4 text-blue-700" />
                        )}
                        <span className="max-w-[140px] truncate font-medium">{pf.file.name}</span>
                        <button
                          type="button"
                          onClick={() => removePendingFile(pf.id)}
                          aria-label={`Retirer ${pf.file.name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-800"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quick Capability Toggles */}
                <div className="flex items-center justify-between gap-2 overflow-x-auto">
                  <div className="flex items-center gap-1.5">
                    {config.features.webSearch && (
                      <button
                        type="button"
                        onClick={() => setWebSearch((v) => !v)}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          webSearch
                            ? 'border-blue-200 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Globe className="h-3.5 w-3.5" />
                        <span>{webSearch ? t.webSearchOn : t.webSearchOff}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title={t.attachFile}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-800 whitespace-nowrap shrink-0"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      <span>PDF · DOCX · TXT</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title={t.attachFile}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-800 whitespace-nowrap shrink-0"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Image</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      title={t.takePhoto}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-orange-300 hover:text-orange-700 whitespace-nowrap shrink-0 sm:hidden"
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {(isRecording || isTranscribing) && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-600 whitespace-nowrap tabular-nums">
                      {isTranscribing ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>{t.transcribing}</span>
                        </>
                      ) : (
                        <span>
                          {Math.floor(recordingSec / 60)}:
                          {String(recordingSec % 60).padStart(2, '0')}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Hidden File & Camera Inputs */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf,.docx,.txt,.md,.csv,.json,.ts,.tsx,.js,.py,.html,.css,.sql,.xml"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = '';
                  }}
                />

                {/* Main Textarea + Mic + Send */}
                <div className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-slate-50 p-1.5 focus-within:border-[#0044A0] focus-within:bg-white">
                  <textarea
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onPaste={handlePaste}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendMessage();
                      }
                    }}
                    placeholder={t.inputPlaceholder}
                    className="max-h-36 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] text-slate-900 outline-none placeholder:text-slate-400"
                  />

                  {config.features.voice && (
                    <button
                      type="button"
                      onClick={() => void toggleVoiceRecording(false)}
                      disabled={isTranscribing}
                      aria-label={isRecording ? t.voiceStop : t.voiceStart}
                      title={isRecording ? t.voiceStop : t.voiceStart}
                      className={`flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl transition-colors ${
                        isRecording
                          ? 'animate-pulse bg-[#D97706] text-white hover:bg-[#B45309]'
                          : 'bg-amber-50 text-[#D97706] hover:bg-amber-100'
                      }`}
                    >
                      {isTranscribing ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : isRecording ? (
                        <Square className="h-5 w-5" />
                      ) : (
                        <Mic className="h-5 w-5" />
                      )}
                    </button>
                  )}

                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={handleStopStreaming}
                      aria-label="Arrêter la réponse"
                      className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white transition-colors hover:bg-[#B45309]"
                    >
                      <Square className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void sendMessage()}
                      disabled={!input.trim() && pendingFiles.length === 0}
                      aria-label={t.send}
                      className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl bg-[#0044A0] text-white transition-colors hover:bg-[#00337A] disabled:bg-slate-300 disabled:text-slate-500"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </footer>
          </>
        )}
      </div>

      <TranslatorModal
        open={translatorOpen}
        onClose={() => setTranslatorOpen(false)}
        t={t}
        voicePrefs={voicePrefs}
      />
      <AndroidModal open={androidOpen} onClose={() => setAndroidOpen(false)} t={t} />
      <AdminModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        config={config}
        onConfigUpdated={(next) => {
          setConfig(next);
          localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify(next));
        }}
        presets={presets}
        adminToken={adminToken}
        onAdminTokenChange={setAdminToken}
      />
      <ClientPortalModal
        open={clientPortalOpen}
        onClose={() => setClientPortalOpen(false)}
        config={config}
        clientSession={clientSession}
        onSessionChange={setClientSession}
        onAskAi={(promptText) => {
          setActiveSpace('ai');
          setMode('general');
          void sendMessage(promptText, 'general', false);
        }}
      />
      <VoiceSettingsModal
        open={voiceSettingsOpen}
        onClose={() => setVoiceSettingsOpen(false)}
        prefs={voicePrefs}
        onChangePrefs={updateVoicePrefs}
        uiLang={uiLang}
      />
      <AccessibleVoiceOverlay
        open={voiceOverlayOpen}
        onClose={() => setVoiceOverlayOpen(false)}
        uiLang={uiLang}
        isOnline={isOnline}
        isRecording={isRecording}
        isTranscribing={isTranscribing}
        isStreaming={isStreaming}
        isPlayingAudio={Boolean(playingMsgId)}
        isLoadingAudio={Boolean(loadingTtsId)}
        recordingSec={recordingSec}
        lastTranscript={lastTranscript}
        detectedLang={lastDetectedLang}
        lastAssistantText={[...messages].reverse().find((m) => m.role === 'assistant')?.content || ''}
        voiceError={voiceError}
        prefs={voicePrefs}
        onChangePrefs={updateVoicePrefs}
        onToggleRecord={() => void toggleVoiceRecording(true)}
        onStopAudio={stopAllAudio}
        onRepeatAudio={() => {
          const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant' && !m.error);
          if (lastAssistant) void handlePlayTts(lastAssistant, true);
        }}
        onOpenVoiceSettings={() => setVoiceSettingsOpen(true)}
      />
    </div>
  );
}
