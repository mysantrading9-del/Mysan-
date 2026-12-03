# Compatibilité Android (Android 8 à Android 16) — ENTREPRISE MYSAN BÂTIMENT

## 1. Configuration SDK & Architecture retenue
- **`minSdkVersion` : 26 (Android 8.0 Oreo)** — couvre Android 8, 9, 10, 11, 12, 13, 14, 15 et 16 (~97 %+ du parc Android actif en Afrique de l’Ouest, y compris TECNO, Infinix, Samsung, Xiaomi, Redmi, Oppo, Vivo, Motorola).
- **`targetSdkVersion` / `compileSdkVersion` : 35 (Android 15)** — compatible avec les appareils Android 15 et Android 16 et conforme aux exigences Google Play actuelles.
- **`multiDexEnabled true`** activé pour prévenir les limites 64K sur appareils Android 8–10.
- **Accélération matérielle (`android:hardwareAccelerated="true"`)** activée dans `AndroidManifest.xml`.
- **Sécurité réseau (`usesCleartextTraffic="false"`, `network_security_config.xml`)** : seul HTTPS est autorisé ; les liens externes s’ouvrent via `Intent` Android contrôlé (`https://` uniquement).

## 2. Optimisations petits écrans, faible RAM et connexions lentes / hors ligne
1. **Économie de RAM & batterie (`MainActivity.java`)** :
   - WebView unique légère, sans services en arrière-plan gourmands ni polling réseau permanent.
   - `onPause()` / `onResume()` / `onDestroy()` gérés proprement pour mettre en pause les minuteurs WebView et libérer la mémoire à la fermeture.
2. **Résilience réseau (`LOAD_CACHE_ELSE_NETWORK`)** :
   - `isNetworkAvailable()` détecte en natif (API `NetworkCapabilities` sur Android 6+) l’état Internet au lancement.
   - En l’absence de connexion, la WebView charge immédiatement la version en cache (`LOAD_CACHE_ELSE_NETWORK`) afin que l’espace **GESTION BTP** reste utilisable sur chantier sans réseau.
   - Côté Web/PWA (`vite-plugin-pwa` / Workbox), les ressources statiques et polices sont mises en cache pour un démarrage rapide même en 2G/3G.
3. **Ergonomie tactile mobile** :
   - Navigation inférieure dédiée sur mobile + bascule claire **MYSAN IA ↔ GESTION BTP**.
   - Zones tactiles `>= 44px`, typographie lisible avec chiffres alignés (`tabular-nums`), prise en charge `viewport-fit=cover` pour encoches et barres gestuelles (Android 10–16).

## 3. Ce qui est vérifié vs ce qui reste à tester sur matériel réel
- **Vérifié dans cet environnement Linux** : configuration Gradle (`minSdk 26`, `targetSdk 35`), manifeste Android, code Java (`MainActivity.java`), build Vite/PWA et tests API du serveur.
- **Non exécutable dans ce conteneur** (absence de JDK/Android SDK/émulateur Android et de téléphones physiques) :
  - La compilation binaire réelle de l’APK Release (`./gradlew assembleRelease`) et les tests manuels sur téléphones physiques TECNO, Infinix, Samsung, Xiaomi/Redmi, Oppo, Vivo, Motorola sous Android 8 à 16 doivent être exécutés soit sur un PC équipé d’Android Studio / JDK 17+, soit via le workflow GitHub Actions inclus (`.github/workflows/android-release.yml`).
