import type { ContentFormat, PillarId, VideoStyleId } from '../types/channel';

export type MusicEnergyId = 'dreamy' | 'cozy' | 'curious' | 'upbeat';

export interface MusicPreset {
  id: string;
  label: string;
  bestFor: string;
  pillars: PillarId[];
  styles: VideoStyleId[];
  energy: MusicEnergyId;
  bpm: string;
  instruments: string;
  whyItWorks: string;
  ytSearch: string;
  prompt: string;
}

export interface MusicEnergyOption {
  id: MusicEnergyId;
  label: string;
  hint: string;
  promptCue: string;
}

export interface MusicFlavorChip {
  id: string;
  label: string;
  promptCue: string;
}

export interface CustomMusicSuggestion {
  label: string;
  vibe: string;
  bpm: string;
  whyItWorks: string;
  ytSearch: string;
  prompt: string;
}

export const MUSIC_ENERGY_OPTIONS: MusicEnergyOption[] = [
  {
    id: 'dreamy',
    label: 'Dreamy',
    hint: '70–85 BPM',
    promptCue: 'slow dreamy 78 BPM pacing with soft breathing room',
  },
  {
    id: 'cozy',
    label: 'Cozy',
    hint: '85–100 BPM',
    promptCue: 'warm unhurried 92 BPM cozy groove',
  },
  {
    id: 'curious',
    label: 'Curious',
    hint: '100–112 BPM',
    promptCue: 'curious bouncy 106 BPM forward motion',
  },
  {
    id: 'upbeat',
    label: 'Upbeat',
    hint: '112–126 BPM',
    promptCue: 'bright playful 118 BPM joyful energy',
  },
];

export const MUSIC_FLAVOR_CHIPS: MusicFlavorChip[] = [
  {
    id: 'twinkling_bells',
    label: 'Twinkling bells',
    promptCue: 'delicate celesta and sparkling bell accents',
  },
  {
    id: 'wood_percussion',
    label: 'Wood percussion',
    promptCue: 'light warm marimba taps and soft wooden clicks',
  },
  {
    id: 'no_drums',
    label: 'No drums (pure soft)',
    promptCue: 'no drums or heavy percussion, airy open midrange',
  },
  {
    id: 'vinyl_warmth',
    label: 'Lo-fi warmth',
    promptCue: 'subtle warm tape texture and mellow rounded chords',
  },
  {
    id: 'reveal_swell',
    label: 'Big reveal lift',
    promptCue: 'gentle uplifting chord lift that blooms like an aha moment',
  },
];

export const MUSIC_PRESETS: MusicPreset[] = [
  {
    id: 'sunlit_storybook',
    label: 'Sunlit Storybook',
    bestFor: 'Stories & Wonder',
    pillars: ['stories_wonder', 'family_learning'],
    styles: ['painted_storybook', 'paper_diorama', 'animated_3d'],
    energy: 'cozy',
    bpm: '92 BPM',
    instruments: 'Warm piano · Celesta · Soft cello pizzicato',
    whyItWorks:
      'Gentle piano leaves clear space for storytelling voices while tiny celesta sparkles mirror moments of childlike wonder.',
    ytSearch: 'warm acoustic piano celesta gentle storytelling',
    prompt:
      'Warm sunlit acoustic piano with delicate celesta sparkles and soft fingerpicked cello pizzicato, cozy heartwarming storybook wonder',
  },
  {
    id: 'paper_workshop',
    label: 'Paper Workshop',
    bestFor: 'Crafts & Curiosity',
    pillars: ['crafts_curiosity'],
    styles: ['paper_diorama', 'tabletop_diagrams', 'claymation'],
    energy: 'upbeat',
    bpm: '114 BPM',
    instruments: 'Ukulele · Glockenspiel · Soft wood taps',
    whyItWorks:
      'Crisp hands-on rhythm keeps build steps feeling playful and brisk without overpowering instructions or dialogue.',
    ytSearch: 'cheerful ukulele glockenspiel craft diy playful',
    prompt:
      'Playful sunlit ukulele strums, bouncy glockenspiel melody, gentle brushed shaker and soft wooden workshop percussion, joyful hands-on craft energy',
  },
  {
    id: 'tinkering_spark',
    label: 'Tinkering Spark',
    bestFor: 'Tech Wonder',
    pillars: ['tech_wonder'],
    styles: ['animated_3d', 'tabletop_diagrams', 'macro_miniature'],
    energy: 'curious',
    bpm: '108 BPM',
    instruments: 'Playful marimba · Soft synth plucks · Warm bass',
    whyItWorks:
      'Rounded marimba and warm synth plucks feel smart and inventive—never cold or robotic—for explaining everyday tech.',
    ytSearch: 'playful marimba curious explainer tech wonder',
    prompt:
      'Bright playful marimba, soft rounded analog synth plucks, warm subtle bass and light shaker groove, clever curious everyday invention vibe',
  },
  {
    id: 'curious_kitchen',
    label: 'Curious Kitchen',
    bestFor: 'Family Learning',
    pillars: ['family_learning', 'crafts_curiosity'],
    styles: ['claymation', 'macro_miniature', 'animated_3d'],
    energy: 'curious',
    bpm: '104 BPM',
    instruments: 'Pizzicato strings · Toy xylophone · Airy flute',
    whyItWorks:
      'Light bouncy pizzicato strings feel like a fun kitchen mystery and pair wonderfully with two-speaker back-and-forth banter.',
    ytSearch: 'pizzicato strings whimsical curious xylophone',
    prompt:
      'Whimsical plucked pizzicato strings, warm wooden xylophone chimes, light airy flute hints and gentle upright bass, playful family curiosity',
  },
  {
    id: 'golden_lofi',
    label: 'Golden Window Lo-Fi',
    bestFor: 'Calm explainers & long-form',
    pillars: ['tech_wonder', 'stories_wonder'],
    styles: ['tabletop_diagrams', 'painted_storybook'],
    energy: 'dreamy',
    bpm: '84 BPM',
    instruments: 'Warm Rhodes keys · Soft guitar · Gentle groove',
    whyItWorks:
      'Modern YouTube favorite that feels cozy and effortless over longer explanations so viewers relax and stay to the end.',
    ytSearch: 'cozy warm lofi rhodes calm study instrumental',
    prompt:
      'Warm mellow Rhodes electric piano, gentle clean guitar harmonics, subtle cozy lo-fi tape warmth and soft brushed groove, sunlit afternoon calm',
  },
  {
    id: 'minime_adventure',
    label: 'Mini-Me Adventure',
    bestFor: 'Big-Head 3D & lively hooks',
    pillars: ['stories_wonder', 'crafts_curiosity'],
    styles: ['animated_3d', 'claymation'],
    energy: 'upbeat',
    bpm: '120 BPM',
    instruments: 'Bouncy strings · Woodwinds · Twinkling bells',
    whyItWorks:
      'Feels straight out of a heartwarming animated short—ideal for playful chases, egg-pop hooks, and big smiles.',
    ytSearch: 'whimsical animated movie orchestral playful strings',
    prompt:
      'Heartwarming animated adventure feel with light bouncy staccato strings, playful woodwinds, tiny bell sparkles and soft timpani taps',
  },
  {
    id: 'pocket_synth_joy',
    label: 'Pocket Synth Joy',
    bestFor: 'Gadgets & clever experiments',
    pillars: ['tech_wonder', 'family_learning'],
    styles: ['macro_miniature', 'tabletop_diagrams', 'animated_3d'],
    energy: 'upbeat',
    bpm: '116 BPM',
    instruments: 'Soft retro plucks · Warm pads · Crisp clicks',
    whyItWorks:
      'Sprinkles nostalgic childhood wonder into modern science and gadget clips without sounding harsh or loud.',
    ytSearch: 'soft cute synth plucks nostalgic playful tech',
    prompt:
      'Soft nostalgic rounded synth plucks, warm sunlit pad chords, gentle crisp micro-percussion and bouncy melodic arpeggio, joyful retro curiosity',
  },
  {
    id: 'night_sky_wonder',
    label: 'Night Sky Wonder',
    bestFor: 'Big questions & awe endings',
    pillars: ['stories_wonder', 'family_learning'],
    styles: ['painted_storybook', 'macro_miniature'],
    energy: 'dreamy',
    bpm: '76 BPM',
    instruments: 'Harp arpeggios · Glass bells · Warm strings',
    whyItWorks:
      'Creates quiet goosebumps for heartfelt stories or big "why does the universe do that?" moments.',
    ytSearch: 'dreamy harp glass bells gentle wonder ambient',
    prompt:
      'Delicate harp arpeggios, shimmering soft glass bells, warm gentle string swells and peaceful airy ambient bed, awe-filled quiet wonder',
  },
];

export function recommendMusicForEpisode(params: {
  pillar: PillarId;
  visualStyle: VideoStyleId;
  format: ContentFormat;
  dualSpeaker?: boolean;
}): { primary: MusicPreset; runnerUp: MusicPreset; reason: string } {
  const { pillar, visualStyle, format, dualSpeaker } = params;

  const scored = MUSIC_PRESETS.map((preset) => {
    let score = 0;
    if (preset.pillars.includes(pillar)) score += 3;
    if (preset.pillars[0] === pillar) score += 2;
    if (preset.styles.includes(visualStyle)) score += 2;
    if (preset.styles[0] === visualStyle) score += 1;
    if (format === 'long_form' && (preset.id === 'golden_lofi' || preset.energy === 'cozy')) {
      score += 2;
    }
    if (format === 'short' && (preset.energy === 'curious' || preset.energy === 'upbeat')) {
      score += 1;
    }
    if (dualSpeaker && (preset.id === 'curious_kitchen' || preset.id === 'tinkering_spark' || preset.id === 'paper_workshop')) {
      score += 1;
    }
    return { preset, score };
  }).sort((a, b) => b.score - a.score);

  const primary = scored[0].preset;
  const runnerUp = scored[1].preset;

  const extras: string[] = [];
  if (dualSpeaker) {
    extras.push('leaves clean midrange space so both speakers stay crisp');
  }
  if (format === 'long_form') {
    extras.push('stays comfortable when looped over a longer video');
  } else {
    extras.push('hooks attention right from the opening seconds');
  }

  return {
    primary,
    runnerUp,
    reason: `${primary.whyItWorks} It also ${extras.join(' and ')}.`,
  };
}

export function buildFinalMusicPrompt(params: {
  basePrompt: string;
  energy: MusicEnergyId;
  flavors: string[];
}): string {
  const { basePrompt, energy, flavors } = params;
  const parts: string[] = [basePrompt.trim()];
  const energyObj = MUSIC_ENERGY_OPTIONS.find((e) => e.id === energy);
  if (energyObj) parts.push(energyObj.promptCue);
  for (const id of flavors) {
    const chip = MUSIC_FLAVOR_CHIPS.find((f) => f.id === id);
    if (chip) parts.push(chip.promptCue);
  }
  parts.push(
    'instrumental only, no vocals, seamless loopable ending, uncluttered midrange space under voiceover narration',
  );
  return parts.filter(Boolean).join(', ');
}
