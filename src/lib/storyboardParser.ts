import { VIDEO_STYLES, type VideoStyleId } from '../types/channel';

export interface StoryboardBeat {
  index: number;
  title: string;
  timeRange: string;
  durationSec: number;
  prompt: string;
}

export function applyStyleToStoryboard(
  storyboardSummary: string,
  stylePreset: VideoStyleId,
): string {
  const style = VIDEO_STYLES[stylePreset];
  const raw = (storyboardSummary || '').trim();
  if (!raw) return '';
  if (/GLOBAL\s+VISUAL\s+STYLE\s*:/i.test(raw)) {
    return raw.replace(
      /GLOBAL\s+VISUAL\s+STYLE\s*:\s*[^|]+/i,
      `GLOBAL VISUAL STYLE: ${style.globalStyle} `,
    );
  }
  return `GLOBAL VISUAL STYLE: ${style.globalStyle}. || ${raw}`;
}

export type VisualCastMode = 'solo_react' | 'duo_buddy' | 'native_talk';

export const VISUAL_CAST_CUES: Record<VisualCastMode, string> = {
  solo_react:
    'Silent wordless pantomime acting like a classic Pixar short: expressive wide-eyed wonder, warm closed smiles, thoughtful nods, pointing fingers, and lively hands demonstrating the action.',
  duo_buddy:
    'Two signature characters side by side in silent wordless pantomime like a classic Pixar short: the glasses-wearing Mini-Me host happily demonstrating with hands and nodding, and his palm-sized curious sidekick Pip (speckled sky-blue egg mascot, big warm eyes, golden sparkle tuft, tilted mustard-yellow knit beanie, tiny cream arms, mini blue-and-white sneakers) clapping, hopping, pointing, and smiling in wordless wonder beside him.',
  native_talk: '',
};

export function applyCastModeToPrompt(prompt: string, castMode: VisualCastMode): string {
  const cleaned = prompt
    .replace(/\s*(Action note:|Cast note:|Silent wordless pantomime|Two signature characters side by side)[^|]+$/i, '')
    .replace(/\s*\.\s*$/, '')
    .trim();
  const cue = VISUAL_CAST_CUES[castMode];
  if (!cue) return cleaned;
  return `${cleaned}. ${cue}`;
}

export function applyFormatToPrompt(
  prompt: string,
  format: 'short' | 'long_form',
): string {
  const raw = (prompt || '').trim();
  if (!raw) return raw;
  if (format === 'long_form') {
    return raw
      .replace(/\bVertical\s+9:16\b/gi, 'Widescreen 16:9')
      .replace(/\b9:16\s+vertical\b/gi, '16:9 landscape')
      .replace(/\bvertical\s+framing\b/gi, 'widescreen landscape framing')
      .replace(/\b9:16\b/g, '16:9');
  }
  return raw
    .replace(/\bWidescreen\s+16:9\b/gi, 'Vertical 9:16')
    .replace(/\b16:9\s+landscape\b/gi, '9:16 vertical')
    .replace(/\bwidescreen\s+landscape\s+framing\b/gi, 'vertical framing')
    .replace(/\b16:9\b/g, '9:16');
}

function clampOmniDuration(seconds: number): number {
  if (!Number.isFinite(seconds)) return 8;
  return Math.min(15, Math.max(3, Math.round(seconds)));
}

function parseTimeToSeconds(token: string): number {
  const parts = token.trim().split(':').map((n) => Number.parseInt(n, 10));
  if (parts.length === 2 && parts.every(Number.isFinite)) {
    return parts[0] * 60 + parts[1];
  }
  const single = Number.parseFloat(token);
  return Number.isFinite(single) ? single : 0;
}

/**
 * Parses beat-by-beat storyboards (using `||` or newline separators and `AI Prompt:` cues)
 * into individual step-by-step video clip prompts clamped to 3–15s for `gemini-omni-1.2-flash`.
 */
export function parseStoryboardBeats(
  storyboardSummary: string,
  fallbackTitle: string,
  stylePreset: VideoStyleId = 'animated_3d',
  format: 'short' | 'long_form' = 'long_form',
): StoryboardBeat[] {
  const style = VIDEO_STYLES[stylePreset];
  const framingLabel = format === 'long_form' ? 'Widescreen 16:9' : 'Vertical 9:16';
  const raw = (storyboardSummary || '').trim();
  if (!raw) return [];

  // Split by `||` first if present; otherwise try splitting before BEAT headers.
  let chunks = raw.includes('||')
    ? raw.split(/\s*\|\|\s*/g)
    : raw.split(/(?=\bBEAT\s+\d+\b)/i);

  chunks = chunks
    .map((c) => c.trim())
    .filter((c) => c.length > 0 && !/^GLOBAL\s+VISUAL\s+STYLE\s*:/i.test(c));

  let globalStyle = '';
  const styleMatch = raw.match(/GLOBAL\s+VISUAL\s+STYLE\s*:\s*([^|]+)/i);
  if (styleMatch?.[1]) {
    globalStyle = styleMatch[1].trim().replace(/\.$/, '');
  }

  const beats: StoryboardBeat[] = [];
  for (const chunk of chunks) {
    const headerMatch = chunk.match(
      /^BEAT\s*(\d+)\s*(?:\[([^\]]+)\])?\s*([^(:\n]+)?/i,
    );
    const beatNum = headerMatch ? Number.parseInt(headerMatch[1], 10) : beats.length + 1;
    const timeRange = headerMatch?.[2]?.trim() || '';
    const title = (headerMatch?.[3] || `Scene ${beatNum}`)
      .trim()
      .replace(/[:\-–—]+$/, '')
      .slice(0, 60);

    let durationSec = 8;
    const rangeMatch = timeRange.match(/(\d+:\d+|\d+)\s*[-–—]\s*(\d+:\d+|\d+)/);
    if (rangeMatch) {
      const start = parseTimeToSeconds(rangeMatch[1]);
      const end = parseTimeToSeconds(rangeMatch[2]);
      if (end > start) {
        durationSec = clampOmniDuration(end - start);
      }
    }

    const aiPromptMatch = chunk.match(/AI\s*Prompt\s*:\s*([\s\S]+)$/i);
    let prompt = aiPromptMatch?.[1]?.trim() || chunk;
    prompt = prompt.replace(/\s+/g, ' ').trim();

    if (stylePreset !== 'tabletop_diagrams') {
      prompt = prompt.replace(/,?\s*photorealistic\b/gi, '');
      const styleRegex =
        stylePreset === 'animated_3d'
          ? /3d\s*animated|mini-me|pixar/i
          : stylePreset === 'claymation'
            ? /claymation|stop-motion|clay/i
            : stylePreset === 'paper_diorama'
              ? /paper-cutout|diorama|cardstock/i
              : stylePreset === 'macro_miniature'
                ? /tilt-shift|macro\s*miniature/i
                : /watercolor|gouache|storybook\s*illustration/i;
      if (!styleRegex.test(prompt)) {
        prompt = `${style.label}: ${prompt}`;
      }
      prompt = `${prompt}. Visual style: ${style.globalStyle}`;
    } else if (globalStyle && !prompt.toLowerCase().includes('amber vector')) {
      prompt = `${prompt}. Visual style: ${style.globalStyle}`;
    }

    if (prompt.length > 10) {
      beats.push({
        index: beats.length,
        title: title || `Beat ${beatNum}`,
        timeRange,
        durationSec,
        prompt: applyFormatToPrompt(prompt, format).slice(0, 900),
      });
    }
  }

  if (beats.length === 0 && raw.length > 20) {
    return [
      {
        index: 0,
        title: 'Hook & Setup',
        timeRange: '0:00-0:10',
        durationSec: 10,
        prompt: `${framingLabel} ${style.samplePromptPrefix} — opening surprise of "${fallbackTitle}" featuring ${style.characterCue} in lively motion`,
      },
      {
        index: 1,
        title: 'Step-by-Step Build',
        timeRange: '0:10-0:20',
        durationSec: 10,
        prompt: `${framingLabel} ${style.samplePromptPrefix} — close step-by-step demonstration of "${fallbackTitle}" featuring ${style.characterCue} clearly showing every move`,
      },
      {
        index: 2,
        title: 'Reveal & Payoff',
        timeRange: '0:20-0:30',
        durationSec: 10,
        prompt: `${framingLabel} ${style.samplePromptPrefix} — joyful eye-level hero reveal of "${fallbackTitle}" working steadily with warm wonder glow and gentle pull-back`,
      },
    ];
  }

  return beats.slice(0, 8);
}

/**
 * Returns a clean 3-clip (3 x 10s = 30s) step-by-step sequence covering Hook -> Steps -> Reveal.
 */
export function buildThirtySecondPlan(
  storyboardSummary: string,
  fallbackTitle: string,
  stylePreset: VideoStyleId = 'animated_3d',
  format: 'short' | 'long_form' = 'long_form',
): StoryboardBeat[] {
  const style = VIDEO_STYLES[stylePreset];
  const framingLabel = format === 'long_form' ? 'Widescreen 16:9' : 'Vertical 9:16';
  const parsed = parseStoryboardBeats(storyboardSummary, fallbackTitle, stylePreset, format);
  if (parsed.length >= 3) {
    const first = parsed[0];
    const middle = parsed.find((b) => /fold|step|build|how/i.test(b.title)) || parsed[Math.floor(parsed.length / 2)];
    const last = parsed.find((b) => /reveal|payoff|hero|result/i.test(b.title)) || parsed[parsed.length - 1];
    const chosen = [first, middle, last].filter(
      (item, idx, arr) => arr.findIndex((x) => x.index === item.index) === idx,
    );
    if (chosen.length === 3) {
      return chosen.map((beat, idx) => ({
        ...beat,
        index: idx,
        timeRange: `0:${String(idx * 10).padStart(2, '0')}-0:${String((idx + 1) * 10).padStart(2, '0')}`,
        durationSec: 10,
      }));
    }
  }
  return [
    {
      index: 0,
      title: 'Hook (Surprise)',
      timeRange: '0:00-0:10',
      durationSec: 10,
      prompt: `${framingLabel} ${style.samplePromptPrefix} — opening surprise/problem of "${fallbackTitle}" featuring ${style.characterCue} in lively motion`,
    },
    {
      index: 1,
      title: 'How-To Steps',
      timeRange: '0:10-0:20',
      durationSec: 10,
      prompt: `${framingLabel} ${style.samplePromptPrefix} — tight step-by-step transformation for "${fallbackTitle}" featuring ${style.characterCue} clearly demonstrating each move`,
    },
    {
      index: 2,
      title: 'Reveal & Payoff',
      timeRange: '0:20-0:30',
      durationSec: 10,
      prompt: `${framingLabel} ${style.samplePromptPrefix} — heartwarming hero reveal of "${fallbackTitle}" working steadily with golden wonder glow and subtle pull-back`,
    },
  ];
}
