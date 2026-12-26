import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  Layers,
  Loader2,
  Music,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  createContentItem,
  deleteContentItem,
  saveMediaAssetRecord,
  updateContentItem,
} from '../lib/channelDb';
import {
  buildFinalMusicPrompt,
  MUSIC_ENERGY_OPTIONS,
  MUSIC_FLAVOR_CHIPS,
  MUSIC_PRESETS,
  recommendMusicForEpisode,
  type CustomMusicSuggestion,
  type MusicEnergyId,
} from '../lib/musicPresets';
import {
  applyCastModeToPrompt,
  applyFormatToPrompt,
  applyStyleToStoryboard,
  buildThirtySecondPlan,
  parseStoryboardBeats,
  type StoryboardBeat,
  type VisualCastMode,
} from '../lib/storyboardParser';
import {
  PILLAR_MAP,
  PILLARS,
  STAGE_LABELS,
  STUDIO_ASSETS,
  VIDEO_STYLE_LIST,
  VIDEO_STYLES,
  type ContentFormat,
  type ContentItem,
  type ContentStage,
  type MediaAsset,
  type PillarId,
  type VideoStyleId,
  type YouTubeVideoInfo,
} from '../types/channel';
import { ConfirmDialog } from './ConfirmDialog';

interface ProductionStudioViewProps {
  uid: string;
  contentItems: ContentItem[];
  mediaAssets: MediaAsset[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  youtubeConnected: boolean;
  ytVideos?: YouTubeVideoInfo[];
  onRefreshYouTube?: () => void;
  onRequireYouTubeConnect: () => void;
  onNotify: (msg: string) => void;
}

type StudioTab = 'script' | 'media' | 'seo' | 'publish';

export function ProductionStudioView({
  uid,
  contentItems,
  mediaAssets,
  selectedId,
  onSelectId,
  youtubeConnected,
  ytVideos = [],
  onRefreshYouTube,
  onRequireYouTubeConnect,
  onNotify,
}: ProductionStudioViewProps) {
  const activeItem =
    contentItems.find((i) => i.id === selectedId) ?? contentItems[0] ?? null;

  const [tab, setTab] = useState<StudioTab>('script');
  const [title, setTitle] = useState('');
  const [hook, setHook] = useState('');
  const [pillar, setPillar] = useState<PillarId>('stories_wonder');
  const [format, setFormat] = useState<ContentFormat>('long_form');
  const [seriesLabel, setSeriesLabel] = useState('');
  const [stage, setStage] = useState<ContentStage>('idea');
  const [scriptBody, setScriptBody] = useState('');
  const [storyboardSummary, setStoryboardSummary] = useState('');
  const [seoTitleOptions, setSeoTitleOptions] = useState<string[]>([]);
  const [seoDescription, setSeoDescription] = useState('');
  const [seoTagsText, setSeoTagsText] = useState('');
  const [seoHashtagsText, setSeoHashtagsText] = useState('');
  const [pinnedComment, setPinnedComment] = useState('');
  const [madeForKids, setMadeForKids] = useState(false);
  const [audienceNote, setAudienceNote] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');

  // Generation controls
  const [videoStyle, setVideoStyle] = useState<VideoStyleId>('animated_3d');
  const [videoMode, setVideoMode] = useState<'storyboard' | 'quick30' | 'single'>('storyboard');
  const [beats, setBeats] = useState<StoryboardBeat[]>([]);
  const [busyBeatIndex, setBusyBeatIndex] = useState<number | null>(null);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoDuration, setVideoDuration] = useState('10s');
  const [voice, setVoice] = useState('Kore');
  const [secondVoice, setSecondVoice] = useState('Puck');
  const [dualSpeaker, setDualSpeaker] = useState(false);
  const [visualCastMode, setVisualCastMode] = useState<VisualCastMode>('solo_react');
  const [dialogueTurns, setDialogueTurns] = useState<
    Array<{ speaker: 'Narrator' | 'Curious'; line: string }>
  >([]);
  const [dialogueBusy, setDialogueBusy] = useState(false);
  const [selectedMusicPresetId, setSelectedMusicPresetId] = useState<string>('sunlit_storybook');
  const [musicEnergy, setMusicEnergy] = useState<MusicEnergyId>('cozy');
  const [musicFlavors, setMusicFlavors] = useState<string[]>([]);
  const [musicPrompt, setMusicPrompt] = useState(MUSIC_PRESETS[0].prompt);
  const [musicDirectorNote, setMusicDirectorNote] = useState('');
  const [customMusicSuggestions, setCustomMusicSuggestions] = useState<CustomMusicSuggestion[]>([]);
  const [musicSuggestBusy, setMusicSuggestBusy] = useState(false);

  // Busy flags
  const [musicVolume, setMusicVolume] = useState(16);
  const [includeEggIntro, setIncludeEggIntro] = useState(false);
  const [includeEggOutro, setIncludeEggOutro] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scriptBusy, setScriptBusy] = useState(false);
  const [seoBusy, setSeoBusy] = useState(false);
  const [seoPushBusy, setSeoPushBusy] = useState(false);
  const [targetYtVideoId, setTargetYtVideoId] = useState('');
  const [videoBusy, setVideoBusy] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [musicBusy, setMusicBusy] = useState(false);
  const [assembleBusy, setAssembleBusy] = useState(false);
  const [chapterIds, setChapterIds] = useState<string[]>([]);
  const [chapterPickId, setChapterPickId] = useState('');
  const [stitchBusy, setStitchBusy] = useState(false);
  const [chapterUploadBusy, setChapterUploadBusy] = useState(false);
  const [uploadBusyKey, setUploadBusyKey] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmUploadOpen, setConfirmUploadOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!activeItem) return;
    setTitle(activeItem.title);
    setHook(activeItem.hook || '');
    setPillar(activeItem.pillar);
    setFormat(activeItem.format);
    setSeriesLabel(activeItem.seriesLabel || '');
    setStage(activeItem.stage);
    setScriptBody(activeItem.scriptBody || '');
    setStoryboardSummary(activeItem.storyboardSummary || '');
    setSeoTitleOptions(activeItem.seoTitleOptions || []);
    setSeoDescription(activeItem.seoDescription || '');
    setSeoTagsText((activeItem.seoTags || []).join(', '));
    setSeoHashtagsText((activeItem.seoHashtags || []).join(' '));
    setPinnedComment(activeItem.pinnedComment || '');
    setMadeForKids(Boolean(activeItem.madeForKids));
    setAudienceNote(activeItem.audienceNote || '');
    setScheduledAt(activeItem.scheduledAt ? activeItem.scheduledAt.slice(0, 16) : '');
    setTargetYtVideoId(activeItem.youtubeVideoId || ytVideos[0]?.id || '');
    setDialogueTurns([]);
    setCustomMusicSuggestions([]);
    setMusicDirectorNote('');
    const rec = recommendMusicForEpisode({
      pillar: activeItem.pillar,
      visualStyle: videoStyle,
      format: activeItem.format,
      dualSpeaker: false,
    });
    setSelectedMusicPresetId(rec.primary.id);
    setMusicEnergy(rec.primary.energy);
    setMusicPrompt(rec.primary.prompt);
    setMusicFlavors([]);
    if (!videoPrompt && activeItem.title) {
      setVideoPrompt(
        `${VIDEO_STYLES[videoStyle].samplePromptPrefix}, illustrating "${activeItem.title}" with ${VIDEO_STYLES[videoStyle].characterCue}`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.id]);

  useEffect(() => {
    if (!activeItem) return;
    const parsed = parseStoryboardBeats(storyboardSummary, title, videoStyle, format);
    if (videoMode === 'quick30') {
      setBeats(buildThirtySecondPlan(storyboardSummary, title, videoStyle, format));
    } else if (videoMode === 'storyboard') {
      setBeats(parsed.length > 0 ? parsed : buildThirtySecondPlan('', title, videoStyle, format));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.id, storyboardSummary, videoMode, videoStyle, format]);

  const linkedVideo = mediaAssets.find(
    (m) => m.assetId === activeItem?.videoMediaId,
  );
  const linkedVoice = mediaAssets.find(
    (m) => m.assetId === activeItem?.voiceoverMediaId,
  );
  const linkedMusic = mediaAssets.find(
    (m) => m.assetId === activeItem?.musicMediaId,
  );
  const linkedThumb = mediaAssets.find(
    (m) => m.assetId === activeItem?.thumbnailMediaId,
  );
  const beatClipMap = new Map<number, MediaAsset>();
  if (activeItem) {
    for (const asset of mediaAssets) {
      if (asset.kind !== 'video' || asset.contentItemId !== activeItem.id) continue;
      const match = asset.label.match(/^Scene\s+(\d+)\b/i);
      if (!match) continue;
      const beatNum = Number.parseInt(match[1], 10);
      if (!beatClipMap.has(beatNum - 1)) {
        beatClipMap.set(beatNum - 1, asset);
      }
    }
  }
  const orderedBeatClips = Array.from(beatClipMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map((entry) => entry[1]);
  const linkedFinalVideo = activeItem
    ? mediaAssets.find(
        (m) =>
          m.kind === 'video' &&
          m.contentItemId === activeItem.id &&
          m.label.startsWith('Final assembled video'),
      )
    : undefined;
  const uploadTargetVideo = linkedFinalVideo ?? orderedBeatClips[0] ?? linkedVideo;
  const hasAnyVideoForAssembly = orderedBeatClips.length > 0 || Boolean(linkedVideo);
  const plannedTotalSec = beats.reduce((sum, b) => sum + b.durationSec, 0);
  const thumbnailOptions = mediaAssets.filter(
    (m) => m.kind === 'thumbnail' || m.kind === 'shorts_cover',
  );

  const handleCreateNew = async () => {
    const id = await createContentItem(uid, {
      title: 'Untitled Wonder Episode',
      pillar: 'stories_wonder',
      seriesLabel: 'Timeless Moral Story',
      format: 'long_form',
      stage: 'idea',
      madeForKids: false,
      source: 'user',
    });
    onSelectId(id);
    onNotify('Created new draft in studio.');
  };

  const handleSave = async () => {
    if (!activeItem) return;
    setSaving(true);
    try {
      await updateContentItem(uid, activeItem.id, {
        title,
        hook,
        pillar,
        format,
        seriesLabel,
        stage,
        scriptBody,
        storyboardSummary,
        seoTitleOptions,
        seoDescription,
        seoTags: seoTagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 30),
        seoHashtags: seoHashtagsText
          .split(/\s+/)
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 10),
        pinnedComment,
        madeForKids,
        audienceNote,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : '',
      });
      onNotify('Draft saved.');
    } catch {
      onNotify('Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateScript = async () => {
    if (!activeItem) return;
    setScriptBusy(true);
    try {
      const resp = await fetch('/api/partner/script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, hook, pillar, format, visualStyle: videoStyle }),
      });
      const data = (await resp.json()) as {
        scriptBody?: string;
        storyboardSummary?: string;
        suggestedVideoPrompt?: string;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Script generation failed.');
      const nextScript = data.scriptBody || scriptBody;
      const nextBoard = data.storyboardSummary || storyboardSummary;
      setScriptBody(nextScript);
      setStoryboardSummary(nextBoard);
      if (data.suggestedVideoPrompt) setVideoPrompt(data.suggestedVideoPrompt);
      const nextStage: ContentStage = stage === 'idea' ? 'scripted' : stage;
      setStage(nextStage);
      await updateContentItem(uid, activeItem.id, {
        scriptBody: nextScript,
        storyboardSummary: nextBoard,
        stage: nextStage,
      });
      onNotify('Script & storyboard generated and saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Script generation failed.');
    } finally {
      setScriptBusy(false);
    }
  };

  const handleOptimizeSeo = async () => {
    if (!activeItem) return;
    setSeoBusy(true);
    try {
      const resp = await fetch('/api/partner/seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, scriptBody, pillar, format }),
      });
      const data = (await resp.json()) as {
        seoTitleOptions?: string[];
        seoDescription?: string;
        seoTags?: string[];
        seoHashtags?: string[];
        pinnedComment?: string;
        madeForKids?: boolean;
        audienceNote?: string;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'SEO optimization failed.');
      const opts = data.seoTitleOptions ?? [];
      const desc = data.seoDescription ?? '';
      const tags = data.seoTags ?? [];
      const hashtags = data.seoHashtags ?? [];
      const pinned = data.pinnedComment ?? '';
      const kids = Boolean(data.madeForKids);
      const note = data.audienceNote ?? '';
      setSeoTitleOptions(opts);
      setSeoDescription(desc);
      setSeoTagsText(tags.join(', '));
      setSeoHashtagsText(hashtags.join(' '));
      setPinnedComment(pinned);
      setMadeForKids(kids);
      setAudienceNote(note);
      await updateContentItem(uid, activeItem.id, {
        seoTitleOptions: opts,
        seoDescription: desc,
        seoTags: tags,
        seoHashtags: hashtags,
        pinnedComment: pinned,
        madeForKids: kids,
        audienceNote: note,
      });
      onNotify('SEO package and audience check saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'SEO optimization failed.');
    } finally {
      setSeoBusy(false);
    }
  };

  const handleGenerateVideo = async () => {
    if (!activeItem || !videoPrompt.trim()) return;
    setVideoBusy(true);
    try {
      const aspectRatio = format === 'short' ? '9:16' : '16:9';
      const resp = await fetch('/api/studio/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: videoPrompt.trim(),
          aspectRatio,
          duration: videoDuration,
          resolution: '720p',
        }),
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Video generation failed.');
      }
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: 'video',
        label: `${title.slice(0, 80)} (${videoDuration})`,
        mimeType: data.mimeType || 'video/mp4',
        aspectRatio,
        prompt: videoPrompt.trim(),
        contentItemId: activeItem.id,
        url: data.url,
      });
      await updateContentItem(uid, activeItem.id, {
        videoMediaId: data.assetId,
        stage: stage === 'idea' || stage === 'scripted' ? 'in_production' : stage,
      });
      onNotify('Short video clip generated and attached.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Video generation failed.');
    } finally {
      setVideoBusy(false);
    }
  };

  const handleAutoWriteDialogue = async () => {
    if (!activeItem || !scriptBody.trim()) {
      onNotify('Write or generate a script first so I can turn it into a conversation.');
      return;
    }
    setDialogueBusy(true);
    try {
      const resp = await fetch('/api/partner/dialogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          scriptBody,
          pillar,
          format,
        }),
      });
      const data = (await resp.json()) as {
        turns?: Array<{ speaker: 'Narrator' | 'Curious'; line: string }>;
        error?: string;
      };
      if (!resp.ok || !data.turns?.length) {
        throw new Error(data.error || 'Could not draft the two-speaker conversation.');
      }
      setDialogueTurns(data.turns);
      onNotify(`Drafted a ${data.turns.length}-line back-and-forth conversation! Ready to record.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Dialogue generation failed.');
    } finally {
      setDialogueBusy(false);
    }
  };

  const handleGenerateVoiceover = async () => {
    if (!activeItem || (!scriptBody.trim() && dialogueTurns.length === 0)) {
      onNotify('Write or generate a script first so there is text to narrate.');
      return;
    }
    setVoiceBusy(true);
    try {
      const resp = await fetch('/api/studio/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: scriptBody.replace(/\[[^\]]*\]/g, '').trim().slice(0, 3200),
          title,
          pillar,
          format,
          voice,
          secondVoice: secondVoice === voice ? (voice === 'Puck' ? 'Zephyr' : 'Puck') : secondVoice,
          dualSpeaker,
          dialogueTurns: dualSpeaker && dialogueTurns.length > 0 ? dialogueTurns : undefined,
        }),
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        dialogueTurns?: Array<{ speaker: 'Narrator' | 'Curious'; line: string }>;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Voiceover generation failed.');
      }
      if (data.dialogueTurns?.length) {
        setDialogueTurns(data.dialogueTurns);
      }
      const speakerLabel = dualSpeaker ? '2-Speaker Conversation' : 'Voiceover';
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: 'voiceover',
        label: `${title.slice(0, 62)} — ${speakerLabel}`,
        mimeType: data.mimeType || 'audio/wav',
        aspectRatio: '',
        prompt: dualSpeaker ? `Voices: ${voice} + ${secondVoice}` : `Voice: ${voice}`,
        contentItemId: activeItem.id,
        url: data.url,
      });
      await updateContentItem(uid, activeItem.id, {
        voiceoverMediaId: data.assetId,
      });
      onNotify('Voiceover narration ready.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Voiceover failed.');
    } finally {
      setVoiceBusy(false);
    }
  };

  const musicRec = recommendMusicForEpisode({
    pillar,
    visualStyle: videoStyle,
    format,
    dualSpeaker,
  });
  const activeMusicPreset =
    MUSIC_PRESETS.find((p) => p.id === selectedMusicPresetId) ?? musicRec.primary;

  const handleSelectMusicPreset = (presetId: string) => {
    const found = MUSIC_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedMusicPresetId(found.id);
    setMusicEnergy(found.energy);
    setMusicPrompt(found.prompt);
  };

  const handleToggleMusicFlavor = (flavorId: string) => {
    setMusicFlavors((prev) =>
      prev.includes(flavorId) ? prev.filter((id) => id !== flavorId) : [...prev, flavorId],
    );
  };

  const handleSuggestMusic = async () => {
    if (!activeItem) return;
    setMusicSuggestBusy(true);
    try {
      const resp = await fetch('/api/partner/music-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          pillar,
          format,
          visualStyle: videoStyle,
          scriptBody,
          dualSpeaker,
        }),
      });
      const data = (await resp.json()) as {
        recommendedPresetId?: string;
        directorNote?: string;
        suggestions?: CustomMusicSuggestion[];
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not load custom soundtrack ideas.');
      }
      if (data.recommendedPresetId) {
        const match = MUSIC_PRESETS.find((p) => p.id === data.recommendedPresetId);
        if (match) {
          setSelectedMusicPresetId(match.id);
          setMusicEnergy(match.energy);
          setMusicPrompt(match.prompt);
        }
      }
      setMusicDirectorNote(data.directorNote || '');
      setCustomMusicSuggestions(data.suggestions || []);
      onNotify('Matched fresh soundtrack ideas to your story!');
    } catch (err) {
      // Helpful local fallback so users still get thoughtful recommendations without paying API credits
      setMusicDirectorNote(musicRec.reason);
      setCustomMusicSuggestions([
        {
          label: `${musicRec.primary.label} (Story Pick)`,
          vibe: musicRec.primary.bestFor,
          bpm: musicRec.primary.bpm,
          whyItWorks: musicRec.primary.whyItWorks,
          ytSearch: musicRec.primary.ytSearch,
          prompt: musicRec.primary.prompt,
        },
        {
          label: `${musicRec.runnerUp.label} (Alternate)`,
          vibe: musicRec.runnerUp.bestFor,
          bpm: musicRec.runnerUp.bpm,
          whyItWorks: musicRec.runnerUp.whyItWorks,
          ytSearch: musicRec.runnerUp.ytSearch,
          prompt: musicRec.runnerUp.prompt,
        },
      ]);
      onNotify(
        err instanceof Error
          ? `Showing curated matches (${err.message})`
          : 'Showing curated matches for your episode.',
      );
    } finally {
      setMusicSuggestBusy(false);
    }
  };

  const handleGenerateMusic = async () => {
    if (!activeItem || !musicPrompt.trim()) return;
    setMusicBusy(true);
    try {
      const fullPrompt = buildFinalMusicPrompt({
        basePrompt: musicPrompt.trim(),
        energy: musicEnergy,
        flavors: musicFlavors,
      });
      const resp = await fetch('/api/studio/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: fullPrompt }),
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Music generation failed.');
      }
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: 'music',
        label: `${title.slice(0, 60)} — ${activeMusicPreset.label}`,
        mimeType: data.mimeType || 'audio/mpeg',
        aspectRatio: '',
        prompt: fullPrompt,
        contentItemId: activeItem.id,
        url: data.url,
      });
      await updateContentItem(uid, activeItem.id, {
        musicMediaId: data.assetId,
      });
      onNotify('Music bed created — it will automatically loop to match your full video!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Music generation failed.');
    } finally {
      setMusicBusy(false);
    }
  };

  const handleFormatChange = (nextFormat: ContentFormat) => {
    setFormat(nextFormat);
    const updatedSummary = applyFormatToPrompt(storyboardSummary, nextFormat);
    setStoryboardSummary(updatedSummary);
    setVideoPrompt((prev) => applyFormatToPrompt(prev, nextFormat));
    setBeats((prev) =>
      prev.map((b) => ({
        ...b,
        prompt: applyFormatToPrompt(b.prompt, nextFormat),
      })),
    );
    if (activeItem) {
      void updateContentItem(uid, activeItem.id, {
        format: nextFormat,
        storyboardSummary: updatedSummary,
      });
    }
    onNotify(
      nextFormat === 'long_form'
        ? 'Switched to Long 16:9 — all scene prompts & previews updated!'
        : 'Switched to Short 9:16 — all scene prompts & previews updated!',
    );
  };

  const generateBeatClip = async (beat: StoryboardBeat): Promise<boolean> => {
    if (!activeItem) return false;
    setBusyBeatIndex(beat.index);
    try {
      const aspectRatio = format === 'short' ? '9:16' : '16:9';
      const finalBeatPrompt = applyFormatToPrompt(
        applyCastModeToPrompt(beat.prompt.trim(), visualCastMode),
        format,
      );
      const resp = await fetch('/api/studio/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: finalBeatPrompt,
          aspectRatio,
          duration: `${beat.durationSec}s`,
          resolution: '720p',
        }),
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || `Scene ${beat.index + 1} generation failed.`);
      }
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: 'video',
        label: `Scene ${beat.index + 1} — ${beat.title} (${beat.durationSec}s)`,
        mimeType: data.mimeType || 'video/mp4',
        aspectRatio,
        prompt: beat.prompt.trim(),
        contentItemId: activeItem.id,
        url: data.url,
      });
      await updateContentItem(uid, activeItem.id, {
        videoMediaId: data.assetId,
        stage: stage === 'idea' || stage === 'scripted' ? 'in_production' : stage,
      });
      onNotify(`Scene ${beat.index + 1} (${beat.title}) generated.`);
      return true;
    } catch (err) {
      onNotify(err instanceof Error ? err.message : `Scene ${beat.index + 1} failed.`);
      return false;
    } finally {
      setBusyBeatIndex(null);
    }
  };

  const handleGenerateAllMissingBeats = async () => {
    if (!activeItem || beats.length === 0) return;
    const missing = beats.filter((b) => !beatClipMap.has(b.index));
    const queue = missing.length > 0 ? missing : beats;
    setVideoBusy(true);
    try {
      let generated = 0;
      for (let i = 0; i < queue.length; i++) {
        setBatchProgress(`Generating scene ${i + 1} of ${queue.length} (${queue[i].title})...`);
        const ok = await generateBeatClip(queue[i]);
        if (!ok) break;
        generated += 1;
      }
      if (generated === queue.length) {
        onNotify(`All ${generated} step-by-step scenes are ready! Click Assemble final video below.`);
      }
    } finally {
      setBatchProgress(null);
      setVideoBusy(false);
    }
  };

  const handleAssembleFinalVideo = async () => {
    const useSequence = videoMode !== 'single' && orderedBeatClips.length > 0;
    const clipAssetIds = useSequence
      ? orderedBeatClips.map((c) => c.assetId)
      : linkedVideo
        ? [linkedVideo.assetId]
        : [];
    if (!activeItem || clipAssetIds.length === 0) {
      onNotify('Generate at least one video clip in Step 1 first.');
      return;
    }
    if (!linkedVoice && !linkedMusic) {
      onNotify('Generate a voiceover narration or music loop first.');
      return;
    }
    setAssembleBusy(true);
    try {
      const resp = await fetch('/api/studio/assemble', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoAssetId: linkedVideo?.assetId,
          clipAssetIds,
          voiceAssetId: linkedVoice?.assetId,
          musicAssetId: linkedMusic?.assetId,
          musicVolume: musicVolume / 100,
          format,
          pillar,
          includeEggIntro,
          includeEggOutro,
        }),
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        durationSec?: number;
        clipCount?: number;
        includedIntro?: boolean;
        includedOutro?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Could not assemble final video.');
      }
      const sceneTag = data.clipCount && data.clipCount > 1 ? ` · ${data.clipCount} scenes` : '';
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: 'video',
        label: `Final assembled video — ${title.slice(0, 50)} (${data.durationSec ?? ''}s${sceneTag})`,
        mimeType: data.mimeType || 'video/mp4',
        aspectRatio: format === 'short' ? '9:16' : '16:9',
        prompt: `Assembled final video (music ${musicVolume}%, ${data.clipCount ?? 1} clip(s))`,
        contentItemId: activeItem.id,
        url: data.url,
      });
      await updateContentItem(uid, activeItem.id, {
        stage: stage === 'idea' || stage === 'scripted' || stage === 'in_production' ? 'ready' : stage,
      });
      setStage((prev) =>
        prev === 'idea' || prev === 'scripted' || prev === 'in_production' ? 'ready' : prev,
      );
      onNotify(
        `Final ${data.durationSec ? `${data.durationSec}s ` : ''}video assembled from ${data.clipCount ?? 1} scene(s) and ready!`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Video assembly failed.');
    } finally {
      setAssembleBusy(false);
    }
  };

  const chapterCandidates = mediaAssets.filter((m) => m.kind === 'video');

  const formatDurationLabel = (totalSec: number): string => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
  };

  const handleUploadChapter = async (file: File | undefined) => {
    if (!file || !activeItem) return;
    setChapterUploadBusy(true);
    try {
      const mimeType = inferMimeType(file, 'video/mp4');
      const resp = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': mimeType },
        body: file,
      });
      const data = (await resp.json().catch(() => ({}))) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Could not upload chapter video.');
      }
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: 'video',
        label: `Chapter — ${file.name.replace(/\.[^.]+$/, '').slice(0, 60)}`,
        mimeType: data.mimeType || mimeType,
        aspectRatio: format === 'short' ? '9:16' : '16:9',
        prompt: 'Uploaded chapter video',
        contentItemId: activeItem.id,
        url: data.url,
      });
      setChapterIds((prev) => (prev.includes(data.assetId!) ? prev : [...prev, data.assetId!]));
      onNotify(`Chapter "${file.name}" uploaded and added to the stitch queue!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Chapter upload failed.');
    } finally {
      setChapterUploadBusy(false);
    }
  };

  const handleMoveChapter = (idx: number, delta: -1 | 1) => {
    setChapterIds((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleStitchChapters = async () => {
    if (!activeItem || chapterIds.length < 2) {
      onNotify('Add at least 2 chapters to stitch them together.');
      return;
    }
    setStitchBusy(true);
    try {
      const resp = await fetch('/api/studio/stitch-chapters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterAssetIds: chapterIds,
          format,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        durationSec?: number;
        chapterCount?: number;
        usedFastCopy?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Could not stitch chapter videos.');
      }
      const durText = data.durationSec ? formatDurationLabel(data.durationSec) : '';
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: 'video',
        label: `Final assembled video — ${title.slice(0, 42)} (${data.chapterCount ?? chapterIds.length} chapters${durText ? ` · ${durText}` : ''})`,
        mimeType: data.mimeType || 'video/mp4',
        aspectRatio: format === 'short' ? '9:16' : '16:9',
        prompt: `Stitched ${data.chapterCount ?? chapterIds.length} chapters (${data.usedFastCopy ? 'fast copy' : 'normalized'})`,
        contentItemId: activeItem.id,
        url: data.url,
      });
      await updateContentItem(uid, activeItem.id, {
        stage: stage === 'idea' || stage === 'scripted' || stage === 'in_production' ? 'ready' : stage,
      });
      setStage((prev) =>
        prev === 'idea' || prev === 'scripted' || prev === 'in_production' ? 'ready' : prev,
      );
      onNotify(
        `Master video ready${durText ? ` (${durText})` : ''} from ${data.chapterCount ?? chapterIds.length} chapters${data.usedFastCopy ? ' (instant lossless stitch!)' : ''}!`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Chapter stitching failed.');
    } finally {
      setStitchBusy(false);
    }
  };

  const inferMimeType = (file: File, fallback: string): string => {
    if (file.type && file.type.trim().length > 0) return file.type.split(';')[0].trim();
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'mp4') return 'video/mp4';
    if (ext === 'webm') return 'video/webm';
    if (ext === 'mov') return 'video/quicktime';
    if (ext === 'wav') return 'audio/wav';
    if (ext === 'mp3') return 'audio/mpeg';
    if (ext === 'm4a') return 'audio/mp4';
    return fallback;
  };

  const handleUploadBeatClip = async (beat: StoryboardBeat, file: File | undefined) => {
    if (!activeItem || !file) return;
    const key = `beat_${beat.index}`;
    setUploadBusyKey(key);
    try {
      const mimeType = inferMimeType(file, 'video/mp4');
      const resp = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': mimeType },
        body: file,
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Could not upload video clip.');
      }
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: 'video',
        label: `Scene ${beat.index + 1} — ${beat.title} (${beat.durationSec}s · uploaded)`,
        mimeType: data.mimeType || mimeType,
        aspectRatio: format === 'short' ? '9:16' : '16:9',
        prompt: beat.prompt.trim().slice(0, 1000),
        contentItemId: activeItem.id,
        url: data.url,
      });
      await updateContentItem(uid, activeItem.id, {
        videoMediaId: data.assetId,
        stage: stage === 'idea' || stage === 'scripted' ? 'in_production' : stage,
      });
      onNotify(`Scene ${beat.index + 1} uploaded and ready!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setUploadBusyKey(null);
    }
  };

  const handleUploadSingleVideo = async (file: File | undefined) => {
    if (!activeItem || !file) return;
    setUploadBusyKey('single_video');
    try {
      const mimeType = inferMimeType(file, 'video/mp4');
      const resp = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': mimeType },
        body: file,
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Could not upload video file.');
      }
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: 'video',
        label: `${title.slice(0, 70)} (uploaded)`,
        mimeType: data.mimeType || mimeType,
        aspectRatio: format === 'short' ? '9:16' : '16:9',
        prompt: 'Uploaded video clip',
        contentItemId: activeItem.id,
        url: data.url,
      });
      await updateContentItem(uid, activeItem.id, {
        videoMediaId: data.assetId,
        stage: stage === 'idea' || stage === 'scripted' ? 'in_production' : stage,
      });
      onNotify('Video clip uploaded!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setUploadBusyKey(null);
    }
  };

  const handleUploadAudio = async (
    kind: 'voiceover' | 'music',
    file: File | undefined,
  ) => {
    if (!activeItem || !file) return;
    const key = kind === 'voiceover' ? 'upload_voice' : 'upload_music';
    setUploadBusyKey(key);
    try {
      const mimeType = inferMimeType(file, kind === 'voiceover' ? 'audio/wav' : 'audio/mpeg');
      const resp = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': mimeType },
        body: file,
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Could not upload audio file.');
      }
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind,
        label:
          kind === 'voiceover'
            ? `${title.slice(0, 65)} — Voiceover (uploaded)`
            : `${title.slice(0, 65)} — Music (uploaded)`,
        mimeType: data.mimeType || mimeType,
        aspectRatio: '',
        prompt: `Uploaded ${kind} file`,
        contentItemId: activeItem.id,
        url: data.url,
      });
      await updateContentItem(
        uid,
        activeItem.id,
        kind === 'voiceover'
          ? { voiceoverMediaId: data.assetId }
          : { musicMediaId: data.assetId },
      );
      onNotify(kind === 'voiceover' ? 'Voiceover audio uploaded!' : 'Background music uploaded!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Audio upload failed.');
    } finally {
      setUploadBusyKey(null);
    }
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      onNotify('Copy failed—select and copy manually.');
    }
  };

  const handleDownloadPublishPack = () => {
    if (!activeItem) return;
    const text = [
      `TITLE: ${title}`,
      `FORMAT: ${format === 'short' ? 'YouTube Short (9:16)' : 'Long-Form (16:9)'}`,
      `PILLAR: ${PILLAR_MAP[pillar].label}`,
      `AUDIENCE: ${madeForKids ? 'Made for Kids' : 'General All-Ages (Not Made for Kids)'}`,
      scheduledAt ? `SCHEDULED FOR: ${new Date(scheduledAt).toISOString()}` : '',
      '',
      '--- DESCRIPTION ---',
      seoDescription || hook,
      '',
      '--- HASHTAGS ---',
      seoHashtagsText,
      '',
      '--- TAGS ---',
      seoTagsText,
      '',
      '--- PINNED COMMENT ---',
      pinnedComment,
      '',
      '--- SCRIPT ---',
      scriptBody,
    ]
      .filter((line) => line !== undefined)
      .join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'video'}-pack.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Publish pack downloaded.');
  };

  const handleYouTubeUpload = async () => {
    if (!activeItem || !uploadTargetVideo) return;
    setUploading(true);
    try {
      const resp = await fetch('/api/youtube/videos/upload', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaAssetId: uploadTargetVideo.assetId,
          title: title.slice(0, 100),
          description: [seoDescription, seoHashtagsText].filter(Boolean).join('\n\n'),
          tags: seoTagsText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          publishAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
          privacyStatus: scheduledAt ? 'private' : 'private',
          madeForKids,
          thumbnailAssetId: linkedThumb?.assetId,
        }),
      });
      const data = (await resp.json()) as {
        videoId?: string;
        publishAt?: string;
        error?: string;
      };
      if (!resp.ok || !data.videoId) {
        throw new Error(data.error || 'Upload to YouTube failed.');
      }
      await updateContentItem(uid, activeItem.id, {
        youtubeVideoId: data.videoId,
        stage: scheduledAt ? 'scheduled' : 'ready',
        scheduledAt: data.publishAt || (scheduledAt ? new Date(scheduledAt).toISOString() : ''),
      });
      setStage(scheduledAt ? 'scheduled' : 'ready');
      setConfirmUploadOpen(false);
      onNotify(
        scheduledAt
          ? 'Video uploaded and scheduled privately on YouTube.'
          : 'Video uploaded as private draft on YouTube.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handlePushSeoToYouTube = async () => {
    if (!activeItem) return;
    const videoId = targetYtVideoId || activeItem.youtubeVideoId || '';
    if (!videoId) {
      onNotify('Select your YouTube video first.');
      return;
    }
    setSeoPushBusy(true);
    try {
      const parsedTags = seoTagsText
        .split(',')
        .map((t) => t.replace(/^#+/, '').trim())
        .filter(Boolean);
      const parsedHashtags = seoHashtagsText
        .split(/\s+/)
        .map((h) => h.trim())
        .filter(Boolean);
      const fullDescription = [seoDescription.trim(), parsedHashtags.join(' ')]
        .filter(Boolean)
        .join('\n\n');

      const resp = await fetch('/api/youtube/videos/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          videoId,
          title: title.trim(),
          description: fullDescription,
          tags: parsedTags,
          madeForKids,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'Could not update SEO on YouTube.');
      }

      await updateContentItem(uid, activeItem.id, {
        title: title.trim(),
        seoDescription,
        seoTags: parsedTags,
        seoHashtags: parsedHashtags,
        pinnedComment,
        madeForKids,
        youtubeVideoId: videoId,
      });
      onRefreshYouTube?.();
      onNotify('Title, description, hashtags, tags & audience pushed live to YouTube!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'SEO update failed.');
    } finally {
      setSeoPushBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!activeItem) return;
    try {
      await deleteContentItem(uid, activeItem.id);
      setConfirmDeleteOpen(false);
      onSelectId(null);
      onNotify('Draft deleted.');
    } catch {
      onNotify('Could not delete draft.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E2D8] pb-5">
        <div>
          <p className="text-xs font-medium text-[#5C635D] mb-1.5">
            Production Studio · Script, Short Video, Voiceover & SEO
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1F2421]">
            {activeItem ? activeItem.title : 'Production Studio'}
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCreateNew()}
            className="px-4 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-sm font-medium hover:bg-[#E7E2D8] transition-colors whitespace-nowrap"
          >
            New draft
          </button>
          {activeItem && (
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Draft list sidebar */}
        <aside className="lg:col-span-3 bg-white border border-[#E7E2D8] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E7E2D8] text-xs font-semibold text-[#1F2421]">
            Drafts ({contentItems.length})
          </div>
          {contentItems.length === 0 ? (
            <div className="p-5 text-xs text-[#5C635D] leading-relaxed">
              No drafts yet. Click <strong>New draft</strong> or promote an idea from
              Ideas & Partner.
            </div>
          ) : (
            <ul className="divide-y divide-[#E7E2D8] max-h-[600px] overflow-y-auto">
              {contentItems.map((item) => {
                const isSelected = activeItem?.id === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectId(item.id)}
                      className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-center gap-2.5 ${
                        isSelected ? 'bg-[#EAF1EF]' : 'hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <img
                        src={PILLAR_MAP[item.pillar].badgeImageUrl}
                        alt={PILLAR_MAP[item.pillar].badgeProp}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#E7E2D8]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#1F2421] truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#5C635D] mt-0.5 truncate">
                          {PILLAR_MAP[item.pillar].shortLabel} · {STAGE_LABELS[item.stage]}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Main editor */}
        <section className="lg:col-span-9 bg-white border border-[#E7E2D8] rounded-xl overflow-hidden">
          {!activeItem ? (
            <div className="p-12 text-center">
              <Film className="w-7 h-7 text-[#1F4E46] mx-auto mb-3" />
              <p className="text-base font-medium text-[#1F2421] mb-1">
                Start your first video production
              </p>
              <p className="text-xs text-[#5C635D] max-w-md mx-auto mb-5">
                Draft a Long-form (16:9) or Short (9:16) script, generate video clips and
                narration, and optimize metadata for maximum all-ages reach.
              </p>
              <button
                type="button"
                onClick={() => void handleCreateNew()}
                className="px-5 py-2.5 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34]"
              >
                Create first draft
              </button>
            </div>
          ) : (
            <>
              {/* Segmented studio tabs */}
              <div className="px-5 pt-4 border-b border-[#E7E2D8] flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-1 bg-[#F3EFE7] rounded-lg gap-1 mb-3">
                  {(
                    [
                      ['script', 'Script & Storyboard'],
                      ['media', 'Video & Audio'],
                      ['seo', 'SEO & Audience'],
                      ['publish', 'Publish & Schedule'],
                    ] as Array<[StudioTab, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        tab === id
                          ? 'bg-white text-[#1F2421] shadow-sm'
                          : 'text-[#5C635D] hover:text-[#1F2421]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="mb-3 inline-flex items-center gap-1 text-xs text-[#B42318] hover:underline whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* Core metadata strip */}
                <div className="grid sm:grid-cols-12 gap-3 pb-5 border-b border-[#E7E2D8]">
                  <label className="sm:col-span-6 block">
                    <span className="text-[11px] font-medium text-[#5C635D] block mb-1">
                      Title
                    </span>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-medium focus:outline-none focus:border-[#1F4E46]"
                    />
                  </label>
                  <label className="sm:col-span-2 block">
                    <span className="text-[11px] font-medium text-[#5C635D] block mb-1">
                      Format
                    </span>
                    <select
                      value={format}
                      onChange={(e) => handleFormatChange(e.target.value as ContentFormat)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm focus:outline-none focus:border-[#1F4E46]"
                    >
                      <option value="long_form">Long 16:9</option>
                      <option value="short">Short 9:16</option>
                    </select>
                  </label>
                  <label className="sm:col-span-2 block">
                    <span className="text-[11px] font-medium text-[#5C635D] block mb-1">
                      Pillar
                    </span>
                    <select
                      value={pillar}
                      onChange={(e) => setPillar(e.target.value as PillarId)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm focus:outline-none focus:border-[#1F4E46]"
                    >
                      {PILLARS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.shortLabel}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sm:col-span-2 block">
                    <span className="text-[11px] font-medium text-[#5C635D] block mb-1">
                      Stage
                    </span>
                    <select
                      value={stage}
                      onChange={(e) => setStage(e.target.value as ContentStage)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm focus:outline-none focus:border-[#1F4E46]"
                    >
                      {(Object.keys(STAGE_LABELS) as ContentStage[]).map((s) => (
                        <option key={s} value={s}>
                          {STAGE_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* SCRIPT TAB */}
                {tab === 'script' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex-1 min-w-[240px]">
                        <span className="text-xs font-medium text-[#1F2421] block mb-1">
                          Opening 3-second hook
                        </span>
                        <input
                          type="text"
                          value={hook}
                          onChange={(e) => setHook(e.target.value)}
                          placeholder="What stops the scroll in the first 3 seconds?"
                          className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm focus:outline-none focus:border-[#1F4E46]"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleGenerateScript()}
                        disabled={scriptBusy}
                        className="mt-5 px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
                      >
                        {scriptBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        {scriptBusy ? 'Writing script...' : 'Write script & storyboard'}
                      </button>
                    </div>

                    <div className="space-y-2 pt-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-xs font-medium text-[#1F2421]">
                          Visual style for storyboard &amp; video prompts
                        </span>
                        <span className="text-[11px] text-[#5C635D]">
                          {VIDEO_STYLES[videoStyle].description}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {VIDEO_STYLE_LIST.map((styleOpt) => {
                          const active = videoStyle === styleOpt.id;
                          return (
                            <button
                              key={styleOpt.id}
                              type="button"
                              onClick={() => {
                                setVideoStyle(styleOpt.id);
                                if (storyboardSummary.trim()) {
                                  setStoryboardSummary((prev) =>
                                    applyStyleToStoryboard(prev, styleOpt.id),
                                  );
                                }
                                setVideoPrompt(
                                  `${styleOpt.samplePromptPrefix}, illustrating "${title || 'this story'}" with ${styleOpt.characterCue}`,
                                );
                              }}
                              aria-pressed={active}
                              className={`group text-left rounded-lg border overflow-hidden transition-all flex flex-col ${
                                active
                                  ? 'bg-[#EAF1EF] border-[#1F4E46] ring-1 ring-[#1F4E46] text-[#1F2421]'
                                  : 'bg-[#FAF8F4] border-[#E7E2D8] text-[#1F2421] hover:border-[#1F4E46]/60'
                              }`}
                            >
                              <div className="w-full aspect-video bg-[#E7E2D8]/50 overflow-hidden border-b border-[#E7E2D8]/80">
                                <img
                                  src={styleOpt.previewImageUrl}
                                  alt={`${styleOpt.label} animation style preview`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                />
                              </div>
                              <div className="px-2.5 py-2 flex-1 flex flex-col justify-between gap-0.5">
                                <div className="flex items-center justify-between gap-1.5">
                                  <p className="text-xs font-semibold truncate">{styleOpt.label}</p>
                                  {active && (
                                    <Check className="w-3.5 h-3.5 text-[#1F4E46] shrink-0" />
                                  )}
                                </div>
                                <p className="text-[11px] leading-snug text-[#5C635D] line-clamp-2">
                                  {styleOpt.description}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="block">
                      <span className="text-xs font-medium text-[#1F2421] block mb-1">
                        Spoken script (ready for voiceover)
                      </span>
                      <textarea
                        rows={9}
                        value={scriptBody}
                        onChange={(e) => setScriptBody(e.target.value)}
                        placeholder="Write or generate a timestamped script..."
                        className="w-full px-3.5 py-3 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm leading-relaxed focus:outline-none focus:border-[#1F4E46]"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-[#1F2421] block mb-1">
                        Visual storyboard & shot cues
                      </span>
                      <textarea
                        rows={4}
                        value={storyboardSummary}
                        onChange={(e) => setStoryboardSummary(e.target.value)}
                        placeholder="Scene-by-scene visuals and cues..."
                        className="w-full px-3.5 py-3 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm leading-relaxed focus:outline-none focus:border-[#1F4E46]"
                      />
                    </label>
                  </div>
                )}

                {/* MEDIA TAB */}
                {tab === 'media' && (
                  <div className="space-y-6">
                    {/* Idiot-proof $0 Gemini subscription workflow guide */}
                    <div className="p-4 rounded-xl bg-[#F3EFE7] border border-[#E7E2D8] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#1F2421]">
                          How to make your video with your Gemini subscription ($0 extra API cost)
                        </p>
                        <a
                          href="https://gemini.google.com"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1F4E46] hover:underline whitespace-nowrap"
                        >
                          Open gemini.google.com
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <ol className="text-xs text-[#5C635D] leading-relaxed list-decimal list-inside space-y-0.5">
                        <li>
                          Click <strong className="text-[#1F2421]">Copy prompt</strong> on Scene 1 below.
                        </li>
                        <li>
                          Paste it into <strong className="text-[#1F2421]">gemini.google.com</strong>, generate the video clip, and download it (MP4).
                        </li>
                        <li>
                          Click <strong className="text-[#1F2421]">Upload clip</strong> on that same Scene 1 card. Repeat for the remaining scenes.
                        </li>
                        <li>
                          In <strong className="text-[#1F2421]">Steps 2 &amp; 3</strong>, keep or upload your narration &amp; music. Then click <strong className="text-[#1F2421]">Assemble final video</strong> in <strong className="text-[#1F2421]">Step 4</strong> (free inside the app).
                        </li>
                      </ol>
                    </div>

                    {/* Video scene sequence generator */}
                    <div className="pb-6 border-b border-[#E7E2D8] space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Film className="w-4 h-4 text-[#1F4E46]" />
                          <h3 className="text-sm font-semibold text-[#1F2421]">
                            1. Add video scenes ({format === 'short' ? '9:16 Vertical' : '16:9 Landscape'})
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Video visual style"
                            value={videoStyle}
                            onChange={(e) => {
                              const nextStyle = e.target.value as VideoStyleId;
                              setVideoStyle(nextStyle);
                              setVideoPrompt(
                                `${VIDEO_STYLES[nextStyle].samplePromptPrefix}, illustrating "${title || 'this story'}" with ${VIDEO_STYLES[nextStyle].characterCue}`,
                              );
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs font-medium text-[#1F2421] focus:outline-none focus:border-[#1F4E46]"
                          >
                            {VIDEO_STYLE_LIST.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                Style: {opt.label}
                              </option>
                            ))}
                          </select>
                          <div className="inline-flex p-1 bg-[#F3EFE7] rounded-lg gap-1 w-fit">
                            {(
                              [
                                ['storyboard', 'Full storyboard'],
                                ['quick30', '30s 3-step'],
                                ['single', 'Single clip'],
                              ] as const
                            ).map(([modeId, modeLabel]) => (
                              <button
                                key={modeId}
                                type="button"
                                onClick={() => setVideoMode(modeId)}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                                  videoMode === modeId
                                    ? 'bg-white text-[#1F2421] shadow-sm'
                                    : 'text-[#5C635D] hover:text-[#1F2421]'
                                }`}
                              >
                                {modeLabel}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {videoMode === 'single' ? (
                        <>
                          <textarea
                            rows={2}
                            value={videoPrompt}
                            onChange={(e) => setVideoPrompt(e.target.value)}
                            placeholder="Describe the scene, lighting, movement, and warm storybook tone..."
                            className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm focus:outline-none focus:border-[#1F4E46]"
                          />
                          <div className="flex flex-wrap items-center gap-3">
                            <select
                              value={videoDuration}
                              onChange={(e) => setVideoDuration(e.target.value)}
                              className="px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs font-mono"
                            >
                              {[3, 5, 6, 8, 10, 12, 15].map((sec) => (
                                <option key={sec} value={`${sec}s`}>
                                  {sec} seconds
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleCopyText('single_prompt', videoPrompt)}
                              className="px-3.5 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] flex items-center gap-1.5 whitespace-nowrap"
                            >
                              {copiedKey === 'single_prompt' ? (
                                <Check className="w-3.5 h-3.5 text-[#2E6F40]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              {copiedKey === 'single_prompt' ? 'Copied' : 'Copy prompt'}
                            </button>
                            <label className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                              {uploadBusyKey === 'single_video' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Upload className="w-3.5 h-3.5" />
                              )}
                              {uploadBusyKey === 'single_video' ? 'Uploading...' : 'Upload clip'}
                              <input
                                type="file"
                                accept="video/mp4,video/webm,video/quicktime"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  void handleUploadSingleVideo(f);
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => void handleGenerateVideo()}
                              disabled={videoBusy || !videoPrompt.trim()}
                              className="px-3.5 py-2 rounded-lg bg-white border border-[#E7E2D8] text-[#1F2421] text-xs font-medium hover:border-[#1F4E46] flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                            >
                              {videoBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5 text-[#1F4E46]" />
                              )}
                              {videoBusy ? 'Generating...' : 'Generate via API'}
                            </button>
                          </div>
                          {linkedVideo && (
                            <div className="mt-3 p-4 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] flex flex-col sm:flex-row gap-4 items-start">
                              <video
                                src={linkedVideo.url}
                                controls
                                className={`rounded-lg bg-black ${
                                  format === 'short' ? 'w-44 aspect-[9/16]' : 'w-full sm:w-72 aspect-video'
                                }`}
                              />
                              <div className="space-y-2">
                                <p className="text-xs font-medium text-[#1F2421]">
                                  {linkedVideo.label}
                                </p>
                                <a
                                  href={`${linkedVideo.url}?download=1`}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E7E2D8] text-xs font-medium text-[#1F2421] hover:border-[#1F4E46]"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Download MP4
                                </a>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-xs text-[#5C635D]">
                              {beats.length} scenes · {plannedTotalSec}s total (each clip generated
                              separately up to 15s, then stitched in order so viewers see every step).
                            </p>
                            <button
                              type="button"
                              onClick={() => void handleGenerateAllMissingBeats()}
                              disabled={videoBusy || busyBeatIndex !== null || beats.length === 0}
                              className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
                            >
                              {videoBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              {batchProgress
                                ? batchProgress
                                : orderedBeatClips.length >= beats.length && beats.length > 0
                                  ? 'Regenerate all scenes'
                                  : `Generate ${beats.filter((b) => !beatClipMap.has(b.index)).length} missing scenes`}
                            </button>
                          </div>

                          <div className="space-y-2.5">
                            {beats.map((beat) => {
                              const clip = beatClipMap.get(beat.index);
                              const isBusy = busyBeatIndex === beat.index;
                              return (
                                <div
                                  key={`${videoMode}-${beat.index}`}
                                  className="p-3.5 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] space-y-2.5"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-[#1F2421]">
                                        Scene {beat.index + 1} · {beat.title}
                                        {beat.timeRange ? ` (${beat.timeRange})` : ''}
                                        {' · '}
                                        <span className={clip ? 'text-[#2E6F40]' : 'text-[#B4690E]'}>
                                          {clip ? 'Clip ready' : 'Needs clip'}
                                        </span>
                                      </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                      <select
                                        value={beat.durationSec}
                                        onChange={(e) => {
                                          const nextSec = Number(e.target.value);
                                          setBeats((prev) =>
                                            prev.map((item) =>
                                              item.index === beat.index
                                                ? { ...item, durationSec: nextSec }
                                                : item,
                                            ),
                                          );
                                        }}
                                        className="px-2 py-1 rounded-md border border-[#E7E2D8] bg-white text-[11px] font-mono"
                                      >
                                        {[3, 4, 5, 6, 7, 8, 9, 10, 12, 15].map((sec) => (
                                          <option key={sec} value={sec}>
                                            {sec}s
                                          </option>
                                        ))}
                                      </select>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleCopyText(
                                            `beat_prompt_${beat.index}`,
                                            applyFormatToPrompt(
                                              applyCastModeToPrompt(beat.prompt, visualCastMode),
                                              format,
                                            ),
                                          )
                                        }
                                        className="px-2.5 py-1 rounded-md bg-white border border-[#E7E2D8] text-[11px] font-medium text-[#1F2421] hover:border-[#1F4E46] flex items-center gap-1 whitespace-nowrap"
                                      >
                                        {copiedKey === `beat_prompt_${beat.index}` ? (
                                          <Check className="w-3 h-3 text-[#2E6F40]" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                        {copiedKey === `beat_prompt_${beat.index}` ? 'Copied!' : 'Copy prompt'}
                                      </button>
                                      <label className="px-3 py-1 rounded-md bg-[#1F4E46] text-white text-[11px] font-medium hover:bg-[#163A34] flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                                        {uploadBusyKey === `beat_${beat.index}` ? (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        ) : (
                                          <Upload className="w-3 h-3" />
                                        )}
                                        {uploadBusyKey === `beat_${beat.index}`
                                          ? 'Uploading...'
                                          : clip
                                            ? 'Replace clip'
                                            : 'Upload clip'}
                                        <input
                                          type="file"
                                          accept="video/mp4,video/webm,video/quicktime"
                                          className="hidden"
                                          onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            e.target.value = '';
                                            void handleUploadBeatClip(beat, f);
                                          }}
                                        />
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() => void generateBeatClip(beat)}
                                        disabled={isBusy || videoBusy}
                                        className="px-2.5 py-1 rounded-md bg-white border border-[#E7E2D8] text-[11px] font-medium text-[#5C635D] hover:text-[#1F2421] hover:border-[#1F4E46] flex items-center gap-1 whitespace-nowrap disabled:opacity-60"
                                        title="Generate directly inside the studio (uses API credits)"
                                      >
                                        {isBusy ? (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        ) : (
                                          <Sparkles className="w-3 h-3" />
                                        )}
                                        {isBusy ? 'Generating...' : clip ? 'Regenerate' : 'Generate'}
                                      </button>
                                    </div>
                                  </div>

                                  <textarea
                                    rows={2}
                                    value={beat.prompt}
                                    onChange={(e) => {
                                      const nextPrompt = e.target.value;
                                      setBeats((prev) =>
                                        prev.map((item) =>
                                          item.index === beat.index
                                            ? { ...item, prompt: nextPrompt }
                                            : item,
                                        ),
                                      );
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-md border border-[#E7E2D8] bg-white text-xs leading-relaxed focus:outline-none focus:border-[#1F4E46]"
                                  />

                                  {clip && (
                                    <div className="flex items-center gap-3 pt-1">
                                      <video
                                        src={clip.url}
                                        controls
                                        className={`rounded-md bg-black ${
                                          format === 'short' ? 'w-20 aspect-[9/16]' : 'w-32 aspect-video'
                                        }`}
                                      />
                                      <a
                                        href={`${clip.url}?download=1`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#E7E2D8] text-[11px] text-[#1F2421]"
                                      >
                                        <Download className="w-3 h-3" />
                                        MP4
                                      </a>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Voiceover generator */}
                    <div className="pb-6 border-b border-[#E7E2D8] space-y-3">
                      <div className="flex items-center gap-2">
                        <Volume2 className="w-4 h-4 text-[#355C7D]" />
                        <h3 className="text-sm font-semibold text-[#1F2421]">
                          2. Generate voiceover narration
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <select
                          value={voice}
                          onChange={(e) => setVoice(e.target.value)}
                          className="px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
                        >
                          <option value="Kore">Kore (Warm storyteller)</option>
                          <option value="Puck">Puck (Playful curious)</option>
                          <option value="Zephyr">Zephyr (Calm bright)</option>
                          <option value="Charon">Charon (Grounded deep)</option>
                          <option value="Fenrir">Fenrir (Expressive)</option>
                        </select>
                        <label className="inline-flex items-center gap-2 text-xs text-[#1F2421]">
                          <input
                            type="checkbox"
                            checked={dualSpeaker}
                            onChange={(e) => setDualSpeaker(e.target.checked)}
                            className="rounded border-[#E7E2D8]"
                          />
                          Add curious second speaker
                        </label>
                        <label className="px-3.5 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                          {uploadBusyKey === 'upload_voice' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          {uploadBusyKey === 'upload_voice' ? 'Uploading...' : 'Upload audio'}
                          <input
                            type="file"
                            accept="audio/wav,audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              void handleUploadAudio('voiceover', f);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => void handleGenerateVoiceover()}
                          disabled={voiceBusy}
                          className="px-3.5 py-2 rounded-lg bg-white border border-[#E7E2D8] text-[#1F2421] text-xs font-medium hover:border-[#1F4E46] flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                        >
                          {voiceBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          {voiceBusy ? 'Recording...' : 'Generate via API'}
                        </button>
                      </div>
                      {dualSpeaker && (
                        <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2.5">
                            <p className="text-xs text-[#5C635D]">
                              No need to write lines—the studio turns your script into an interactive back-and-forth conversation automatically.
                            </p>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <select
                                value={secondVoice}
                                onChange={(e) => setSecondVoice(e.target.value)}
                                className="px-2.5 py-1.5 rounded-lg border border-[#E7E2D8] bg-white text-xs"
                                aria-label="Second speaker voice"
                              >
                                <option value="Puck">Co-host: Puck (Playful curious)</option>
                                <option value="Zephyr">Co-host: Zephyr (Calm bright)</option>
                                <option value="Kore">Co-host: Kore (Warm storyteller)</option>
                                <option value="Fenrir">Co-host: Fenrir (Expressive)</option>
                                <option value="Charon">Co-host: Charon (Grounded deep)</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => void handleAutoWriteDialogue()}
                                disabled={dialogueBusy || voiceBusy}
                                className="px-3 py-1.5 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                              >
                                {dialogueBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Sparkles className="w-3.5 h-3.5" />
                                )}
                                {dialogueBusy
                                  ? 'Writing...'
                                  : dialogueTurns.length > 0
                                    ? 'Rewrite conversation'
                                    : 'Auto-write conversation'}
                              </button>
                            </div>
                          </div>

                          {/* On-screen cast & lip-sync helper */}
                          <div className="pt-2 border-t border-[#E7E2D8] space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-[#1F2421]">
                                On-screen cast (prevents awkward lip-sync mismatch):
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setBeats((prev) =>
                                    prev.map((b) => ({
                                      ...b,
                                      prompt: applyCastModeToPrompt(b.prompt, visualCastMode),
                                    })),
                                  );
                                  onNotify('Updated all scene prompts with your cast direction.');
                                }}
                                className="text-[11px] font-medium text-[#1F4E46] hover:underline whitespace-nowrap"
                              >
                                Apply to all scene prompts
                              </button>
                            </div>
                            <div className="grid sm:grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setVisualCastMode('solo_react')}
                                className={`text-left p-2.5 rounded-lg border transition-colors ${
                                  visualCastMode === 'solo_react'
                                    ? 'bg-[#EAF1EF] border-[#1F4E46]'
                                    : 'bg-white border-[#E7E2D8] hover:border-[#1F4E46]/60'
                                }`}
                              >
                                <span className="block text-xs font-semibold text-[#1F2421]">
                                  Solo Mini-Me + Narrator voice
                                </span>
                                <span className="block text-[10px] text-[#5C635D] mt-0.5 leading-snug">
                                  Character reacts silently (smiles, nods, builds) with no mismatched mouth movement.
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setVisualCastMode('duo_buddy')}
                                className={`text-left p-2.5 rounded-lg border transition-colors flex items-center gap-2.5 ${
                                  visualCastMode === 'duo_buddy'
                                    ? 'bg-[#EAF1EF] border-[#1F4E46]'
                                    : 'bg-white border-[#E7E2D8] hover:border-[#1F4E46]/60'
                                }`}
                              >
                                <img
                                  src={STUDIO_ASSETS.eggBuddyPortrait}
                                  alt="Pip curious blue egg sidekick"
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[#E7E2D8]"
                                />
                                <span className="min-w-0">
                                  <span className="block text-xs font-semibold text-[#1F2421]">
                                    Mini-Me + Pip (Duo)
                                  </span>
                                  <span className="block text-[10px] text-[#5C635D] mt-0.5 leading-snug">
                                    Pairs Mini-Me with Pip so two voices match two characters on screen.
                                  </span>
                                </span>
                              </button>
                            </div>

                            {/* Simple, step-by-step guide so it works every single time */}
                            <div className="p-3 rounded-lg bg-white border border-[#E7E2D8] space-y-2">
                              <p className="text-[11px] font-semibold text-[#1F2421]">
                                Easy 3-step checklist to show Mini-Me &amp; Pip every time:
                              </p>
                              <ol className="space-y-1.5 text-[11px] text-[#5C635D] leading-relaxed list-decimal list-inside">
                                <li>
                                  Select <strong className="text-[#1F2421]">Mini-Me + Pip (Duo)</strong> above, then click <strong className="text-[#1F2421]">Apply to all scene prompts</strong>.
                                </li>
                                <li>
                                  If you generate clips on <strong className="text-[#1F2421]">gemini.google.com</strong>, click <strong className="text-[#1F2421]">Save Pip photo</strong> or <strong className="text-[#1F2421]">Save Duo photo</strong> below, upload that photo into Gemini chat, and paste your scene prompt so Pip looks identical every time.
                                </li>
                                <li>
                                  Generate or upload your scenes, pick your narration &amp; music, then click <strong className="text-[#1F2421]">Assemble final video</strong> in Step 4.
                                </li>
                              </ol>
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <a
                                  href={STUDIO_ASSETS.eggBuddyPortrait}
                                  download="the-child-in-me-pip.jpg"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#FAF8F4] border border-[#E7E2D8] text-[11px] font-medium text-[#1F4E46] hover:bg-[#EAF1EF] whitespace-nowrap"
                                >
                                  <Download className="w-3 h-3" />
                                  Save Pip photo
                                </a>
                                <a
                                  href={STUDIO_ASSETS.channelDuoPortrait}
                                  download="the-child-in-me-mini-me-and-pip.jpg"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#FAF8F4] border border-[#E7E2D8] text-[11px] font-medium text-[#1F4E46] hover:bg-[#EAF1EF] whitespace-nowrap"
                                >
                                  <Download className="w-3 h-3" />
                                  Save Duo photo
                                </a>
                              </div>
                            </div>
                          </div>

                          {dialogueTurns.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-[#E7E2D8]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-medium text-[#5C635D]">
                                  Conversation preview ({dialogueTurns.length} turns · edit any line if you like)
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyText(
                                      'dialogue_script',
                                      dialogueTurns.map((t) => `${t.speaker}: ${t.line}`).join('\n'),
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1F4E46] hover:underline"
                                >
                                  {copiedKey === 'dialogue_script' ? (
                                    <Check className="w-3 h-3" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  {copiedKey === 'dialogue_script' ? 'Copied' : 'Copy script'}
                                </button>
                              </div>
                              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                                {dialogueTurns.map((turn, idx) => (
                                  <div key={`turn-${idx}`} className="flex items-start gap-2">
                                    <span
                                      className={`mt-1.5 w-16 shrink-0 text-[11px] font-semibold ${
                                        turn.speaker === 'Curious'
                                          ? 'text-[#B4690E]'
                                          : 'text-[#1F4E46]'
                                      }`}
                                    >
                                      {turn.speaker}
                                    </span>
                                    <input
                                      type="text"
                                      value={turn.line}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setDialogueTurns((prev) =>
                                          prev.map((item, i) =>
                                            i === idx ? { ...item, line: val } : item,
                                          ),
                                        );
                                      }}
                                      className="flex-1 px-2.5 py-1 rounded-md border border-[#E7E2D8] bg-white text-xs text-[#1F2421] focus:outline-none focus:border-[#1F4E46]"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      {linkedVoice && (
                        <div className="p-3.5 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] flex flex-wrap items-center gap-3">
                          <audio src={linkedVoice.url} controls className="h-9 flex-1 min-w-[200px]" />
                          <a
                            href={`${linkedVoice.url}?download=1`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E7E2D8] text-xs font-medium text-[#1F2421]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            WAV
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Music director & full-length looping bed */}
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Music className="w-4 h-4 text-[#B4690E]" />
                          <h3 className="text-sm font-semibold text-[#1F2421]">
                            3. Background music (auto-loops to full video)
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleSuggestMusic()}
                          disabled={musicSuggestBusy}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FBF4E7] border border-[#E7D3AD] text-[#8A500B] text-xs font-medium hover:bg-[#F5E8CE] whitespace-nowrap self-start sm:self-auto disabled:opacity-60"
                        >
                          {musicSuggestBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          {musicSuggestBusy ? 'Matching story...' : 'Suggest vibes for my story'}
                        </button>
                      </div>

                      {/* Recommended match callout */}
                      <div className="p-3.5 rounded-xl bg-[#EAF1EF]/65 border border-[#C6D8D3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-semibold text-[#1F4E46]">
                            Recommended for this video: {musicRec.primary.label} ({musicRec.primary.bpm})
                          </p>
                          <p className="text-[11px] text-[#3E4B46] leading-relaxed">
                            {musicDirectorNote || musicRec.reason}
                          </p>
                        </div>
                        {selectedMusicPresetId !== musicRec.primary.id && (
                          <button
                            type="button"
                            onClick={() => handleSelectMusicPreset(musicRec.primary.id)}
                            className="shrink-0 px-3 py-1.5 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] whitespace-nowrap"
                          >
                            Use recommended
                          </button>
                        )}
                      </div>

                      {/* AI custom soundtrack suggestions */}
                      {customMusicSuggestions.length > 0 && (
                        <div className="grid sm:grid-cols-2 gap-2.5">
                          {customMusicSuggestions.map((s, idx) => (
                            <div
                              key={`${s.label}-${idx}`}
                              className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] flex flex-col justify-between gap-2"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#1F2421] truncate">
                                    {s.label}
                                  </span>
                                  <span className="font-mono text-[10px] text-[#5C635D] shrink-0">
                                    {s.bpm}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#5C635D] leading-relaxed">
                                  {s.whyItWorks}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setMusicPrompt(s.prompt);
                                  onNotify(`Loaded "${s.label}" — click Generate via API when ready.`);
                                }}
                                className="self-start px-2.5 py-1 rounded-md bg-white border border-[#E7E2D8] text-[11px] font-medium text-[#1F4E46] hover:border-[#1F4E46]"
                              >
                                Use this vibe
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 8 curated soundtrack choices */}
                      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-2">
                        {MUSIC_PRESETS.map((preset) => {
                          const isSelected = selectedMusicPresetId === preset.id;
                          const isRec = musicRec.primary.id === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => handleSelectMusicPreset(preset.id)}
                              className={`text-left p-3 rounded-xl border transition-colors flex flex-col gap-1 ${
                                isSelected
                                  ? 'bg-[#EAF1EF] border-[#1F4E46]'
                                  : 'bg-[#FAF8F4] border-[#E7E2D8] hover:border-[#1F4E46]/60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-xs font-semibold text-[#1F2421] truncate">
                                  {preset.label}
                                </span>
                                {isRec && (
                                  <span className="text-[10px] font-medium text-[#1F4E46] shrink-0">
                                    Best fit
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-[#B4690E] font-medium truncate">
                                {preset.bestFor} · {preset.bpm}
                              </span>
                              <span className="text-[10px] text-[#5C635D] leading-snug">
                                {preset.instruments}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Pacing & extra flavor controls */}
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-[#5C635D] mr-1">
                            Pacing:
                          </span>
                          {MUSIC_ENERGY_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setMusicEnergy(opt.id)}
                              title={opt.hint}
                              className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors ${
                                musicEnergy === opt.id
                                  ? 'bg-[#1F4E46] border-[#1F4E46] text-white font-medium'
                                  : 'bg-white border-[#E7E2D8] text-[#5C635D] hover:text-[#1F2421]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-[#5C635D] mr-1">
                            Add touch:
                          </span>
                          {MUSIC_FLAVOR_CHIPS.map((chip) => {
                            const active = musicFlavors.includes(chip.id);
                            return (
                              <button
                                key={chip.id}
                                type="button"
                                onClick={() => handleToggleMusicFlavor(chip.id)}
                                className={`px-2 py-1 rounded-md text-[11px] border transition-colors ${
                                  active
                                    ? 'bg-[#FBF4E7] border-[#B4690E] text-[#8A500B] font-medium'
                                    : 'bg-white border-[#E7E2D8] text-[#5C635D] hover:text-[#1F2421]'
                                }`}
                              >
                                {chip.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Custom prompt + Upload + Generate */}
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          value={musicPrompt}
                          onChange={(e) => setMusicPrompt(e.target.value)}
                          placeholder="Describe your soundtrack mood, instruments, or story feel..."
                          className="flex-1 px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
                        />
                        <label className="px-3.5 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] whitespace-nowrap flex items-center gap-1.5 cursor-pointer">
                          {uploadBusyKey === 'upload_music' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          {uploadBusyKey === 'upload_music' ? 'Uploading...' : 'Upload audio'}
                          <input
                            type="file"
                            accept="audio/wav,audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              void handleUploadAudio('music', f);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => void handleGenerateMusic()}
                          disabled={musicBusy}
                          className="px-3.5 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] whitespace-nowrap flex items-center gap-1.5 disabled:opacity-60"
                        >
                          {musicBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Music className="w-3.5 h-3.5" />
                          )}
                          {musicBusy ? 'Composing...' : 'Generate via API'}
                        </button>
                      </div>

                      {/* Full-length looping reassurance + free YouTube Audio Library search cue */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#5C635D]">
                        <span>
                          Generated tracks are ~30s, and Step 4 <strong className="text-[#1F2421]">automatically loops your music seamlessly</strong> with smooth fade-in &amp; fade-out to cover your entire video length.
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(activeMusicPreset.ytSearch);
                            onNotify('Copied YouTube Audio Library search terms!');
                          }}
                          className="inline-flex items-center gap-1 text-[#1F4E46] hover:underline whitespace-nowrap shrink-0"
                        >
                          <Copy className="w-3 h-3" />
                          Copy free YT Library search
                        </button>
                      </div>

                      {linkedMusic && (
                        <div className="p-3.5 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] flex flex-wrap items-center gap-3">
                          <audio src={linkedMusic.url} controls className="h-9 flex-1 min-w-[200px]" />
                          <a
                            href={`${linkedMusic.url}?download=1`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E7E2D8] text-xs font-medium text-[#1F2421]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Audio
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Step 4: Assemble final MP4 right inside the studio */}
                    <div className="pt-6 border-t border-[#E7E2D8] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#1F2421]">
                            4. Assemble final video ($0 — runs right in the app)
                          </h3>
                          <p className="text-xs text-[#5C635D] mt-0.5">
                            Stitches all your Scene clips in order (uploaded or generated), mixes
                            your narration &amp; soft background music with gentle fades, and saves one finished MP4.
                          </p>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3.5">
                          <img
                            src={PILLAR_MAP[pillar].badgeImageUrl}
                            alt={PILLAR_MAP[pillar].badgeProp}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-full object-cover border border-[#E7E2D8] shrink-0"
                          />
                          <div className="space-y-1">
                            <p className="text-[11px] text-[#5C635D]">
                              Series badge:{' '}
                              <span
                                className="font-semibold"
                                style={{ color: PILLAR_MAP[pillar].color }}
                              >
                                {PILLAR_MAP[pillar].badgeProp}
                              </span>{' '}
                              · {PILLAR_MAP[pillar].chimeKey}
                            </p>
                            <div className="flex flex-wrap items-center gap-4">
                              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F2421] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={includeEggIntro}
                                  onChange={(e) => setIncludeEggIntro(e.target.checked)}
                                  className="rounded border-[#E7E2D8]"
                                />
                                Add 2s egg-pop intro
                              </label>
                              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F2421] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={includeEggOutro}
                                  onChange={(e) => setIncludeEggOutro(e.target.checked)}
                                  className="rounded border-[#E7E2D8]"
                                />
                                Add 2s egg-pop outro
                              </label>
                            </div>
                          </div>
                        </div>
                        <a
                          href={
                            format === 'short'
                              ? PILLAR_MAP[pillar].motifVerticalUrl
                              : PILLAR_MAP[pillar].motifLandscapeUrl
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-[#1F4E46] hover:underline whitespace-nowrap"
                        >
                          Preview 2s motif
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-4">
                        <label className="flex items-center gap-2.5 text-xs text-[#1F2421]">
                          <span className="whitespace-nowrap">Music volume</span>
                          <input
                            type="range"
                            min={5}
                            max={40}
                            step={1}
                            value={musicVolume}
                            onChange={(e) => setMusicVolume(Number(e.target.value))}
                            className="w-28 accent-[#1F4E46]"
                          />
                          <span className="font-mono tabular-nums text-[#5C635D] w-9">
                            {musicVolume}%
                          </span>
                        </label>

                        <button
                          type="button"
                          onClick={() => void handleAssembleFinalVideo()}
                          disabled={assembleBusy || !hasAnyVideoForAssembly || (!linkedVoice && !linkedMusic)}
                          className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
                        >
                          {assembleBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          {assembleBusy
                            ? 'Assembling video...'
                            : linkedFinalVideo
                              ? 'Re-assemble final video'
                              : orderedBeatClips.length > 1
                                ? `Assemble ${orderedBeatClips.length} scenes into final video`
                                : 'Assemble final video'}
                        </button>
                      </div>

                      {orderedBeatClips.length > 1 && videoMode !== 'single' && (
                        <p className="text-xs text-[#2E6F40]">
                          Ready to stitch {orderedBeatClips.length} step-by-step scenes in order
                          {linkedVoice ? ' with your narration' : ''}
                          {linkedMusic ? ' and background music' : ''} — if narration runs longer than your clips, Step 4 smoothly paces or replays scenes so the ending never freezes.
                        </p>
                      )}

                      {!hasAnyVideoForAssembly && (
                        <p className="text-xs text-[#B4690E]">
                          Generate at least one scene clip in Step 1 first.
                        </p>
                      )}

                      {linkedFinalVideo && (
                        <div className="p-4 rounded-lg bg-[#EAF1EF]/60 border border-[#1F4E46]/30 flex flex-col sm:flex-row gap-4 items-start">
                          <video
                            src={linkedFinalVideo.url}
                            controls
                            className={`rounded-lg bg-black ${
                              format === 'short' ? 'w-44 aspect-[9/16]' : 'w-full sm:w-72 aspect-video'
                            }`}
                          />
                          <div className="space-y-2.5">
                            <p className="text-xs font-semibold text-[#1F2421]">
                              {linkedFinalVideo.label}
                            </p>
                            <p className="text-xs text-[#5C635D]">
                              This finished MP4 is automatically selected on the Publish tab for
                              YouTube upload.
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <a
                                href={`${linkedFinalVideo.url}?download=1`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E7E2D8] text-xs font-medium text-[#1F2421] hover:border-[#1F4E46]"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download final MP4
                              </a>
                              <button
                                type="button"
                                onClick={() => setTab('publish')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34]"
                              >
                                Go to Publish
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Step 5: Long-form Chapter Stitcher (15-20+ min episodes) */}
                    <div className="pt-6 border-t border-[#E7E2D8] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#1F2421] flex items-center gap-1.5">
                            <Layers className="w-4 h-4 text-[#1F4E46]" />
                            5. Long-form chapter stitcher (15–60 min episodes)
                          </h3>
                          <p className="text-xs text-[#5C635D] mt-0.5 leading-relaxed">
                            Think of a long video like a book: make each chapter separately, then glue
                            them into one finished movie right here.
                          </p>
                        </div>
                      </div>

                      <details className="rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] px-4 py-3 text-xs text-[#1F2421] group">
                        <summary className="cursor-pointer font-semibold text-[#1F4E46] select-none list-none flex items-center justify-between gap-2">
                          <span>Step-by-step guide: How to make a 15–60 minute video (click to read)</span>
                          <span className="text-[11px] font-normal text-[#5C635D] group-open:hidden">
                            Show steps
                          </span>
                          <span className="text-[11px] font-normal text-[#5C635D] hidden group-open:inline">
                            Hide steps
                          </span>
                        </summary>
                        <div className="mt-3 pt-3 border-t border-[#E7E2D8] space-y-2.5 text-[#5C635D] leading-relaxed">
                          <p>
                            <strong className="text-[#1F2421]">When to use this:</strong> For short
                            videos (under 15–20 min), you only need <strong>Steps 1–4</strong> above.
                            Use <strong>Step 5</strong> only when your story is longer and feels easier
                            to build in smaller chunks (like a 3-part or 4-part story).
                          </p>
                          <ol className="list-decimal pl-5 space-y-1.5 text-[#1F2421]">
                            <li>
                              <strong>Split your story into chapters (drafts).</strong> Click{' '}
                              <strong>+ New draft</strong> for each part—for example:{' '}
                              <em>“Paper Bridge — Chapter 1 (Intro)”</em>,{' '}
                              <em>“Chapter 2 (The Experiment)”</em>, and{' '}
                              <em>“Chapter 3 (The Big Reveal)”</em>.
                            </li>
                            <li>
                              <strong>Keep the Format the same on every chapter.</strong> Choose{' '}
                              <strong>Long 16:9</strong> for all of them so they match perfectly and
                              glue together in just seconds.
                            </li>
                            <li>
                              <strong>Finish each chapter using Steps 1–4.</strong> For each chapter
                              draft, add your scenes, narration, and music, then click{' '}
                              <strong>Assemble final video</strong>. (Tip: put the{' '}
                              <em>egg-pop intro</em> only on Chapter 1 and the{' '}
                              <em>egg-pop outro</em> only on the last chapter!)
                            </li>
                            <li>
                              <strong>Glue them together right here in Step 5.</strong> Open your
                              main/last draft, use the dropdown below to pick Chapter 1 → click{' '}
                              <strong>Add chapter</strong>, then Chapter 2 → <strong>Add chapter</strong>,
                              and so on. <em>(Already edited a part on your computer? Use{' '}
                              <strong>Upload MP4 (500 MB)</strong> instead.)</em>
                            </li>
                            <li>
                              <strong>Check the order &amp; click Stitch.</strong> Use the{' '}
                              <strong>↑ / ↓</strong> arrows to put <strong>Ch 1, Ch 2, Ch 3…</strong>{' '}
                              in order, then click <strong>Stitch chapters into 1 master video</strong>.
                            </li>
                            <li>
                              <strong>Publish!</strong> Your finished movie automatically appears in
                              Step 4 and on the <strong>Publish &amp; Schedule</strong> tab, ready to
                              upload to YouTube (or download).
                            </li>
                          </ol>
                          <p className="text-[11px] bg-white border border-[#E7E2D8] rounded-md px-3 py-2 text-[#5C635D]">
                            <strong className="text-[#1F2421]">Quick tip:</strong> If a video is a
                            huge 60-minute movie made in another app (like iMovie, CapCut, or DaVinci
                            Resolve), upload it directly inside YouTube Studio—then come back to our{' '}
                            <strong>SEO &amp; Audience</strong> tab to push your title, description,
                            and tags in one click!
                          </p>
                        </div>
                      </details>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          value={chapterPickId}
                          onChange={(e) => setChapterPickId(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs text-[#1F2421]"
                        >
                          <option value="">Choose a video from your studio library...</option>
                          {chapterCandidates.map((m) => (
                            <option key={m.assetId} value={m.assetId}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!chapterPickId || chapterIds.length >= 12}
                          onClick={() => {
                            if (!chapterPickId) return;
                            setChapterIds((prev) => [...prev, chapterPickId]);
                            setChapterPickId('');
                          }}
                          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] disabled:opacity-50 whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add chapter
                        </button>
                        <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E7E2D8] bg-white text-xs font-medium text-[#1F4E46] hover:border-[#1F4E46] cursor-pointer whitespace-nowrap">
                          {chapterUploadBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          {chapterUploadBusy ? 'Uploading...' : 'Upload MP4 (500 MB)'}
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime"
                            className="hidden"
                            disabled={chapterUploadBusy}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              void handleUploadChapter(f);
                            }}
                          />
                        </label>
                      </div>

                      {chapterIds.length > 0 && (
                        <div className="space-y-2">
                          <div className="divide-y divide-[#E7E2D8] rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] overflow-hidden">
                            {chapterIds.map((cid, idx) => {
                              const meta = chapterCandidates.find((m) => m.assetId === cid);
                              return (
                                <div
                                  key={`${cid}-${idx}`}
                                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                                >
                                  <div className="min-w-0 flex items-center gap-2.5">
                                    <span className="font-mono text-[11px] font-semibold text-[#1F4E46] shrink-0">
                                      Ch {idx + 1}
                                    </span>
                                    <span className="truncate text-[#1F2421]">
                                      {meta?.label || cid}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleMoveChapter(idx, -1)}
                                      disabled={idx === 0}
                                      className="p-1 rounded hover:bg-[#E7E2D8] text-[#5C635D] disabled:opacity-30"
                                      aria-label="Move chapter up"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleMoveChapter(idx, 1)}
                                      disabled={idx === chapterIds.length - 1}
                                      className="p-1 rounded hover:bg-[#E7E2D8] text-[#5C635D] disabled:opacity-30"
                                      aria-label="Move chapter down"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setChapterIds((prev) => prev.filter((_, i) => i !== idx))
                                      }
                                      className="p-1 rounded hover:bg-[#F9DADA] text-[#B42318]"
                                      aria-label="Remove chapter"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-[#5C635D]">
                              {chapterIds.length} chapter{chapterIds.length === 1 ? '' : 's'} queued
                              (max 12)
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleStitchChapters()}
                              disabled={stitchBusy || chapterIds.length < 2}
                              className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap"
                            >
                              {stitchBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Layers className="w-3.5 h-3.5" />
                              )}
                              {stitchBusy
                                ? 'Stitching master video...'
                                : `Stitch ${chapterIds.length} chapters into 1 master video`}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SEO TAB */}
                {tab === 'seo' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-[#5C635D]">
                        Optimize title hooks, description, tags, and check all-ages vs. Made for Kids posture.
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleOptimizeSeo()}
                        disabled={seoBusy}
                        className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
                      >
                        {seoBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        {seoBusy ? 'Optimizing...' : 'Optimize title, SEO & audience'}
                      </button>
                    </div>

                    {seoTitleOptions.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-xs font-medium text-[#1F2421] block">
                          Title options (click to use)
                        </span>
                        {seoTitleOptions.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setTitle(opt)}
                            className="w-full text-left px-3.5 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] hover:border-[#1F4E46] text-sm text-[#1F2421] flex items-center justify-between gap-2"
                          >
                            <span>{opt}</span>
                            <span className="font-mono text-[11px] text-[#5C635D] shrink-0">
                              {opt.length} chars
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <label className="block">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-[#1F2421]">
                          YouTube description
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyText('desc', seoDescription)}
                          className="inline-flex items-center gap-1 text-[11px] text-[#1F4E46] hover:underline"
                        >
                          {copiedKey === 'desc' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedKey === 'desc' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <textarea
                        rows={5}
                        value={seoDescription}
                        onChange={(e) => setSeoDescription(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm leading-relaxed focus:outline-none focus:border-[#1F4E46]"
                      />
                    </label>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <label className="block">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-[#1F2421]">
                            Tags (comma-separated)
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyText('tags', seoTagsText)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#1F4E46] hover:underline"
                          >
                            {copiedKey === 'tags' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            {copiedKey === 'tags' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <input
                          type="text"
                          value={seoTagsText}
                          onChange={(e) => setSeoTagsText(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
                        />
                      </label>
                      <label className="block">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-[#1F2421]">
                            Hashtags
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyText('hashtags', seoHashtagsText)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#1F4E46] hover:underline"
                          >
                            {copiedKey === 'hashtags' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            {copiedKey === 'hashtags' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <input
                          type="text"
                          value={seoHashtagsText}
                          onChange={(e) => setSeoHashtagsText(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs font-mono"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-[#1F2421]">
                          Pinned comment prompt
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyText('pin', pinnedComment)}
                          className="inline-flex items-center gap-1 text-[11px] text-[#1F4E46] hover:underline"
                        >
                          {copiedKey === 'pin' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedKey === 'pin' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <input
                        type="text"
                        value={pinnedComment}
                        onChange={(e) => setPinnedComment(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
                      />
                    </label>

                    <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1F2421]">
                          YouTube Audience Designation (COPPA)
                        </span>
                        <label className="inline-flex items-center gap-2 text-xs text-[#1F2421]">
                          <input
                            type="checkbox"
                            checked={madeForKids}
                            onChange={(e) => setMadeForKids(e.target.checked)}
                          />
                          Mark as Made for Kids
                        </label>
                      </div>
                      <p className="text-xs text-[#5C635D] leading-relaxed">
                        {audienceNote ||
                          'All-ages general-audience videos (appealing to both adults and kids) are normally set to Not Made for Kids so comments, notifications, and full ads stay unlocked.'}
                      </p>
                    </div>

                    {/* One-click Push SEO live to YouTube */}
                    <div className="p-4 rounded-lg bg-[#EAF1EF]/60 border border-[#C6DBD5] space-y-3">
                      <div>
                        <h4 className="text-xs font-semibold text-[#1F4E46]">
                          Push this SEO straight onto your YouTube video
                        </h4>
                        <p className="text-[11px] text-[#1F2421]/80 mt-0.5 leading-relaxed">
                          Updates your live <strong>Title</strong>, <strong>Description + Hashtags</strong>,{' '}
                          <strong>Tags</strong>, and <strong>Not Made for Kids</strong> setting on YouTube in
                          one click—without changing privacy or schedule. (Only pinning a comment stays manual
                          on YouTube.)
                        </p>
                      </div>
                      {youtubeConnected ? (
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <select
                            value={targetYtVideoId}
                            onChange={(e) => setTargetYtVideoId(e.target.value)}
                            className="flex-1 px-3 py-2 rounded-lg border border-[#C6DBD5] bg-white text-xs text-[#1F2421]"
                          >
                            <option value="">Choose an uploaded YouTube video...</option>
                            {ytVideos.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.title} ({v.privacyStatus})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void handlePushSeoToYouTube()}
                            disabled={seoPushBusy || !targetYtVideoId}
                            className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] disabled:opacity-55 flex items-center justify-center gap-1.5 whitespace-nowrap"
                          >
                            {seoPushBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            {seoPushBusy ? 'Updating YouTube...' : 'Push SEO live to YouTube'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={onRequireYouTubeConnect}
                          className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34]"
                        >
                          Connect YouTube to push SEO automatically
                        </button>
                      )}
                      {targetYtVideoId && (
                        <a
                          href={`https://www.youtube.com/watch?v=${targetYtVideoId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1F4E46] hover:underline"
                        >
                          Open video on YouTube to post &amp; pin your comment
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* PUBLISH TAB */}
                {tab === 'publish' && (
                  <div className="space-y-5">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-xs font-medium text-[#1F2421] block mb-1">
                          Scheduled publish date & time
                        </span>
                        <input
                          type="datetime-local"
                          value={scheduledAt}
                          onChange={(e) => setScheduledAt(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-mono"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-[#1F2421] block mb-1">
                          Attach thumbnail / Shorts cover
                        </span>
                        <select
                          value={activeItem.thumbnailMediaId || ''}
                          onChange={(e) =>
                            void updateContentItem(uid, activeItem.id, {
                              thumbnailMediaId: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm"
                        >
                          <option value="">None selected</option>
                          {thumbnailOptions.map((opt) => (
                            <option key={opt.assetId} value={opt.assetId}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="px-4 py-3 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] text-xs text-[#5C635D]">
                      <span className="font-medium text-[#1F2421]">Video queued for upload: </span>
                      {linkedFinalVideo
                        ? linkedFinalVideo.label
                        : linkedVideo
                          ? `${linkedVideo.label} (raw clip only — assemble your narration + music in Video & Audio Step 4 first)`
                          : 'None yet — generate your clip and assemble it in the Video & Audio tab.'}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E7E2D8]">
                      <button
                        type="button"
                        onClick={handleDownloadPublishPack}
                        className="px-4 py-2.5 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-sm font-medium hover:bg-[#E7E2D8] flex items-center gap-2 whitespace-nowrap"
                      >
                        <Download className="w-4 h-4" />
                        Download publish pack
                      </button>

                      {youtubeConnected ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (!uploadTargetVideo) {
                              onNotify(
                                'Generate and assemble a video in the Video & Audio tab before uploading to YouTube.',
                              );
                              return;
                            }
                            setConfirmUploadOpen(true);
                          }}
                          className="px-4 py-2.5 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] flex items-center gap-2 whitespace-nowrap"
                        >
                          <Upload className="w-4 h-4" />
                          {scheduledAt
                            ? 'Upload & schedule on YouTube'
                            : 'Upload draft to YouTube'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onRequireYouTubeConnect}
                          className="px-4 py-2.5 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] flex items-center gap-2 whitespace-nowrap"
                        >
                          Connect YouTube to auto-schedule
                        </button>
                      )}
                    </div>

                    {activeItem.youtubeVideoId && (
                      <p className="text-xs text-[#2E6F40]">
                        Uploaded to YouTube · Video ID{' '}
                        <span className="font-mono">{activeItem.youtubeVideoId}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmUploadOpen}
        title={scheduledAt ? 'Upload & schedule on YouTube?' : 'Upload draft to YouTube?'}
        description="This uploads your video clip directly to your connected YouTube channel as a private video."
        details={[
          { label: 'Title', value: title },
          {
            label: 'Audience',
            value: madeForKids ? 'Made for Kids' : 'General All-Ages',
          },
          {
            label: 'Release',
            value: scheduledAt
              ? new Date(scheduledAt).toLocaleString()
              : 'Private draft',
          },
          {
            label: 'File',
            value: linkedFinalVideo
              ? 'Final assembled MP4 (video + narration + music)'
              : 'Raw video clip only',
          },
          {
            label: 'Thumbnail',
            value: linkedThumb ? linkedThumb.label : 'Auto-generated',
          },
        ]}
        confirmLabel={scheduledAt ? 'Confirm & schedule' : 'Confirm upload'}
        loading={uploading}
        onConfirm={() => void handleYouTubeUpload()}
        onCancel={() => setConfirmUploadOpen(false)}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete this draft?"
        description={`"${title}" will be permanently removed from your workspace.`}
        confirmLabel="Delete draft"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
