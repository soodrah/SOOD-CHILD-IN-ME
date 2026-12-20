import type { ContentFormat, LensFit, PillarId } from '../types/channel';

export interface StarterDraftTemplate {
  title: string;
  hook: string;
  pillar: PillarId;
  seriesLabel: string;
  format: ContentFormat;
  lensFit: LensFit;
  lensNote: string;
  madeForKids: boolean;
  audienceNote: string;
}

export const STARTER_IDENTITY = {
  handle: '@thechildinme',
  tagline: 'Stories, curiosity & everyday tech through wide-eyed wonder.',
  lensStatement:
    'Wonder, explained simply — for grown-ups who never stopped asking why, and curious kids beside them.',
  bio: 'Welcome to The child in me — a wholesome, all-ages corner of YouTube for adults who kept their inner child and curious kids watching alongside them. We explore timeless moral stories, playful desk-table experiments, and everyday tech explained simply.',
};

const DRAFT_LIBRARY: Record<PillarId, StarterDraftTemplate[]> = {
  stories_wonder: [
    {
      title: 'The Watchmaker Who Kept One Broken Clock',
      hook: 'Everyone thought the old watchmaker kept it by mistake—until someone finally asked him why it stayed stopped at 4:15.',
      pillar: 'stories_wonder',
      seriesLabel: 'Timeless Moral Story',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Heartfelt inner-child reflection that resonates quietly with adults while staying simple and clear for kids.',
      madeForKids: false,
      audienceNote: 'General all-ages story; keeps comments and full ad monetization open.',
    },
    {
      title: 'Two Buckets and the Cracked One That Watered a Path',
      hook: 'The cracked bucket apologized every morning for leaking half its water—without ever looking down at the ground behind it.',
      pillar: 'stories_wonder',
      seriesLabel: 'Timeless Moral Story',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Classic universal fable reframed through gentle everyday warmth for shared family viewing.',
      madeForKids: false,
      audienceNote: 'General all-ages fable with reflective takeaway for grown-ups.',
    },
    {
      title: 'Why Adults Forget How to Be Bad at Something New',
      hook: 'Watch a seven-year-old draw a crooked dog and they smile. Watch an adult draw the same dog and they crumple the page.',
      pillar: 'stories_wonder',
      seriesLabel: 'Inner-Child Reset',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Speaks directly to the "child in me" promise—inviting adults back into playful curiosity.',
      madeForKids: false,
      audienceNote: 'General all-ages commentary aimed at adults and older kids alike.',
    },
    {
      title: '5 Quiet Stories That Hit Differently Once You Grow Up',
      hook: 'You probably heard these lessons when you were ten. Listening to them as an adult changes the ending completely.',
      pillar: 'stories_wonder',
      seriesLabel: 'Sunday Story Circle',
      format: 'long_form',
      lensFit: 'strong',
      lensNote: 'Flagship weekly long-form episode built to earn public watch hours and loyal returning subscribers.',
      madeForKids: false,
      audienceNote: 'General all-ages flagship episode; ideal for comments and community discussion.',
    },
  ],
  tech_wonder: [
    {
      title: 'How Your Phone Knows Which Way Is Up in a Split Second',
      hook: 'Inside your pocket is a microscopic trampoline that falls every time you tilt your screen.',
      pillar: 'tech_wonder',
      seriesLabel: 'How Does That Work?',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Turns everyday hardware into a tiny moment of awe with zero intimidating jargon.',
      madeForKids: false,
      audienceNote: 'General all-ages tech wonder explainer.',
    },
    {
      title: 'How Noise-Cancelling Headphones Erase Sound With More Sound',
      hook: 'The quiet inside those earcups is actually a second wave fighting the airplane hum in real time.',
      pillar: 'tech_wonder',
      seriesLabel: 'How Does That Work?',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Accessible visual analogy that hooks both tech-curious adults and young learners.',
      madeForKids: false,
      audienceNote: 'General all-ages everyday science & tech Short.',
    },
    {
      title: 'Why Wi-Fi Can Pass Through Walls Better Than Sunlight',
      hook: 'Your lamp gets stopped by a bedroom door, yet your Wi-Fi walks straight through the drywall.',
      pillar: 'tech_wonder',
      seriesLabel: 'How Does That Work?',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Pairs a relatable household question with a crisp, memorable answer.',
      madeForKids: false,
      audienceNote: 'General all-ages science/tech explainer.',
    },
    {
      title: '6 Invisible Inventions Sitting Right on Your Desk',
      hook: 'Most of the cleverest engineering in your house pretends it isn’t even there.',
      pillar: 'tech_wonder',
      seriesLabel: 'Sunday Wonder Deep-Dive',
      format: 'long_form',
      lensFit: 'strong',
      lensNote: 'Weekly long-form deep-dive designed to build session watch time without dry textbook pacing.',
      madeForKids: false,
      audienceNote: 'General all-ages flagship episode.',
    },
  ],
  crafts_curiosity: [
    {
      title: 'The 3-Fold Paper Bridge That Holds a Heavy Mug',
      hook: 'A flat sheet of paper collapses under a single coin—until you give it the same secret shape bridges use.',
      pillar: 'crafts_curiosity',
      seriesLabel: 'Desk-Table Experiments',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Instant visual payoff that sparks playful curiosity at any age.',
      madeForKids: false,
      audienceNote: 'General all-ages hands-on mini experiment.',
    },
    {
      title: 'One Coin, One Glass of Water, and a Disappearing Trick',
      hook: 'Look straight down and the coin is waiting there. Step two inches sideways and it vanishes completely.',
      pillar: 'crafts_curiosity',
      seriesLabel: 'Desk-Table Experiments',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Tabletop wonder experiment grounded in clear, everyday physics.',
      madeForKids: false,
      audienceNote: 'General all-ages curiosity experiment.',
    },
    {
      title: 'How to Fold a Pocket Notebook From One Sheet of Paper',
      hook: 'No glue, no staples—just eight quiet folds that turn printer paper into an idea book.',
      pillar: 'crafts_curiosity',
      seriesLabel: 'Desk-Table Experiments',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Practical, calming craft that appeals equally to creative adults and kids.',
      madeForKids: false,
      audienceNote: 'General all-ages maker craft.',
    },
    {
      title: '5 Five-Minute Desk Experiments That Remind You Science Is Play',
      hook: 'Everything you need is already sitting in your kitchen drawer—and every trick teaches one neat principle.',
      pillar: 'crafts_curiosity',
      seriesLabel: 'Weekend Table Build',
      format: 'long_form',
      lensFit: 'strong',
      lensNote: 'Warm long-form tabletop episode built for repeat watching and high retention.',
      madeForKids: false,
      audienceNote: 'General all-ages flagship episode.',
    },
  ],
  family_learning: [
    {
      title: 'Why the Smell of Rain Has Its Own Word (And Where It Comes From)',
      hook: 'Rain itself has almost no smell at all—what you love is actually a secret released by dry soil.',
      pillar: 'family_learning',
      seriesLabel: 'Tiny Questions, Big Answers',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Wholesome curiosity spark built for sharing around the dinner table.',
      madeForKids: false,
      audienceNote: 'General all-ages learning moment.',
    },
    {
      title: 'Why We Count Sixty Seconds in a Minute Instead of a Hundred',
      hook: 'The answer goes back four thousand years to how ancient people counted on one hand.',
      pillar: 'family_learning',
      seriesLabel: 'Tiny Questions, Big Answers',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Fast, delightful history twist that surprises grown-ups and kids alike.',
      madeForKids: false,
      audienceNote: 'General all-ages history & curiosity Short.',
    },
    {
      title: 'Why Airplanes Leave White Lines Some Days and None on Others',
      hook: 'Those trails aren’t smoke—they’re tiny clouds the plane accidentally builds behind its engines.',
      pillar: 'family_learning',
      seriesLabel: 'Tiny Questions, Big Answers',
      format: 'short',
      lensFit: 'strong',
      lensNote: 'Answers a classic "kid question" in a way adults genuinely enjoy learning.',
      madeForKids: false,
      audienceNote: 'General all-ages curiosity explainer.',
    },
    {
      title: '7 Everyday Questions Kids Ask That Most Adults Secretly Google',
      hook: 'Why is the sky blue? Why do knuckles pop? Let’s answer the best ones simply—zero jargon allowed.',
      pillar: 'family_learning',
      seriesLabel: 'Shared-Watch Sunday',
      format: 'long_form',
      lensFit: 'strong',
      lensNote: 'High-retention shared-watch format built to grow steady long-form watch hours.',
      madeForKids: false,
      audienceNote: 'General all-ages flagship episode.',
    },
  ],
};

/**
 * Returns 6 balanced starter launch drafts (4 Anchor Pillar videos including
 * 1 weekly long-form episode + 2 supporting recurring-series Shorts = 67/33 split).
 */
export function getStarterLaunchDrafts(anchorPillar: PillarId): StarterDraftTemplate[] {
  const anchorDrafts = DRAFT_LIBRARY[anchorPillar] || DRAFT_LIBRARY.stories_wonder;
  const supportingOrder: PillarId[] = (
    ['tech_wonder', 'stories_wonder', 'crafts_curiosity', 'family_learning'] as PillarId[]
  ).filter((p) => p !== anchorPillar);

  const supportA = DRAFT_LIBRARY[supportingOrder[0]][0];
  const supportB = DRAFT_LIBRARY[supportingOrder[1]][0];

  return [...anchorDrafts, supportA, supportB];
}
