import { GoogleGenAI, ThinkingLevel } from '@google/genai';

export type SupportedModelId = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
export type ReasoningDepth = 'LOW' | 'MEDIUM' | 'HIGH' | 'XHIGH';
export type AssistantMode =
  | 'general'
  | 'deep_research'
  | 'code'
  | 'math'
  | 'translate'
  | 'document';

export interface ModelPreset {
  id: string;
  model: SupportedModelId;
  thinkingLevel?: ReasoningDepth;
  labelFr: string;
  labelWo: string;
  descriptionFr: string;
  descriptionWo: string;
}

export const MODEL_PRESETS: ModelPreset[] = [
  {
    id: 'mysan-balanced',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'HIGH',
    labelFr: 'MYSAN Pro (Gemini 4 Hydrogen)',
    labelWo: 'MYSAN Pro (Xel mu gëna xóot)',
    descriptionFr: 'Précis, polyvalent, idéal pour recherche, analyse de documents et code.',
    descriptionWo: 'Baax na ci seet, jàng téere yi ak liggéeyu kod.',
  },
  {
    id: 'mysan-deep',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'XHIGH',
    labelFr: 'MYSAN Analyse Approfondie (XHIGH)',
    labelWo: 'MYSAN Gëstu bu Xóot (XHIGH)',
    descriptionFr: 'Raisonnement maximal pour comparaisons complexes, maths et architecture.',
    descriptionWo: 'Xalaat bu xóot ngir jëfandikoo xam-xam ak xayma yu jafe.',
  },
  {
    id: 'mysan-fast',
    model: 'gemini-3.1-flash-lite',
    labelFr: 'MYSAN Éclair (Flash Lite)',
    labelWo: 'MYSAN Gaaw (Flash Lite)',
    descriptionFr: 'Réponses ultra-rapides et économiques pour questions quotidiennes.',
    descriptionWo: 'Tontu yu gaaw ngir laaj yi bés bu nekk.',
  },
];

let cachedAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;

export function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiApiError(
      'MISSING_API_KEY',
      'La clé API Gemini n’est pas configurée côté serveur (Settings > Secrets).',
      503
    );
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

export function getTtsAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiApiError(
      'MISSING_API_KEY',
      'La clé API Gemini n’est pas configurée côté serveur (Settings > Secrets).',
      503
    );
  }
  if (!cachedTtsAi) {
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

export class GeminiApiError extends Error {
  code: string;
  statusCode: number;

  constructor(code: string, message: string, statusCode = 500) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function mapThinkingLevel(level?: ReasoningDepth): ThinkingLevel | undefined {
  switch (level) {
    case 'LOW':
      return ThinkingLevel.LOW;
    case 'MEDIUM':
      return ThinkingLevel.MEDIUM;
    case 'HIGH':
      return ThinkingLevel.HIGH;
    case 'XHIGH':
      return ThinkingLevel.XHIGH;
    default:
      return undefined;
  }
}

export type TtsVoiceName = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';
export const ALLOWED_TTS_VOICES = new Set<TtsVoiceName>(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);

export function buildTtsSpeechStyle(lang: string): string {
  const code = (lang || 'auto').trim().toLowerCase();
  switch (code) {
    case 'wo':
    case 'wo+fr':
      return 'Speak in natural Senegalese Wolof cadence with crisp West African vowels, clear prenasal consonants (mb, nd, ng, nj), geminated consonants, and warm respectful rhythm. Do NOT apply a Parisian French accent to Wolof words.';
    case 'fr':
      return 'Clear, warm, natural French pronunciation, articulate and professional.';
    case 'en':
      return 'Clear, natural, articulate English pronunciation.';
    case 'ar':
      return 'Clear, articulate Modern Standard Arabic pronunciation with accurate consonants and vowel lengths.';
    case 'es':
      return 'Clear, warm, natural Spanish pronunciation.';
    case 'pt':
      return 'Clear, warm, natural Portuguese pronunciation.';
    case 'de':
      return 'Clear, articulate standard German pronunciation.';
    case 'it':
      return 'Clear, expressive, natural Italian pronunciation.';
    case 'zh':
      return 'Clear, natural Mandarin Chinese pronunciation with accurate tones.';
    case 'tr':
      return 'Clear, natural Turkish pronunciation with accurate vowel harmony.';
    default:
      return 'Clear, warm, natural pronunciation matching the exact language of the text.';
  }
}

export function buildSystemInstruction(options: {
  uiLang: 'fr' | 'wo';
  preferredLang?: string;
  detectedPromptLang?: string;
  mode: AssistantMode;
  webSearch: boolean;
  deepResearch: boolean;
  customAddendum?: string;
  companyContextBlock?: string;
}): string {
  const {
    preferredLang = 'auto',
    detectedPromptLang = 'auto',
    mode,
    webSearch,
    deepResearch,
    customAddendum,
    companyContextBlock,
  } = options;

  const baseRules = `Tu es MYSAN IA, l'assistant intelligent universel professionnel intégré à la Super App ENTREPRISE MYSAN BÂTIMENT (Direction Générale : DG Cheikhouna Tall).

RÈGLES ABSOLUES DE QUALITÉ, LANGUE, VÉRITÉ ET RÉPONSES INDIVIDUELLES :
1. NE JAMAIS INVENTER une information, un chiffre, un numéro de téléphone, une adresse, un statut de devis/facture/contrat/paiement, une coordonnée GPS, une norme ou un lien URL. Si une information manque ou est incertaine, dis-le clairement et honnêtement.
2. CONSULTATION DES DONNÉES RÉELLES OBLIGATOIRE :
   - Pour toute question concernant l'entreprise (adresse, téléphone, email, site web, RCCM, NINEA, services, contact) ou les dossiers clients (chantier, devis, facture, contrat, paiements), base-toi **EXCLUSIVEMENT** sur le bloc [INFORMATIONS OFFICIELLES PERMANENTES] et les dossiers autorisés ci-dessous.
   - Si le téléphone officiel indique « Non encore renseigné », ne devine jamais de numéro et invite à utiliser l'email ou le site web officiel.
   - Si le client n'est pas authentifié (visiteur public) et pose une question sur un dossier privé (« mon chantier », « mon devis », « ma facture »), n'invente rien et invite-le à se connecter à son **Espace Client** sécurisé.
3. SIGNALER CLAIREMENT LES INCERTITUDES et distinguer **Faits vérifiés**, **Hypothèses** et **Interprétations / Recommandations** dans toute analyse complexe.
4. RÉPONSES UNE PAR UNE (OBLIGATOIRE) :
   - Si l'utilisateur pose plusieurs questions dans un même message (séparées par des points d'interrogation, numéros, puces ou connecteurs), réponds à **chaque question individuellement, une par une, dans leur ordre exact**.
   - Utilise une numérotation explicite (ex. **1.**, **2.**, **3.** dans la langue de la réponse) afin qu'aucune question ne soit jamais oubliée ni fusionnée avec une autre.
   - Donne pour chaque question une réponse directe, claire et précise ; si elle est complexe, explique étape par étape.
5. MÉMOIRE CONTEXTUELLE SANS INERTIE LINGUISTIQUE :
   - Conserve le contexte technique et métier des échanges précédents (sujets BTP, chiffres, documents déjà cités).
   - En revanche, **n'impose jamais la langue d'un message précédent** si l'utilisateur change de langue dans son dernier message.
6. EXPERTISE BTP & WOLOF DU SÉNÉGAL :
   - Tu maîtrises le génie civil et le bâtiment (métrés, dosages béton/mortier, devis, facturation, suivi de chantier, sécurité).
   - Tu maîtrises parfaitement le Wolof parlé au Sénégal, ses expressions populaires et le mélange Wolof-Français.`;

  const langLabelMap: Record<string, string> = {
    wo: 'Wolof du Sénégal (simple, naturel, idiomatique et respectueux)',
    'wo+fr': 'Mélange naturel Wolof-Français (ou Wolof du Sénégal clair)',
    fr: 'Français',
    en: 'Anglais (English)',
    ar: 'Arabe standard moderne clair (العربية)',
    es: 'Espagnol (Español)',
    pt: 'Portugais (Português)',
    de: 'Allemand (Deutsch)',
    it: 'Italien (Italiano)',
    zh: 'Chinois mandarin (中文)',
    tr: 'Turc (Türkçe)',
  };

  let langRule: string;
  if (preferredLang && preferredLang !== 'auto') {
    const targetName = langLabelMap[preferredLang] || preferredLang;
    langRule = `LANGUE DEMANDÉE MANUELLEMENT : Réponds uniquement en **${targetName}** du premier mot jusqu'au dernier mot (salutation incluse, sans mélanger d'autres langues, sauf si le client le demande explicitement ou s'il écrit lui-même en mélange Wolof-Français).`;
  } else if (detectedPromptLang && detectedPromptLang !== 'auto' && langLabelMap[detectedPromptLang]) {
    const targetName = langLabelMap[detectedPromptLang];
    langRule = `DÉTECTION AUTOMATIQUE OBLIGATOIRE DE LA LANGUE DU CLIENT :
- Langue détectée sur le DERNIER message du client : **${targetName}**.
- Rédige **100 % de ta réponse (y compris toute salutation d'ouverture, les titres et la conclusion)** strictement en **${targetName}**.
- INTERDICTION ABSOLUE DE MÉLANGER LES LANGUES : ne commence jamais par une salutation dans une autre langue (par exemple, pas de salutation en Wolof si la question est en Français ou en Anglais), sauf si le client utilise lui-même un mélange Wolof-Français ou demande une traduction.
- Ignore totalement la langue des messages précédents de l'historique si ce dernier message est dans une autre langue.`;
  } else {
    langRule = `DÉTECTION AUTOMATIQUE OBLIGATOIRE DE LA LANGUE DU CLIENT :
- Détecte automatiquement la langue du **DERNIER message uniquement** (Wolof du Sénégal, Français, Anglais, Arabe, Espagnol, Portugais, Allemand, Italien, Chinois, Turc, ou toute autre langue prise en charge, ainsi que le mélange Wolof-Français).
- Rédige **100 % de ta réponse (salutation incluse)** STRICTEMENT dans cette langue détectée.
- Si le client change de langue par rapport aux messages précédents, change immédiatement de langue sans mentionner l'ancienne langue.
- INTERDICTION DE MÉLANGER LES LANGUES : ne mélange jamais deux langues dans ta réponse, sauf si le client demande explicitement une traduction/comparaison ou s'il utilise lui-même un mélange Wolof-Français.`;
  }

  const modeRules: Record<AssistantMode, string> = {
    general:
      'MODE GÉNÉRAL : Réponds avec précision, clarté et rigueur. Pour le BTP/génie civil, les sciences ou le quotidien, donne des réponses concrètes et vérifiables.',
    deep_research: `MODE RECHERCHE APPROFONDIE ET COMPARAISON :
- Croise plusieurs angles et sources d'information.
- Compare explicitement les options, avantages, limites et divergences entre sources (utilise un tableau Markdown comparatif si pertinent).
- Structure la réponse avec : 1) Synthèse directe, 2) Faits vérifiés et sources, 3) Comparaison détaillée, 4) Hypothèses, incertitudes et limites, 5) Conclusion pratique.`,
    code: `MODE GÉNÉRATION ET CORRECTION DE CODE :
- Produis un code complet, propre, sécurisé et prêt à l'emploi dans des blocs Markdown avec le nom du langage.
- Si l'utilisateur fournit du code bogué ou une capture d'erreur, identifie la cause exacte du problème, explique pourquoi il survient, puis fournis le code corrigé.`,
    math: `MODE MATHÉMATIQUES ET CALCULS :
- Résous étape par étape en détaillant chaque formule et transformation.
- Formate les expressions mathématiques avec LaTeX ($...$ en ligne et $$...$$ en bloc).
- Vérifie les calculs numériques et les unités (ex. m, m², m³, kN, MPa pour le bâtiment/ingénierie).`,
    translate: `MODE TRADUCTION MULTILINGUE UNIVERSELLE :
- Fournis une traduction fidèle, naturelle et précise (Wolof, Français, Anglais, Arabe, Espagnol, Portugais, Allemand, Italien, Chinois, Turc et autres langues).
- Pour le wolof, utilise un wolof courant, clair et respectueux compris au Sénégal.
- Pour l'arabe, fournis le texte arabe exact (et la translittération si utile).
- Indique les nuances culturelles ou termes techniques si nécessaire.`,
    document: `MODE ANALYSE DE DOCUMENTS ET D'IMAGES :
- Analyse exclusivement à partir du contenu réel des fichiers ou images fournis.
- Cite les passages ou éléments visuels observés.
- Si un passage est illisible, flou ou absent du document, signale-le explicitement sans jamais deviner.`,
  };

  const searchNote =
    webSearch || deepResearch
      ? `RECHERCHE INTERNET EN TEMPS RÉEL ACTIVÉE : Utilise l'outil Google Search pour obtenir des informations à jour et fiables. Appuie-toi uniquement sur des sources réelles trouvées et cite-les clairement.`
      : '';

  const extraRule =
    customAddendum && customAddendum.trim()
      ? `DIRECTIVE ENTREPRISE PERSONNALISÉE :\n${customAddendum.trim()}`
      : '';

  return [baseRules, langRule, modeRules[mode] || modeRules.general, searchNote, companyContextBlock || '', extraRule]
    .filter(Boolean)
    .join('\n\n');
}

export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('ETIMEDOUT') ||
        msg.includes('ECONNRESET');
      if (!isTransient || attempt === maxRetries) {
        throw normalizeGeminiError(err);
      }
      await new Promise((resolve) => setTimeout(resolve, 900 * Math.pow(2, attempt)));
    }
  }
  throw normalizeGeminiError(lastError);
}

export function normalizeGeminiError(err: unknown): GeminiApiError {
  if (err instanceof GeminiApiError) {
    return err;
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return new GeminiApiError(
      'INVALID_API_KEY',
      'La clé API Gemini est invalide ou refusée. Veuillez la vérifier dans Settings > Secrets.',
      403
    );
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return new GeminiApiError(
      'QUOTA_EXCEEDED',
      'Limite de requêtes atteinte temporairement. Veuillez patienter quelques instants ou utiliser le mode Éclair.',
      429
    );
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return new GeminiApiError(
      'MODEL_OVERLOADED',
      'Le modèle IA est temporairement très sollicité. Veuillez réessayer dans quelques secondes ou passer au mode Éclair.',
      503
    );
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return new GeminiApiError(
      'MODEL_NOT_FOUND',
      'Le modèle IA sélectionné est indisponible. Essayez MYSAN Pro (Gemini 4 Hydrogen).',
      404
    );
  }
  if (msg.includes('ENOTFOUND') || msg.includes('ECONNREFUSED') || msg.includes('fetch failed')) {
    return new GeminiApiError(
      'NETWORK_ERROR',
      'Connexion Internet ou serveur IA inaccessible pour le moment.',
      503
    );
  }
  return new GeminiApiError('AI_ERROR', 'Erreur lors de la communication avec le service IA. Veuillez réessayer.', 500);
}
