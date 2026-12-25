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
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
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
  ogg: 'audio/ogg',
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

/**
 * Moves (or copies across filesystems) an already-written temp file into the
 * media store without buffering the entire file in RAM.
 */
export function saveMediaFromFilePath(sourcePath: string, mimeTypeRaw: string): StoredMediaMeta {
  ensureDir();
  const normalizedMime = mimeTypeRaw.split(';')[0].trim().toLowerCase();
  const ext = ALLOWED_EXTENSIONS[normalizedMime] || 'bin';
  const safeMime = EXT_TO_MIME[ext] || 'application/octet-stream';
  const assetId = `m_${crypto.randomUUID().replace(/-/g, '')}`;
  const fileName = `${assetId}.${ext}`;
  const fullPath = path.join(MEDIA_DIR, fileName);
  try {
    fs.renameSync(sourcePath, fullPath);
  } catch {
    fs.copyFileSync(sourcePath, fullPath);
    try {
      fs.unlinkSync(sourcePath);
    } catch {
      // ignore temp cleanup failure
    }
  }
  const stat = fs.statSync(fullPath);
  return {
    assetId,
    mimeType: safeMime,
    ext,
    sizeBytes: stat.size,
    url: `/api/media/${assetId}`,
  };
}

/**
 * Checks whether a MIME type is allowed for streaming media uploads.
 */
export function isAllowedMediaMime(mimeTypeRaw: string): boolean {
  const normalizedMime = mimeTypeRaw.split(';')[0].trim().toLowerCase();
  return Boolean(ALLOWED_EXTENSIONS[normalizedMime]);
}

/**
 * Streams a Node readable request directly to disk inside .studio-media,
 * enforcing maxBytes so huge 15-20+ minute videos don't exhaust memory.
 */
export function streamRequestToMedia(
  stream: NodeJS.ReadableStream,
  mimeTypeRaw: string,
  maxBytes: number,
): Promise<StoredMediaMeta> {
  ensureDir();
  const normalizedMime = mimeTypeRaw.split(';')[0].trim().toLowerCase();
  const ext = ALLOWED_EXTENSIONS[normalizedMime];
  if (!ext) {
    return Promise.reject(new Error('Unsupported file format. Try MP4, MOV, WebM, WAV, MP3, or M4A.'));
  }
  const safeMime = EXT_TO_MIME[ext] || 'application/octet-stream';
  const assetId = `m_${crypto.randomUUID().replace(/-/g, '')}`;
  const fullPath = path.join(MEDIA_DIR, `${assetId}.${ext}`);

  return new Promise<StoredMediaMeta>((resolve, reject) => {
    let total = 0;
    let settled = false;
    const out = fs.createWriteStream(fullPath);

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      out.destroy();
      try {
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      } catch {
        // ignore cleanup error
      }
      reject(err);
    };

    stream.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        fail(
          new Error(
            `File exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
          ),
        );
      }
    });

    stream.on('error', (err) => fail(err instanceof Error ? err : new Error('Upload stream failed.')));
    out.on('error', (err) => fail(err instanceof Error ? err : new Error('Could not write uploaded file.')));
    out.on('finish', () => {
      if (settled) return;
      if (total === 0) {
        fail(new Error('Empty file received.'));
        return;
      }
      settled = true;
      resolve({
        assetId,
        mimeType: safeMime,
        ext,
        sizeBytes: total,
        url: `/api/media/${assetId}`,
      });
    });

    stream.pipe(out);
  });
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
