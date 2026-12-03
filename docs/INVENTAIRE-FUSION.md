# Inventaire de fusion — ENTREPRISE MYSAN BÂTIMENT

## 1. État des projets sources analysés dans le workspace
Lors de l’audit du dossier projet (`/app/applet`) :
- **Projet 1 présent sur disque** : **MYSAN AI** (code source complet créé dans ce workspace : serveur Express + Gemini + recherche Web + analyse PDF/DOCX/TXT/Image + STT/TTS + PWA + projet Android Capacitor/Gradle).
- **Projet 2 (`ENTREPRISE MYSAN BÂTIMENT`)** : aucun second dépôt ou code source BTP séparé n’existait sur le disque du conteneur.
- **Décision d’architecture sans perte** : l’intégralité des fonctionnalités de **MYSAN AI** a été conservée sans suppression ni régression, et un module complet et modulaire **GESTION ENTREPRISE MYSAN BÂTIMENT** (hors-ligne prioritaire + synchronisation sécurisée) a été conçu et intégré dans le même projet unifié.

## 2. Cartographie des modules de la Super App (`v2.0.0`)

| Espace | Module | Fichiers principaux | État |
| :--- | :--- | :--- | :--- |
| **Espace 1 : MYSAN IA** | Chat multimodal streaming, modes Général / Recherche Approfondie / Code / Maths / Documents / Traduction | `src/App.tsx`, `src/components/ChatMessageBubble.tsx`, `server/gemini.ts`, `server.ts` | Conservé + enrichi contexte BTP |
| **Espace 1 : MYSAN IA** | Recherche Web vérifiée avec sources cliquables (Grounding + repli Wikipedia/DuckDuckGo anti-SSRF) | `server/webSearch.ts`, `server.ts` | Conservé |
| **Espace 1 : MYSAN IA** | Analyse Images, PDF, DOCX, TXT (`pdfjs`/Gemini, `mammoth`) | `server/files.ts` | Conservé |
| **Espace 1 : MYSAN IA** | Reconnaissance vocale STT (`gemini-3.5-transcribe`) et réponse vocale TTS (`gemini-3.8-flash-lite-tts`) | `src/components/VoiceRecorderButton.tsx`, `server.ts` | Conservé |
| **Espace 1 : MYSAN IA** | Traducteur FR / WO / EN / AR & Historique conversations | `src/components/TranslatorModal.tsx`, `server/storage.ts` | Conservé |
| **Espace 2 : GESTION BTP** | Tableau de bord KPI (Devis, Factures FCFA, Encaissements, Export/Import JSON) | `src/components/BtpWorkspace.tsx`, `src/services/btpLocalStore.ts` | Nouveau (Offline-First) |
| **Espace 2 : GESTION BTP** | Devis & Factures FCFA dynamiques, conversion 1-clic Devis → Facture, Fiche Pro imprimable/partageable, Aide IA sur devis | `src/components/BtpWorkspace.tsx`, `src/services/btpLocalStore.ts` | Nouveau (Offline-First) |
| **Espace 2 : GESTION BTP** | Calculateurs matériaux BTP hors ligne (Béton/Ciment/Sable/Gravier/Eau, Maçonnerie agglos/mortier, Carrelage/Peinture) → 1-clic vers Devis | `src/services/btpLocalStore.ts`, `src/components/BtpWorkspace.tsx` | Nouveau (100 % Offline) |
| **Espace 2 : GESTION BTP** | Clients & Chantiers (avancement %, budget FCFA, notes terrain) | `src/components/BtpWorkspace.tsx`, `server/btpStorage.ts` | Nouveau (Offline + Sync) |
| **Transverse** | Synchronisation bidirectionnelle intelligente (`updatedAt`) & Sauvegarde/Restauration JSON | `server/btpStorage.ts`, `src/services/btpLocalStore.ts`, `server.ts` | Nouveau |
| **Transverse** | Panneau Admin sécurisé (Paramètres société, activation/désactivation de modules, modèle IA par défaut, directive IA, journal de version) | `src/components/AdminModal.tsx`, `server/adminAuth.ts`, `server/configStore.ts` | Nouveau |

## 3. Ce qui fonctionne hors ligne vs en ligne
- **100 % HORS LIGNE** (données stockées localement sur l’appareil dans `localStorage` + cache Service Worker PWA + cache WebView Android) :
  - Création, modification et consultation des **Devis et Factures** FCFA (impression / partage natif / copie).
  - **Calculateurs de matériaux BTP** (béton, maçonnerie, carrelage & peinture) et transformation en devis.
  - Gestion des **Clients** et suivi des **Chantiers**.
  - Export/Import d’archive JSON de sauvegarde.
- **CONNEXION INTERNET REQUISE** (indiqué clairement dans l’interface lorsque l’appareil est hors ligne) :
  - Réponses **MYSAN IA** (chat, vision, PDF/DOCX, voix STT/TTS, traduction, recherche Internet).
  - Synchronisation cloud/serveur entre plusieurs appareils (`/api/btp/sync`) et mise à jour des paramètres Admin distants.
