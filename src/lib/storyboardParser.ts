export interface StoryboardBeat {
  index: number;
  title: string;
  timeRange: string;
  durationSec: number;
  prompt: string;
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
): StoryboardBeat[] {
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

    if (globalStyle && !prompt.toLowerCase().includes('sunlit')) {
      prompt = `${prompt}. Visual style: ${globalStyle}.`;
    }

    if (prompt.length > 10) {
      beats.push({
        index: beats.length,
        title: title || `Beat ${beatNum}`,
        timeRange,
        durationSec,
        prompt: prompt.slice(0, 900),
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
        prompt: `Vertical 9:16 warm sunlit tabletop close-up demonstrating the setup and problem of "${fallbackTitle}", hands visible in motion, natural golden morning light, photorealistic, no text`,
      },
      {
        index: 1,
        title: 'Step-by-Step Build',
        timeRange: '0:10-0:20',
        durationSec: 10,
        prompt: `Vertical 9:16 tight overhead shot showing hands actively performing the exact transformation steps for "${fallbackTitle}" clearly on a wooden kitchen table, crisp tactile motion, golden window light, photorealistic, no text`,
      },
      {
        index: 2,
        title: 'Reveal & Payoff',
        timeRange: '0:20-0:30',
        durationSec: 10,
        prompt: `Vertical 9:16 eye-level hero shot showing the finished result of "${fallbackTitle}" working steadily with warm morning light and gentle camera pull-back, photorealistic, no text`,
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
): StoryboardBeat[] {
  const parsed = parseStoryboardBeats(storyboardSummary, fallbackTitle);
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
      title: 'Hook (Problem)',
      timeRange: '0:00-0:10',
      durationSec: 10,
      prompt: `Vertical 9:16 warm sunlit tabletop close-up showing the opening problem of "${fallbackTitle}" in motion, hands in frame, golden morning window light, photorealistic, no text`,
    },
    {
      index: 1,
      title: 'How-To Steps',
      timeRange: '0:10-0:20',
      durationSec: 10,
      prompt: `Vertical 9:16 tight overhead shot showing hands carefully completing the step-by-step transformation for "${fallbackTitle}" on a wooden table, crisp tactile motion, golden side light highlighting folds and details, photorealistic, no text`,
    },
    {
      index: 2,
      title: 'Reveal & Payoff',
      timeRange: '0:20-0:30',
      durationSec: 10,
      prompt: `Vertical 9:16 eye-level hero shot showing the finished "${fallbackTitle}" working steadily on a warm oak desk, subtle sunlit pull-back, cinematic editorial film look, no text`,
    },
  ];
}
