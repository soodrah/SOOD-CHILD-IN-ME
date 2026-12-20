import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { readMediaFile, saveMediaBuffer, type StoredMediaMeta } from './mediaStore.ts';

const execFileAsync = promisify(execFile);

async function probeDurationSeconds(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    { timeout: 15_000 },
  );
  const parsed = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error('Could not read media duration.');
  }
  return parsed;
}

export interface AssembleVideoOptions {
  videoAssetId: string;
  voiceAssetId?: string;
  musicAssetId?: string;
  musicVolume?: number;
  format?: 'short' | 'long_form';
}

export interface AssembleVideoResult extends StoredMediaMeta {
  durationSec: number;
  includedVoice: boolean;
  includedMusic: boolean;
}

/**
 * Loops the generated video clip to match the narration duration, mixes the
 * background music softly underneath with gentle fade-in/fade-out, and exports
 * a YouTube-ready H.264/AAC MP4 saved in `.studio-media/`.
 */
export async function assembleFinalVideo(
  options: AssembleVideoOptions,
): Promise<AssembleVideoResult> {
  const videoInfo = readMediaFile(options.videoAssetId);
  if (!videoInfo) {
    throw new Error('Video clip not found. Please generate a video clip first.');
  }
  const voiceInfo = options.voiceAssetId ? readMediaFile(options.voiceAssetId) : null;
  const musicInfo = options.musicAssetId ? readMediaFile(options.musicAssetId) : null;

  if (!voiceInfo && !musicInfo) {
    throw new Error('Generate a voiceover narration or music loop before assembling.');
  }

  const videoDuration = await probeDurationSeconds(videoInfo.filePath);
  const voiceDuration = voiceInfo ? await probeDurationSeconds(voiceInfo.filePath) : 0;
  const musicDuration = musicInfo ? await probeDurationSeconds(musicInfo.filePath) : 0;

  // Match the full narration length (+0.6s breathing tail); fallback to video/music duration.
  const rawTarget = voiceInfo
    ? voiceDuration + 0.6
    : Math.max(videoDuration, Math.min(musicDuration || 30, 30));
  const targetDuration = Math.min(Math.max(rawTarget, 3), 180);

  const isShort = options.format !== 'long_form';
  const targetW = isShort ? 1080 : 1920;
  const targetH = isShort ? 1920 : 1080;

  const safeMusicVol = Math.min(
    0.45,
    Math.max(0.04, Number.isFinite(options.musicVolume) ? Number(options.musicVolume) : 0.16),
  );
  const fadeOutStart = Math.max(0.5, targetDuration - 2.0).toFixed(2);
  const durationStr = targetDuration.toFixed(2);

  const tempOut = path.join(
    os.tmpdir(),
    `studio-final-${crypto.randomUUID().replace(/-/g, '')}.mp4`,
  );

  const args: string[] = ['-y', '-stream_loop', '-1', '-i', videoInfo.filePath];
  const filterParts: string[] = [
    `[0:v]scale=${targetW}:${targetH}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH},fps=30,format=yuv420p[vout]`,
  ];

  let nextIdx = 1;
  let voiceIdx = -1;
  let musicIdx = -1;

  if (voiceInfo) {
    args.push('-i', voiceInfo.filePath);
    voiceIdx = nextIdx++;
  }
  if (musicInfo) {
    args.push('-stream_loop', '-1', '-i', musicInfo.filePath);
    musicIdx = nextIdx++;
  }

  if (voiceIdx !== -1 && musicIdx !== -1) {
    filterParts.push(
      `[${voiceIdx}:a]aresample=48000,aformat=channel_layouts=stereo,apad=pad_dur=0.6,volume=1.0[va]`,
    );
    filterParts.push(
      `[${musicIdx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${safeMusicVol.toFixed(3)},afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=2.0[ma]`,
    );
    filterParts.push(
      `[va][ma]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]`,
    );
  } else if (voiceIdx !== -1) {
    filterParts.push(
      `[${voiceIdx}:a]aresample=48000,aformat=channel_layouts=stereo,apad=pad_dur=0.6,volume=1.0[aout]`,
    );
  } else {
    filterParts.push(
      `[${musicIdx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${Math.max(safeMusicVol, 0.35).toFixed(3)},afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=2.0[aout]`,
    );
  }

  args.push(
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[vout]',
    '-map',
    '[aout]',
    '-t',
    durationStr,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-movflags',
    '+faststart',
    tempOut,
  );

  try {
    await execFileAsync('ffmpeg', args, { timeout: 180_000, maxBuffer: 8 * 1024 * 1024 });
    const outBuffer = fs.readFileSync(tempOut);
    const saved = saveMediaBuffer(outBuffer, 'video/mp4');
    return {
      ...saved,
      durationSec: Math.round(targetDuration),
      includedVoice: Boolean(voiceInfo),
      includedMusic: Boolean(musicInfo),
    };
  } finally {
    try {
      if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut);
    } catch {
      // ignore temp cleanup failure
    }
  }
}
