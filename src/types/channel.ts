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
  badgeProp: string;
  badgeImageUrl: string;
  motifVerticalUrl: string;
  motifLandscapeUrl: string;
  chimeKey: string;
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
    badgeProp: 'Open Storybook',
    badgeImageUrl: '/src/assets/images/egg_badge_stories_1798213779554.jpg',
    motifVerticalUrl: '/assets/studio/egg_motif_stories_wonder_9x16.mp4',
    motifLandscapeUrl: '/assets/studio/egg_motif_stories_wonder_16x9.mp4',
    chimeKey: 'Warm C chime',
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
    badgeProp: 'Glowing Lightbulb',
    badgeImageUrl: '/src/assets/images/egg_badge_tech_1798213780578.jpg',
    motifVerticalUrl: '/assets/studio/egg_motif_tech_wonder_9x16.mp4',
    motifLandscapeUrl: '/assets/studio/egg_motif_tech_wonder_16x9.mp4',
    chimeKey: 'Bright F chime',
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
    badgeProp: 'Paper Airplane',
    badgeImageUrl: '/src/assets/images/egg_badge_crafts_1798213780893.jpg',
    motifVerticalUrl: '/assets/studio/egg_motif_crafts_curiosity_9x16.mp4',
    motifLandscapeUrl: '/assets/studio/egg_motif_crafts_curiosity_16x9.mp4',
    chimeKey: 'Airy G chime',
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
    badgeProp: 'Magnifying Glass',
    badgeImageUrl: '/src/assets/images/egg_badge_learning_1798213782142.jpg',
    motifVerticalUrl: '/assets/studio/egg_motif_family_learning_9x16.mp4',
    motifLandscapeUrl: '/assets/studio/egg_motif_family_learning_16x9.mp4',
    chimeKey: 'Curious D chime',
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

export type VideoStyleId =
  | 'animated_3d'
  | 'claymation'
  | 'paper_diorama'
  | 'macro_miniature'
  | 'painted_storybook'
  | 'tabletop_diagrams';

export interface VideoStylePreset {
  id: VideoStyleId;
  label: string;
  shortLabel: string;
  description: string;
  globalStyle: string;
  characterCue: string;
  samplePromptPrefix: string;
  styleTag: string;
  previewImageUrl: string;
}

export const VIDEO_STYLES: Record<VideoStyleId, VideoStylePreset> = {
  animated_3d: {
    id: 'animated_3d',
    label: 'Big-Head 3D Mini-Me',
    shortLabel: '3D Mini-Me',
    description: 'Playful big-head 3D animated host full of childlike wonder.',
    globalStyle:
      'Playful stylized 3D animated big-head mini-me look featuring the charming adult South Asian man with neat dark hair, thick dark rectangular glasses, charcoal-grey crew-neck t-shirt, cuffed dark blue jeans, and brown canvas sneakers with white laces; joyful bouncy physics, wide-eyed wonder, warm golden sunlit lighting, colorful unbranded everyday environments, shallow depth of field, zero brand logos, zero text',
    characterCue:
      'the charming big-head 3D mini-me adult man (dark hair, thick rectangular glasses, charcoal t-shirt, dark blue jeans, brown sneakers)',
    samplePromptPrefix:
      'Stylized 3D animated big-head mini-me cinematic shot, warm golden sunlight, shallow depth of field, playful expressive motion, colorful unbranded background, zero text',
    styleTag: '3d',
    previewImageUrl: '/src/assets/images/style_preview_3d_1798299604606.jpg',
  },
  claymation: {
    id: 'claymation',
    label: 'Cozy Claymation',
    shortLabel: 'Claymation',
    description: 'Handmade stop-motion clay characters with warm studio charm.',
    globalStyle:
      'Cozy handcrafted stop-motion claymation look with subtle thumbprint textures on soft modeling clay characters and props, miniature tactile sets, warm golden window lighting, charming slightly stepped stop-motion frame feel, soft shallow depth of field, nostalgic handmade warmth, zero text',
    characterCue:
      'a charming handcrafted clay figurine of a smiling bespectacled curious adult in a charcoal clay shirt',
    samplePromptPrefix:
      'Cozy handcrafted stop-motion claymation shot, soft modeling clay with subtle fingerprint texture, warm miniature lighting, shallow depth of field, charming playful motion, zero text',
    styleTag: 'clay',
    previewImageUrl: '/src/assets/images/style_preview_clay_1798299603638.jpg',
  },
  paper_diorama: {
    id: 'paper_diorama',
    label: 'Paper-Cutout Diorama',
    shortLabel: 'Paper Diorama',
    description: 'Layered pop-up storybook paper scenes with crisp warm shadows.',
    globalStyle:
      'Layered paper-cutout pop-up diorama aesthetic crafted from textured cream, pine green, honey amber, and sky-blue cardstock, crisp stacked paper depth with gentle warm directional sunlight casting soft drop shadows between layers, charming animated storybook motion, zero text',
    characterCue:
      'layered paper-cutout figures and crisp geometric paper props moving smoothly inside a warm shadow-box stage',
    samplePromptPrefix:
      'Layered paper-cutout pop-up diorama animation, textured cardstock craft layers, warm side sunlight casting crisp soft shadows, playful storybook motion, zero text',
    styleTag: 'paper',
    previewImageUrl: '/src/assets/images/style_preview_paper_1798299605341.jpg',
  },
  macro_miniature: {
    id: 'macro_miniature',
    label: 'Macro Miniature',
    shortLabel: 'Tilt-Shift',
    description: 'Everyday objects filmed like dramatic tiny movie sets.',
    globalStyle:
      'Ultra-detailed macro miniature tilt-shift cinematography making ordinary household objects look like dramatic grand worlds, razor-thin shallow depth of field, warm golden-hour rim light, crisp tactile micro-textures, wonder-filled camera sweeps, zero text',
    characterCue:
      'tiny miniature scale storytelling focusing dramatically on everyday objects in motion',
    samplePromptPrefix:
      'Macro miniature tilt-shift cinematic shot, razor-thin shallow depth of field, golden-hour rim light, tiny dramatic world feel, ultra-crisp micro-textures, zero text',
    styleTag: 'macro',
    previewImageUrl: '/src/assets/images/style_preview_macro_1798299605562.jpg',
  },
  painted_storybook: {
    id: 'painted_storybook',
    label: 'Painted Storybook',
    shortLabel: 'Storybook Art',
    description: 'Soft animated gouache and watercolor warmth for tales.',
    globalStyle:
      'Warm hand-painted gouache and watercolor storybook illustration brought gently to life, visible soft paper grain, cozy golden morning wash, gentle expressive brushstroke animation, timeless nostalgic picture-book charm appealing to adults and kids alike, zero text',
    characterCue:
      'warm hand-painted watercolor characters with soft expressive motion on textured cream paper',
    samplePromptPrefix:
      'Animated hand-painted gouache and watercolor storybook scene, textured cream paper grain, cozy golden morning palette, gentle magical motion, zero text',
    styleTag: 'watercolor',
    previewImageUrl: '/src/assets/images/style_preview_storybook_1798299605770.jpg',
  },
  tabletop_diagrams: {
    id: 'tabletop_diagrams',
    label: 'Tabletop Hands + Diagrams',
    shortLabel: 'Hands + Lines',
    description: 'Real sunlit tabletop builds enhanced with glowing vector lines.',
    globalStyle:
      'Warm sunlit wooden kitchen table, vintage clothbound hardcover books, textured cream paper, cozy stoneware mug, shallow depth of field, golden morning light, hands clearly performing every step with subtle glowing honey-amber vector arrows and diagrams tracing how things work, subtle crisp ASMR feel, zero text',
    characterCue:
      'real hands clearly performing every tactile step accompanied by clean glowing amber geometric force lines',
    samplePromptPrefix:
      'Warm sunlit tabletop shot with hands performing the step, delicate glowing amber vector diagrams tracing the motion, golden morning window light, photorealistic editorial look, zero text',
    styleTag: 'tabletop',
    previewImageUrl: '/src/assets/images/style_preview_tabletop_1798299605891.jpg',
  },
};

export const VIDEO_STYLE_LIST: VideoStylePreset[] = Object.values(VIDEO_STYLES);

// Bundled warm sunlit storybook & playful 3D wonder assets from generate_image
export const STUDIO_ASSETS = {
  heroDesk: '/src/assets/images/studio_hero_desk_1797702973954.jpg',
  bannerStarter: '/src/assets/images/channel_banner_safezone_1798223566149.jpg',
  avatarStarter: '/src/assets/images/channel_avatar_egg_wonder_1798213155880.jpg',
  thumbnailWonder: '/src/assets/images/studio_thumbnail_wonder_1797702973285.jpg',
  paperBridgeThumb: '/src/assets/images/paper_bridge_thumb_16x9_v2_1798210704925.jpg',
  paperBridgeCover: '/src/assets/images/paper_bridge_cover_9x16_1798210685694.jpg',
  eggIntroVertical: '/assets/studio/egg_motif_intro_9x16.mp4',
  eggIntroLandscape: '/assets/studio/egg_motif_intro_16x9.mp4',
  eggClosedVertical: '/src/assets/images/egg_motif_closed_9x16_1798213156180.jpg',
  eggOpenVertical: '/src/assets/images/egg_motif_open_9x16_1798213156846.jpg',
  eggClosedLandscape: '/src/assets/images/egg_motif_closed_16x9_1798213158630.jpg',
  eggOpenLandscape: '/src/assets/images/egg_motif_open_16x9_1798213157364.jpg',
  eggBuddyPortrait: '/src/assets/images/egg_buddy_portrait_1798218479425.jpg',
  channelDuoPortrait: '/src/assets/images/channel_duo_portrait_1798218479531.jpg',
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
