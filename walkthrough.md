# Security Summary

Cet audit de sécurité porte sur la Super Application unifiée **ENTREPRISE MYSAN BÂTIMENT** (combinant **MYSAN IA** et **GESTION BTP HORS LIGNE**).

### 1. Protection des clés API et secrets
- **Clé Gemini strictement côté serveur** : la variable `GEMINI_API_KEY` est lue uniquement dans `server/gemini.ts` via `process.env.GEMINI_API_KEY`. Le paquet `@google/genai` n’est importé dans aucun fichier client (`src/`), et le build client ne contient ni ne demande jamais de clé API.
- **Authentification Administrateur durcie (`server/adminAuth.ts`)** :
  - Hachage `scryptSync` avec sel aléatoire de 16 octets (`crypto.randomBytes(16)`).
  - Comparaison en temps constant (`crypto.timingSafeEqual`) sur empreintes binaires pour prévenir les attaques temporelles.
  - Limitation anti-force brute sur IP (`5` tentatives échouées max par fenêtre de 5 minutes sur `/api/admin/login`).
  - Jetons de session signés par HMAC-SHA256 (`HS256`) avec secret `SESSION_SECRET` (ou aléatoire 32 octets en mémoire au démarrage) et expiration de 12 heures, conservés uniquement en mémoire côté client (`AdminModal.tsx`, jamais dans `localStorage`).
  - Route sensible `PUT /api/admin/config` protégée par vérification stricte du jeton `Authorization: Bearer ...` (`401 Unauthorized` si absent, malformé ou expiré).

### 2. Isolation des fichiers, entrées utilisateur et rendu Markdown
- **Validation des identifiants et confinement des chemins** : `isValidConversationId` (`server/storage.ts`) et `isSafeId` (`server/btpStorage.ts`) n’autorisent que `^[a-zA-Z0-9_-]{3,64}$`. Tous les fichiers temporaires d’écriture atomique vérifient `tmpPath.startsWith(DATA_DIR + path.sep)` avant écriture/renommage.
- **Validation stricte des pièces jointes (`server/files.ts`)** : vérification par octets magiques et liste blanche d’extensions/MIME (`PNG`, `JPEG`, `WEBP`, `GIF`, `PDF`, `DOCX`, `TXT`), plafond à 15 Mo et 5 fichiers max par requête.
- **Rendu sûr (aucune injection HTML brute)** : aucune occurrence de `dangerouslySetInnerHTML`, `eval()` ou `new Function()` dans `src/` ni `server/`. Le rendu Markdown utilise `react-markdown` sans HTML brut, et les liens externes sont ouverts avec `rel="noopener noreferrer"`.
- **Assainissement des données BTP (`server/btpStorage.ts`)** : bornage systématique des longueurs de chaînes, validation des énumérations (`docType`, `status`, `category`), et plafonnement numérique (`tvaPercent` 0–50 %, `discountPercent` 0–100 %, quantités/montants `>= 0`).
- **Protection SSRF (`server/webSearch.ts`) et transport Android (`AndroidManifest.xml` / `MainActivity.java`)** : blocage des requêtes vers adresses IP privées/loopback dans la recherche Web de repli ; trafic en clair HTTP désactivé sur Android (`usesCleartextTraffic="false"`) et navigation WebView restreinte au schéma `https` pour les liens externes.

### 3. En-têtes HTTP de sécurité & dépendances
- En-têtes appliqués sur toutes les réponses Express (`server.ts`) : `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: microphone=(self), camera=(self), geolocation=()`.
- **Audit des dépendances (`bun audit`)** :
  - Aucune vulnérabilité critique dans les dépendances d’exécution directe (`katex` direct en `0.19.1`, `express` `4.21.2`, `multer` `2.5.0`, `@google/genai` `3.7.0`).
  - Deux avis indirects subsistent dans l’outillage de build/transitif : `glob`/`minimatch` sous `vite-plugin-pwa > workbox-build` (outil de compilation uniquement, non exécuté en production) et une version transitive `katex@0.16.47` dans `rehype-katex` alors que le projet installe `katex@^0.19.1`.
- **Limites d’architecture connues** : les routes `/api/btp/*` et `/api/conversations/*` sont conçues pour un poste ou une équipe d’entreprise mono-locataire dans le même environnement ; en cas de déploiement public multi-entreprises, il faudra ajouter un compte utilisateur par employé (ex. Firebase Auth) devant ces endpoints.

---

## PoC Verification

Les preuves de concept suivantes vérifient l’efficacité réelle des contrôles contre le serveur en cours d’exécution (`http://127.0.0.1:3000`) :

1. **Contrôle d’accès sur la configuration distante (`PUT /api/admin/config`)** :
   - **Test sans jeton** : `curl -s -o /dev/null -w "%{http_code}" -X PUT http://127.0.0.1:3000/api/admin/config -H "Content-Type: application/json" -d '{"companyName":"TEST"}'` → retourne `401`.
   - **Test avec mauvais jeton Bearer** : `Authorization: Bearer faux.jeton` → retourne `401`.
   - **Initialisation unique + connexion + mise à jour autorisée** : `POST /api/admin/claim` délivre un jeton HMAC-SHA256 valide, puis `PUT /api/admin/config` avec ce jeton retourne `200`, tandis qu’un second `POST /api/admin/claim` est rejeté (`400`, verrouillé après initialisation) et qu’un mauvais mot de passe sur `POST /api/admin/login` retourne `401`.

2. **Rejet des identifiants et fichiers malveillants** :
   - **Traversée de chemin sur l’historique** : `GET /api/conversations/..%2F..%2Fpackage.json` → rejeté par `isValidConversationId` avec statut `400`.
   - **Upload d’un fichier binaire non autorisé déguisé en `.pdf`** : `POST /api/chat` avec un contenu exécutable/texte arbitraire sous extension `.pdf` → rejeté avant appel IA avec code `INVALID_FILE` (absence de signature `%PDF-`).

3. **Assainissement et bornage des données BTP (`POST /api/btp/sync`)** :
   - Envoi d’un client sans `id` valide (`id: "../evil"`) et d’un devis avec `tvaPercent: 999` et `unitPrice: -5000` → l’entrée à `id` invalide est ignorée par `isSafeId`, `tvaPercent` est borné à `50`, et `unitPrice` est ramené à `0`.
