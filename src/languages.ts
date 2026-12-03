export interface SupportedLanguage {
  code: string;
  labelFr: string;
  labelWo: string;
  nativeName: string;
  bcp47: string;
  rtl?: boolean;
  priority?: boolean;
}

export const OFFICIAL_BANNER_URL =
  '/assets/aistudio/file_00000000dcfc8210afafae961cad143f_44e91b74.png';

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
    labelFr: 'Wolof (Sénégal) ★',
    labelWo: 'Wolof (Senegaal) ★',
    nativeName: 'Wolof',
    bcp47: 'wo-SN',
    priority: true,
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
    labelFr: 'Chinois (中文)',
    labelWo: 'Sinuwaa (中文)',
    nativeName: '中文',
    bcp47: 'zh-CN',
  },
  {
    code: 'tr',
    labelFr: 'Turc (Türkçe)',
    labelWo: 'Tirk (Türkçe)',
    nativeName: 'Türkçe',
    bcp47: 'tr-TR',
  },
];

export const VOICE_PRESETS = [
  { id: 'Kore', gender: 'female' as const, labelFr: 'Voix Féminine (Claire)', labelWo: 'Baatu Jigéen (Leer)' },
  { id: 'Zephyr', gender: 'female' as const, labelFr: 'Voix Féminine (Douce)', labelWo: 'Baatu Jigéen (Noy)' },
  { id: 'Puck', gender: 'male' as const, labelFr: 'Voix Masculine (Dynamique)', labelWo: 'Baatu Góor (Gaaw)' },
  { id: 'Charon', gender: 'male' as const, labelFr: 'Voix Masculine (Posée)', labelWo: 'Baatu Góor (Dal)' },
];

export const SPEECH_RATES = [0.75, 1.0, 1.25, 1.5] as const;

export function getLanguageByCode(code: string): SupportedLanguage {
  const clean = (code || 'auto').trim().toLowerCase();
  if (clean === 'wo+fr') {
    return {
      code: 'wo+fr',
      labelFr: 'Wolof + Français',
      labelWo: 'Wolof + Faranse',
      nativeName: 'Wolof-FR',
      bcp47: 'wo-SN',
      priority: true,
    };
  }
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === clean) || {
      code: clean,
      labelFr: code,
      labelWo: code,
      nativeName: code,
      bcp47: clean,
    }
  );
}
