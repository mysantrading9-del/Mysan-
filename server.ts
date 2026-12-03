import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  claimAdminPasscode,
  getAdminAuthStatus,
  verifyAdminPasscode,
  verifyAdminToken,
} from './server/adminAuth.ts';
import { buildAuthorizedAiContext } from './server/aiContext.ts';
import { buildAndroidProjectZip } from './server/androidBuilder.ts';
import {
  getClientScopedRecords,
  readBtpStore,
  restoreBtpStore,
  syncBtpStore,
  updateClientGpsLocation,
} from './server/btpStorage.ts';
import {
  listClientAccessStatus,
  revokeClientAccess,
  setClientAccessPasscode,
  verifyClientLogin,
  verifyClientToken,
} from './server/clientAuth.ts';
import { getAppConfig, updateAppConfig } from './server/configStore.ts';
import { parseUploadedFile } from './server/files.ts';
import { geocodeAddressQuery, MapsProxyError, reverseGeocodeCoords } from './server/mapsProxy.ts';
import { Type } from '@google/genai';
import {
  ALLOWED_TTS_VOICES,
  buildSystemInstruction,
  buildTtsSpeechStyle,
  GeminiApiError,
  getAiClient,
  getTtsAiClient,
  mapThinkingLevel,
  MODEL_PRESETS,
  normalizeGeminiError,
  withRetry,
  type AssistantMode,
  type ReasoningDepth,
  type SupportedModelId,
  type TtsVoiceName,
} from './server/gemini.ts';
import { detectTextLanguage, getLanguageInfo, SUPPORTED_LANGUAGES } from './server/languages.ts';
import {
  deleteConversation,
  getConversation,
  isValidConversationId,
  listConversations,
  saveConversation,
  type Conversation,
} from './server/storage.ts';
import { searchWebFallback } from './server/webSearch.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB per file
    files: 5,
  },
});

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1,
  },
});

const ALLOWED_MODES = new Set<AssistantMode>([
  'general',
  'deep_research',
  'code',
  'math',
  'translate',
  'document',
]);

function resolvePreset(presetId?: string): {
  model: SupportedModelId;
  thinkingLevel?: ReasoningDepth;
} {
  const found = MODEL_PRESETS.find((p) => p.id === presetId);
  if (found) {
    return { model: found.model, thinkingLevel: found.thinkingLevel };
  }
  return { model: 'gemini-4-hydrogen', thinkingLevel: 'HIGH' };
}

function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s)>\]"']+/gi);
  return matches ? Array.from(new Set(matches)).slice(0, 10) : [];
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  // Baseline HTTP security headers (iframe-compatible)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'microphone=(self), camera=(self), geolocation=(self)');
    next();
  });

  const debugApkPath = path.resolve(process.cwd(), 'android/app/build/outputs/apk/debug/app-debug.apk');
  const releaseApkPath = path.resolve(process.cwd(), 'android/app/build/outputs/apk/release/app-release.apk');

  // Health & status (never exposes secrets)
  app.get('/api/health', (_req, res) => {
    const key = process.env.GEMINI_API_KEY;
    const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
    const cfg = getAppConfig();
    const apkDebugAvailable = fs.existsSync(debugApkPath);
    const apkReleaseAvailable = fs.existsSync(releaseApkPath);
    res.json({
      status: 'ok',
      app: cfg.appName,
      version: cfg.version,
      owner: cfg.companyName,
      signature: cfg.signature,
      aiReady: Boolean(key && key !== 'MY_GEMINI_API_KEY'),
      mapsReady: Boolean(mapsKey && mapsKey.trim().length > 0),
      apkDebugAvailable,
      apkReleaseAvailable,
      apkCompiledInSandbox: apkDebugAvailable || apkReleaseAvailable,
      pwaReady: true,
    });
  });

  app.get('/api/models', (_req, res) => {
    res.json({ presets: MODEL_PRESETS });
  });

  app.get('/api/languages', (_req, res) => {
    res.json({ languages: SUPPORTED_LANGUAGES });
  });

  // Public centralized remote configuration
  app.get('/api/config', (_req, res) => {
    res.json({ config: getAppConfig() });
  });

  // Admin authentication & protected remote config
  app.get('/api/admin/status', (_req, res) => {
    res.json(getAdminAuthStatus());
  });

  app.post('/api/admin/claim', (req, res) => {
    try {
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      const token = claimAdminPasscode(passcode);
      res.json({ token, config: getAppConfig() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erreur d’initialisation admin.' });
    }
  });

  app.post('/api/admin/login', (req, res) => {
    try {
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      const clientIp = req.ip || 'local';
      const token = verifyAdminPasscode(passcode, clientIp);
      res.json({ token, config: getAppConfig() });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Authentification refusée.' });
    }
  });

  app.put('/api/admin/config', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Accès administrateur requis.' });
      return;
    }
    try {
      const updated = updateAppConfig(req.body || {});
      res.json({ config: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Mise à jour impossible.' });
    }
  });

  // Admin Client Access Management (DG Cheikhouna Tall only)
  app.get('/api/admin/clients-access', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Accès administrateur requis.' });
      return;
    }
    res.json({ accessMap: listClientAccessStatus() });
  });

  app.post('/api/admin/clients/:id/access-code', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Accès administrateur requis.' });
      return;
    }
    try {
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      setClientAccessPasscode(req.params.id, passcode);
      res.json({ ok: true, accessMap: listClientAccessStatus() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Configuration impossible.' });
    }
  });

  app.delete('/api/admin/clients/:id/access-code', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Accès administrateur requis.' });
      return;
    }
    revokeClientAccess(req.params.id);
    res.json({ ok: true, accessMap: listClientAccessStatus() });
  });

  // Isolated Client Portal Authentication & Scoped Dossier
  app.post('/api/client/login', (req, res) => {
    try {
      const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier : '';
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      const clientIp = req.ip || 'local';
      const session = verifyClientLogin(identifier, passcode, clientIp);
      res.json(session);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Authentification client refusée.' });
    }
  });

  app.get('/api/client/me', (req, res) => {
    const session = verifyClientToken(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Session client requise ou expirée.' });
      return;
    }
    const scoped = getClientScopedRecords(session.clientId);
    if (!scoped.client) {
      res.status(404).json({ error: 'Dossier client introuvable.' });
      return;
    }
    res.json(scoped);
  });

  app.put('/api/client/location', (req, res) => {
    const session = verifyClientToken(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Session client requise ou expirée.' });
      return;
    }
    const gpsConsentGranted = Boolean(req.body?.gpsConsentGranted);
    const gpsLat = typeof req.body?.gpsLat === 'number' ? req.body.gpsLat : undefined;
    const gpsLng = typeof req.body?.gpsLng === 'number' ? req.body.gpsLng : undefined;
    const gpsAddress = typeof req.body?.gpsAddress === 'string' ? req.body.gpsAddress : undefined;
    const updated = updateClientGpsLocation(session.clientId, {
      gpsConsentGranted,
      gpsLat,
      gpsLng,
      gpsAddress,
    });
    if (!updated) {
      res.status(404).json({ error: 'Dossier client introuvable.' });
      return;
    }
    res.json({ client: updated });
  });

  // Google Maps Server-Side Geocoding Proxy (keeps key private and bypasses CORS)
  app.post('/api/maps/reverse-geocode', async (req, res) => {
    try {
      const lat = Number(req.body?.lat);
      const lng = Number(req.body?.lng);
      const languageCode = typeof req.body?.languageCode === 'string' ? req.body.languageCode.slice(0, 10) : 'fr';
      const result = await reverseGeocodeCoords(lat, lng, languageCode);
      res.json({ result });
    } catch (err) {
      if (err instanceof MapsProxyError) {
        res.status(err.statusCode).json({ error: err.message, status: err.statusText });
        return;
      }
      res.status(500).json({ error: 'Erreur lors du géocodage inverse.' });
    }
  });

  app.post('/api/maps/geocode', async (req, res) => {
    try {
      const address = typeof req.body?.address === 'string' ? req.body.address : '';
      const languageCode = typeof req.body?.languageCode === 'string' ? req.body.languageCode.slice(0, 10) : 'fr';
      const result = await geocodeAddressQuery(address, languageCode);
      res.json({ result });
    } catch (err) {
      if (err instanceof MapsProxyError) {
        res.status(err.statusCode).json({ error: err.message, status: err.statusText });
        return;
      }
      res.status(500).json({ error: 'Erreur lors de la recherche d’adresse.' });
    }
  });

  // BTP Offline-First Sync & Backup/Restore Endpoints (Admin Protected)
  app.get('/api/btp/data', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Accès administrateur requis pour lire la base entreprise.' });
      return;
    }
    res.json(readBtpStore());
  });

  app.post('/api/btp/sync', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Accès administrateur requis pour synchroniser la base entreprise.' });
      return;
    }
    try {
      const merged = syncBtpStore(req.body || {});
      res.json(merged);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erreur de synchronisation.' });
    }
  });

  app.post('/api/btp/restore', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Accès administrateur requis pour restaurer la base entreprise.' });
      return;
    }
    try {
      if (!req.body || typeof req.body !== 'object') {
        res.status(400).json({ error: 'Archive de sauvegarde invalide.' });
        return;
      }
      const restored = restoreBtpStore(req.body);
      res.json(restored);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Restauration impossible.' });
    }
  });

  // Conversation History CRUD
  app.get('/api/conversations', (_req, res) => {
    res.json({ conversations: listConversations() });
  });

  app.get('/api/conversations/:id', (req, res) => {
    const id = req.params.id;
    if (!isValidConversationId(id)) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const conv = getConversation(id);
    if (!conv) {
      res.status(404).json({ error: 'Conversation introuvable.' });
      return;
    }
    res.json({ conversation: conv });
  });

  app.post('/api/conversations', (req, res) => {
    try {
      const body = req.body as Partial<Conversation>;
      if (!body || typeof body.id !== 'string' || !isValidConversationId(body.id)) {
        res.status(400).json({ error: 'Identifiant de conversation invalide.' });
        return;
      }
      const saved = saveConversation(body as Conversation);
      res.json({ conversation: saved });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erreur de sauvegarde.' });
    }
  });

  app.delete('/api/conversations/:id', (req, res) => {
    const id = req.params.id;
    if (!isValidConversationId(id)) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const deleted = deleteConversation(id);
    res.json({ deleted });
  });

  // Streaming Multimodal + Grounded Chat Endpoint
  app.post('/api/chat', upload.array('files', 5), async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const prompt = typeof req.body.prompt === 'string' ? req.body.prompt.trim() : '';
      const uiLang = req.body.uiLang === 'wo' ? 'wo' : 'fr';
      const preferredLang =
        typeof req.body.preferredLang === 'string' ? req.body.preferredLang.slice(0, 32) : 'auto';
      const rawMode = String(req.body.mode || 'general') as AssistantMode;
      const mode: AssistantMode = ALLOWED_MODES.has(rawMode) ? rawMode : 'general';
      const presetId = typeof req.body.modelPresetId === 'string' ? req.body.modelPresetId : 'mysan-balanced';
      const webSearch = req.body.webSearch === 'true' || req.body.webSearch === true;
      const deepResearch = mode === 'deep_research' || req.body.deepResearch === 'true' || req.body.deepResearch === true;

      let history: Array<{ role: 'user' | 'assistant'; content: string }> = [];
      if (typeof req.body.history === 'string' && req.body.history.trim()) {
        try {
          const parsed = JSON.parse(req.body.history);
          if (Array.isArray(parsed)) {
            history = parsed
              .filter(
                (m) =>
                  m &&
                  (m.role === 'user' || m.role === 'assistant') &&
                  typeof m.content === 'string' &&
                  m.content.trim().length > 0
              )
              .slice(-14);
          }
        } catch {
          history = [];
        }
      }

      const uploadedFiles = Array.isArray(req.files) ? req.files : [];
      if (!prompt && uploadedFiles.length === 0) {
        sendEvent('error', {
          code: 'EMPTY_PROMPT',
          message:
            uiLang === 'wo'
              ? 'Bindal laaj walla booleel benn file.'
              : 'Veuillez saisir une question ou joindre un fichier.',
        });
        res.end();
        return;
      }

      const parsedAttachments = [];
      for (const f of uploadedFiles) {
        try {
          parsedAttachments.push(await parseUploadedFile(f));
        } catch (fileErr) {
          throw new GeminiApiError(
            'INVALID_FILE',
            fileErr instanceof Error ? fileErr.message : 'Format de fichier non pris en charge.',
            400
          );
        }
      }

      const { model, thinkingLevel: defaultThinking } = resolvePreset(presetId);
      const effectiveThinking = deepResearch && model === 'gemini-4-hydrogen' ? 'XHIGH' : defaultThinking;
      const mappedThinking = model === 'gemini-4-hydrogen' ? mapThinkingLevel(effectiveThinking) : undefined;

      const ai = getAiClient();

      const contents: Array<{
        role: 'user' | 'model';
        parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
      }> = [];

      for (const h of history) {
        contents.push({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.content }],
        });
      }

      const currentParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      for (const att of parsedAttachments) {
        currentParts.push(att.geminiPart);
      }
      currentParts.push({
        text:
          prompt ||
          'Analyse attentivement les fichiers joints ci-dessus selon les instructions MYSAN AI.',
      });

      contents.push({ role: 'user', parts: currentParts });

      const urls = extractUrlsFromText(prompt);
      const tools: Array<{ googleSearch?: Record<string, never>; urlContext?: Record<string, never> }> = [];
      if (webSearch || deepResearch) {
        tools.push({ googleSearch: {} });
      }
      if (urls.length > 0) {
        tools.push({ urlContext: {} });
      }

      const detectedPromptLang = detectTextLanguage(prompt);
      const appCfg = getAppConfig();
      const authorizedContext = buildAuthorizedAiContext(req.headers.authorization);
      const config: Record<string, unknown> = {
        systemInstruction: buildSystemInstruction({
          uiLang,
          preferredLang,
          detectedPromptLang,
          mode: parsedAttachments.length > 0 && mode === 'general' ? 'document' : mode,
          webSearch,
          deepResearch,
          customAddendum: appCfg.customSystemAddendum,
          companyContextBlock: authorizedContext.contextBlock,
        }),
      };

      if (mappedThinking) {
        config.thinkingConfig = { thinkingLevel: mappedThinking };
      }
      if (tools.length > 0) {
        config.tools = tools;
      }

      let activeModel: SupportedModelId = model;
      const seenUrls = new Set<string>();
      const sources: Array<{ title: string; url: string }> = [];
      const searchQueries = new Set<string>();
      let fullText = '';

      const consumeStream = async (targetModel: SupportedModelId, targetContents: typeof contents, targetConfig: Record<string, unknown>) => {
        const s = await withRetry(() =>
          ai.models.generateContentStream({
            model: targetModel,
            contents: targetContents,
            config: targetConfig,
          })
        );
        for await (const chunk of s) {
          const textPart = chunk.text || '';
          if (textPart) {
            fullText += textPart;
            sendEvent('delta', { text: textPart });
          }

          const grounding = chunk.candidates?.[0]?.groundingMetadata;
          if (grounding?.webSearchQueries) {
            for (const q of grounding.webSearchQueries) {
              if (q) searchQueries.add(q);
            }
          }
          if (grounding?.groundingChunks) {
            for (const gc of grounding.groundingChunks) {
              const uri = gc.web?.uri;
              const title = gc.web?.title || uri;
              if (uri && (uri.startsWith('http://') || uri.startsWith('https://')) && !seenUrls.has(uri)) {
                seenUrls.add(uri);
                sources.push({ title: title || 'Source Web', url: uri });
              }
            }
          }
        }
      };

      try {
        await consumeStream(activeModel, contents, config);
      } catch (primaryErr) {
        if (fullText.length > 0) {
          throw primaryErr;
        }
        const norm = primaryErr instanceof GeminiApiError ? primaryErr : normalizeGeminiError(primaryErr);

        // If built-in Google Search grounding hit quota/availability, run real server web search fallback
        if ((webSearch || deepResearch) && (norm.code === 'QUOTA_EXCEEDED' || norm.code === 'MODEL_OVERLOADED' || norm.code === 'INVALID_API_KEY')) {
          const fallbackResults = await searchWebFallback(prompt);
          for (const r of fallbackResults) {
            if (!seenUrls.has(r.url)) {
              seenUrls.add(r.url);
              sources.push({ title: r.title, url: r.url });
            }
          }
          const searchContextText =
            fallbackResults.length > 0
              ? `\n\n[RÉSULTATS DE RECHERCHE WEB RÉELS VÉRIFIÉS]\n${fallbackResults
                  .map((r, idx) => `${idx + 1}. ${r.title} (${r.url})\nExtrait : ${r.snippet}`)
                  .join('\n\n')}\n[FIN DES RÉSULTATS WEB — Cite ces sources exactement sans en inventer d'autres.]`
              : `\n\n[Note : la recherche Web en direct n'a retourné aucun résultat supplémentaire ; réponds honnêtement en signalant toute incertitude sur les données récentes.]`;

          const fallbackContents = contents.map((c, idx) =>
            idx === contents.length - 1
              ? {
                  ...c,
                  parts: [...c.parts, { text: searchContextText }],
                }
              : c
          );
          const noToolConfig = { ...config };
          delete noToolConfig.tools;
          try {
            await consumeStream(activeModel, fallbackContents, noToolConfig);
          } catch (secondErr) {
            if (fullText.length > 0) throw secondErr;
            activeModel = 'gemini-3.1-flash-lite';
            delete noToolConfig.thinkingConfig;
            await consumeStream(activeModel, fallbackContents, noToolConfig);
          }
        } else if (
          activeModel === 'gemini-4-hydrogen' &&
          (norm.code === 'MODEL_OVERLOADED' || norm.code === 'QUOTA_EXCEEDED')
        ) {
          activeModel = 'gemini-3.1-flash-lite';
          const fallbackConfig = { ...config };
          delete fallbackConfig.thinkingConfig;
          await consumeStream(activeModel, contents, fallbackConfig);
        } else {
          throw norm;
        }
      }

      if (sources.length > 0 || searchQueries.size > 0) {
        sendEvent('sources', {
          sources,
          searchQueries: Array.from(searchQueries),
        });
      }

      const detectedReplyLang =
        preferredLang && preferredLang !== 'auto'
          ? preferredLang
          : (() => {
              const fromReply = detectTextLanguage(fullText);
              if (fromReply !== 'auto') return fromReply;
              if (detectedPromptLang !== 'auto') return detectedPromptLang;
              return uiLang;
            })();

      sendEvent('done', {
        model: activeModel,
        detectedLang: detectedReplyLang,
        textLength: fullText.length,
        attachments: parsedAttachments.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          size: a.size,
          kind: a.kind,
        })),
      });
      res.end();
    } catch (err) {
      const normalized = err instanceof GeminiApiError ? err : normalizeGeminiError(err);
      sendEvent('error', {
        code: normalized.code,
        message: normalized.message,
      });
      res.end();
    }
  });

  // Universal Multilingual Translation & Proofreading Endpoint (WO/FR/EN/AR/ES/PT/DE/IT/ZH/TR + any language)
  app.post('/api/translate', async (req, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const sourceLang = typeof req.body?.sourceLang === 'string' ? req.body.sourceLang.slice(0, 40) : 'auto';
      const targetLang = typeof req.body?.targetLang === 'string' ? req.body.targetLang.slice(0, 40) : 'wo';
      const action = req.body?.action === 'proofread' ? 'proofread' : 'translate';

      if (!text) {
        res.status(400).json({ error: 'Veuillez saisir un texte.' });
        return;
      }
      if (text.length > 20000) {
        res.status(400).json({ error: 'Texte trop long (maximum 20 000 caractères).' });
        return;
      }

      const langLabels: Record<string, string> = {
        auto: 'Détection automatique',
        wo: 'Wolof parlé et écrit au Sénégal (naturel, clair, respectueux)',
        fr: 'Français',
        en: 'Anglais (English)',
        ar: 'Arabe standard moderne (avec voyelles si utile)',
        es: 'Espagnol (Español)',
        pt: 'Portugais (Português)',
        de: 'Allemand (Deutsch)',
        it: 'Italien (Italiano)',
        zh: 'Chinois mandarin (中文)',
        tr: 'Turc (Türkçe)',
      };

      const ai = getAiClient();
      const contentsPrompt =
        action === 'proofread'
          ? `Corrige l'orthographe, la grammaire et la clarté du texte suivant sans changer son sens (langue : ${langLabels[sourceLang] || sourceLang}). Fournis d'abord le texte corrigé, puis liste brièvement les corrections effectuées.\n\nTexte :\n"""\n${text}\n"""`
          : `Traduis fidèlement le texte suivant.\nLangue source : ${langLabels[sourceLang] || sourceLang}\nLangue cible : ${langLabels[targetLang] || targetLang}\n\nTexte à traduire :\n"""\n${text}\n"""`;

      const translateParams = {
        contents: contentsPrompt,
        config: {
          systemInstruction:
            'Tu es le linguiste et traducteur universel expert de MYSAN IA (priorité absolue : Wolof du Sénégal ; et Français, Anglais, Arabe, Espagnol, Portugais, Allemand, Italien, Chinois, Turc, etc.). Pour le wolof, respecte le wolof courant naturel du Sénégal (expressions populaires, mélange wolof-français si présent) et n’invente jamais de contenu absent du texte source.',
        },
      };

      let response;
      try {
        response = await withRetry(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            ...translateParams,
          })
        );
      } catch (primaryErr) {
        const norm = primaryErr instanceof GeminiApiError ? primaryErr : normalizeGeminiError(primaryErr);
        if (norm.code === 'MODEL_OVERLOADED' || norm.code === 'QUOTA_EXCEEDED') {
          response = await withRetry(() =>
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              ...translateParams,
            })
          );
        } else {
          throw norm;
        }
      }

      res.json({
        translation: response.text || '',
        sourceLang,
        targetLang,
        action,
      });
    } catch (err) {
      const normalized = normalizeGeminiError(err);
      res.status(normalized.statusCode).json({ error: normalized.message, code: normalized.code });
    }
  });

  // Multilingual Audio Transcription (STT) with Senegalese Wolof priority & automatic model fallback
  app.post('/api/transcribe', audioUpload.single('audio'), async (req, res) => {
    try {
      if (!req.file || req.file.size === 0) {
        res.status(400).json({ error: 'Aucun enregistrement audio reçu.' });
        return;
      }

      const preferredLang =
        typeof req.body?.preferredLang === 'string' ? req.body.preferredLang.trim().slice(0, 32) : 'auto';
      const langInfo = getLanguageInfo(preferredLang);
      const mimeType = req.file.mimetype?.split(';')[0] || 'audio/webm';
      const audioB64 = req.file.buffer.toString('base64');
      const ai = getAiClient();

      const hintInstruction =
        preferredLang === 'wo'
          ? 'Langue prioritaire attendue : Wolof parlé au Sénégal (ou mélange Wolof-Français). Transcris fidèlement les mots wolof (ex. nanga def, maangi fi, jërëjëf, santiyee, tabax, sima, etc.) sans les transformer à tort en mots français.'
          : preferredLang !== 'auto'
            ? `Langue attendue : ${langInfo.labelFr}.`
            : 'Détecte automatiquement la langue parlée (Wolof du Sénégal, mélange Wolof-Français, Français, Anglais, Arabe, Espagnol, Portugais, Allemand, Italien, Chinois, Turc, ou toute autre langue).';

      const jsonSchemaConfig = {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            text: {
              type: Type.STRING,
              description: 'Exact verbatim transcription of the spoken audio without added commentary.',
            },
            detectedLang: {
              type: Type.STRING,
              description: 'BCP-47 or short code of detected language: wo, fr, en, ar, es, pt, de, it, zh, tr, wo+fr, etc.',
            },
          },
          required: ['text', 'detectedLang'],
        },
      };

      const transcribePrompt = `Transcris exactement et fidèlement cet enregistrement vocal.\n${hintInstruction}\nSi l'audio contient du Wolof ou un mélange Wolof-Français, respecte l'orthographe wolof usuelle au Sénégal. Retourne uniquement la transcription exacte et le code langue détecté.`;

      let rawText = '';
      let detectedLang = preferredLang === 'auto' ? 'auto' : preferredLang;
      let modelUsed = 'gemini-4-hydrogen';

      // Attempt gemini-3.5-transcribe first when available; fallback to gemini-4-hydrogen / gemini-3.1-flash-lite if 404/overloaded
      try {
        const resPrimary = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              { inlineData: { mimeType, data: audioB64 } },
              { text: transcribePrompt },
            ],
          },
        });
        rawText = (resPrimary.text || '').trim();
        modelUsed = 'gemini-3.5-transcribe';
      } catch (primaryErr) {
        const norm = normalizeGeminiError(primaryErr);
        if (norm.code === 'INVALID_API_KEY') {
          throw norm;
        }
        try {
          const resFallback = await withRetry(() =>
            ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: {
                parts: [
                  { inlineData: { mimeType, data: audioB64 } },
                  { text: transcribePrompt },
                ],
              },
              config: jsonSchemaConfig,
            })
          );
          modelUsed = 'gemini-4-hydrogen';
          const parsed = JSON.parse((resFallback.text || '{}').trim()) as {
            text?: string;
            detectedLang?: string;
          };
          rawText = (parsed.text || '').trim();
          if (parsed.detectedLang) detectedLang = parsed.detectedLang.trim().toLowerCase();
        } catch (secondErr) {
          const norm2 = normalizeGeminiError(secondErr);
          if (norm2.code === 'QUOTA_EXCEEDED' || norm2.code === 'MODEL_OVERLOADED') {
            const resLite = await withRetry(() =>
              ai.models.generateContent({
                model: 'gemini-3.1-flash-lite',
                contents: {
                  parts: [
                    { inlineData: { mimeType, data: audioB64 } },
                    { text: transcribePrompt },
                  ],
                },
                config: jsonSchemaConfig,
              })
            );
            modelUsed = 'gemini-3.1-flash-lite';
            const parsed = JSON.parse((resLite.text || '{}').trim()) as {
              text?: string;
              detectedLang?: string;
            };
            rawText = (parsed.text || '').trim();
            if (parsed.detectedLang) detectedLang = parsed.detectedLang.trim().toLowerCase();
          } else {
            throw norm2;
          }
        }
      }

      res.json({
        text: rawText,
        detectedLang,
        modelUsed,
      });
    } catch (err) {
      const normalized = normalizeGeminiError(err);
      res.status(normalized.statusCode).json({ error: normalized.message, code: normalized.code });
    }
  });

  // Multilingual Text-to-Speech Endpoint (gemini-3.8-flash-lite-tts / gemini-3.8-flash-tts via v1beta)
  app.post('/api/tts', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (!rawText) {
        res.status(400).json({ error: 'Aucun texte à lire.' });
        return;
      }

      const lang = typeof req.body?.lang === 'string' ? req.body.lang.trim().toLowerCase().slice(0, 32) : 'auto';
      const requestedVoice = typeof req.body?.voice === 'string' ? req.body.voice : 'Kore';
      const voiceName: TtsVoiceName = ALLOWED_TTS_VOICES.has(requestedVoice as TtsVoiceName)
        ? (requestedVoice as TtsVoiceName)
        : 'Kore';

      // Clean markdown & LaTeX symbols for clearer spoken output, capped to 2500 chars
      const cleanText = rawText
        .replace(/```[\s\S]*?```/g, ' Bloc de code. ')
        .replace(/\$\$?([^$]+)\$\$?/g, ' $1 ')
        .replace(/[#*_`>|]/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 2500);

      const ttsAi = getTtsAiClient();
      const speechStyle = buildTtsSpeechStyle(lang);

      const invokeTts = (ttsModel: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts') =>
        withRetry(() =>
          ttsAi.models.generateContent({
            model: ttsModel,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: cleanText,
                    speechMetadata: {
                      style: speechStyle,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
          })
        );

      const isAdaptiveWolof = lang === 'wo' || lang === 'wo+fr';
      let response;
      let providerModel: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts' =
        isAdaptiveWolof ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';
      try {
        response = await invokeTts(providerModel);
      } catch (primaryErr) {
        const norm = normalizeGeminiError(primaryErr);
        if (norm.code === 'INVALID_API_KEY') throw norm;
        providerModel = providerModel === 'gemini-3.8-flash-tts' ? 'gemini-3.8-flash-lite-tts' : 'gemini-3.8-flash-tts';
        response = await invokeTts(providerModel);
      }

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Impossible de générer la réponse vocale.' });
        return;
      }

      const wolofInfo = getLanguageInfo('wo');
      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        lang,
        voiceName,
        providerModel,
        isAdaptiveWolofVoice: isAdaptiveWolof,
        wolofNotice: isAdaptiveWolof ? wolofInfo.ttsNoteFr : undefined,
      });
    } catch (err) {
      const normalized = normalizeGeminiError(err);
      res.status(normalized.statusCode).json({ error: normalized.message, code: normalized.code });
    }
  });

  // Real Downloadable Android Capacitor/Gradle Project ZIP
  app.get('/api/android-project.zip', async (_req, res) => {
    try {
      const zipBuffer = await buildAndroidProjectZip();
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="MYSAN-AI-Android-Project.zip"');
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Impossible de créer l’archive Android.',
      });
    }
  });

  // Honest APK Download Endpoints (only serve compiled binary files if present on disk)
  app.get('/api/android-apk/:variant', (req, res) => {
    const variant = req.params.variant === 'debug' ? 'debug' : req.params.variant === 'release' ? 'release' : null;
    if (!variant) {
      res.status(400).json({ error: 'Variante APK invalide (debug ou release).' });
      return;
    }
    const targetPath = variant === 'debug' ? debugApkPath : releaseApkPath;
    if (!fs.existsSync(targetPath)) {
      res.status(404).json({
        available: false,
        error: `Le fichier app-${variant}.apk n’est pas compilé dans cet environnement (Java JDK / Android SDK / Gradle absents). Utilisez /api/android-project.zip avec Android Studio ou GitHub Actions.`,
      });
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="entreprisemysanbatiment-${variant}.apk"`);
    res.sendFile(targetPath);
  });

  // Multer error handler
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'Fichier trop volumineux (limite : 15 Mo par fichier).' });
        return;
      }
      res.status(400).json({ error: `Erreur fichier : ${err.message}` });
      return;
    }
    next(err);
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MYSAN AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MYSAN AI server:', err);
  process.exit(1);
});
