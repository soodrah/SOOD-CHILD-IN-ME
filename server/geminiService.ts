import { GoogleGenAI } from '@google/genai';

export const ai = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

export const mediaBetaAi = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  apiVersion: 'v1beta',
  httpOptions: {
    timeout: 300_000,
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

export const audioAi = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

export const CHANNEL_SYSTEM_CONTEXT = `You are the expert YouTube co-producer and channel strategist for "The child in me".
Positioning: An all-ages, general-audience channel ("Wonder, explained simply") for adults who kept their inner child and curious kids watching alongside them—warm, timeless, smart, never condescending.
Format Strategy: Shorts-first (9:16, 30–60s) for daily discovery + 1 weekly long-form episode (16:9, 6–12 min) for deep watch-hour growth.
Content Pillars (share one unifying wonder lens):
1. Timeless Moral & Inner-Child Stories (stories_wonder)
2. Tech Wonder & Explain-It-Simply Shorts (tech_wonder)
3. Playful Crafts, Hobbies & Curiosity (crafts_curiosity)
4. Family-Friendly Learning Moments (family_learning)
Anti-Dilution Strategy: Keep 60–70% of launch uploads inside the creator's Anchor Pillar and rotate the remaining 30–40% into predictable named weekly series so YouTube learns the core viewer quickly without topic whiplash.
Monetization Context (Dec 2026):
- Early Access YPP (Fan Funding): 500 subscribers + 3 public uploads in 90 days + (3,000 watch hours in 365 days OR 3M Shorts views in 90 days).
- Full Ad Revenue YPP: 1,000 subscribers + (4,000 watch hours OR 10M Shorts views) through Jan 31, 2027; starting Feb 1, 2027 new applicants face doubled thresholds (8,000 watch hours OR 20M Shorts views).
- Audience Compliance: Keep general-audience mixed-age videos clearly positioned as NOT strictly "Made for Kids" so comments, notifications, memberships, and personalized ads remain unlocked—while flagging honestly whenever a script reads as young-child-directed content.`;

export function extractGroundingSources(
  interaction: { steps?: Array<Record<string, unknown>> },
): Array<{ url: string; title?: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title?: string }> = [];
  for (const step of interaction.steps ?? []) {
    if (step['type'] !== 'model_output') continue;
    const content = Array.isArray(step['content']) ? step['content'] : [];
    for (const block of content as Array<Record<string, unknown>>) {
      if (block['type'] !== 'text') continue;
      const annotations = Array.isArray(block['annotations']) ? block['annotations'] : [];
      for (const ann of annotations as Array<Record<string, unknown>>) {
        if (ann['type'] === 'url_citation' && typeof ann['url'] === 'string') {
          const url = ann['url'];
          if (!seen.has(url)) {
            seen.add(url);
            sources.push({
              url,
              title: typeof ann['title'] === 'string' ? ann['title'] : undefined,
            });
          }
        }
      }
    }
  }
  return sources.slice(0, 8);
}

export function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const start = trimmed.indexOf('{');
    const arrStart = trimmed.indexOf('[');
    const first =
      start === -1 ? arrStart : arrStart === -1 ? start : Math.min(start, arrStart);
    if (first === -1) return fallback;
    const end = Math.max(trimmed.lastIndexOf('}'), trimmed.lastIndexOf(']'));
    if (end <= first) return fallback;
    try {
      return JSON.parse(trimmed.slice(first, end + 1)) as T;
    } catch {
      return fallback;
    }
  }
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('402') || message.toLowerCase().includes('prepayment credits')) {
    return {
      status: 402,
      message:
        'Your AI Studio API prepayment credits are depleted. Add funds at aistudio.google.com/billing to resume AI generation.',
    };
  }
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
    return {
      status: 403,
      message: 'Please check that a valid Gemini API key is configured in Settings > Secrets.',
    };
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini rate limit or quota reached. Confirm your billing-enabled API key in Settings > Secrets or retry shortly.',
    };
  }
  return {
    status: 500,
    message: message || 'The AI service encountered an error. Please try again.',
  };
}
