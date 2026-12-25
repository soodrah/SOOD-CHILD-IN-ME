import { Download, Film, Loader2, Move, Pause, Play, RotateCcw, Sparkles, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { saveMediaAssetRecord } from '../lib/channelDb';
import {
  PILLAR_MAP,
  PILLARS,
  STUDIO_ASSETS,
  type MediaAsset,
  type MediaKind,
  type PillarId,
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
    defaultPrompt: string;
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
    defaultPrompt:
      'Extreme ultra-wide panoramic zoomed-out 3D animated big-head mini-me YouTube channel banner with huge top and bottom margins. Scale the joyful adult man with neat dark hair, thick dark glasses, charcoal t-shirt, and glowing sky-blue speckled surprise egg releasing golden sparkles and a tiny paper airplane small enough that his entire head-to-egg silhouette sits inside the middle vertical third (36% to 63% from the top), placed right of center. Fill the upper 35% with sunlit studio ceiling and pendant lamps, lower 35% with oak floorboards and golden bokeh, clean sunlit window space on the left for title text, colorful soft-bokeh market shelves on the right, no text',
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
    defaultPrompt:
      'Stylized 3D animated big-head mini-me 16:9 YouTube thumbnail scene of a smiling curious adult man with dark rectangular glasses reacting with amazement beside a crisp W-folded cream paper bridge holding a heavy pine-green mug across two vintage hardcover books, warm sunlit morning table, golden bokeh, bold visual contrast, no text',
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
    defaultPrompt:
      'Vertical 9:16 stylized 3D animated big-head mini-me Shorts cover shot with warm golden morning window light, smiling curious adult man with thick dark glasses watching a crisp W-folded paper bridge hold a heavy ceramic mug between two vintage books, clean breathing room for title text, no text',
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
    defaultPrompt:
      'Square 1:1 close-up stylized 3D animated portrait avatar of a smiling adult man with neat dark hair, thick dark rectangular glasses, and charcoal-grey t-shirt holding a glowing speckled sky-blue surprise egg radiating warm honey-gold sparkles, creamy golden bokeh background, centered for circular crop, no text',
  },
};

function getAssetTimeMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isFinite(t) ? t : 0;
  }
  if (typeof value === 'object') {
    const obj = value as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') return obj.toMillis();
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  }
  return 0;
}

type FontId =
  | 'fredoka'
  | 'luckiest'
  | 'bangers'
  | 'baloo'
  | 'caveat'
  | 'fraunces';

type TextEffectId = 'clean' | 'shadow' | 'outline' | 'sticker';

const FONT_OPTIONS: Array<{
  id: FontId;
  label: string;
  vibe: string;
  family: string;
  canvasFont: (size: number) => string;
  weight: string;
  sizeBoost: number;
  letterSpacing?: string;
}> = [
  {
    id: 'fredoka',
    label: 'Fredoka',
    vibe: 'Playful bubble',
    family: '"Fredoka", sans-serif',
    canvasFont: (s) => `700 ${Math.round(s * 1.06)}px "Fredoka", sans-serif`,
    weight: '700',
    sizeBoost: 1.06,
  },
  {
    id: 'luckiest',
    label: 'Luckiest Guy',
    vibe: 'Bold cartoon pop',
    family: '"Luckiest Guy", sans-serif',
    canvasFont: (s) => `400 ${Math.round(s * 1.08)}px "Luckiest Guy", sans-serif`,
    weight: '400',
    sizeBoost: 1.08,
  },
  {
    id: 'bangers',
    label: 'Bangers',
    vibe: 'Comic energy',
    family: '"Bangers", sans-serif',
    canvasFont: (s) => `400 ${Math.round(s * 1.24)}px "Bangers", sans-serif`,
    weight: '400',
    sizeBoost: 1.24,
  },
  {
    id: 'baloo',
    label: 'Baloo 2',
    vibe: 'Chunky toybox',
    family: '"Baloo 2", sans-serif',
    canvasFont: (s) => `800 ${Math.round(s * 1.1)}px "Baloo 2", sans-serif`,
    weight: '800',
    sizeBoost: 1.1,
  },
  {
    id: 'caveat',
    label: 'Caveat Brush',
    vibe: 'Marker doodle',
    family: '"Caveat Brush", cursive',
    canvasFont: (s) => `400 ${Math.round(s * 1.28)}px "Caveat Brush", cursive`,
    weight: '400',
    sizeBoost: 1.28,
  },
  {
    id: 'fraunces',
    label: 'Fraunces',
    vibe: 'Classic storybook',
    family: 'Fraunces, Georgia, serif',
    canvasFont: (s) => `600 ${s}px Fraunces, Georgia, serif`,
    weight: '600',
    sizeBoost: 1,
  },
];

const TEXT_EFFECTS: Array<{ id: TextEffectId; label: string }> = [
  { id: 'sticker', label: 'Sticker' },
  { id: 'outline', label: 'Outline pop' },
  { id: 'shadow', label: 'Shadow' },
  { id: 'clean', label: 'Clean' },
];

const INK_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#FFFFFF', label: 'White' },
  { hex: '#1F2421', label: 'Ink' },
  { hex: '#FFD452', label: 'Honey' },
  { hex: '#1F4E46', label: 'Pine' },
  { hex: '#38A3D1', label: 'Egg Blue' },
  { hex: '#E86B3A', label: 'Tangerine' },
];

type TextAlignId = 'left' | 'center' | 'right';

interface TextPos {
  x: number;
  y: number;
}

interface TextBoxMetrics {
  anchorX: number;
  anchorY: number;
  localLeft: number;
  localTop: number;
  localWidth: number;
  localHeight: number;
  rotationRad: number;
  handleWorldX: number;
  handleWorldY: number;
}

const DEFAULT_TEXT_POS: Record<PresetId, TextPos> = {
  // Centered inside the sunlit left window area within BOTH desktop & mobile safe zones
  banner: { x: 0.39, y: 0.5 },
  thumbnail: { x: 0.5, y: 0.5 },
  shorts_cover: { x: 0.5, y: 0.48 },
  avatar: { x: 0.5, y: 0.5 },
};

const DEFAULT_TEXT_ALIGN: Record<PresetId, TextAlignId> = {
  banner: 'center',
  thumbnail: 'center',
  shorts_cover: 'center',
  avatar: 'center',
};

const DEFAULT_SIZE_SCALE: Record<PresetId, number> = {
  banner: 0.56,
  thumbnail: 1.05,
  shorts_cover: 1.0,
  avatar: 1.0,
};

function drawOverlayText(params: {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  presetId: PresetId;
  headline: string;
  subline: string;
  textColor: string;
  textAlign: TextAlignId;
  fontId: FontId;
  effect: TextEffectId;
  sizeScale: number;
  subSizeScale: number;
  textPos: TextPos;
  rotationDeg: number;
}): TextBoxMetrics | null {
  const {
    ctx,
    w,
    h,
    presetId,
    headline,
    subline,
    textColor,
    textAlign,
    fontId,
    effect,
    sizeScale,
    subSizeScale,
    textPos,
    rotationDeg,
  } = params;
  const trimmedHead = headline.trim();
  const trimmedSub = subline.trim();
  if (!trimmedHead && !trimmedSub) return null;

  const fontOpt = FONT_OPTIONS.find((f) => f.id === fontId) ?? FONT_OPTIONS[0];
  const anchorX = Math.round(w * textPos.x);
  const anchorY = Math.round(h * textPos.y);
  const rotationRad = (rotationDeg * Math.PI) / 180;

  const baseSize =
    presetId === 'banner'
      ? 148
      : presetId === 'thumbnail'
        ? 96
        : presetId === 'shorts_cover'
          ? 102
          : 74;
  const scaledBase = Math.max(28, Math.round(baseSize * sizeScale));
  const subSize = Math.max(16, Math.round(scaledBase * 0.31 * subSizeScale));
  const maxHeadW = presetId === 'banner' ? w * 0.62 : w * 0.88;
  const maxSubW = presetId === 'banner' ? w * 0.56 : w * 0.8;

  const headOffsetY = trimmedSub ? -scaledBase * 0.32 : 0;
  const subOffsetY = trimmedHead ? scaledBase * 0.44 : 0;

  ctx.save();
  ctx.translate(anchorX, anchorY);
  if (rotationRad !== 0) ctx.rotate(rotationRad);
  ctx.textAlign = textAlign;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const isLightText = ['#FFFFFF', '#FFD452', '#38A3D1'].includes(textColor.toUpperCase());

  let measuredHeadW = 0;
  let measuredSubW = 0;

  if (trimmedHead) {
    ctx.font = fontOpt.canvasFont(scaledBase);
    measuredHeadW = Math.min(ctx.measureText(trimmedHead).width, maxHeadW);

    if (effect === 'outline') {
      ctx.shadowColor = 'rgba(15, 20, 18, 0.5)';
      ctx.shadowBlur = Math.round(scaledBase * 0.14);
      ctx.shadowOffsetY = Math.round(scaledBase * 0.06);
      ctx.strokeStyle = isLightText ? '#1F2421' : '#FFFFFF';
      ctx.lineWidth = Math.max(6, Math.round(scaledBase * 0.16));
      ctx.strokeText(trimmedHead, 0, headOffsetY, maxHeadW);
    } else if (effect === 'sticker') {
      ctx.shadowColor = 'rgba(15, 20, 18, 0.28)';
      ctx.shadowBlur = Math.round(scaledBase * 0.18);
      ctx.shadowOffsetY = Math.round(scaledBase * 0.07);
      ctx.strokeStyle = textColor.toUpperCase() === '#FFFFFF' ? '#1F4E46' : '#FFFDF8';
      ctx.lineWidth = Math.max(8, Math.round(scaledBase * 0.21));
      ctx.strokeText(trimmedHead, 0, headOffsetY, maxHeadW);
    } else if (effect === 'shadow') {
      ctx.shadowColor = isLightText ? 'rgba(15, 20, 18, 0.65)' : 'rgba(255, 255, 255, 0.8)';
      ctx.shadowBlur = Math.round(scaledBase * 0.18);
      ctx.shadowOffsetY = Math.round(scaledBase * 0.07);
    }

    ctx.fillStyle = textColor;
    ctx.fillText(trimmedHead, 0, headOffsetY, maxHeadW);
  }

  if (trimmedSub) {
    ctx.font = `700 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    measuredSubW = Math.min(ctx.measureText(trimmedSub).width, maxSubW);
    // Keep small subline outlines subtle & crisp so letters never look muddy
    const useStroke = (effect === 'outline' || effect === 'sticker') && subSize >= 32;
    ctx.shadowBlur = Math.round(subSize * 0.22);
    ctx.shadowOffsetY = Math.round(subSize * 0.06);
    if (useStroke) {
      ctx.shadowColor = isLightText ? 'rgba(15, 20, 18, 0.45)' : 'rgba(255, 253, 248, 0.85)';
      ctx.strokeStyle = isLightText ? 'rgba(20, 26, 23, 0.88)' : 'rgba(255, 253, 248, 0.96)';
      ctx.lineWidth = Math.max(2.5, Math.round(subSize * 0.11));
      ctx.strokeText(trimmedSub, 0, subOffsetY, maxSubW);
    } else {
      ctx.shadowColor = isLightText ? 'rgba(15, 20, 18, 0.72)' : 'rgba(255, 253, 248, 0.92)';
      ctx.shadowBlur = Math.round(subSize * 0.34);
    }
    ctx.fillStyle =
      effect === 'sticker' || effect === 'outline'
        ? isLightText
          ? '#FFFFFF'
          : '#1F2421'
        : isLightText
          ? 'rgba(255,255,255,0.96)'
          : 'rgba(31,36,33,0.92)';
    ctx.fillText(trimmedSub, 0, subOffsetY, maxSubW);
  }

  ctx.restore();

  const contentW = Math.max(measuredHeadW, measuredSubW, scaledBase * 1.4);
  const padX = Math.round(scaledBase * 0.18);
  const topY = trimmedHead ? headOffsetY - scaledBase * 0.56 : subOffsetY - subSize * 0.7;
  const botY = trimmedSub ? subOffsetY + subSize * 0.75 : headOffsetY + scaledBase * 0.56;
  const padY = Math.round(scaledBase * 0.14);

  const localLeft =
    textAlign === 'left'
      ? -padX
      : textAlign === 'right'
        ? -contentW - padX
        : -contentW / 2 - padX;
  const localWidth = contentW + padX * 2;
  const localTop = topY - padY;
  const localHeight = botY - topY + padY * 2;

  const brX = localLeft + localWidth;
  const brY = localTop + localHeight;
  const cos = Math.cos(rotationRad);
  const sin = Math.sin(rotationRad);

  return {
    anchorX,
    anchorY,
    localLeft,
    localTop,
    localWidth,
    localHeight,
    rotationRad,
    handleWorldX: anchorX + brX * cos - brY * sin,
    handleWorldY: anchorY + brX * sin + brY * cos,
  };
}

function cubicBezierPoint(
  t: number,
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
) {
  const mt = 1 - t;
  return {
    x:
      mt * mt * mt * p0.x +
      3 * mt * mt * t * p1.x +
      3 * mt * t * t * p2.x +
      t * t * t * p3.x,
    y:
      mt * mt * mt * p0.y +
      3 * mt * mt * t * p1.y +
      3 * mt * t * t * p2.y +
      t * t * t * p3.y,
  };
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number,
  color: string,
) {
  if (alpha <= 0.01 || radius <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.34;
    const angle = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawOrigamiPlane(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
  alpha: number,
  flap: number,
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Soft warm drop glow under the flying plane
  ctx.shadowColor = 'rgba(255, 200, 82, 0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;

  // Far/upper wing (warm ivory)
  ctx.beginPath();
  ctx.moveTo(58, 0);
  ctx.lineTo(-42, -32 + flap * 6);
  ctx.lineTo(-22, -4);
  ctx.closePath();
  ctx.fillStyle = '#FFF9E8';
  ctx.fill();

  // Inner center fold shadow (rich honey-gold)
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.beginPath();
  ctx.moveTo(58, 0);
  ctx.lineTo(-22, -4);
  ctx.lineTo(-28, 18);
  ctx.closePath();
  ctx.fillStyle = '#E4AC52';
  ctx.fill();

  // Bottom keel (warm amber)
  ctx.beginPath();
  ctx.moveTo(58, 0);
  ctx.lineTo(-28, 18);
  ctx.lineTo(-18, 4);
  ctx.closePath();
  ctx.fillStyle = '#C9872C';
  ctx.fill();

  // Near/lower main wing (bright sunlit parchment)
  ctx.beginPath();
  ctx.moveTo(58, 0);
  ctx.lineTo(-18, 4);
  ctx.lineTo(-44, 30 - flap * 5);
  ctx.closePath();
  ctx.fillStyle = '#F5DFB0';
  ctx.fill();

  // Crisp subtle edge highlight
  ctx.strokeStyle = 'rgba(130, 82, 22, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(58, 0);
  ctx.lineTo(-42, -32 + flap * 6);
  ctx.lineTo(-22, -4);
  ctx.lineTo(-28, 18);
  ctx.moveTo(58, 0);
  ctx.lineTo(-44, 30 - flap * 5);
  ctx.lineTo(-18, 4);
  ctx.stroke();

  ctx.restore();
}

function drawEggPlaneAnimation(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number,
) {
  const loopDur = 3.8;
  const raw = (elapsedSec % loopDur) / loopDur; // 0..1
  const sx = w / 2560;

  // Origin right inside the glowing crack of the blue egg on the safe-zone banner
  const p0 = { x: w * 0.648, y: h * 0.625 };
  const p1 = { x: w * 0.575, y: h * 0.435 };
  const p2 = { x: w * 0.415, y: h * 0.375 };
  const p3 = { x: w * 0.205, y: h * 0.445 };

  // Soft pulsing golden aura inside the cracked egg opening
  const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 3.4);
  const glowR = (115 + pulse * 38) * sx;
  const glowGrad = ctx.createRadialGradient(p0.x, p0.y, 4 * sx, p0.x, p0.y, glowR);
  glowGrad.addColorStop(0, `rgba(255, 240, 170, ${0.42 + pulse * 0.2})`);
  glowGrad.addColorStop(0.45, `rgba(255, 200, 92, ${0.18 + pulse * 0.1})`);
  glowGrad.addColorStop(1, 'rgba(255, 200, 92, 0)');
  ctx.save();
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(p0.x, p0.y, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gentle ambient sparks drifting upward from the egg crack
  const sparks = [
    { ox: -0.025, speed: 0.42, phase: 0.1, r: 10 },
    { ox: 0.012, speed: 0.52, phase: 0.35, r: 13 },
    { ox: -0.006, speed: 0.36, phase: 0.6, r: 8 },
    { ox: 0.032, speed: 0.46, phase: 0.82, r: 11 },
    { ox: -0.04, speed: 0.39, phase: 0.48, r: 9 },
  ];
  for (const sp of sparks) {
    const lt = (elapsedSec * sp.speed + sp.phase) % 1;
    const x = p0.x + sp.ox * w + Math.sin(lt * Math.PI * 2 + sp.phase * 10) * 24 * sx;
    const y = p0.y - lt * 0.26 * h;
    const alpha = Math.sin(lt * Math.PI) * 0.9;
    drawFourPointStar(ctx, x, y, sp.r * sx * (0.65 + 0.35 * Math.sin(lt * Math.PI)), alpha, '#FFE38A');
  }

  // Smooth ease-in-out flight progression for the paper plane
  const flightT = Math.min(1, Math.max(0, (raw - 0.04) / 0.82));
  const eased = flightT < 0.5
    ? 2 * flightT * flightT
    : 1 - Math.pow(-2 * flightT + 2, 2) / 2;

  if (flightT > 0 && flightT < 1) {
    // Dotted golden wind trail curving behind the plane
    const trailStart = Math.max(0, eased - 0.26);
    const steps = 20;
    ctx.save();
    for (let i = 0; i < steps; i++) {
      const f = i / steps;
      const tt = trailStart + (eased - trailStart) * f;
      const pt = cubicBezierPoint(tt, p0, p1, p2, p3);
      const a = f * Math.min(1, flightT * 5) * Math.min(1, (1 - flightT) * 5) * 0.72;
      ctx.fillStyle = `rgba(255, 224, 130, ${a})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, (3 + f * 5) * sx, 0, Math.PI * 2);
      ctx.fill();
      if (i % 4 === 2) {
        drawFourPointStar(
          ctx,
          pt.x + Math.sin(elapsedSec * 5 + i) * 14 * sx,
          pt.y + Math.cos(elapsedSec * 4 + i) * 14 * sx,
          (11 + (i % 3) * 4) * sx,
          a * 1.1,
          '#FFF4C2',
        );
      }
    }
    ctx.restore();

    // Compute plane position & tangent banking angle
    const pos = cubicBezierPoint(eased, p0, p1, p2, p3);
    const ahead = cubicBezierPoint(Math.min(1, eased + 0.015), p0, p1, p2, p3);
    const angle = Math.atan2(ahead.y - pos.y, ahead.x - pos.x);
    const fadeIn = Math.min(1, flightT / 0.14);
    const fadeOut = Math.min(1, (1 - flightT) / 0.18);
    const alpha = fadeIn * fadeOut;
    const scale = (0.85 + Math.sin(flightT * Math.PI) * 0.75) * sx * 1.25;
    const flap = Math.sin(elapsedSec * 7.5);
    drawOrigamiPlane(ctx, pos.x, pos.y, angle, scale, alpha, flap);
  }
}

function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  metrics: TextBoxMetrics,
  isInteracting: boolean,
  snapGuides: { x: number | null; y: number | null },
  h: number,
) {
  const sx = w / 1280;

  // Smart snap guidelines while dragging
  if (isInteracting) {
    ctx.save();
    ctx.strokeStyle = 'rgba(31, 78, 70, 0.75)';
    ctx.lineWidth = Math.max(2, 2 * sx);
    ctx.setLineDash([10 * sx, 8 * sx]);
    if (snapGuides.x !== null) {
      const gx = snapGuides.x * w;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    if (snapGuides.y !== null) {
      const gy = snapGuides.y * h;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Dashed bounding box around text
  ctx.save();
  ctx.translate(metrics.anchorX, metrics.anchorY);
  if (metrics.rotationRad !== 0) ctx.rotate(metrics.rotationRad);
  ctx.strokeStyle = isInteracting ? 'rgba(31, 78, 70, 0.95)' : 'rgba(31, 78, 70, 0.65)';
  ctx.lineWidth = Math.max(2, 2.2 * sx);
  ctx.setLineDash([9 * sx, 6 * sx]);
  ctx.strokeRect(metrics.localLeft, metrics.localTop, metrics.localWidth, metrics.localHeight);
  ctx.restore();

  // Corner resize handle dot (bottom-right)
  ctx.save();
  ctx.beginPath();
  ctx.arc(metrics.handleWorldX, metrics.handleWorldY, Math.max(9, 10 * sx), 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, 3 * sx);
  ctx.strokeStyle = '#1F4E46';
  ctx.stroke();
  ctx.restore();
}

export function ArtworkLabView({
  uid,
  mediaAssets,
  youtubeConnected,
  ytVideos,
  onRequireYouTubeConnect,
  onNotify,
}: ArtworkLabViewProps) {
  const [presetId, setPresetId] = useState<PresetId>('banner');
  const preset = PRESETS[presetId];

  // Keep user-generated artwork, prompts, and text settings independently per tab
  const [selectedBgByPreset, setSelectedBgByPreset] = useState<Partial<Record<PresetId, string>>>({});
  const [promptByPreset, setPromptByPreset] = useState<Record<PresetId, string>>({
    banner: PRESETS.banner.defaultPrompt,
    thumbnail: PRESETS.thumbnail.defaultPrompt,
    shorts_cover: PRESETS.shorts_cover.defaultPrompt,
    avatar: PRESETS.avatar.defaultPrompt,
  });
  const [headlineByPreset, setHeadlineByPreset] = useState<Record<PresetId, string>>({
    banner: PRESETS.banner.defaultHeadline,
    thumbnail: PRESETS.thumbnail.defaultHeadline,
    shorts_cover: PRESETS.shorts_cover.defaultHeadline,
    avatar: PRESETS.avatar.defaultHeadline,
  });
  const [sublineByPreset, setSublineByPreset] = useState<Record<PresetId, string>>({
    banner: PRESETS.banner.defaultSubline,
    thumbnail: PRESETS.thumbnail.defaultSubline,
    shorts_cover: PRESETS.shorts_cover.defaultSubline,
    avatar: PRESETS.avatar.defaultSubline,
  });
  const [textColorByPreset, setTextColorByPreset] = useState<Record<PresetId, string>>({
    banner: '#1F4E46',
    thumbnail: '#FFD452',
    shorts_cover: '#FFFFFF',
    avatar: '#FFFFFF',
  });
  const [fontByPreset, setFontByPreset] = useState<Record<PresetId, FontId>>({
    banner: 'fredoka',
    thumbnail: 'luckiest',
    shorts_cover: 'baloo',
    avatar: 'fredoka',
  });
  const [effectByPreset, setEffectByPreset] = useState<Record<PresetId, TextEffectId>>({
    banner: 'sticker',
    thumbnail: 'outline',
    shorts_cover: 'outline',
    avatar: 'shadow',
  });
  const [sizeByPreset, setSizeByPreset] = useState<Record<PresetId, number>>({ ...DEFAULT_SIZE_SCALE });
  const [subSizeByPreset, setSubSizeByPreset] = useState<Record<PresetId, number>>({
    banner: 1.0,
    thumbnail: 1.0,
    shorts_cover: 1.0,
    avatar: 1.0,
  });
  const [textPosByPreset, setTextPosByPreset] = useState<Record<PresetId, TextPos>>({
    banner: { ...DEFAULT_TEXT_POS.banner },
    thumbnail: { ...DEFAULT_TEXT_POS.thumbnail },
    shorts_cover: { ...DEFAULT_TEXT_POS.shorts_cover },
    avatar: { ...DEFAULT_TEXT_POS.avatar },
  });
  const [rotationByPreset, setRotationByPreset] = useState<Record<PresetId, number>>({
    banner: 0,
    thumbnail: 0,
    shorts_cover: 0,
    avatar: 0,
  });
  const [textAlignByPreset, setTextAlignByPreset] = useState<Record<PresetId, TextAlignId>>({
    ...DEFAULT_TEXT_ALIGN,
  });
  const [scrimByPreset, setScrimByPreset] = useState<Record<PresetId, number>>({
    banner: 0.2,
    thumbnail: 0.25,
    shorts_cover: 0.25,
    avatar: 0,
  });

  const [showSafeZones, setShowSafeZones] = useState(true);
  const [animatePlane, setAnimatePlane] = useState(true);
  const [recordingLoop, setRecordingLoop] = useState(false);
  const [selectedBadgePillar, setSelectedBadgePillar] = useState<PillarId>('crafts_curiosity');
  const [stampBadge, setStampBadge] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [quality, setQuality] = useState<'standard' | 'high'>('high');
  const [targetVideoId, setTargetVideoId] = useState('');
  const [confirmPushOpen, setConfirmPushOpen] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);
  const [canvasCursor, setCanvasCursor] = useState<'default' | 'grab' | 'grabbing' | 'nwse-resize'>('default');
  const [hoveringText, setHoveringText] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const staticBufferRef = useRef<HTMLCanvasElement | null>(null);
  const drawTokenRef = useRef(0);
  const textBoxRef = useRef<TextBoxMetrics | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    startCanvasX: number;
    startCanvasY: number;
    startPos: TextPos;
    startScale: number;
    startDist: number;
    anchorX: number;
    anchorY: number;
  } | null>(null);
  const snapGuidesRef = useRef<{ x: number | null; y: number | null }>({ x: null, y: null });
  const hoverStateRef = useRef(false);
  const animStartRef = useRef<number>(0);

  // Saved generated artwork for the active tab (newest first)
  const savedForPreset = mediaAssets
    .filter((m) => m.kind === preset.kind && Boolean(m.url))
    .sort((a, b) => getAssetTimeMs(b.createdAt) - getAssetTimeMs(a.createdAt));

  // Always preserve user choice or latest generated artwork before falling back to starter
  const bgUrl =
    selectedBgByPreset[presetId] ??
    savedForPreset[0]?.url ??
    preset.starterUrl;
  const prompt = promptByPreset[presetId];
  const headline = headlineByPreset[presetId];
  const subline = sublineByPreset[presetId];
  const textColor = textColorByPreset[presetId];
  const fontId = fontByPreset[presetId];
  const textEffect = effectByPreset[presetId];
  const sizeScale = sizeByPreset[presetId];
  const subSizeScale = subSizeByPreset[presetId];
  const textPos = textPosByPreset[presetId];
  const rotationDeg = rotationByPreset[presetId];
  const textAlign = textAlignByPreset[presetId];
  const scrimOpacity = scrimByPreset[presetId];

  const setBgUrl = (url: string) =>
    setSelectedBgByPreset((prev) => ({ ...prev, [presetId]: url }));
  const setPrompt = (val: string) =>
    setPromptByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setHeadline = (val: string) =>
    setHeadlineByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setSubline = (val: string) =>
    setSublineByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setTextColor = (val: string) =>
    setTextColorByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setFontId = (val: FontId) =>
    setFontByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setTextEffect = (val: TextEffectId) =>
    setEffectByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setSizeScale = (val: number) =>
    setSizeByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setSubSizeScale = (val: number) =>
    setSubSizeByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setTextPos = (val: TextPos) =>
    setTextPosByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setRotationDeg = (val: number) =>
    setRotationByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setTextAlign = (val: TextAlignId) =>
    setTextAlignByPreset((prev) => ({ ...prev, [presetId]: val }));
  const setScrimOpacity = (val: number) =>
    setScrimByPreset((prev) => ({ ...prev, [presetId]: val }));

  const handleQuickAlign = (align: TextAlignId) => {
    setTextAlign(align);
    if (presetId === 'banner') {
      const nextX = align === 'left' ? 0.215 : align === 'center' ? 0.5 : 0.785;
      setTextPos({ x: nextX, y: textPos.y });
    } else {
      const nextX = align === 'left' ? 0.1 : align === 'center' ? 0.5 : 0.9;
      setTextPos({ x: nextX, y: textPos.y });
    }
  };

  const handleResetPlacement = () => {
    setTextAlign(DEFAULT_TEXT_ALIGN[presetId]);
    setTextPos({ ...DEFAULT_TEXT_POS[presetId] });
    setSizeScale(DEFAULT_SIZE_SCALE[presetId]);
    setSubSizeScale(1.0);
    setRotationDeg(0);
    onNotify('Title position & size reset.');
  };

  // Ensure the selected Google Font face is downloaded before painting onto canvas
  useEffect(() => {
    const opt = FONT_OPTIONS.find((f) => f.id === fontId) ?? FONT_OPTIONS[0];
    if (typeof document !== 'undefined' && document.fonts?.load) {
      void document.fonts.load(`${opt.weight} 48px ${opt.family}`).then(() => {
        setFontsLoadedTick((n) => n + 1);
      });
    }
  }, [fontId]);

  const paintStaticLayer = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    img: HTMLImageElement,
    includeSafeZones: boolean,
  ): TextBoxMetrics | null => {
    ctx.clearRect(0, 0, w, h);

    // Cover crop math
    const scale = Math.max(w / img.width, h / img.height);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (img.width - sw) / 2;
    const sy = (img.height - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

    // Subtle scrim (directional feathered gradient when text is on the left side of banner)
    if (scrimOpacity > 0) {
      const isLightText = ['#FFFFFF', '#FFD452', '#38A3D1'].includes(textColor.toUpperCase());
      const rgb = isLightText ? '24, 30, 27' : '250, 248, 244';
      if (textPos.x < 0.42 && presetId === 'banner') {
        const grad = ctx.createLinearGradient(0, 0, w * 0.62, 0);
        grad.addColorStop(0, `rgba(${rgb}, ${Math.min(0.9, scrimOpacity * 1.5)})`);
        grad.addColorStop(0.62, `rgba(${rgb}, ${scrimOpacity * 0.72})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = `rgba(${rgb}, ${scrimOpacity})`;
      }
      ctx.fillRect(0, 0, w, h);
    }

    const metrics = drawOverlayText({
      ctx,
      w,
      h,
      presetId,
      headline,
      subline,
      textColor,
      textAlign,
      fontId,
      effect: textEffect,
      sizeScale,
      subSizeScale,
      textPos,
      rotationDeg,
    });

    if (includeSafeZones && presetId === 'banner') {
      const desktopH = Math.round(h * (423 / 1440));
      const desktopY = Math.round((h - desktopH) / 2);
      const mobileW = Math.round(w * (1546 / 2560));
      const mobileX = Math.round((w - mobileW) / 2);

      ctx.save();
      // Gently shade out the top/bottom TV-only areas cropped away on desktop & mobile
      ctx.fillStyle = 'rgba(20, 24, 21, 0.38)';
      ctx.fillRect(0, 0, w, desktopY);
      ctx.fillRect(0, desktopY + desktopH, w, h - (desktopY + desktopH));

      ctx.strokeStyle = 'rgba(31, 78, 70, 0.9)';
      ctx.lineWidth = 5;
      ctx.setLineDash([18, 12]);
      ctx.strokeRect(0, desktopY, w, desktopH);

      ctx.strokeStyle = 'rgba(180, 105, 14, 0.95)';
      ctx.lineWidth = 6;
      ctx.setLineDash([]);
      ctx.strokeRect(mobileX, desktopY, mobileW, desktopH);
      ctx.restore();
    }

    return metrics;
  };

  const compositePreviewFrame = (elapsedSec?: number) => {
    const canvas = canvasRef.current;
    const buffer = staticBufferRef.current;
    if (!canvas || !buffer) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(buffer, 0, 0, w, h);

    // Optional live animated paper plane + sparkles on the banner preview
    if (presetId === 'banner' && animatePlane && elapsedSec !== undefined) {
      drawEggPlaneAnimation(ctx, w, h, elapsedSec);
    }

    // Show dashed box + corner resize handle when hovering or actively dragging/resizing
    const metrics = textBoxRef.current;
    const isInteracting = dragRef.current !== null;
    if (metrics && (hoverStateRef.current || isInteracting)) {
      drawSelectionOverlay(ctx, w, metrics, isInteracting, snapGuidesRef.current, h);
    }
  };

  // Rebuild static backdrop + text offscreen buffer whenever any property changes
  useEffect(() => {
    const token = ++drawTokenRef.current;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (drawTokenRef.current !== token) return;
      const w = preset.width;
      const h = preset.height;
      const buffer = staticBufferRef.current ?? document.createElement('canvas');
      if (buffer.width !== w) buffer.width = w;
      if (buffer.height !== h) buffer.height = h;
      staticBufferRef.current = buffer;
      const bctx = buffer.getContext('2d');
      if (!bctx) return;

      const metrics = paintStaticLayer(bctx, w, h, img, showSafeZones);
      textBoxRef.current = metrics;

      // Optional Series Badge circular corner stamp on thumbnails & Shorts covers
      if (stampBadge && (presetId === 'thumbnail' || presetId === 'shorts_cover')) {
        const badge = PILLAR_MAP[selectedBadgePillar];
        const badgeImg = new Image();
        badgeImg.crossOrigin = 'anonymous';
        badgeImg.onload = () => {
          if (drawTokenRef.current !== token) return;
          const size = presetId === 'thumbnail' ? 148 : 196;
          const pad = presetId === 'thumbnail' ? 38 : 48;
          const cx = w - pad - size / 2;
          const cy = h - pad - size / 2;
          bctx.save();
          bctx.beginPath();
          bctx.arc(cx, cy, size / 2 + 8, 0, Math.PI * 2);
          bctx.fillStyle = badge.color;
          bctx.fill();
          bctx.beginPath();
          bctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
          bctx.clip();
          bctx.drawImage(badgeImg, cx - size / 2, cy - size / 2, size, size);
          bctx.restore();
          compositePreviewFrame(undefined);
        };
        badgeImg.src = badge.badgeImageUrl;
      }

      compositePreviewFrame(
        presetId === 'banner' && animatePlane
          ? (performance.now() - animStartRef.current) / 1000
          : undefined,
      );
    };
    img.src = bgUrl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    bgUrl,
    headline,
    subline,
    textColor,
    textAlign,
    scrimOpacity,
    showSafeZones,
    presetId,
    stampBadge,
    selectedBadgePillar,
    fontId,
    textEffect,
    sizeScale,
    subSizeScale,
    textPos,
    rotationDeg,
    fontsLoadedTick,
    preset.width,
    preset.height,
  ]);

  // Repaint selection chrome smoothly on hover state toggles when animation is paused
  useEffect(() => {
    hoverStateRef.current = hoveringText;
    if (!(presetId === 'banner' && animatePlane)) {
      compositePreviewFrame(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoveringText, animatePlane, presetId]);

  // 60fps requestAnimationFrame loop only when viewing the animated Channel Banner
  useEffect(() => {
    if (presetId !== 'banner' || !animatePlane) return;
    if (!animStartRef.current) animStartRef.current = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      compositePreviewFrame((now - animStartRef.current) / 1000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetId, animatePlane]);

  // Canvas pointer helpers for direct drag & corner-handle resize
  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const hitTestText = (cx: number, cy: number): 'resize' | 'move' | null => {
    const m = textBoxRef.current;
    const canvas = canvasRef.current;
    if (!m || !canvas) return null;
    const hitRadius = Math.max(22, 26 * (canvas.width / 1280));
    if (Math.hypot(cx - m.handleWorldX, cy - m.handleWorldY) <= hitRadius) {
      return 'resize';
    }
    const dx = cx - m.anchorX;
    const dy = cy - m.anchorY;
    const cos = Math.cos(-m.rotationRad);
    const sin = Math.sin(-m.rotationRad);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    if (
      lx >= m.localLeft &&
      lx <= m.localLeft + m.localWidth &&
      ly >= m.localTop &&
      ly <= m.localTop + m.localHeight
    ) {
      return 'move';
    }
    return null;
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    const m = textBoxRef.current;
    if (!pt || !m) return;
    const hit = hitTestText(pt.x, pt.y);
    if (!hit) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode: hit,
      startCanvasX: pt.x,
      startCanvasY: pt.y,
      startPos: { ...textPos },
      startScale: sizeScale,
      startDist: Math.max(20, Math.hypot(pt.x - m.anchorX, pt.y - m.anchorY)),
      anchorX: m.anchorX,
      anchorY: m.anchorY,
    };
    setHoveringText(true);
    setCanvasCursor(hit === 'resize' ? 'nwse-resize' : 'grabbing');
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    const canvas = canvasRef.current;
    if (!pt || !canvas) return;

    const active = dragRef.current;
    if (active) {
      if (active.mode === 'move') {
        let nextX = active.startPos.x + (pt.x - active.startCanvasX) / canvas.width;
        let nextY = active.startPos.y + (pt.y - active.startCanvasY) / canvas.height;
        nextX = Math.max(0.04, Math.min(0.96, nextX));
        nextY = Math.max(0.08, Math.min(0.92, nextY));

        const snapXTargets = presetId === 'banner' ? [0.215, 0.39, 0.5, 0.785] : [0.5];
        const snapYTargets = [0.5];
        let sxGuide: number | null = null;
        let syGuide: number | null = null;
        for (const tx of snapXTargets) {
          if (Math.abs(nextX - tx) < 0.014) {
            nextX = tx;
            sxGuide = tx;
            break;
          }
        }
        for (const ty of snapYTargets) {
          if (Math.abs(nextY - ty) < 0.016) {
            nextY = ty;
            syGuide = ty;
            break;
          }
        }
        snapGuidesRef.current = { x: sxGuide, y: syGuide };
        setTextPos({ x: Number(nextX.toFixed(3)), y: Number(nextY.toFixed(3)) });
      } else {
        const curDist = Math.max(10, Math.hypot(pt.x - active.anchorX, pt.y - active.anchorY));
        const nextScale = Math.max(
          0.5,
          Math.min(1.8, active.startScale * (curDist / active.startDist)),
        );
        setSizeScale(Number(nextScale.toFixed(2)));
      }
      return;
    }

    const hit = hitTestText(pt.x, pt.y);
    setHoveringText(hit !== null);
    setCanvasCursor(hit === 'resize' ? 'nwse-resize' : hit === 'move' ? 'grab' : 'default');
  };

  const handleCanvasPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      snapGuidesRef.current = { x: null, y: null };
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      const pt = getCanvasPoint(e);
      const hit = pt ? hitTestText(pt.x, pt.y) : null;
      setCanvasCursor(hit === 'resize' ? 'nwse-resize' : hit === 'move' ? 'grab' : 'default');
      if (!(presetId === 'banner' && animatePlane)) {
        compositePreviewFrame(undefined);
      }
    }
  };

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
      const savedUrl = data.url;
      setSelectedBgByPreset((prev) => ({ ...prev, [presetId]: savedUrl }));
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

  const renderCleanStaticCanvas = async (w: number, h: number): Promise<HTMLCanvasElement> => {
    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    const ctx = offscreen.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Could not load background image.'));
      i.src = bgUrl;
    });

    const opt = FONT_OPTIONS.find((f) => f.id === fontId) ?? FONT_OPTIONS[0];
    if (typeof document !== 'undefined' && document.fonts?.load) {
      await document.fonts.load(`${opt.weight} 96px ${opt.family}`);
    }

    paintStaticLayer(ctx, w, h, img, false);

    if (stampBadge && (presetId === 'thumbnail' || presetId === 'shorts_cover')) {
      const badge = PILLAR_MAP[selectedBadgePillar];
      const badgeImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const bi = new Image();
        bi.crossOrigin = 'anonymous';
        bi.onload = () => resolve(bi);
        bi.onerror = () => reject(new Error('Could not load Series Badge emblem.'));
        bi.src = badge.badgeImageUrl;
      });
      const size = presetId === 'thumbnail' ? 148 : 196;
      const pad = presetId === 'thumbnail' ? 38 : 48;
      const cx = w - pad - size / 2;
      const cy = h - pad - size / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, size / 2 + 8, 0, Math.PI * 2);
      ctx.fillStyle = badge.color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(badgeImg, cx - size / 2, cy - size / 2, size, size);
      ctx.restore();
    }
    return offscreen;
  };

  const renderCleanExportDataUrl = async (): Promise<string> => {
    const offscreen = await renderCleanStaticCanvas(preset.width, preset.height);
    return offscreen.toDataURL('image/png');
  };

  const handleExportAnimatedLoop = async () => {
    if (typeof MediaRecorder === 'undefined') {
      onNotify('Animated clip export is not supported in this browser.');
      return;
    }
    setRecordingLoop(true);
    try {
      const w = 1280;
      const h = 720;
      const staticCanvas = await renderCleanStaticCanvas(w, h);
      const recordCanvas = document.createElement('canvas');
      recordCanvas.width = w;
      recordCanvas.height = h;
      const rctx = recordCanvas.getContext('2d');
      if (!rctx) throw new Error('Canvas unavailable.');

      const preferredTypes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const stream = recordCanvas.captureStream(30);
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 })
        : new MediaRecorder(stream);

      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
      });

      const loopMs = 3800;
      const start = performance.now();
      recorder.start();

      await new Promise<void>((resolve) => {
        const step = (now: number) => {
          const elapsedMs = now - start;
          rctx.clearRect(0, 0, w, h);
          rctx.drawImage(staticCanvas, 0, 0, w, h);
          drawEggPlaneAnimation(rctx, w, h, elapsedMs / 1000);
          if (elapsedMs < loopMs) {
            requestAnimationFrame(step);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'the-child-in-me-animated-banner-loop.webm';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      onNotify('Exported 3.8s animated paper-plane banner loop (.webm).');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Animated export failed.');
    } finally {
      setRecordingLoop(false);
    }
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
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E7E2D8] pb-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5C635D] mb-1.5">
            Artwork Lab · Exact YouTube Dimensions &amp; Safe-Zone Composer
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1F2421]">
            Banners, thumbnails &amp; avatar
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#5C635D] font-mono tabular-nums">
              {preset.width} × {preset.height} px · {preset.aspect}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {presetId === 'banner' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (!animatePlane) animStartRef.current = performance.now();
                      setAnimatePlane((prev) => !prev);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                      animatePlane
                        ? 'bg-[#EAF1EF] border-[#1F4E46] text-[#1F4E46]'
                        : 'bg-[#FAF8F4] border-[#E7E2D8] text-[#5C635D] hover:text-[#1F2421]'
                    }`}
                  >
                    {animatePlane ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {animatePlane ? 'Pause plane' : 'Animate plane'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportAnimatedLoop()}
                    disabled={recordingLoop}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#FAF8F4] border border-[#E7E2D8] text-[#1F2421] hover:bg-[#F3EFE7] disabled:opacity-60"
                  >
                    {recordingLoop ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Film className="w-3.5 h-3.5" />
                    )}
                    {recordingLoop ? 'Recording 3.8s...' : 'Export animated loop'}
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#1F2421]">
                    <input
                      type="checkbox"
                      checked={showSafeZones}
                      onChange={(e) => setShowSafeZones(e.target.checked)}
                    />
                    Safe zones
                  </label>
                </>
              )}
            </div>
          </div>
          <div className="w-full flex justify-center bg-[#F3EFE7] rounded-lg overflow-hidden border border-[#E7E2D8] p-2">
            <canvas
              ref={canvasRef}
              width={preset.width}
              height={preset.height}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              onPointerLeave={() => {
                if (!dragRef.current) {
                  setHoveringText(false);
                  setCanvasCursor('default');
                }
              }}
              style={{ cursor: canvasCursor, touchAction: 'none' }}
              className={
                presetId === 'shorts_cover'
                  ? 'max-h-[520px] w-auto rounded select-none'
                  : presetId === 'avatar'
                    ? 'max-h-[380px] w-auto rounded-full select-none'
                    : 'w-full h-auto rounded select-none'
              }
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C635D]">
            <span className="inline-flex items-center gap-1.5">
              <Move className="w-3.5 h-3.5 text-[#1F4E46]" />
              Drag the title right on the preview to move it, or pull its corner dot to resize.
            </span>
            {presetId === 'banner' && (
              <span>
                YouTube banners must be static PNG/JPG — the animated loop exports as a video clip for intros, sites &amp; posts.
              </span>
            )}
          </div>
          {presetId === 'banner' && showSafeZones && (
            <p className="text-[11px] text-[#5C635D]">
              Shaded top/bottom = TV only (cropped on desktop &amp; phone) · Pine dashed = Desktop · Amber box = Mobile &amp; all-device safe area. Guides are automatically hidden when exporting.
            </p>
          )}
          <div className="pt-2 border-t border-[#E7E2D8] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#5C635D]">
                Saved backdrops for this tab ({savedForPreset.length + 1})
              </span>
              {savedForPreset.length > 0 && bgUrl === savedForPreset[0].url && (
                <span className="text-[11px] text-[#1F4E46] font-medium">
                  Showing latest generated
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {savedForPreset.map((asset, idx) => {
                const isActive = bgUrl === asset.url;
                return (
                  <button
                    key={asset.id || asset.assetId}
                    type="button"
                    onClick={() => {
                      setBgUrl(asset.url);
                      if (asset.prompt) setPrompt(asset.prompt);
                    }}
                    title={asset.label || `Generated #${savedForPreset.length - idx}`}
                    className={`relative shrink-0 rounded-lg overflow-hidden border-2 transition-colors ${
                      isActive ? 'border-[#1F4E46]' : 'border-[#E7E2D8] hover:border-[#1F4E46]/60'
                    }`}
                  >
                    <img
                      src={asset.url}
                      alt={asset.label || 'Saved generated artwork'}
                      referrerPolicy="no-referrer"
                      className={
                        presetId === 'shorts_cover'
                          ? 'w-12 h-20 object-cover'
                          : presetId === 'avatar'
                            ? 'w-14 h-14 object-cover'
                            : 'w-24 h-14 object-cover'
                      }
                    />
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setBgUrl(preset.starterUrl)}
                title="Default starter artwork"
                className={`relative shrink-0 rounded-lg overflow-hidden border-2 transition-colors ${
                  bgUrl === preset.starterUrl
                    ? 'border-[#1F4E46]'
                    : 'border-[#E7E2D8] hover:border-[#1F4E46]/60'
                }`}
              >
                <img
                  src={preset.starterUrl}
                  alt="Default starter backdrop"
                  referrerPolicy="no-referrer"
                  className={
                    presetId === 'shorts_cover'
                      ? 'w-12 h-20 object-cover'
                      : presetId === 'avatar'
                        ? 'w-14 h-14 object-cover'
                        : 'w-24 h-14 object-cover'
                  }
                />
              </button>
            </div>
          </div>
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
            <div className="space-y-1.5">
              <span className="text-[11px] text-[#5C635D] block">Font style</span>
              <div className="grid grid-cols-2 gap-1.5">
                {FONT_OPTIONS.map((f) => {
                  const active = fontId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFontId(f.id)}
                      className={`text-left px-2.5 py-2 rounded-lg border transition-colors ${
                        active
                          ? 'bg-[#EAF1EF] border-[#1F4E46] text-[#1F2421]'
                          : 'bg-[#FAF8F4] border-[#E7E2D8] text-[#1F2421] hover:border-[#1F4E46]/60'
                      }`}
                    >
                      <span
                        className="block text-sm leading-tight truncate"
                        style={{ fontFamily: f.family }}
                      >
                        {f.label}
                      </span>
                      <span className="block text-[10px] text-[#5C635D] mt-0.5 truncate">
                        {f.vibe}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-[#5C635D] block">Lettering effect</span>
              <div className="grid grid-cols-4 gap-1 p-1 bg-[#F3EFE7] rounded-lg">
                {TEXT_EFFECTS.map((ef) => (
                  <button
                    key={ef.id}
                    type="button"
                    onClick={() => setTextEffect(ef.id)}
                    className={`px-1.5 py-1.5 text-[11px] rounded-md whitespace-nowrap transition-colors ${
                      textEffect === ef.id
                        ? 'bg-white text-[#1F2421] font-medium shadow-sm'
                        : 'text-[#5C635D] hover:text-[#1F2421]'
                    }`}
                  >
                    {ef.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-[#5C635D] block">Ink color</span>
              <div className="flex flex-wrap items-center gap-2">
                {INK_SWATCHES.map((sw) => {
                  const active = textColor.toUpperCase() === sw.hex.toUpperCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.label}
                      aria-label={`Color: ${sw.label}`}
                      onClick={() => setTextColor(sw.hex)}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        active
                          ? 'border-[#1F4E46] scale-110'
                          : 'border-[#E7E2D8] hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[#E7E2D8] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#1F2421]">
                  Position, size &amp; tilt
                </span>
                <button
                  type="button"
                  onClick={handleResetPlacement}
                  className="inline-flex items-center gap-1 text-[11px] text-[#5C635D] hover:text-[#1F4E46]"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F3EFE7] rounded-lg">
                {(['left', 'center', 'right'] as TextAlignId[]).map((al) => (
                  <button
                    key={al}
                    type="button"
                    onClick={() => handleQuickAlign(al)}
                    className={`px-2 py-1 text-[11px] rounded-md capitalize transition-colors ${
                      textAlign === al
                        ? 'bg-white text-[#1F2421] font-medium shadow-sm'
                        : 'text-[#5C635D] hover:text-[#1F2421]'
                    }`}
                  >
                    {al}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#5C635D]">Left / Right</span>
                    <span className="font-mono text-[10px] text-[#5C635D] tabular-nums">
                      {Math.round(textPos.x * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.04}
                    max={0.96}
                    step={0.005}
                    value={textPos.x}
                    onChange={(e) => setTextPos({ x: Number(e.target.value), y: textPos.y })}
                    className="w-full accent-[#1F4E46]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#5C635D]">Up / Down</span>
                    <span className="font-mono text-[10px] text-[#5C635D] tabular-nums">
                      {Math.round(textPos.y * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.08}
                    max={0.92}
                    step={0.005}
                    value={textPos.y}
                    onChange={(e) => setTextPos({ x: textPos.x, y: Number(e.target.value) })}
                    className="w-full accent-[#1F4E46]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#5C635D]">Title size</span>
                  <span className="font-mono text-[11px] text-[#5C635D] tabular-nums">
                    {Math.round(sizeScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1.8}
                  step={0.02}
                  value={sizeScale}
                  onChange={(e) => setSizeScale(Number(e.target.value))}
                  className="w-full accent-[#1F4E46]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#5C635D]">Subline size</span>
                    <span className="font-mono text-[10px] text-[#5C635D] tabular-nums">
                      {Math.round(subSizeScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.5}
                    step={0.05}
                    value={subSizeScale}
                    onChange={(e) => setSubSizeScale(Number(e.target.value))}
                    className="w-full accent-[#1F4E46]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#5C635D]">Tilt angle</span>
                    <span className="font-mono text-[10px] text-[#5C635D] tabular-nums">
                      {rotationDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-15}
                    max={15}
                    step={1}
                    value={rotationDeg}
                    onChange={(e) => setRotationDeg(Number(e.target.value))}
                    className="w-full accent-[#1F4E46]"
                  />
                </label>
              </div>
            </div>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#5C635D]">Background fade</span>
                <span className="font-mono text-[11px] text-[#5C635D] tabular-nums">
                  {Math.round(scrimOpacity * 100)}%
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
            </label>
            {(presetId === 'thumbnail' || presetId === 'shorts_cover') && (
              <div className="pt-3 border-t border-[#E7E2D8] space-y-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F2421] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stampBadge}
                    onChange={(e) => setStampBadge(e.target.checked)}
                    className="rounded border-[#E7E2D8]"
                  />
                  Stamp Series Badge emblem in corner
                </label>
                {stampBadge && (
                  <select
                    value={selectedBadgePillar}
                    onChange={(e) => setSelectedBadgePillar(e.target.value as PillarId)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
                  >
                    {PILLARS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shortLabel} — {p.badgeProp}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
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

      {/* Branded Character Duo Reference Portraits */}
      <section className="bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#5C635D] mb-1">
              Channel Cast · Reusable Reference Portraits
            </p>
            <h2 className="font-display text-xl font-semibold text-[#1F2421]">
              Mini-Me &amp; Pip
            </h2>
          </div>
          <p className="text-xs text-[#5C635D] max-w-md">
            Save these photos whenever you want to attach them in Gemini chat so Mini-Me and Pip look identical in every duo episode.
          </p>
        </div>

        <div className="grid md:grid-cols-12 gap-4 items-stretch">
          <div className="md:col-span-4 p-3 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] flex flex-col justify-between gap-3">
            <img
              src={STUDIO_ASSETS.eggBuddyPortrait}
              alt="Pip the curious blue egg mascot portrait"
              referrerPolicy="no-referrer"
              className="w-full aspect-square rounded-lg object-cover border border-[#E7E2D8]"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1F2421] truncate">Pip (Sidekick)</p>
                <p className="text-[11px] text-[#5C635D] truncate">Mustard beanie · Sparkle tuft</p>
              </div>
              <a
                href={STUDIO_ASSETS.eggBuddyPortrait}
                download="the-child-in-me-pip.jpg"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E7E2D8] text-xs font-medium text-[#1F2421] hover:bg-[#F3EFE7] shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Save Pip
              </a>
            </div>
          </div>

          <div className="md:col-span-8 p-3 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] flex flex-col justify-between gap-3">
            <img
              src={STUDIO_ASSETS.channelDuoPortrait}
              alt="Mini-Me and Pip duo portrait"
              referrerPolicy="no-referrer"
              className="w-full aspect-video rounded-lg object-cover border border-[#E7E2D8]"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1F2421] truncate">
                  Mini-Me + Pip Duo Photo (16:9)
                </p>
                <p className="text-[11px] text-[#5C635D] truncate">
                  Attach this in Gemini chat for duo scenes &amp; thumbnails
                </p>
              </div>
              <a
                href={STUDIO_ASSETS.channelDuoPortrait}
                download="the-child-in-me-mini-me-and-pip.jpg"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#E7E2D8] text-xs font-medium text-[#1F2421] hover:bg-[#F3EFE7] shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Save Duo
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Series Badge & Signature 2-second animated intro/outro motif */}
      <section className="bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#5C635D] mb-1">
              Series Badge System · 4 Color &amp; Prop Identities
            </p>
            <h2 className="font-display text-xl font-semibold text-[#1F2421]">
              Egg-pop series badges &amp; 2-second motifs
            </h2>
          </div>
          <p className="text-xs text-[#5C635D] max-w-md">
            Each pillar pops out its own prop and chime key. Production Studio automatically picks
            the matching motif when assembling a video.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PILLARS.map((p) => {
            const active = selectedBadgePillar === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedBadgePillar(p.id)}
                className={`text-left p-3 rounded-xl border transition-colors flex items-center gap-3 ${
                  active
                    ? 'bg-[#FAF8F4] shadow-sm'
                    : 'bg-white border-[#E7E2D8] hover:bg-[#FAF8F4]'
                }`}
                style={active ? { borderColor: p.color } : undefined}
              >
                <img
                  src={p.badgeImageUrl}
                  alt={`${p.shortLabel} — ${p.badgeProp}`}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-lg object-cover shrink-0 border border-[#E7E2D8]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: p.color }}>
                    {p.shortLabel}
                  </p>
                  <p className="text-xs font-medium text-[#1F2421] truncate mt-0.5">
                    {p.badgeProp}
                  </p>
                  <p className="text-[11px] text-[#5C635D] truncate">{p.chimeKey}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid md:grid-cols-12 gap-6 items-start pt-2 border-t border-[#E7E2D8]">
          <div className="md:col-span-4 space-y-2.5">
            <video
              key={`v-${selectedBadgePillar}`}
              src={PILLAR_MAP[selectedBadgePillar].motifVerticalUrl}
              poster={PILLAR_MAP[selectedBadgePillar].badgeImageUrl}
              controls
              playsInline
              className="w-full max-w-[220px] aspect-[9/16] rounded-lg bg-[#1F2421] border border-[#E7E2D8]"
            />
            <div className="flex items-center justify-between gap-2 max-w-[220px]">
              <span className="text-xs font-medium text-[#1F2421]">
                {PILLAR_MAP[selectedBadgePillar].badgeProp} · 9:16
              </span>
              <a
                href={PILLAR_MAP[selectedBadgePillar].motifVerticalUrl}
                download={`the-child-in-me-${selectedBadgePillar}-9x16.mp4`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8]"
              >
                <Download className="w-3.5 h-3.5" />
                MP4
              </a>
            </div>
          </div>

          <div className="md:col-span-8 space-y-2.5">
            <video
              key={`h-${selectedBadgePillar}`}
              src={PILLAR_MAP[selectedBadgePillar].motifLandscapeUrl}
              poster={PILLAR_MAP[selectedBadgePillar].badgeImageUrl}
              controls
              playsInline
              className="w-full aspect-video rounded-lg bg-[#1F2421] border border-[#E7E2D8]"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#1F2421]">
                {PILLAR_MAP[selectedBadgePillar].shortLabel} — {PILLAR_MAP[selectedBadgePillar].badgeProp} · 16:9 ({PILLAR_MAP[selectedBadgePillar].chimeKey})
              </span>
              <a
                href={PILLAR_MAP[selectedBadgePillar].motifLandscapeUrl}
                download={`the-child-in-me-${selectedBadgePillar}-16x9.mp4`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8]"
              >
                <Download className="w-3.5 h-3.5" />
                MP4
              </a>
            </div>
          </div>
        </div>
      </section>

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
