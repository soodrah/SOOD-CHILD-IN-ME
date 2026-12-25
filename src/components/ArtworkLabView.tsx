import { Download, Loader2, Sparkles, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { saveMediaAssetRecord } from '../lib/channelDb';
import {
  STUDIO_ASSETS,
  type MediaAsset,
  type MediaKind,
  type YouTubeVideoInfo,
} from '../types/channel';
import { ConfirmDialog } from './ConfirmDialog';

interface ArtworkLabViewProps {
  uid: string;
  mediaAssets: MediaAsset[];
  youtubeConnected: boolean;
  ytVideos: YouTubeVideoInfo[];
  onRequireYouTubeConnect: () => void;
  onNotify: (msg: string) => void;
}

type PresetId = 'banner' | 'thumbnail' | 'shorts_cover' | 'avatar';

const PRESETS: Record<
  PresetId,
  {
    label: string;
    width: number;
    height: number;
    aspect: '16:9' | '9:16' | '1:1';
    starterUrl: string;
    kind: MediaKind;
    defaultHeadline: string;
    defaultSubline: string;
  }
> = {
  banner: {
    label: 'Channel Banner (2560×1440)',
    width: 2560,
    height: 1440,
    aspect: '16:9',
    starterUrl: STUDIO_ASSETS.bannerStarter,
    kind: 'banner',
    defaultHeadline: 'The child in me',
    defaultSubline: 'Stories, curiosity & everyday tech — wonder, explained simply',
  },
  thumbnail: {
    label: 'Video Thumbnail (1280×720)',
    width: 1280,
    height: 720,
    aspect: '16:9',
    starterUrl: STUDIO_ASSETS.paperBridgeThumb,
    kind: 'thumbnail',
    defaultHeadline: 'ZERO GLUE. 3 FOLDS.',
    defaultSubline: 'How one sheet of paper holds a heavy mug',
  },
  shorts_cover: {
    label: 'Shorts Cover (1080×1920)',
    width: 1080,
    height: 1920,
    aspect: '9:16',
    starterUrl: STUDIO_ASSETS.paperBridgeCover,
    kind: 'shorts_cover',
    defaultHeadline: '3 folds hold a mug',
    defaultSubline: 'Same paper, smarter geometry',
  },
  avatar: {
    label: 'Channel Avatar (800×800)',
    width: 800,
    height: 800,
    aspect: '1:1',
    starterUrl: STUDIO_ASSETS.avatarStarter,
    kind: 'avatar',
    defaultHeadline: '',
    defaultSubline: '',
  },
};

export function ArtworkLabView({
  uid,
  youtubeConnected,
  ytVideos,
  onRequireYouTubeConnect,
  onNotify,
}: ArtworkLabViewProps) {
  const [presetId, setPresetId] = useState<PresetId>('banner');
  const preset = PRESETS[presetId];

  const [bgUrl, setBgUrl] = useState(preset.starterUrl);
  const [prompt, setPrompt] = useState(
    'Wide sunlit storybook panorama with gentle pine-green hills on the sides, a cozy lantern and miniature brass telescope, calm open cream sky in the center',
  );
  const [headline, setHeadline] = useState(preset.defaultHeadline);
  const [subline, setSubline] = useState(preset.defaultSubline);
  const [textColor, setTextColor] = useState<'#1F2421' | '#FFFFFF'>('#1F2421');
  const [scrimOpacity, setScrimOpacity] = useState(0.25);
  const [showSafeZones, setShowSafeZones] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [quality, setQuality] = useState<'standard' | 'high'>('high');
  const [targetVideoId, setTargetVideoId] = useState('');
  const [confirmPushOpen, setConfirmPushOpen] = useState(false);
  const [pushing, setPushing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setBgUrl(preset.starterUrl);
    setHeadline(preset.defaultHeadline);
    setSubline(preset.defaultSubline);
    setTextColor(presetId === 'banner' ? '#1F2421' : '#FFFFFF');
    setScrimOpacity(presetId === 'banner' ? 0.18 : 0.42);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetId]);

  const drawCanvas = (includeSafeZones: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Cover crop math
      const scale = Math.max(w / img.width, h / img.height);
      const sw = w / scale;
      const sh = h / scale;
      const sx = (img.width - sw) / 2;
      const sy = (img.height - sh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

      // Subtle scrim
      if (scrimOpacity > 0) {
        ctx.fillStyle =
          textColor === '#FFFFFF'
            ? `rgba(24, 30, 27, ${scrimOpacity})`
            : `rgba(250, 248, 244, ${scrimOpacity})`;
        ctx.fillRect(0, 0, w, h);
      }

      // Crisp overlay typography
      if (headline.trim()) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = textColor;
        const mainSize =
          presetId === 'banner'
            ? 148
            : presetId === 'thumbnail'
              ? 88
              : presetId === 'shorts_cover'
                ? 96
                : 72;
        ctx.font = `600 ${mainSize}px Fraunces, Georgia, serif`;
        ctx.fillText(headline.trim(), w / 2, h / 2 - (subline.trim() ? mainSize * 0.25 : 0), w * 0.8);

        if (subline.trim()) {
          const subSize = Math.round(mainSize * 0.34);
          ctx.font = `500 ${subSize}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle =
            textColor === '#FFFFFF' ? 'rgba(255,255,255,0.92)' : 'rgba(31,36,33,0.88)';
          ctx.fillText(subline.trim(), w / 2, h / 2 + mainSize * 0.42, w * 0.72);
        }
      }

      // YouTube Banner safe-zone guides (preview only)
      if (includeSafeZones && presetId === 'banner') {
        const desktopH = Math.round(h * (423 / 1440));
        const desktopY = Math.round((h - desktopH) / 2);
        const mobileW = Math.round(w * (1546 / 2560));
        const mobileX = Math.round((w - mobileW) / 2);

        ctx.save();
        ctx.strokeStyle = 'rgba(31, 78, 70, 0.85)';
        ctx.lineWidth = 5;
        ctx.setLineDash([18, 12]);
        ctx.strokeRect(0, desktopY, w, desktopH);

        ctx.strokeStyle = 'rgba(180, 105, 14, 0.95)';
        ctx.lineWidth = 6;
        ctx.strokeRect(mobileX, desktopY, mobileW, desktopH);
        ctx.restore();
      }
    };
    img.src = bgUrl;
  };

  useEffect(() => {
    drawCanvas(showSafeZones);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgUrl, headline, subline, textColor, scrimOpacity, showSafeZones, presetId]);

  const handleGenerateBackground = async () => {
    if (!prompt.trim()) return;
    setGenerating(true);
    try {
      const resp = await fetch('/api/studio/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          aspectRatio: preset.aspect,
          quality,
        }),
      });
      const data = (await resp.json()) as {
        assetId?: string;
        mimeType?: string;
        url?: string;
        error?: string;
      };
      if (!resp.ok || !data.assetId || !data.url) {
        throw new Error(data.error || 'Image generation failed.');
      }
      setBgUrl(data.url);
      await saveMediaAssetRecord(uid, {
        assetId: data.assetId,
        kind: preset.kind,
        label: `${preset.label.split(' (')[0]} — ${headline || 'Artwork'}`,
        mimeType: data.mimeType || 'image/png',
        aspectRatio: preset.aspect,
        prompt: prompt.trim(),
        contentItemId: '',
        url: data.url,
      });
      onNotify('New artwork generated and saved to your library.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Artwork generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const renderCleanExportDataUrl = async (): Promise<string> => {
    const offscreen = document.createElement('canvas');
    offscreen.width = preset.width;
    offscreen.height = preset.height;
    const ctx = offscreen.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Could not load background image.'));
      i.src = bgUrl;
    });

    const w = offscreen.width;
    const h = offscreen.height;
    const scale = Math.max(w / img.width, h / img.height);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, h);

    if (scrimOpacity > 0) {
      ctx.fillStyle =
        textColor === '#FFFFFF'
          ? `rgba(24, 30, 27, ${scrimOpacity})`
          : `rgba(250, 248, 244, ${scrimOpacity})`;
      ctx.fillRect(0, 0, w, h);
    }

    if (headline.trim()) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = textColor;
      const mainSize =
        presetId === 'banner'
          ? 148
          : presetId === 'thumbnail'
            ? 88
            : presetId === 'shorts_cover'
              ? 96
              : 72;
      ctx.font = `600 ${mainSize}px Fraunces, Georgia, serif`;
      ctx.fillText(headline.trim(), w / 2, h / 2 - (subline.trim() ? mainSize * 0.25 : 0), w * 0.8);
      if (subline.trim()) {
        const subSize = Math.round(mainSize * 0.34);
        ctx.font = `500 ${subSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle =
          textColor === '#FFFFFF' ? 'rgba(255,255,255,0.92)' : 'rgba(31,36,33,0.88)';
        ctx.fillText(subline.trim(), w / 2, h / 2 + mainSize * 0.42, w * 0.72);
      }
    }
    return offscreen.toDataURL('image/png');
  };

  const handleDownload = async () => {
    try {
      const dataUrl = await renderCleanExportDataUrl();
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `the-child-in-me-${presetId}-${preset.width}x${preset.height}.png`;
      a.click();
      onNotify(`Exported ${preset.width}×${preset.height} PNG.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const handlePushToYouTube = async () => {
    setPushing(true);
    try {
      const dataUrl = await renderCleanExportDataUrl();
      const endpoint =
        presetId === 'banner' ? '/api/youtube/banner' : '/api/youtube/thumbnails';
      const body =
        presetId === 'banner'
          ? { imageBase64: dataUrl, mimeType: 'image/png' }
          : { videoId: targetVideoId, imageBase64: dataUrl, mimeType: 'image/png' };

      const resp = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await resp.json()) as { error?: string };
      if (!resp.ok) throw new Error(json.error || 'Could not update YouTube artwork.');
      setConfirmPushOpen(false);
      onNotify(
        presetId === 'banner'
          ? 'Channel banner updated on YouTube.'
          : 'Video thumbnail updated on YouTube.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setPushing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E2D8] pb-5">
        <div>
          <p className="text-xs font-medium text-[#5C635D] mb-1.5">
            Artwork Lab · Exact YouTube Dimensions & Safe-Zone Composer
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1F2421]">
            Banners, thumbnails & avatar
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDownload()}
            className="px-4 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-sm font-medium hover:bg-[#E7E2D8] flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export {preset.width}×{preset.height}
          </button>
          {(presetId === 'banner' || presetId === 'thumbnail') && (
            <button
              type="button"
              onClick={() => {
                if (!youtubeConnected) {
                  onRequireYouTubeConnect();
                  return;
                }
                if (presetId === 'thumbnail' && !targetVideoId) {
                  onNotify('Choose a YouTube video to update its thumbnail.');
                  return;
                }
                setConfirmPushOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] flex items-center gap-2 whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              {presetId === 'banner' ? 'Apply banner to YouTube' : 'Set video thumbnail'}
            </button>
          )}
        </div>
      </div>

      {/* Format selector */}
      <div className="inline-flex flex-wrap p-1 bg-[#F3EFE7] rounded-lg gap-1">
        {(Object.keys(PRESETS) as PresetId[]).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setPresetId(id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              presetId === id
                ? 'bg-white text-[#1F2421] shadow-sm'
                : 'text-[#5C635D] hover:text-[#1F2421]'
            }`}
          >
            {PRESETS[id].label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Live Canvas preview */}
        <section className="lg:col-span-8 bg-white border border-[#E7E2D8] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-[#5C635D] font-mono tabular-nums">
              {preset.width} × {preset.height} px · {preset.aspect}
            </span>
            {presetId === 'banner' && (
              <label className="inline-flex items-center gap-2 text-xs text-[#1F2421]">
                <input
                  type="checkbox"
                  checked={showSafeZones}
                  onChange={(e) => setShowSafeZones(e.target.checked)}
                />
                Show desktop & mobile safe zones
              </label>
            )}
          </div>
          <div className="w-full flex justify-center bg-[#F3EFE7] rounded-lg overflow-hidden border border-[#E7E2D8] p-2">
            <canvas
              ref={canvasRef}
              width={preset.width}
              height={preset.height}
              className={
                presetId === 'shorts_cover'
                  ? 'max-h-[520px] w-auto rounded'
                  : presetId === 'avatar'
                    ? 'max-h-[380px] w-auto rounded-full'
                    : 'w-full h-auto rounded'
              }
            />
          </div>
          {presetId === 'banner' && showSafeZones && (
            <p className="text-[11px] text-[#5C635D]">
              Pine dashed frame = Desktop width · Amber inner frame = Mobile & all-device safe area. Guides are automatically hidden when exporting.
            </p>
          )}
        </section>

        {/* Controls */}
        <section className="lg:col-span-4 bg-white border border-[#E7E2D8] rounded-xl p-5 space-y-5">
          <div className="space-y-2.5">
            <h2 className="font-display text-lg font-semibold text-[#1F2421]">
              Generate artwork backdrop
            </h2>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs leading-relaxed focus:outline-none focus:border-[#1F4E46]"
            />
            <div className="flex items-center justify-between gap-2">
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as 'standard' | 'high')}
                className="px-2.5 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
              >
                <option value="high">High quality (2K)</option>
                <option value="standard">Fast draft</option>
              </select>
              <button
                type="button"
                onClick={() => void handleGenerateBackground()}
                disabled={generating || !prompt.trim()}
                className="flex-1 px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {generating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {generating ? 'Painting...' : 'Generate'}
              </button>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#E7E2D8]">
            <h3 className="text-xs font-semibold text-[#1F2421]">
              Text overlay
            </h3>
            <label className="block">
              <span className="text-[11px] text-[#5C635D] block mb-1">Headline</span>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[#5C635D] block mb-1">Subline</span>
              <input
                type="text"
                value={subline}
                onChange={(e) => setSubline(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
              />
            </label>
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-[#F3EFE7] rounded-md gap-1">
                <button
                  type="button"
                  onClick={() => setTextColor('#1F2421')}
                  className={`px-2.5 py-1 text-[11px] rounded ${
                    textColor === '#1F2421' ? 'bg-white font-medium' : 'text-[#5C635D]'
                  }`}
                >
                  Dark ink
                </button>
                <button
                  type="button"
                  onClick={() => setTextColor('#FFFFFF')}
                  className={`px-2.5 py-1 text-[11px] rounded ${
                    textColor === '#FFFFFF' ? 'bg-white font-medium' : 'text-[#5C635D]'
                  }`}
                >
                  White ink
                </button>
              </div>
              <span className="font-mono text-[11px] text-[#5C635D] tabular-nums">
                Scrim {Math.round(scrimOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.7}
              step={0.05}
              value={scrimOpacity}
              onChange={(e) => setScrimOpacity(Number(e.target.value))}
              className="w-full accent-[#1F4E46]"
            />
          </div>

          {presetId === 'thumbnail' && youtubeConnected && (
            <label className="block pt-4 border-t border-[#E7E2D8]">
              <span className="text-[11px] font-medium text-[#1F2421] block mb-1">
                Target YouTube video
              </span>
              <select
                value={targetVideoId}
                onChange={(e) => setTargetVideoId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
              >
                <option value="">Choose an uploaded video...</option>
                {ytVideos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmPushOpen}
        title={
          presetId === 'banner'
            ? 'Replace YouTube channel banner?'
            : 'Update video thumbnail on YouTube?'
        }
        description={
          presetId === 'banner'
            ? 'This will replace the live banner artwork across your connected YouTube channel.'
            : 'This will overwrite the active thumbnail on the selected YouTube video.'
        }
        confirmLabel="Confirm & update"
        loading={pushing}
        onConfirm={() => void handlePushToYouTube()}
        onCancel={() => setConfirmPushOpen(false)}
      />
    </div>
  );
}
