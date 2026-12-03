import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

const ROOT_DIR = process.cwd();

function addDirectoryToZip(zip: JSZip, dirPath: string, zipBase: string): void {
  const resolved = path.resolve(dirPath);
  if (!fs.existsSync(resolved)) return;
  const entries = fs.readdirSync(resolved, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'build' || entry.name === '.gradle' || entry.name === 'node_modules') {
      continue;
    }
    const fullPath = path.resolve(resolved, entry.name);
    if (!fullPath.startsWith(ROOT_DIR + path.sep)) continue;
    const targetZipPath = zipBase ? `${zipBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      addDirectoryToZip(zip, fullPath, targetZipPath);
    } else if (entry.isFile()) {
      zip.file(targetZipPath, fs.readFileSync(fullPath));
    }
  }
}

export async function buildAndroidProjectZip(): Promise<Buffer> {
  const zip = new JSZip();
  addDirectoryToZip(zip, path.resolve(ROOT_DIR, 'android'), 'android');
  addDirectoryToZip(zip, path.resolve(ROOT_DIR, '.github'), '.github');
  addDirectoryToZip(zip, path.resolve(ROOT_DIR, 'docs'), 'docs');

  const capConfig = path.resolve(ROOT_DIR, 'capacitor.config.ts');
  if (fs.existsSync(capConfig)) {
    zip.file('capacitor.config.ts', fs.readFileSync(capConfig));
  }

  zip.file(
    'README-ANDROID-APK.md',
    `# MYSAN AI — Compilation Android APK Release\n\n` +
      `Propriétaire : ENTREPRISE MYSAN BÂTIMENT\n` +
      `Signature : DG Cheikhouna Tall\n\n` +
      `## Prérequis locaux\n` +
      `- Java JDK 17\n` +
      `- Android SDK (API 35)\n` +
      `- Gradle 8.9 (ou Android Studio)\n\n` +
      `## Compiler l'APK Release\n` +
      `1. Ouvrez le dossier \`android/\` dans Android Studio (ou en ligne de commande).\n` +
      `2. Exécutez : \`gradle assembleRelease\`\n` +
      `3. L'APK généré se trouve dans \`android/app/build/outputs/apk/release/\`.\n\n` +
      `## Compilation automatique (GitHub Actions)\n` +
      `Le workflow \`.github/workflows/android-release.yml\` compile automatiquement l'APK Release à chaque push.\n`
  );

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
