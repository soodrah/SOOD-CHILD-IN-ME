import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { readMediaFile, saveMediaFromFilePath, type StoredMediaMeta } from './mediaStore.ts';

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
  /** Pillar ID used to pick the matching Series Badge egg-pop motif clip. */
  pillar?: string;
  /** Prepend the signature 2-second egg-pop animated motif with sparkle chime. */
  includeEggIntro?: boolean;
  /** Append the signature 2-second egg-pop animated motif with sparkle chime. */
  includeEggOutro?: boolean;
}

export interface AssembleVideoResult extends StoredMediaMeta {
  durationSec: number;
  clipCount: number;
  includedVoice: boolean;
  includedMusic: boolean;
  includedIntro: boolean;
  includedOutro: boolean;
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
    ? options.clipAssetIds.slice(0, 24)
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

  // Support up to 25-minute chapter/episode assemblies (1500s)
  const targetDuration = Math.min(Math.max(rawTarget, 3), 1500);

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
    // Build a continuous moving sequence so the video NEVER freezes on a static last frame
    let activeClips = clipInfos.map((info, idx) => ({ info, dur: clipDurations[idx] }));
    let sequenceDuration = totalClipsDuration;
    let speedFactor = 1.0;

    if (sequenceDuration < targetDuration - 0.1 && sequenceDuration > 0) {
      const directRatio = targetDuration / sequenceDuration;
      if (directRatio <= 1.28) {
        // Gentle, natural motion pacing (no freeze frame!)
        speedFactor = directRatio;
      } else {
        // Replay clips cleanly in reverse-middle/highlight cycle (never repeat the same clip twice back-to-back)
        const pool = clipInfos.length > 1
          ? [...clipInfos.map((info, idx) => ({ info, dur: clipDurations[idx] })).slice(0, -1).reverse(), { info: clipInfos[clipInfos.length - 1], dur: clipDurations[clipInfos.length - 1] }]
          : [{ info: clipInfos[0], dur: clipDurations[0] }];
        let cycleIdx = 0;
        let safety = 0;
        while (sequenceDuration < targetDuration - 0.1 && safety < 60) {
          const next = pool[cycleIdx % pool.length];
          activeClips.push(next);
          sequenceDuration += next.dur;
          cycleIdx++;
          safety++;
        }
        // If we are still slightly short after safety cap, gently pace-match the remainder
        if (sequenceDuration < targetDuration - 0.1) {
          speedFactor = Math.min(1.35, targetDuration / sequenceDuration);
        }
      }
    }

    const concatInputs: string[] = [];
    for (let i = 0; i < activeClips.length; i++) {
      args.push('-i', activeClips[i].info.filePath);
      const inputIdx = nextIdx++;
      const ptsFilter =
        Math.abs(speedFactor - 1.0) > 0.01 ? `setpts=${speedFactor.toFixed(4)}*PTS,` : '';
      filterParts.push(
        `[${inputIdx}:v]${ptsFilter}scale=${targetW}:${targetH}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH},setsar=1,fps=30,format=yuv420p[v${i}]`,
      );
      concatInputs.push(`[v${i}]`);
    }
    filterParts.push(`${concatInputs.join('')}concat=n=${activeClips.length}:v=1:a=0[vout]`);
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
      `[${voiceIdx}:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${durationStr},atrim=0:${durationStr},asetpts=PTS-STARTPTS,volume=1.0[va]`,
    );
    filterParts.push(
      `[${musicIdx}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${durationStr},asetpts=PTS-STARTPTS,volume=${safeMusicVol.toFixed(3)},afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=2.0[ma]`,
    );
    filterParts.push(
      `[va][ma]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]`,
    );
  } else if (voiceIdx !== -1) {
    filterParts.push(
      `[${voiceIdx}:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${durationStr},atrim=0:${durationStr},asetpts=PTS-STARTPTS,volume=1.0[aout]`,
    );
  } else {
    filterParts.push(
      `[${musicIdx}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${durationStr},asetpts=PTS-STARTPTS,volume=${Math.max(safeMusicVol, 0.35).toFixed(3)},afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=2.0[aout]`,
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

  const ALLOWED_PILLARS = new Set([
    'stories_wonder',
    'tech_wonder',
    'crafts_curiosity',
    'family_learning',
  ]);
  const orientTag = isShort ? '9x16' : '16x9';
  const safePillar = options.pillar && ALLOWED_PILLARS.has(options.pillar) ? options.pillar : '';
  const pillarMotifPath = safePillar
    ? path.resolve(
        process.cwd(),
        'public',
        'assets',
        'studio',
        `egg_motif_${safePillar}_${orientTag}.mp4`,
      )
    : '';
  const defaultMotifPath = path.resolve(
    process.cwd(),
    'public',
    'assets',
    'studio',
    `egg_motif_intro_${orientTag}.mp4`,
  );
  const motifPath =
    pillarMotifPath && fs.existsSync(pillarMotifPath) ? pillarMotifPath : defaultMotifPath;
  const useIntro = Boolean(options.includeEggIntro && fs.existsSync(motifPath));
  const useOutro = Boolean(options.includeEggOutro && fs.existsSync(motifPath));
  const tempFinal = path.join(
    os.tmpdir(),
    `studio-final-wrapped-${crypto.randomUUID().replace(/-/g, '')}.mp4`,
  );

  try {
    await execFileAsync('ffmpeg', args, { timeout: 900_000, maxBuffer: 10 * 1024 * 1024 });

    let finalPath = tempOut;
    let finalDuration = targetDuration;

    if (useIntro || useOutro) {
      const concatArgs: string[] = ['-y'];
      const segments: string[] = [];
      let segIdx = 0;

      if (useIntro) {
        concatArgs.push('-i', motifPath);
        segments.push(`[${segIdx}:v][${segIdx}:a]`);
        segIdx++;
        finalDuration += 2;
      }

      concatArgs.push('-i', tempOut);
      segments.push(`[${segIdx}:v][${segIdx}:a]`);
      segIdx++;

      if (useOutro) {
        concatArgs.push('-i', motifPath);
        segments.push(`[${segIdx}:v][${segIdx}:a]`);
        segIdx++;
        finalDuration += 2;
      }

      const normParts: string[] = [];
      const joinedPairs: string[] = [];
      for (let i = 0; i < segIdx; i++) {
        normParts.push(
          `[${i}:v]scale=${targetW}:${targetH}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH},setsar=1,fps=30,format=yuv420p[cv${i}]`,
          `[${i}:a]aresample=48000,aformat=channel_layouts=stereo[ca${i}]`,
        );
        joinedPairs.push(`[cv${i}][ca${i}]`);
      }
      normParts.push(`${joinedPairs.join('')}concat=n=${segIdx}:v=1:a=1[fv][fa]`);

      concatArgs.push(
        '-filter_complex',
        normParts.join(';'),
        '-map',
        '[fv]',
        '-map',
        '[fa]',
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
        tempFinal,
      );

      await execFileAsync('ffmpeg', concatArgs, {
        timeout: 900_000,
        maxBuffer: 10 * 1024 * 1024,
      });
      finalPath = tempFinal;
    }

    const saved = saveMediaFromFilePath(finalPath, 'video/mp4');
    return {
      ...saved,
      durationSec: Math.round(finalDuration),
      clipCount: clipInfos.length,
      includedVoice: Boolean(voiceInfo),
      includedMusic: Boolean(musicInfo),
      includedIntro: useIntro,
      includedOutro: useOutro,
    };
  } finally {
    for (const p of [tempOut, tempFinal]) {
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch {
        // ignore temp cleanup failure
      }
    }
  }
}

export interface StitchChaptersOptions {
  chapterAssetIds: string[];
  format?: 'short' | 'long_form';
}

export interface StitchChaptersResult extends StoredMediaMeta {
  durationSec: number;
  chapterCount: number;
  usedFastCopy: boolean;
}

interface ProbeStreamMeta {
  width: number;
  height: number;
  vCodec: string;
  aCodec: string;
  sampleRate: number;
}

async function probeStreamMeta(filePath: string): Promise<ProbeStreamMeta> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_type,codec_name,width,height,sample_rate',
      '-of',
      'json',
      filePath,
    ],
    { timeout: 15_000 },
  );
  const parsed = JSON.parse(stdout) as {
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      sample_rate?: string;
    }>;
  };
  const v = parsed.streams?.find((s) => s.codec_type === 'video');
  const a = parsed.streams?.find((s) => s.codec_type === 'audio');
  return {
    width: Number(v?.width || 0),
    height: Number(v?.height || 0),
    vCodec: String(v?.codec_name || ''),
    aCodec: String(a?.codec_name || ''),
    sampleRate: Number(a?.sample_rate || 0),
  };
}

/**
 * Stitches 2 to 12 assembled chapter MP4s into one long-form master episode.
 * Uses ultra-fast zero-reencode stream copy when all chapters already share the
 * same H.264/AAC resolution & sample rate; falls back to normalized concat if mixed.
 */
export async function stitchChapters(
  options: StitchChaptersOptions,
): Promise<StitchChaptersResult> {
  const rawIds = Array.isArray(options.chapterAssetIds)
    ? options.chapterAssetIds.slice(0, 12)
    : [];
  const chapters = rawIds
    .map((id) => readMediaFile(id))
    .filter((info): info is NonNullable<ReturnType<typeof readMediaFile>> => Boolean(info));

  if (chapters.length < 2) {
    throw new Error('Add at least 2 chapter videos to stitch them together.');
  }

  const isShort = options.format === 'short';
  const targetW = isShort ? 1080 : 1920;
  const targetH = isShort ? 1920 : 1080;

  const [durations, metas] = await Promise.all([
    Promise.all(chapters.map((c) => probeDurationSeconds(c.filePath))),
    Promise.all(chapters.map((c) => probeStreamMeta(c.filePath))),
  ]);
  const totalDuration = durations.reduce((sum, d) => sum + d, 0);

  const first = metas[0];
  const canFastCopy =
    first.vCodec === 'h264' &&
    first.aCodec === 'aac' &&
    first.width > 0 &&
    first.height > 0 &&
    metas.every(
      (m) =>
        m.vCodec === first.vCodec &&
        m.aCodec === first.aCodec &&
        m.width === first.width &&
        m.height === first.height &&
        m.sampleRate === first.sampleRate,
    );

  const tempOut = path.join(
    os.tmpdir(),
    `studio-master-${crypto.randomUUID().replace(/-/g, '')}.mp4`,
  );
  const concatListPath = path.join(
    os.tmpdir(),
    `studio-chapters-${crypto.randomUUID().replace(/-/g, '')}.txt`,
  );

  try {
    if (canFastCopy) {
      const listContent = chapters
        .map((c) => `file '${c.filePath.replace(/'/g, "'\\''")}'`)
        .join('\n');
      fs.writeFileSync(concatListPath, listContent, 'utf8');
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          concatListPath,
          '-c',
          'copy',
          '-movflags',
          '+faststart',
          tempOut,
        ],
        { timeout: 600_000, maxBuffer: 10 * 1024 * 1024 },
      );
    } else {
      const args: string[] = ['-y'];
      const normParts: string[] = [];
      const joinedPairs: string[] = [];
      for (let i = 0; i < chapters.length; i++) {
        args.push('-i', chapters[i].filePath);
        const hasAudio = Boolean(metas[i].aCodec);
        normParts.push(
          `[${i}:v]scale=${targetW}:${targetH}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH},setsar=1,fps=30,format=yuv420p[cv${i}]`,
        );
        if (hasAudio) {
          normParts.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo[ca${i}]`);
        } else {
          normParts.push(
            `anullsrc=channel_layout=stereo:sample_rate=48000,atrim=0:${durations[i].toFixed(2)},asetpts=PTS-STARTPTS[ca${i}]`,
          );
        }
        joinedPairs.push(`[cv${i}][ca${i}]`);
      }
      normParts.push(`${joinedPairs.join('')}concat=n=${chapters.length}:v=1:a=1[fv][fa]`);
      args.push(
        '-filter_complex',
        normParts.join(';'),
        '-map',
        '[fv]',
        '-map',
        '[fa]',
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
      await execFileAsync('ffmpeg', args, {
        timeout: 900_000,
        maxBuffer: 10 * 1024 * 1024,
      });
    }

    const saved = saveMediaFromFilePath(tempOut, 'video/mp4');
    return {
      ...saved,
      durationSec: Math.round(totalDuration),
      chapterCount: chapters.length,
      usedFastCopy: canFastCopy,
    };
  } finally {
    for (const p of [tempOut, concatListPath]) {
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch {
        // ignore temp cleanup failure
      }
    }
  }
}
