export type PillarId =
  | 'stories_wonder'
  | 'tech_wonder'
  | 'crafts_curiosity'
  | 'family_learning';

export type ContentFormat = 'short' | 'long_form';

export type ContentStage =
  | 'idea'
  | 'scripted'
  | 'in_production'
  | 'ready'
  | 'scheduled'
  | 'published';

export type LensFit = 'strong' | 'needs_reframe' | 'off_brand';

export type MediaKind =
  | 'video'
  | 'voiceover'
  | 'music'
  | 'thumbnail'
  | 'banner'
  | 'shorts_cover'
  | 'avatar';

export type AppView =
  | 'overview'
  | 'setup'
  | 'ideas'
  | 'studio'
  | 'artwork'
  | 'calendar'
  | 'analytics'
  | 'youtube';

export interface PillarMeta {
  id: PillarId;
  label: string;
  shortLabel: string;
  seriesExample: string;
  description: string;
  color: string;
  surfaceTint: string;
}

export const PILLARS: PillarMeta[] = [
  {
    id: 'stories_wonder',
    label: 'Timeless Moral & Inner-Child Stories',
    shortLabel: 'Stories & Wonder',
    seriesExample: 'Timeless Moral Story',
    description:
      'Heartfelt fables and nostalgic reflections with warmth for kids and quiet depth for adults.',
    color: '#1F4E46',
    surfaceTint: '#EAF1EF',
  },
  {
    id: 'tech_wonder',
    label: 'Tech Wonder & Explain-It-Simply',
    shortLabel: 'Tech Wonder',
    seriesExample: 'How Does That Work?',
    description:
      'Everyday technology, cool inventions, and AI explained through wide-eyed curiosity instead of dry jargon.',
    color: '#355C7D',
    surfaceTint: '#EBF0F5',
  },
  {
    id: 'crafts_curiosity',
    label: 'Playful Crafts, Hobbies & Curiosity',
    shortLabel: 'Crafts & Curiosity',
    seriesExample: 'Desk-Table Experiments',
    description:
      'Simple tactile projects, visual mini-experiments, and playful creative hobbies anyone can try.',
    color: '#B4690E',
    surfaceTint: '#F8EFE3',
  },
  {
    id: 'family_learning',
    label: 'Family-Friendly Learning Moments',
    shortLabel: 'Learning Moments',
    seriesExample: 'Tiny Questions, Big Answers',
    description:
      'Fun facts, everyday mysteries, and shared-watch mini-lessons designed for all ages together.',
    color: '#2E6F40',
    surfaceTint: '#EBF3ED',
  },
];

export const PILLAR_MAP: Record<PillarId, PillarMeta> = {
  stories_wonder: PILLARS[0],
  tech_wonder: PILLARS[1],
  crafts_curiosity: PILLARS[2],
  family_learning: PILLARS[3],
};

export const STAGE_LABELS: Record<ContentStage, string> = {
  idea: 'Idea',
  scripted: 'Scripted',
  in_production: 'In production',
  ready: 'Ready to post',
  scheduled: 'Scheduled',
  published: 'Published',
};

export const LENS_FIT_LABELS: Record<LensFit, string> = {
  strong: 'Strong all-ages fit',
  needs_reframe: 'Reframe angle',
  off_brand: 'Too narrow / off-brand',
};

// Bundled warm sunlit storybook starter images from generate_image
export const STUDIO_ASSETS = {
  heroDesk: '/src/assets/images/studio_hero_desk_1797702973954.jpg',
  bannerStarter: '/src/assets/images/channel_banner_starter_1797702973453.jpg',
  avatarStarter: '/src/assets/images/channel_avatar_starter_1797702974236.jpg',
  thumbnailWonder: '/src/assets/images/studio_thumbnail_wonder_1797702973285.jpg',
  paperBridgeThumb: '/src/assets/images/paper_bridge_thumb_16x9_v2_1798210704925.jpg',
  paperBridgeCover: '/src/assets/images/paper_bridge_cover_9x16_1798210685694.jpg',
};

// Real YouTube Partner Program thresholds (checked Dec 2026)
export const YPP_THRESHOLDS = {
  earlyAccess: {
    label: 'Early Access (Fan Funding)',
    subscribers: 500,
    uploads90: 3,
    watchHours365: 3000,
    shortsViews90: 3_000_000,
  },
  fullCurrent: {
    label: 'Full Ad Revenue (Through Jan 31, 2027)',
    subscribers: 1000,
    watchHours365: 4000,
    shortsViews90: 10_000_000,
  },
  fullFeb2027: {
    label: 'Full Ad Revenue (Starting Feb 1, 2027)',
    subscribers: 1000,
    watchHours365: 8000,
    shortsViews90: 20_000_000,
  },
};

export interface ChannelProfile {
  id: string;
  ownerId: string;
  channelName: string;
  handle: string;
  lensStatement: string;
  tagline: string;
  bio: string;
  anchorPillar: PillarId;
  anchorMixTarget: number;
  shortsPerWeek: number;
  longFormPerWeek: number;
  defaultAudience: 'all_ages_general' | 'made_for_kids';
  yppTargetTier: 'early_access' | 'full_ad_revenue';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChecklistItem {
  id: string;
  ownerId: string;
  title: string;
  category: 'strategy' | 'branding' | 'account' | 'content' | 'monetization';
  description: string;
  completed: boolean;
  sortOrder: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContentItem {
  id: string;
  ownerId: string;
  title: string;
  hook: string;
  pillar: PillarId;
  seriesLabel: string;
  format: ContentFormat;
  stage: ContentStage;
  lensFit: LensFit;
  lensNote: string;
  scriptBody: string;
  storyboardSummary: string;
  seoTitleOptions: string[];
  seoDescription: string;
  seoTags: string[];
  seoHashtags: string[];
  pinnedComment: string;
  madeForKids: boolean;
  audienceNote: string;
  scheduledAt: string;
  videoMediaId: string;
  voiceoverMediaId: string;
  musicMediaId: string;
  thumbnailMediaId: string;
  youtubeVideoId: string;
  source: 'partner' | 'user';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MediaAsset {
  id: string;
  ownerId: string;
  assetId: string;
  kind: MediaKind;
  label: string;
  mimeType: string;
  aspectRatio: string;
  prompt: string;
  contentItemId: string;
  url: string;
  createdAt?: unknown;
}

export interface PartnerMessage {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: unknown;
}

export interface AnalyticsSnapshot {
  id: string;
  ownerId: string;
  date: string;
  source: 'youtube_api' | 'manual';
  subscribers: number;
  publicWatchHours365: number;
  shortsViews90: number;
  totalViews: number;
  publicUploads90: number;
  note: string;
  createdAt?: unknown;
}

export interface PartnerReport {
  id: string;
  ownerId: string;
  title: string;
  periodLabel: string;
  dataSource: 'youtube_api' | 'manual' | 'pipeline_only';
  summary: string;
  wins: string[];
  adjustments: string[];
  nextWeekPlan: string[];
  monetizationNote: string;
  createdAt?: unknown;
}

export interface YouTubeChannelInfo {
  id: string;
  title: string;
  description: string;
  customUrl: string;
  publishedAt: string;
  thumbnailUrl: string;
  bannerUrl: string;
  subscribers: number;
  totalViews: number;
  videoCount: number;
}

export interface YouTubeVideoInfo {
  id: string;
  title: string;
  publishedAt: string;
  thumbnailUrl: string;
  views: number;
  likes: number;
  comments: number;
  privacyStatus: string;
  publishAt: string;
  madeForKids: boolean;
  duration: string;
}

export interface YouTubeAnalyticsResponse {
  startDate: string;
  endDate: string;
  days: Array<{
    date: string;
    views: number;
    watchHours: number;
    avgViewDurationSec: number;
    subscribersGained: number;
    subscribersLost: number;
  }>;
  totals: {
    views: number;
    watchHours: number;
    netSubscribers: number;
  };
}

export const DEFAULT_CHECKLIST_TEMPLATES: Array<
  Pick<ChecklistItem, 'title' | 'category' | 'description' | 'sortOrder'>
> = [
  {
    title: 'Lock your unifying lens & Anchor Pillar',
    category: 'strategy',
    description:
      'Keep 60–70% of your first 30 uploads inside one Anchor Pillar so YouTube quickly understands your core viewer.',
    sortOrder: 1,
  },
  {
    title: 'Claim your YouTube handle & write channel bio',
    category: 'branding',
    description:
      'Generate handle options and an all-ages channel bio that clearly speaks to adults and curious kids alike.',
    sortOrder: 2,
  },
  {
    title: 'Export & upload channel avatar and safe-zone banner',
    category: 'branding',
    description:
      'Use the Artwork Lab to finalize your 800×800 avatar and 2560×1440 banner with text safely centered for mobile, desktop, and TV.',
    sortOrder: 3,
  },
  {
    title: 'Turn on 2-Step Verification & intermediate features',
    category: 'account',
    description:
      'Required for custom thumbnails, videos longer than 15 minutes, and YouTube Partner Program eligibility.',
    sortOrder: 4,
  },
  {
    title: 'Configure upload defaults for all-ages content',
    category: 'account',
    description:
      'Set default audience to "No, it\'s not made for kids" for general mixed-age episodes so comments, notifications, and full ads stay enabled.',
    sortOrder: 5,
  },
  {
    title: 'Script & produce your first 3 Anchor Pillar Shorts',
    category: 'content',
    description:
      'Batch three 30–60 second Shorts before launch day so your channel opens with immediate rhythm and momentum.',
    sortOrder: 6,
  },
  {
    title: 'Draft your first weekly long-form episode',
    category: 'content',
    description:
      'Create a 6–12 minute flagship episode to start accumulating long-form public watch hours independently of Shorts views.',
    sortOrder: 7,
  },
  {
    title: 'Connect YouTube sync & review Early Access YPP plan',
    category: 'monetization',
    description:
      'Track 500 subscribers + 3M Shorts views or 3,000 watch hours (and prepare for the Feb 1, 2027 full ad-revenue threshold doubling).',
    sortOrder: 8,
  },
];
