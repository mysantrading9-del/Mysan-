export type UiLang = 'fr' | 'wo';

export const MASCOT_IMAGE_URL =
  '/assets/aistudio/e41be6335bc0a3bffe2856bd2cdb6387d85c1a6ca846036ba63abb2a45e6ec93_b09f8152.png';

export interface Translations {
  superAppName: string;
  spaceAi: string;
  spaceBtp: string;
  adminTool: string;
  brandSubtitle: string;
  signature: string;
  newChat: string;
  history: string;
  searchHistory: string;
  noHistory: string;
  deleteConfirm: string;
  translatorTool: string;
  androidTool: string;
  securityNoteTitle: string;
  securityNoteBody: string;
  offlineBanner: string;
  offlineAiNotice: string;
  modes: {
    general: string;
    deep_research: string;
    code: string;
    math: string;
    document: string;
  };
  webSearchOn: string;
  webSearchOff: string;
  welcomeTitle: string;
  welcomeDesc: string;
  inputPlaceholder: string;
  attachFile: string;
  takePhoto: string;
  voiceStart: string;
  voiceStop: string;
  transcribing: string;
  send: string;
  copy: string;
  copied: string;
  share: string;
  shared: string;
  listen: string;
  stopAudio: string;
  loadingAudio: string;
  retry: string;
  sourcesTitle: string;
  thinking: string;
  starters: Array<{
    title: string;
    mode: 'general' | 'deep_research' | 'code' | 'math' | 'document';
    webSearch: boolean;
    prompt: string;
  }>;
  translator: {
    title: string;
    subtitle: string;
    source: string;
    target: string;
    placeholder: string;
    button: string;
    translating: string;
    resultLabel: string;
  };
  android: {
    title: string;
    subtitle: string;
    pwaTitle: string;
    pwaDesc: string;
    pwaInstallBtn: string;
    pwaInstalled: string;
    pwaAndroidGuide: string;
    pwaIosGuide: string;
    apkTitle: string;
    apkHonestNote: string;
    apkDownloadZipBtn: string;
    close: string;
  };
}

export const TRANSLATIONS: Record<UiLang, Translations> = {
  fr: {
    superAppName: 'ENTREPRISE MYSAN BÂTIMENT',
    spaceAi: 'MYSAN IA',
    spaceBtp: 'GESTION BTP',
    adminTool: 'Admin & Paramètres',
    brandSubtitle: 'ENTREPRISE MYSAN BÂTIMENT',
    signature: 'DG Cheikhouna Tall',
    newChat: 'Nouvelle discussion',
    history: 'Historique',
    searchHistory: 'Rechercher une discussion…',
    noHistory: 'Aucune conversation enregistrée pour le moment.',
    deleteConfirm: 'Supprimer cette conversation ?',
    translatorTool: 'Traducteur & Correcteur (10+ langues)',
    androidTool: 'App Android & Export APK',
    securityNoteTitle: 'Clés API protégées côté serveur',
    securityNoteBody:
      'Aucune clé API n’est exposée dans l’application Android ou Web. Toutes les requêtes passent par le serveur sécurisé.',
    offlineBanner:
      'Hors ligne — Gestion BTP (Devis, Factures, Calculs, Clients, Chantiers) 100 % disponible. L’IA en ligne nécessite Internet.',
    offlineAiNotice:
      'MYSAN IA nécessite une connexion Internet pour interroger le serveur IA. Basculez vers GESTION BTP pour travailler hors ligne.',
    modes: {
      general: 'Général',
      deep_research: 'Recherche approfondie',
      code: 'Code & Debug',
      math: 'Maths & Calculs',
      document: 'Fichiers & Images',
    },
    webSearchOn: 'Recherche Web active',
    webSearchOff: 'Recherche Web',
    welcomeTitle: 'Bonjour, je suis MYSAN IA',
    welcomeDesc:
      'Assistant intelligent multilingue d’ENTREPRISE MYSAN BÂTIMENT. Parlez ou écrivez en Wolof (prioritaire), Français, Anglais, Arabe, Espagnol, Portugais, Allemand, Italien, Chinois, Turc et bien d’autres langues.',
    inputPlaceholder: 'Posez votre question (Wolof, Français, Anglais, Arabe…), dictez au micro ou joignez un fichier…',
    attachFile: 'Joindre un fichier (Image, PDF, DOCX, TXT)',
    takePhoto: 'Prendre une photo',
    voiceStart: 'Dicter un message vocal',
    voiceStop: 'Arrêter l’enregistrement',
    transcribing: 'Transcription vocale en cours…',
    send: 'Envoyer',
    copy: 'Copier',
    copied: 'Copié',
    share: 'Partager',
    shared: 'Partagé',
    listen: 'Écouter',
    stopAudio: 'Interrompre',
    loadingAudio: 'Audio…',
    retry: 'Réessayer',
    sourcesTitle: 'Sources vérifiées',
    thinking: 'MYSAN IA analyse votre demande…',
    starters: [
      {
        title: 'Recherche & Comparaison',
        mode: 'deep_research',
        webSearch: true,
        prompt:
          'Compare les avantages, coûts et durabilité du béton armé et de la charpente métallique pour un bâtiment R+4 au Sénégal, en distinguant faits, hypothèses et recommandations.',
      },
      {
        title: 'Calculs BTP & Maths',
        mode: 'math',
        webSearch: false,
        prompt:
          'Calcule étape par étape le volume de béton (en m³) et l’estimation de sacs de ciment (dosage 350 kg/m³) pour une dalle de 14 m × 9,5 m d’épaisseur 18 cm.',
      },
      {
        title: 'Code & Correction',
        mode: 'code',
        webSearch: false,
        prompt:
          'Écris une fonction TypeScript sécurisée pour valider et calculer le montant TTC d’un devis bâtiment avec gestion des erreurs.',
      },
      {
        title: 'Wolof ↔ Français ↔ Autres',
        mode: 'general',
        webSearch: false,
        prompt:
          'Nanga def MYSAN IA ? Explique en wolof simple et en français comment bien doser le béton pour une fondation solide.',
      },
    ],
    translator: {
      title: 'Traducteur & Correcteur Multilingue',
      subtitle: 'Wolof ★ · Français · Anglais · Arabe · Espagnol · Portugais · Allemand · Italien · Chinois · Turc',
      source: 'Langue source',
      target: 'Langue cible',
      placeholder: 'Saisissez ou collez le texte à traduire…',
      button: 'Traduire maintenant',
      translating: 'Traitement en cours…',
      resultLabel: 'Résultat',
    },
    android: {
      title: 'Application Android & Export APK',
      subtitle: 'ENTREPRISE MYSAN BÂTIMENT · DG Cheikhouna Tall',
      pwaTitle: '1. Installer directement sur Android (PWA Standalone)',
      pwaDesc:
        'Installez ENTREPRISE MYSAN BÂTIMENT immédiatement sur votre téléphone Android : icône sur l’écran d’accueil, mode hors ligne pour la gestion BTP, micro et caméra.',
      pwaInstallBtn: 'Installer sur cet appareil',
      pwaInstalled: 'Application déjà installée en mode autonome.',
      pwaAndroidGuide:
        'Sur Android Chrome : appuyez sur le menu (⋮) en haut à droite, puis sélectionnez « Installer l’application » ou « Ajouter à l’écran d’accueil ».',
      pwaIosGuide:
        'Sur iPhone / iPad Safari : appuyez sur Partager, puis « Sur l’écran d’accueil ».',
      apkTitle: '2. Code source Android natif & Compilation APK Release',
      apkHonestNote:
        'Transparence technique : cet environnement serveur Web ne contient pas le SDK Android ni Java JDK 17 ; aucun fichier .apk compilé ne peut donc y être généré directement. Téléchargez le projet Android complet (.ZIP) pour compiler l’APK Release avec « gradle assembleRelease » ou via GitHub Actions.',
      apkDownloadZipBtn: 'Télécharger le projet Android (.ZIP)',
      close: 'Fermer',
    },
  },
  wo: {
    superAppName: 'ENTREPRISE MYSAN BÂTIMENT',
    spaceAi: 'MYSAN IA',
    spaceBtp: 'GESTION BTP',
    adminTool: 'Admin & Paramètres',
    brandSubtitle: 'ENTREPRISE MYSAN BÂTIMENT',
    signature: 'DG Cheikhouna Tall',
    newChat: 'Waxtaan bu bees',
    history: 'Li ñu waxoon',
    searchHistory: 'Seet ci waxtaan yi…',
    noHistory: 'Amagul waxtaan bu ñu denc.',
    deleteConfirm: 'Ndax bëgg nga far waxtaan bii ?',
    translatorTool: 'Tekki FR · WO · EN · AR',
    androidTool: 'App Android & Export APK',
    securityNoteTitle: 'Caabi API yi dañu sutura ci serveur bi',
    securityNoteBody:
      'Benn caabi API du feeñ ci telefon bi walla ci navigateur bi. Lépp ci serveur bu wóor lay jaar.',
    offlineBanner:
      'Amul Internet — Liggéeyu BTP (Devis, Factures, Xayma, Kiliyaan, Santiyee) mi ngi dox 100 %. IA ci Internet rekk lay dox.',
    offlineAiNotice:
      'MYSAN IA dafa soxla Internet ngir joxe tontu. Demal ci GESTION BTP ngir liggéey te amul Internet.',
    modes: {
      general: 'Lépp',
      deep_research: 'Seet bu xóot',
      code: 'Kod & Defar',
      math: 'Xayma (Maths)',
      document: 'Téere & Nataal',
    },
    webSearchOn: 'Seet ci Internet mi ngi dox',
    webSearchOff: 'Seet ci Internet',
    welcomeTitle: 'Salaamaleekum, man maay MYSAN IA',
    welcomeDesc:
      'Ndimbalu xel bu ENTREPRISE MYSAN BÂTIMENT. Laajal lu la neex, seetal xibaar ci Internet ak ay téere (PDF, DOCX, TXT) walla nataal, defar kod, xayma, te tekki ci Faranse, Wolof, Angale ak Araab.',
    inputPlaceholder: 'Bindal sa laaj walla booleel nataal / PDF / DOCX / TXT…',
    attachFile: 'Boole benn file (Nataal, PDF, DOCX, TXT)',
    takePhoto: 'Jël nataal',
    voiceStart: 'Wax ci mikoro bi',
    voiceStop: 'Taxawal wax ji',
    transcribing: 'Mi ngi dégglu te bind sa baat…',
    send: 'Yónnee',
    copy: 'Duppi',
    copied: 'Duppi nañu ko',
    share: 'Séddoo',
    shared: 'Séddoo nañu ko',
    listen: 'Dégglu',
    stopAudio: 'Taxawal',
    loadingAudio: 'Baat…',
    retry: 'Jéemaat',
    sourcesTitle: 'Fi xibaar yi jóge',
    thinking: 'MYSAN IA mi ngi xalaat sa tontu…',
    starters: [
      {
        title: 'Seet & Mengale',
        mode: 'deep_research',
        webSearch: true,
        prompt:
          'Mengaleel béton armé ak charpente métallique ngir tabax kër R+4 ci Senegaal : li wóor, njëg ak lu gëna yàgg.',
      },
      {
        title: 'Xayma Tabax',
        mode: 'math',
        webSearch: false,
        prompt:
          'Xaymaal ñiir-ñiir volume béton (m³) ak ñaata saaku sima (350 kg/m³) ngir benn dalle bu 14 m × 9,5 m te 18 cm.',
      },
      {
        title: 'Kod & Defar',
        mode: 'code',
        webSearch: false,
        prompt:
          'Bindal benn fonction TypeScript bu wóor ngir xayma devis bu tabax ak TVA.',
      },
      {
        title: 'Tekki Wolof ↔ Faranse',
        mode: 'general',
        webSearch: false,
        prompt:
          'Tekkil ci faranse ak angale : "Liggéey bi mi ngi dem bu baax, kaaraange liggéeykat yi mooy li njëkk."',
      },
    ],
    translator: {
      title: 'Tekki Làkk yi',
      subtitle: 'Faranse · Wolof · Angale · Araab',
      source: 'Làkk bu njëkk',
      target: 'Làkk bi ñu bëgg',
      placeholder: 'Bindal walla tegal fi kàddu yi nga bëgg tekki…',
      button: 'Tekki léegi',
      translating: 'Mi ngi tekki…',
      resultLabel: 'Li mu tekki',
    },
    android: {
      title: 'App Android & Export APK',
      subtitle: 'ENTREPRISE MYSAN BÂTIMENT · DG Cheikhouna Tall',
      pwaTitle: '1. Teg ko ci sa Android léegi (PWA)',
      pwaDesc:
        'Mën nga teg ENTREPRISE MYSAN BÂTIMENT ci sa ekran telefon Android léegi mu dox ni ap app bu dëggu, te liggéeyu BTP mi ngi dox te amul Internet.',
      pwaInstallBtn: 'Teg ko ci telefon bii',
      pwaInstalled: 'App bi teg nañu ko ba noppi ci telefon bi.',
      pwaAndroidGuide:
        'Ci Chrome Android : bësal ci (⋮) ci kaw ci ndijoor, daldi tànn « Installer l’application ».',
      pwaIosGuide: 'Ci iPhone Safari : bësal Partager, daldi tànn « Sur l’écran d’accueil ».',
      apkTitle: '2. Projet Android & Tabax APK Release',
      apkHonestNote:
        'Ci dëgg-dëgg : serveur Web bii amul Android SDK ak Java JDK 17 ; kon mëneesu fi defar benn fichier .apk ci biir. Télécharger projet Android bi lépp (.ZIP) ngir tabax APK bi ci Android Studio walla GitHub Actions (« gradle assembleRelease »).',
      apkDownloadZipBtn: 'Télécharger projet Android bi (.ZIP)',
      close: 'Tëj',
    },
  },
};
