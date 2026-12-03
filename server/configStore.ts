import fs from 'fs';
import path from 'path';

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

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CONFIG_FILE = path.resolve(DATA_DIR, 'config.json');

export const DEFAULT_SERVICES: string[] = [
  'Construction de bâtiments résidentiels, villas et immeubles (gros œuvre & second œuvre)',
  'Rénovation, extension, réhabilitation et maintenance de bâtiments',
  'Études techniques, métrés, devis quantitatifs/estimatifs et plans d’exécution',
  'Maçonnerie, béton armé, carrelage, peinture, plomberie et travaux de finition',
  'Gestion et suivi professionnel de chantiers BTP',
];

export const DEFAULT_APP_CONFIG: AppConfig = {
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
  companyServices: DEFAULT_SERVICES,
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
  updatedAt: new Date().toISOString(),
  changelog: [
    {
      version: '2.2.0',
      date: '2026-12-03',
      summary:
        'Intégration officielle permanente (Touba Alieu, Diourbel, RCCM, NINEA), géolocalisation GPS avec consentement et carte Google Maps, espace client isolé (contrats, paiements, devis, factures, chantiers) et assistant IA connecté aux données réelles.',
    },
    {
      version: '2.0.0',
      date: '2026-12-03',
      summary:
        'Super App unifiée ENTREPRISE MYSAN BÂTIMENT : fusion de MYSAN IA et de la suite de gestion BTP hors-ligne (Devis, Factures, Calculs matériaux, Clients, Chantiers, Synchronisation et Espace Admin).',
    },
    {
      version: '1.0.0',
      date: '2026-12-03',
      summary:
        'Version initiale MYSAN AI : chat multimodal, recherche Web avec sources, PDF/DOCX/TXT, voix STT/TTS, code, maths et traduction FR/WO/EN/AR.',
    },
  ],
};

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function writeConfigAtomically(cfg: AppConfig): void {
  ensureDir();
  const tmpFile = path.resolve(DATA_DIR, `config.${Date.now()}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Chemin invalide.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(cfg, null, 2), 'utf-8');
  fs.renameSync(tmpFile, CONFIG_FILE);
}

export function getAppConfig(): AppConfig {
  ensureDir();
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8')) as Partial<AppConfig>;
      let needsPersist = false;

      // Migrate legacy placeholder values automatically to verified official company data
      const cleanPhone =
        parsed.companyPhone === '+221 77 000 00 00' ? '' : (parsed.companyPhone ?? DEFAULT_APP_CONFIG.companyPhone);
      const cleanAddress =
        !parsed.companyAddress || parsed.companyAddress === 'Dakar, Sénégal'
          ? DEFAULT_APP_CONFIG.companyAddress
          : parsed.companyAddress;
      const cleanNinea =
        !parsed.companyNinea || parsed.companyNinea.includes('à compléter')
          ? DEFAULT_APP_CONFIG.companyNinea
          : parsed.companyNinea;
      const cleanRccm = parsed.companyRccm || DEFAULT_APP_CONFIG.companyRccm;
      const cleanWebsite = parsed.companyWebsite || DEFAULT_APP_CONFIG.companyWebsite;
      const cleanEmail = parsed.companyEmail || DEFAULT_APP_CONFIG.companyEmail;

      if (
        cleanPhone !== parsed.companyPhone ||
        cleanAddress !== parsed.companyAddress ||
        cleanNinea !== parsed.companyNinea ||
        parsed.version !== DEFAULT_APP_CONFIG.version
      ) {
        needsPersist = true;
      }

      const merged: AppConfig = {
        ...DEFAULT_APP_CONFIG,
        ...parsed,
        version: DEFAULT_APP_CONFIG.version,
        companyPhone: cleanPhone,
        companyAddress: cleanAddress,
        companyNinea: cleanNinea,
        companyRccm: cleanRccm,
        companyWebsite: cleanWebsite,
        companyEmail: cleanEmail,
        companyServices:
          Array.isArray(parsed.companyServices) && parsed.companyServices.length > 0
            ? parsed.companyServices.map((s) => String(s).slice(0, 200)).filter(Boolean)
            : DEFAULT_SERVICES,
        features: {
          ...DEFAULT_APP_CONFIG.features,
          ...(parsed.features || {}),
        },
        changelog: DEFAULT_APP_CONFIG.changelog,
      };

      if (needsPersist) {
        writeConfigAtomically(merged);
      }
      return merged;
    }
  } catch {
    // Fallback to defaults and persist
  }

  writeConfigAtomically(DEFAULT_APP_CONFIG);
  return DEFAULT_APP_CONFIG;
}

export function updateAppConfig(patch: Partial<AppConfig>): AppConfig {
  const current = getAppConfig();
  const next: AppConfig = {
    ...current,
    companyName: typeof patch.companyName === 'string' ? patch.companyName.slice(0, 120) : current.companyName,
    signature: typeof patch.signature === 'string' ? patch.signature.slice(0, 100) : current.signature,
    companyPhone: typeof patch.companyPhone === 'string' ? patch.companyPhone.slice(0, 60) : current.companyPhone,
    companyEmail: typeof patch.companyEmail === 'string' ? patch.companyEmail.slice(0, 120) : current.companyEmail,
    companyAddress: typeof patch.companyAddress === 'string' ? patch.companyAddress.slice(0, 180) : current.companyAddress,
    companyWebsite: typeof patch.companyWebsite === 'string' ? patch.companyWebsite.slice(0, 140) : current.companyWebsite,
    companyRccm: typeof patch.companyRccm === 'string' ? patch.companyRccm.slice(0, 80) : current.companyRccm,
    companyNinea: typeof patch.companyNinea === 'string' ? patch.companyNinea.slice(0, 80) : current.companyNinea,
    companyServices: Array.isArray(patch.companyServices)
      ? patch.companyServices
          .map((s) => String(s).trim().slice(0, 200))
          .filter(Boolean)
          .slice(0, 20)
      : current.companyServices,
    defaultTvaPercent:
      typeof patch.defaultTvaPercent === 'number' && patch.defaultTvaPercent >= 0 && patch.defaultTvaPercent <= 30
        ? patch.defaultTvaPercent
        : current.defaultTvaPercent,
    currency: typeof patch.currency === 'string' ? patch.currency.slice(0, 12) : current.currency,
    accentTheme:
      patch.accentTheme === 'blue-orange' || patch.accentTheme === 'navy-amber' || patch.accentTheme === 'slate-orange'
        ? patch.accentTheme
        : current.accentTheme,
    defaultModelPresetId:
      typeof patch.defaultModelPresetId === 'string'
        ? patch.defaultModelPresetId.slice(0, 40)
        : current.defaultModelPresetId,
    welcomeHeadlineFr:
      typeof patch.welcomeHeadlineFr === 'string'
        ? patch.welcomeHeadlineFr.slice(0, 140)
        : current.welcomeHeadlineFr,
    welcomeHeadlineWo:
      typeof patch.welcomeHeadlineWo === 'string'
        ? patch.welcomeHeadlineWo.slice(0, 140)
        : current.welcomeHeadlineWo,
    customSystemAddendum:
      typeof patch.customSystemAddendum === 'string'
        ? patch.customSystemAddendum.slice(0, 1500)
        : current.customSystemAddendum,
    features: {
      webSearch: typeof patch.features?.webSearch === 'boolean' ? patch.features.webSearch : current.features.webSearch,
      translator: typeof patch.features?.translator === 'boolean' ? patch.features.translator : current.features.translator,
      voice: typeof patch.features?.voice === 'boolean' ? patch.features.voice : current.features.voice,
      btpCalculators:
        typeof patch.features?.btpCalculators === 'boolean'
          ? patch.features.btpCalculators
          : current.features.btpCalculators,
      btpBilling:
        typeof patch.features?.btpBilling === 'boolean' ? patch.features.btpBilling : current.features.btpBilling,
      btpClientsProjects:
        typeof patch.features?.btpClientsProjects === 'boolean'
          ? patch.features.btpClientsProjects
          : current.features.btpClientsProjects,
    },
    updatedAt: new Date().toISOString(),
  };

  writeConfigAtomically(next);
  return next;
}
