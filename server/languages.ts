export interface SupportedLanguage {
  code: string;
  labelFr: string;
  labelWo: string;
  nativeName: string;
  bcp47: string;
  rtl?: boolean;
  priority?: boolean;
  ttsNoteFr?: string;
  ttsNoteWo?: string;
}

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  {
    code: 'auto',
    labelFr: 'Détection automatique',
    labelWo: 'Gis làkk bi ci sa bopp',
    nativeName: 'Auto',
    bcp47: 'fr-SN',
  },
  {
    code: 'wo',
    labelFr: 'Wolof (Sénégal) — Prioritaire',
    labelWo: 'Wolof (Senegaal) — Li njëkk',
    nativeName: 'Wolof',
    bcp47: 'wo-SN',
    priority: true,
    ttsNoteFr:
      'Voix Wolof adaptative (bêta) : la prononciation utilise le modèle audio multilingue avec guidage phonétique sénégalais, jamais une fausse voix française.',
    ttsNoteWo:
      'Baat bu Wolof (bêta) : mi ngi jëfandikoo xel mu mën làkk yu bare ak waxinu Senegaal, du baat bu Faranse.',
  },
  {
    code: 'fr',
    labelFr: 'Français',
    labelWo: 'Faranse',
    nativeName: 'Français',
    bcp47: 'fr-FR',
  },
  {
    code: 'en',
    labelFr: 'Anglais',
    labelWo: 'Angale',
    nativeName: 'English',
    bcp47: 'en-US',
  },
  {
    code: 'ar',
    labelFr: 'Arabe',
    labelWo: 'Araab',
    nativeName: 'العربية',
    bcp47: 'ar-SA',
    rtl: true,
  },
  {
    code: 'es',
    labelFr: 'Espagnol',
    labelWo: 'Español',
    nativeName: 'Español',
    bcp47: 'es-ES',
  },
  {
    code: 'pt',
    labelFr: 'Portugais',
    labelWo: 'Portugees',
    nativeName: 'Português',
    bcp47: 'pt-PT',
  },
  {
    code: 'de',
    labelFr: 'Allemand',
    labelWo: 'Almaañ',
    nativeName: 'Deutsch',
    bcp47: 'de-DE',
  },
  {
    code: 'it',
    labelFr: 'Italien',
    labelWo: 'Italiyeŋ',
    nativeName: 'Italiano',
    bcp47: 'it-IT',
  },
  {
    code: 'zh',
    labelFr: 'Chinois (Mandarin)',
    labelWo: 'Sinuwaa',
    nativeName: '中文',
    bcp47: 'zh-CN',
  },
  {
    code: 'tr',
    labelFr: 'Turc',
    labelWo: 'Tirk',
    nativeName: 'Türkçe',
    bcp47: 'tr-TR',
  },
];

export function getLanguageInfo(code: string): SupportedLanguage {
  const clean = (code || 'auto').trim().toLowerCase();
  const found = SUPPORTED_LANGUAGES.find((l) => l.code === clean);
  if (found) return found;
  return {
    code: clean,
    labelFr: code,
    labelWo: code,
    nativeName: code,
    bcp47: clean,
  };
}

/**
 * Lightweight, deterministic language detector for automatic routing & matching TTS.
 * Prioritizes Senegalese Wolof (and Wolof-French mix), Arabic, Chinese, Turkish,
 * German, Spanish, Portuguese, Italian, French, and English.
 */
export function detectTextLanguage(text: string): string {
  const sample = (text || '').trim();
  if (!sample) return 'auto';

  // Script-based detection first (Arabic, Chinese)
  const arabicMatches = sample.match(/[\u0600-\u06FF\u0750-\u077F]/g);
  if (arabicMatches && arabicMatches.length >= 2) return 'ar';
  const chineseMatches = sample.match(/[\u4E00-\u9FFF]/g);
  if (chineseMatches && chineseMatches.length >= 2) return 'zh';

  const lower = sample.toLowerCase();
  const padded = ` ${lower.replace(/[.,!?;:()"'’`«»¿¡\n\r\-_/\\*]+/g, ' ')} `;

  const countMarkers = (markers: string[], weight = 2) => {
    let score = 0;
    for (const m of markers) {
      if (padded.includes(m)) score += weight;
    }
    return score;
  };

  // Senegalese Wolof unambiguous markers
  const wolofMarkers = [
    ' nanga ', ' na nga ', ' mangi ', ' maangi ', ' jërëjëf ', ' jerejef ',
    ' salaamaleekum ', ' salamalekum ', ' amul ', ' dëgg ', ' degg ',
    ' ndax ', ' ñaata ', ' naata ', ' santiyee ', ' bëgg ', ' begg ',
    ' dama ', ' xam ', ' ndox ', ' defar ', ' baax ', ' mi ngi ', ' mingi ',
    ' waaw ', ' déedéet ', ' deedeet ', ' liggéey ', ' liggeey ', ' tabax ',
    ' kiliyaan ', ' sima ', ' xeer ', ' mën ', ' am na ', ' léegi ', ' leegi ',
    ' beneen ', ' yàlla ', ' yalla ', ' dafa ', ' laaj ', ' tontu ', ' fii ',
    ' mooy ', ' nguir ', ' ngir ', ' xaaral ', ' demal ', ' waxal ', ' bindal ',
    ' ñu ', ' saaku ', ' gëna ', ' gena ', ' maay ', ' lan mooy ', ' naka ',
    ' ci ', ' ak ', ' bi ', ' yi ', ' gi ', ' ngi ', ' naa ', ' nga ', ' bu ', ' yu ',
  ];
  let woMarkerHits = 0;
  for (const m of wolofMarkers) {
    if (padded.includes(m)) woMarkerHits += 1;
  }
  const woUniqueChars = (sample.match(/[ëŋËŊ]/g) || []).length;
  const woNChar = (sample.match(/[ñÑ]/g) || []).length;
  const woScore = woMarkerHits * 2 + woUniqueChars * 2 + (woMarkerHits > 0 ? woNChar : 0);

  // French markers (words + French-specific diacritics excluding shared/ambiguous alone)
  const frenchMarkers = [
    ' bonjour ', ' salut ', ' merci ', ' devis ', ' chantier ', ' béton ',
    ' combien ', ' comment ', ' pourquoi ', ' quel ', ' quelle ', ' quels ', ' quelles ',
    ' pour ', ' avec ', ' dans ', ' est ', ' sont ', ' une ', ' des ', ' les ', ' aux ',
    ' puis ', ' bâtiment ', ' facture ', ' client ', ' calculer ', ' traduit ', ' explique ',
    ' réponse ', ' réponses ', ' ciment ', ' eau ', ' poteau ', ' sacs ', ' dosage ',
    ' faut ', ' vous ', ' nous ', ' cette ', ' votre ', ' voici ', ' fait ', ' sécurité ',
    ' résistance ', ' coffrage ', ' décoffrage ',
  ];
  const frMarkerHits = frenchMarkers.filter((m) => padded.includes(m)).length;
  const frChars = (sample.match(/[éèêàâîïôùûçÉÈÊÀÂÎÏÔÙÛÇ]/g) || []).length;
  const frScore = frMarkerHits * 2 + Math.min(frChars, 4);

  // English markers
  const englishMarkers = [
    ' hello ', ' hi ', ' please ', ' thanks ', ' thank ', ' quote ', ' invoice ',
    ' concrete ', ' construction ', ' how ', ' what ', ' why ', ' when ', ' where ',
    ' which ', ' could ', ' would ', ' should ', ' calculate ', ' explain ', ' translate ',
    ' the ', ' is ', ' are ', ' with ', ' from ', ' for ', ' and ', ' you ', ' your ',
    ' based ', ' mandatory ', ' site ', ' weight ', ' pounds ', ' mixing ', ' safety ',
  ];
  const enScore = countMarkers(englishMarkers, 2);

  // Turkish markers (ONLY truly unique Turkish characters ğ ş ı İ — NEVER ç alone!)
  const trUniqueChars = (sample.match(/[ğşşıİĞŞ]/g) || []).length;
  const trMarkers = [
    ' merhaba ', ' teşekkür ', ' teşekkürler ', ' fiyat ', ' teklif ', ' şantiye ',
    ' nasıl ', ' nedir ', ' için ', ' kaç ', ' çimento ', ' evet ', ' hayır ', ' lütfen ',
    ' ve ', ' bir ', ' bu ', ' ile ',
  ];
  const trScore = trUniqueChars * 3 + countMarkers(trMarkers, 2);

  // German markers
  const deUniqueChars = (sample.match(/ß/g) || []).length;
  const deMarkers = [
    ' hallo ', ' danke ', ' baustelle ', ' kostenvoranschlag ', ' bitte ', ' wieviel ',
    ' warum ', ' und ', ' ist ', ' das ', ' eine ', ' nicht ', ' mit ', ' für ',
  ];
  const deScore = deUniqueChars * 3 + countMarkers(deMarkers, 2);

  // Spanish markers
  const esUniqueChars = (sample.match(/[¿¡]/g) || []).length;
  const esMarkers = [
    ' hola ', ' gracias ', ' presupuesto ', ' obra ', ' cuánto ', ' cómo ', ' qué ',
    ' dónde ', ' por favor ', ' está ', ' para ', ' hormigón ', ' cemento ', ' los ', ' las ',
  ];
  const esScore = esUniqueChars * 3 + countMarkers(esMarkers, 2);

  // Portuguese markers
  const ptUniqueChars = (sample.match(/[ãõÃÕ]/g) || []).length;
  const ptMarkers = [
    ' olá ', ' obrigado ', ' obrigada ', ' orçamento ', ' obra ', ' quanto ', ' não ',
    ' está ', ' por favor ', ' para ', ' cimento ', ' concreto ', ' você ',
  ];
  const ptScore = ptUniqueChars * 3 + countMarkers(ptMarkers, 2);

  // Italian markers
  const itMarkers = [
    ' ciao ', ' grazie ', ' preventivo ', ' cantiere ', ' quanto ', ' dove ',
    ' per favore ', ' pronto ', ' sono ', ' calcestruzzo ', ' cemento ', ' della ', ' degli ',
  ];
  const itScore = countMarkers(itMarkers, 2);

  // Genuine Wolof-French code-switching (substantial French grammar + Wolof markers)
  if (woMarkerHits >= 1 && frMarkerHits >= 2 && woScore >= 2 && frScore >= 4 && woScore <= frScore * 2) {
    // Check if French is just technical BTP nouns inside a long Wolof answer vs true bilingual sentence
    if (woMarkerHits >= 4 && frMarkerHits <= 3) {
      return 'wo';
    }
    return 'wo+fr';
  }

  const candidates: Array<{ code: string; score: number }> = [
    { code: 'wo', score: woScore },
    { code: 'fr', score: frScore },
    { code: 'en', score: enScore },
    { code: 'tr', score: trScore },
    { code: 'de', score: deScore },
    { code: 'es', score: esScore },
    { code: 'pt', score: ptScore },
    { code: 'it', score: itScore },
  ];

  candidates.sort((a, b) => b.score - a.score);
  if (candidates[0].score > 0) {
    return candidates[0].code;
  }
  return 'auto';
}
