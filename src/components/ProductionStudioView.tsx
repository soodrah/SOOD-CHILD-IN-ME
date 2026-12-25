import {
  Check,
  Copy,
  Download,
  Film,
  Loader2,
  Music,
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
  buildThirtySecondPlan,
  parseStoryboardBeats,
  type StoryboardBeat,
} from '../lib/storyboardParser';
import {
  PILLAR_MAP,
  PILLARS,
  STAGE_LABELS,
  type ContentFormat,
  type ContentItem,
  type ContentStage,
  type MediaAsset,
  type PillarId,
} from '../types/channel';
import { ConfirmDialog } from './ConfirmDialog';

interface ProductionStudioViewProps {
  uid: string;
  contentItems: ContentItem[];
  mediaAssets: MediaAsset[];
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  youtubeConnected: boolean;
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
  onRequireYouTubeConnect,
  onNotify,
}: ProductionStudioViewProps) {
  const activeItem =
    contentItems.find((i) => i.id === selectedId) ?? contentItems[0] ?? null;

  const [tab, setTab] = useState<StudioTab>('script');
  const [title, setTitle] = useState('');
  const [hook, setHook] = useState('');
  const [pillar, setPillar] = useState<PillarId>('stories_wonder');
  const [format, setFormat] = useState<ContentFormat>('short');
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
  const [videoMode, setVideoMode] = useState<'storyboard' | 'quick30' | 'single'>('storyboard');
  const [beats, setBeats] = useState<StoryboardBeat[]>([]);
  const [busyBeatIndex, setBusyBeatIndex] = useState<number | null>(null);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoDuration, setVideoDuration] = useState('10s');
  const [voice, setVoice] = useState('Kore');
  const [dualSpeaker, setDualSpeaker] = useState(false);
  const [secondSpeakerText, setSecondSpeakerText] = useState('');
  const [musicPrompt, setMusicPrompt] = useState(
    'Gentle warm acoustic piano and soft plucked strings, cozy sunlit curiosity',
  );

  // Busy flags
  const [musicVolume, setMusicVolume] = useState(16);
  const [saving, setSaving] = useState(false);
  const [scriptBusy, setScriptBusy] = useState(false);
  const [seoBusy, setSeoBusy] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [musicBusy, setMusicBusy] = useState(false);
  const [assembleBusy, setAssembleBusy] = useState(false);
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
    if (!videoPrompt && activeItem.title) {
      setVideoPrompt(
        `Warm sunlit editorial cinematic shot illustrating "${activeItem.title}", natural morning window light, gentle movement, pine green and honey amber tones, no text`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.id]);

  useEffect(() => {
    if (!activeItem) return;
    const parsed = parseStoryboardBeats(storyboardSummary, title);
    if (videoMode === 'quick30') {
      setBeats(buildThirtySecondPlan(storyboardSummary, title));
    } else if (videoMode === 'storyboard') {
      setBeats(parsed.length > 0 ? parsed : buildThirtySecondPlan('', title));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.id, storyboardSummary, videoMode]);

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
      title: 'Untitled Wonder Short',
      pillar: 'stories_wonder',
      seriesLabel: 'Timeless Moral Story',
      format: 'short',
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
        body: JSON.stringify({ title, hook, pillar, format }),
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

  const handleGenerateVoiceover = async () => {
    if (!activeItem || !scriptBody.trim()) {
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
          voice,
          dualSpeaker,
          secondSpeakerText: dualSpeaker ? secondSpeakerText : undefined,
        }),
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Voiceover generation failed.');
      }
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: 'voiceover',
        label: `${title.slice(0, 80)} — Voiceover`,
        mimeType: data.mimeType || 'audio/wav',
        aspectRatio: '',
        prompt: `Voice: ${voice}`,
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

  const handleGenerateMusic = async () => {
    if (!activeItem || !musicPrompt.trim()) return;
    setMusicBusy(true);
    try {
      const resp = await fetch('/api/studio/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: musicPrompt.trim() }),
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
        label: `${title.slice(0, 80)} — Music Loop`,
        mimeType: data.mimeType || 'audio/mpeg',
        aspectRatio: '',
        prompt: musicPrompt.trim(),
        contentItemId: activeItem.id,
        url: data.url,
      });
      await updateContentItem(uid, activeItem.id, {
        musicMediaId: data.assetId,
      });
      onNotify('30-second music loop created.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Music generation failed.');
    } finally {
      setMusicBusy(false);
    }
  };

  const generateBeatClip = async (beat: StoryboardBeat): Promise<boolean> => {
    if (!activeItem) return false;
    setBusyBeatIndex(beat.index);
    try {
      const aspectRatio = format === 'short' ? '9:16' : '16:9';
      const resp = await fetch('/api/studio/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: beat.prompt.trim(),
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
        }),
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        durationSec?: number;
        clipCount?: number;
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
                      className={`w-full text-left px-4 py-3 transition-colors ${
                        isSelected ? 'bg-[#EAF1EF]' : 'hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#1F2421] truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#5C635D] mt-0.5 truncate">
                        {PILLAR_MAP[item.pillar].shortLabel} · {STAGE_LABELS[item.stage]}
                      </p>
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
                Draft a Short script, generate real 9:16 video clips and narration, and
                optimize metadata for maximum all-ages reach.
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
                      onChange={(e) => setFormat(e.target.value as ContentFormat)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm focus:outline-none focus:border-[#1F4E46]"
                    >
                      <option value="short">Short 9:16</option>
                      <option value="long_form">Long 16:9</option>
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
                    {/* Video scene sequence generator */}
                    <div className="pb-6 border-b border-[#E7E2D8] space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Film className="w-4 h-4 text-[#1F4E46]" />
                          <h3 className="text-sm font-semibold text-[#1F2421]">
                            1. Generate video scenes ({format === 'short' ? '9:16 Vertical' : '16:9 Landscape'})
                          </h3>
                        </div>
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
                              onClick={() => void handleGenerateVideo()}
                              disabled={videoBusy || !videoPrompt.trim()}
                              className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] flex items-center gap-2 disabled:opacity-60"
                            >
                              {videoBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              {videoBusy ? 'Generating clip...' : 'Generate video clip'}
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
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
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
                                        onClick={() => void generateBeatClip(beat)}
                                        disabled={isBusy || videoBusy}
                                        className="px-3 py-1 rounded-md bg-white border border-[#E7E2D8] text-[11px] font-medium text-[#1F2421] hover:border-[#1F4E46] flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                                      >
                                        {isBusy ? (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        ) : (
                                          <Sparkles className="w-3 h-3 text-[#1F4E46]" />
                                        )}
                                        {isBusy ? 'Generating...' : clip ? 'Regenerate' : 'Generate scene'}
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
                        <button
                          type="button"
                          onClick={() => void handleGenerateVoiceover()}
                          disabled={voiceBusy}
                          className="px-4 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] flex items-center gap-2 disabled:opacity-60"
                        >
                          {voiceBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          {voiceBusy ? 'Recording voiceover...' : 'Generate WAV narration'}
                        </button>
                      </div>
                      {dualSpeaker && (
                        <input
                          type="text"
                          value={secondSpeakerText}
                          onChange={(e) => setSecondSpeakerText(e.target.value)}
                          placeholder="Second voice line (e.g., Wait — so how does it actually work?)"
                          className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
                        />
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

                    {/* Music loop generator */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Music className="w-4 h-4 text-[#B4690E]" />
                        <h3 className="text-sm font-semibold text-[#1F2421]">
                          3. 30-second instrumental music bed
                        </h3>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          value={musicPrompt}
                          onChange={(e) => setMusicPrompt(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleGenerateMusic()}
                          disabled={musicBusy}
                          className="px-4 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] whitespace-nowrap flex items-center gap-2 disabled:opacity-60"
                        >
                          {musicBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Music className="w-3.5 h-3.5" />
                          )}
                          {musicBusy ? 'Composing...' : 'Generate loop'}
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
                            4. Assemble final video (ready for YouTube)
                          </h3>
                          <p className="text-xs text-[#5C635D] mt-0.5">
                            Automatically loops your video clip to match your full narration, mixes
                            the music softly underneath with gentle fades, and saves one finished MP4.
                          </p>
                        </div>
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
                          {linkedMusic ? ' and background music' : ''}.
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
                        <span className="text-xs font-medium text-[#1F2421] block mb-1">
                          Tags (comma-separated)
                        </span>
                        <input
                          type="text"
                          value={seoTagsText}
                          onChange={(e) => setSeoTagsText(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-[#1F2421] block mb-1">
                          Hashtags
                        </span>
                        <input
                          type="text"
                          value={seoHashtagsText}
                          onChange={(e) => setSeoHashtagsText(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs font-mono"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-xs font-medium text-[#1F2421] block mb-1">
                        Pinned comment prompt
                      </span>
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
