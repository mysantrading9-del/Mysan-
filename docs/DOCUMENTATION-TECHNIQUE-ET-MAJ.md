# Documentation Technique, Modularité & Mises à Jour — ENTREPRISE MYSAN BÂTIMENT

## 1. Architecture modulaire du projet
```text
├── server.ts                  # Point d'entrée Express + Vite + routes API
├── server/
│   ├── adminAuth.ts           # Auth Admin (scrypt + sel, rate-limit, jetons HMAC-SHA256)
│   ├── configStore.ts         # Configuration centralisée distante (data/config.json)
│   ├── btpStorage.ts          # Persistance & fusion timestamp BTP (data/btp.json)
│   ├── storage.ts             # Historique conversations MYSAN IA (data/conversations.json)
│   ├── gemini.ts              # Client Gemini serveur + modèles + prompt système BTP/FR/WO
│   ├── files.ts               # Parseur sécurisé PDF, DOCX, TXT, Images
│   ├── webSearch.ts           # Recherche Web de secours anti-SSRF
│   └── androidBuilder.ts      # Générateur d'archive ZIP du projet Android + docs
├── src/
│   ├── App.tsx                # Shell Super App (bascule MYSAN IA / GESTION BTP + Sync auto)
│   ├── services/btpLocalStore.ts # Store offline localStorage + calculs BTP déterministes
│   ├── components/
│   │   ├── BtpWorkspace.tsx   # Interface complète Devis, Factures, Calculs, Chantiers, Clients
│   │   ├── AdminModal.tsx     # Console Admin distante (sans recompilation)
│   │   ├── Sidebar.tsx        # Navigation unifiée + langue FR/WO + téléchargement Android
│   │   ├── ChatMessageBubble.tsx
│   │   ├── TranslatorModal.tsx
│   │   └── VoiceRecorderButton.tsx
│   ├── i18n.ts                # Dictionnaire Français / Wolof simple
│   └── types.ts               # Types partagés Super App
├── android/                   # Projet Android Gradle prêt à compiler (minSdk 26 / targetSdk 35)
├── .github/workflows/         # Pipeline CI GitHub Actions pour compiler l'APK Release
└── docs/                      # Documentation fusion, compatibilité Android et maintenance
```

## 2. Comment faire évoluer la Super App sans tout casser

### A. Mises à jour sans recompilation (via la console Admin)
1. Ouvrir **Admin** dans la barre latérale de l’application.
2. Lors de la première ouverture, définir un mot de passe administrateur robuste (8+ caractères), ou définir `MYSAN_ADMIN_PASSCODE` dans les variables d’environnement du serveur.
3. Modifier en direct :
   - Les coordonnées de l’entreprise (nom, signature DG, téléphone, email, adresse, NINEA, taux TVA par défaut, devise).
   - L’activation/désactivation de chaque module (`webSearch`, `translator`, `voice`, `btpCalculators`, `btpBilling`, `btpClientsProjects`).
   - Le modèle IA par défaut (`mysan-balanced`, `mysan-fast`, `mysan-deep`).
   - Une directive système personnalisée (tarifs internes, consignes chantier, règles de devis).

### B. Ajouter un nouveau module BTP ou IA
1. **Côté BTP** : ajouter les champs dans `src/types.ts` et `server/btpStorage.ts` (avec fonction `sanitize*`), puis créer un nouvel onglet dans `src/components/BtpWorkspace.tsx`.
2. **Côté IA / Nouveau fournisseur** : modifier uniquement `server/gemini.ts` (`MODEL_PRESETS` et `getAiClient`) et ajouter le sélecteur correspondant ; l’interface et la gestion BTP restent inchangées.

## 3. Sauvegarde GitHub & Compilation APK Release

### Pousser ce dépôt Git local vers GitHub
Le dépôt Git local est initialisé sur la branche `main` avec le tag `v2.0.0`. Pour le connecter à votre compte GitHub :
```bash
git remote add origin https://github.com/<VOTRE-COMPTE>/entreprise-mysan-batiment.git
git push -u origin main --tags
```

### Compiler l’APK Release signé
**Option 1 — Automatique via GitHub Actions (recommandée si vous n’avez pas Android Studio)** :
1. Poussez le projet sur GitHub.
2. Dans **GitHub → Actions → Build Android APK Release**, lancez le workflow (ou créez un tag `v2.x.x`).
3. Téléchargez l’artefact APK généré dans l’onglet **Actions** ou **Releases**.

**Option 2 — En local avec Android Studio / JDK 17+** :
```bash
npm install
npm run build
# Télécharger ou ouvrir le dossier android/
cd android
./gradlew assembleRelease
# L'APK se trouve dans : android/app/build/outputs/apk/release/
```

## 4. Variables d’environnement requises côté serveur
- `GEMINI_API_KEY` : clé API Gemini (obligatoire pour les fonctions IA en ligne).
- `APP_URL` : URL HTTPS publique de l’application (utilisée aussi dans `capacitor.config.ts`).
- `MYSAN_ADMIN_PASSCODE` *(optionnel)* : mot de passe Admin fixe par environnement (sinon initialisable à la première connexion via l’écran Admin).
- `SESSION_SECRET` *(optionnel)* : secret de signature des jetons Admin entre redémarrages.
