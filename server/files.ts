import mammoth from 'mammoth';
import path from 'path';

export interface ParsedAttachment {
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf' | 'docx' | 'text';
  geminiPart:
    | { inlineData: { mimeType: string; data: string } }
    | { text: string };
}

const IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
const TEXT_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.csv',
  '.json',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.py',
  '.java',
  '.kt',
  '.html',
  '.css',
  '.sql',
  '.xml',
  '.yaml',
  '.yml',
  '.log',
]);

const MAX_TEXT_CHARS = 180000;

function hasValidImageMagicBytes(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // GIF: GIF87a or GIF89a
  const head6 = buf.subarray(0, 6).toString('ascii');
  if (head6 === 'GIF87a' || head6 === 'GIF89a') return true;
  // WEBP: RIFF....WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  return false;
}

function hasValidPdfMagicBytes(buf: Buffer): boolean {
  if (buf.length < 5) return false;
  return buf.subarray(0, 1024).toString('latin1').includes('%PDF-');
}

export async function parseUploadedFile(file: Express.Multer.File): Promise<ParsedAttachment> {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();
  const safeName = path.basename(file.originalname || 'fichier').slice(0, 160);

  if (IMAGE_MIMES.has(mime) || ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) {
    if (!hasValidImageMagicBytes(file.buffer)) {
      throw new Error(`Fichier image invalide ou corrompu (${safeName}).`);
    }
    const resolvedMime =
      mime === 'image/jpg'
        ? 'image/jpeg'
        : IMAGE_MIMES.has(mime)
          ? mime
          : ext === '.png'
            ? 'image/png'
            : ext === '.webp'
              ? 'image/webp'
              : ext === '.gif'
                ? 'image/gif'
                : 'image/jpeg';

    return {
      name: safeName,
      mimeType: resolvedMime,
      size: file.size,
      kind: 'image',
      geminiPart: {
        inlineData: {
          mimeType: resolvedMime,
          data: file.buffer.toString('base64'),
        },
      },
    };
  }

  if (mime === 'application/pdf' || ext === '.pdf') {
    if (!hasValidPdfMagicBytes(file.buffer)) {
      throw new Error(`Fichier PDF invalide ou signature %PDF- manquante (${safeName}).`);
    }
    return {
      name: safeName,
      mimeType: 'application/pdf',
      size: file.size,
      kind: 'pdf',
      geminiPart: {
        inlineData: {
          mimeType: 'application/pdf',
          data: file.buffer.toString('base64'),
        },
      },
    };
  }

  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === '.docx'
  ) {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const rawText = (result.value || '').trim();
    const truncated =
      rawText.length > MAX_TEXT_CHARS
        ? `${rawText.slice(0, MAX_TEXT_CHARS)}\n\n[... Contenu tronqué après ${MAX_TEXT_CHARS} caractères ...]`
        : rawText;

    return {
      name: safeName,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: file.size,
      kind: 'docx',
      geminiPart: {
        text: `=== DOCUMENT DOCX : ${safeName} ===\n${truncated || '(Document Word vide ou sans texte extractible)'}\n=== FIN DU DOCUMENT ===`,
      },
    };
  }

  if (mime.startsWith('text/') || TEXT_EXTENSIONS.has(ext) || mime === 'application/json') {
    const rawText = file.buffer.toString('utf-8');
    const truncated =
      rawText.length > MAX_TEXT_CHARS
        ? `${rawText.slice(0, MAX_TEXT_CHARS)}\n\n[... Fichier tronqué après ${MAX_TEXT_CHARS} caractères ...]`
        : rawText;

    return {
      name: safeName,
      mimeType: mime || 'text/plain',
      size: file.size,
      kind: 'text',
      geminiPart: {
        text: `=== FICHIER TEXTE : ${safeName} ===\n${truncated}\n=== FIN DU FICHIER ===`,
      },
    };
  }

  throw new Error(
    `Format non pris en charge (${safeName}). Formats acceptés : Images (PNG/JPG/WEBP), PDF, DOCX, TXT/Code.`
  );
}
