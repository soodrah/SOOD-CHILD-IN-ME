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
  /** Single fallback video clip (used when clipAssetIds is empty). */
  videoAssetId?: string;
  /** Ordered sequence of storyboard beat clip asset IDs (e.g., Beat 1 -> Beat 6). */
  clipAssetIds?: string[];
  voiceAssetId?: string;
  musicAssetId?: string;
  musicVolume?: number;
  format?: 'short' | 'long_form';
}

export interface AssembleVideoResult extends StoredMediaMeta {
  durationSec: number;
  clipCount: number;
  includedVoice: boolean;
  includedMusic: boolean;
}

/**
 * Assembles either a single looping clip OR an ordered multi-scene storyboard
 * sequence (up to 8 clips), mixes the full narration + softly ducked music bed
 * with gentle fade-in/fade-out, and saves one YouTube-ready H.264/AAC MP4.
 */
export async function assembleFinalVideo(
  options: AssembleVideoOptions,
): Promise<AssembleVideoResult> {
  const rawClipIds = Array.isArray(options.clipAssetIds) && options.clipAssetIds.length > 0
    ? options.clipAssetIds.slice(0, 8)
    : options.videoAssetId
      ? [options.videoAssetId]
      : [];

  const clipInfos = rawClipIds
    .map((id) => readMediaFile(id))
    .filter((info): info is NonNullable<ReturnType<typeof readMediaFile>> => Boolean(info));

  if (clipInfos.length === 0) {
    throw new Error('No video clips found. Please generate at least one video clip first.');
  }

  const voiceInfo = options.voiceAssetId ? readMediaFile(options.voiceAssetId) : null;
  const musicInfo = options.musicAssetId ? readMediaFile(options.musicAssetId) : null;

  if (!voiceInfo && !musicInfo) {
    throw new Error('Generate a voiceover narration or music loop before assembling.');
  }

  const clipDurations = await Promise.all(
    clipInfos.map((info) => probeDurationSeconds(info.filePath)),
  );
  const totalClipsDuration = clipDurations.reduce((sum, d) => sum + d, 0);
  const voiceDuration = voiceInfo ? await probeDurationSeconds(voiceInfo.filePath) : 0;
  const musicDuration = musicInfo ? await probeDurationSeconds(musicInfo.filePath) : 0;

  const isMultiClip = clipInfos.length > 1;
  // For multi-clip sequences, match the narration length if present (never cut off steps prematurely!).
  const rawTarget = voiceInfo
    ? Math.max(voiceDuration + 0.6, isMultiClip ? Math.min(totalClipsDuration, voiceDuration + 3) : 0)
    : isMultiClip
      ? totalClipsDuration
      : Math.max(totalClipsDuration, Math.min(musicDuration || 30, 30));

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

  const args: string[] = ['-y'];
  const filterParts: string[] = [];
  let nextIdx = 0;

  if (isMultiClip) {
    const concatInputs: string[] = [];
    for (let i = 0; i < clipInfos.length; i++) {
      args.push('-i', clipInfos[i].filePath);
      const inputIdx = nextIdx++;
      filterParts.push(
        `[${inputIdx}:v]scale=${targetW}:${targetH}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH},setsar=1,fps=30,format=yuv420p[v${i}]`,
      );
      concatInputs.push(`[v${i}]`);
    }
    const padTail = Math.max(0, targetDuration - totalClipsDuration + 0.5);
    if (padTail > 0.05) {
      filterParts.push(
        `${concatInputs.join('')}concat=n=${clipInfos.length}:v=1:a=0,tpad=stop_mode=clone:stop_duration=${padTail.toFixed(2)}[vout]`,
      );
    } else {
      filterParts.push(`${concatInputs.join('')}concat=n=${clipInfos.length}:v=1:a=0[vout]`);
    }
  } else {
    args.push('-stream_loop', '-1', '-i', clipInfos[0].filePath);
    const inputIdx = nextIdx++;
    filterParts.push(
      `[${inputIdx}:v]scale=${targetW}:${targetH}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH},setsar=1,fps=30,format=yuv420p[vout]`,
    );
  }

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
    await execFileAsync('ffmpeg', args, { timeout: 240_000, maxBuffer: 10 * 1024 * 1024 });
    const outBuffer = fs.readFileSync(tempOut);
    const saved = saveMediaBuffer(outBuffer, 'video/mp4');
    return {
      ...saved,
      durationSec: Math.round(targetDuration),
      clipCount: clipInfos.length,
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
