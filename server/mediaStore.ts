import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const MEDIA_DIR = path.resolve('.studio-media');

const ALLOWED_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
};

const EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
};

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{8,100}$/;

function ensureDir() {
  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
}

export interface StoredMediaMeta {
  assetId: string;
  mimeType: string;
  ext: string;
  sizeBytes: number;
  url: string;
}

export function saveMediaBuffer(buffer: Buffer, mimeTypeRaw: string): StoredMediaMeta {
  ensureDir();
  const normalizedMime = mimeTypeRaw.split(';')[0].trim().toLowerCase();
  const ext = ALLOWED_EXTENSIONS[normalizedMime] || 'bin';
  const safeMime = EXT_TO_MIME[ext] || 'application/octet-stream';
  const assetId = `m_${crypto.randomUUID().replace(/-/g, '')}`;
  const fileName = `${assetId}.${ext}`;
  const fullPath = path.join(MEDIA_DIR, fileName);
  fs.writeFileSync(fullPath, buffer);
  return {
    assetId,
    mimeType: safeMime,
    ext,
    sizeBytes: buffer.length,
    url: `/api/media/${assetId}`,
  };
}

export function readMediaFile(
  assetId: string,
): { filePath: string; mimeType: string; ext: string; sizeBytes: number } | null {
  if (!SAFE_ID_REGEX.test(assetId)) return null;
  ensureDir();
  const entries = fs.readdirSync(MEDIA_DIR);
  const match = entries.find((name) => name.startsWith(`${assetId}.`));
  if (!match) return null;
  const fullPath = path.resolve(MEDIA_DIR, match);
  if (!fullPath.startsWith(MEDIA_DIR + path.sep)) return null;
  const ext = path.extname(match).slice(1).toLowerCase();
  const stat = fs.statSync(fullPath);
  return {
    filePath: fullPath,
    mimeType: EXT_TO_MIME[ext] || 'application/octet-stream',
    ext,
    sizeBytes: stat.size,
  };
}

export function deleteMediaFile(assetId: string): boolean {
  const info = readMediaFile(assetId);
  if (!info) return false;
  try {
    fs.unlinkSync(info.filePath);
    return true;
  } catch {
    return false;
  }
}
