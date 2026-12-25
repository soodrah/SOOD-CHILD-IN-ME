import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import cookieParser from 'cookie-parser';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  CHANNEL_SYSTEM_CONTEXT,
  ai,
  audioAi,
  extractGroundingSources,
  formatGeminiError,
  mediaBetaAi,
  safeParseJson,
} from './server/geminiService.ts';
import {
  deleteMediaFile,
  isAllowedMediaMime,
  readMediaFile,
  saveMediaBuffer,
  streamRequestToMedia,
} from './server/mediaStore.ts';
import { assembleFinalVideo, stitchChapters } from './server/videoAssembler.ts';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getValidYouTubeAccessToken,
  hasSession,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionTokens,
} from './server/oauthHelpers.ts';

const GOOGLE_OAUTH_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
].join(' ');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '20mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function requireOrigin(req: express.Request, res: express.Response): boolean {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin for cookie-authenticated action.' });
    return false;
  }
  return true;
}

// ---------- YouTube Popup OAuth 2.0 ----------
app.get('/api/auth/status', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const configured = Boolean(
    process.env['YOUTUBE_CLIENT_ID'] && process.env['YOUTUBE_CLIENT_SECRET'],
  );
  const connected = hasSession(sid);
  const validToken = connected ? await getValidYouTubeAccessToken(sid) : null;
  res.json({
    configured,
    connected: Boolean(validToken),
    redirectUri: getRedirectUri('/auth/callback'),
  });
});

app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['YOUTUBE_CLIENT_ID'];
  const clientSecret = process.env['YOUTUBE_CLIENT_SECRET'];
  if (!clientId || !clientSecret) {
    res.status(400).json({
      error:
        'YouTube OAuth credentials are not configured yet. Add YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET in Settings > Secrets.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: YOUTUBE_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  res.json({ url: `${GOOGLE_OAUTH_AUTH_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'));
    return;
  }

  try {
    const tokenResp = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env['YOUTUBE_CLIENT_ID'] || '',
        client_secret: process.env['YOUTUBE_CLIENT_SECRET'] || '',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });
    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error_description?: string;
      error?: string;
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionTokens(
      sessionId,
      tokenData.access_token,
      tokenData.expires_in ?? 3600,
      tokenData.refresh_token,
    );
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('YouTube OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Token exchange failed'));
  }
});

app.post('/api/auth/logout', (req, res) => {
  if (!requireOrigin(req, res)) return;
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionToken(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// ---------- YouTube Data API v3 & Analytics v2 ----------
async function getYouTubeTokenOr401(
  req: express.Request,
  res: express.Response,
): Promise<string | null> {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = await getValidYouTubeAccessToken(sid);
  if (!token) {
    res.status(401).json({
      error: 'YouTube account is not connected or session expired. Please reconnect.',
    });
    return null;
  }
  return token;
}

app.get('/api/youtube/channel', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const token = await getYouTubeTokenOr401(req, res);
  if (!token) return;
  try {
    const resp = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails,brandingSettings&mine=true',
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const data = (await resp.json()) as {
      items?: Array<{
        id: string;
        snippet?: {
          title?: string;
          description?: string;
          customUrl?: string;
          publishedAt?: string;
          thumbnails?: Record<string, { url?: string }>;
        };
        statistics?: {
          viewCount?: string;
          subscriberCount?: string;
          videoCount?: string;
        };
        contentDetails?: {
          relatedPlaylists?: { uploads?: string };
        };
        brandingSettings?: {
          image?: { bannerExternalUrl?: string };
        };
      }>;
      error?: { message?: string };
    };
    if (!resp.ok) {
      res.status(resp.status).json({ error: data.error?.message || 'Failed to fetch YouTube channel.' });
      return;
    }
    const channel = data.items?.[0];
    if (!channel) {
      res.json({ channel: null });
      return;
    }
    res.json({
      channel: {
        id: channel.id,
        title: channel.snippet?.title || '',
        description: channel.snippet?.description || '',
        customUrl: channel.snippet?.customUrl || '',
        publishedAt: channel.snippet?.publishedAt || '',
        thumbnailUrl:
          channel.snippet?.thumbnails?.['medium']?.url ||
          channel.snippet?.thumbnails?.['default']?.url ||
          '',
        bannerUrl: channel.brandingSettings?.image?.bannerExternalUrl || '',
        subscribers: Number(channel.statistics?.subscriberCount || 0),
        totalViews: Number(channel.statistics?.viewCount || 0),
        videoCount: Number(channel.statistics?.videoCount || 0),
        uploadsPlaylistId: channel.contentDetails?.relatedPlaylists?.uploads || '',
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'YouTube request failed.' });
  }
});

app.get('/api/youtube/videos', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const token = await getYouTubeTokenOr401(req, res);
  if (!token) return;
  try {
    const chResp = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true',
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!chResp.ok) {
      res.status(chResp.status).json({ error: 'Failed to locate uploads playlist.' });
      return;
    }
    const chJson = (await chResp.json()) as {
      items?: Array<{ contentDetails?: { relatedPlaylists?: { uploads?: string } } }>;
    };
    const uploadsId = chJson.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!uploadsId) {
      res.json({ videos: [] });
      return;
    }
    const plResp = await fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=25&playlistId=${encodeURIComponent(uploadsId)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!plResp.ok) {
      res.status(plResp.status).json({ error: 'Failed to fetch uploaded videos.' });
      return;
    }
    const plJson = (await plResp.json()) as {
      items?: Array<{ contentDetails?: { videoId?: string } }>;
    };
    const ids = (plJson.items ?? [])
      .map((i) => i.contentDetails?.videoId)
      .filter((v): v is string => Boolean(v));
    if (ids.length === 0) {
      res.json({ videos: [] });
      return;
    }
    const vidResp = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,status,contentDetails&id=${encodeURIComponent(ids.join(','))}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const vidJson = (await vidResp.json()) as {
      items?: Array<{
        id: string;
        snippet?: {
          title?: string;
          publishedAt?: string;
          thumbnails?: Record<string, { url?: string }>;
        };
        statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
        status?: { privacyStatus?: string; publishAt?: string; madeForKids?: boolean };
        contentDetails?: { duration?: string };
      }>;
    };
    res.json({
      videos: (vidJson.items ?? []).map((v) => ({
        id: v.id,
        title: v.snippet?.title || 'Untitled',
        publishedAt: v.snippet?.publishedAt || '',
        thumbnailUrl:
          v.snippet?.thumbnails?.['medium']?.url || v.snippet?.thumbnails?.['default']?.url || '',
        views: Number(v.statistics?.viewCount || 0),
        likes: Number(v.statistics?.likeCount || 0),
        comments: Number(v.statistics?.commentCount || 0),
        privacyStatus: v.status?.privacyStatus || 'private',
        publishAt: v.status?.publishAt || '',
        madeForKids: Boolean(v.status?.madeForKids),
        duration: v.contentDetails?.duration || '',
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list videos.' });
  }
});

app.get('/api/youtube/analytics', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const token = await getYouTubeTokenOr401(req, res);
  if (!token) return;
  try {
    const endDate = new Date().toISOString().slice(0, 10);
    const startDaysAgo = Number(req.query['days'] || 28);
    const clampedDays = Math.min(365, Math.max(7, Number.isFinite(startDaysAgo) ? startDaysAgo : 28));
    const start = new Date();
    start.setUTCDate(start.getUTCDate() - clampedDays);
    const startDate = start.toISOString().slice(0, 10);

    const url = new URL('https://youtubeanalytics.googleapis.com/v2/reports');
    url.searchParams.set('ids', 'channel==MINE');
    url.searchParams.set('startDate', startDate);
    url.searchParams.set('endDate', endDate);
    url.searchParams.set(
      'metrics',
      'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost',
    );
    url.searchParams.set('dimensions', 'day');
    url.searchParams.set('sort', 'day');

    const resp = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await resp.json()) as {
      rows?: Array<[string, number, number, number, number, number]>;
      error?: { message?: string };
    };
    if (!resp.ok) {
      res.status(resp.status).json({
        error: data.error?.message || 'Unable to query YouTube Analytics API.',
      });
      return;
    }
    const days = (data.rows ?? []).map((row) => ({
      date: row[0],
      views: Number(row[1] || 0),
      watchHours: Number(((row[2] || 0) / 60).toFixed(2)),
      avgViewDurationSec: Number(row[3] || 0),
      subscribersGained: Number(row[4] || 0),
      subscribersLost: Number(row[5] || 0),
    }));
    const totals = days.reduce(
      (acc, d) => ({
        views: acc.views + d.views,
        watchHours: Number((acc.watchHours + d.watchHours).toFixed(2)),
        netSubscribers: acc.netSubscribers + d.subscribersGained - d.subscribersLost,
      }),
      { views: 0, watchHours: 0, netSubscribers: 0 },
    );
    res.json({ startDate, endDate, days, totals });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Analytics query failed.' });
  }
});

app.post('/api/youtube/videos/upload', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const token = await getYouTubeTokenOr401(req, res);
  if (!token) return;
  try {
    const {
      mediaAssetId,
      title,
      description,
      tags,
      categoryId,
      privacyStatus,
      publishAt,
      madeForKids,
      thumbnailAssetId,
    } = req.body as {
      mediaAssetId?: string;
      title?: string;
      description?: string;
      tags?: string[];
      categoryId?: string;
      privacyStatus?: 'private' | 'unlisted' | 'public';
      publishAt?: string;
      madeForKids?: boolean;
      thumbnailAssetId?: string;
    };

    if (!mediaAssetId || !title) {
      res.status(400).json({ error: 'A generated video clip and title are required to upload.' });
      return;
    }
    const videoFile = readMediaFile(mediaAssetId);
    if (!videoFile || !videoFile.mimeType.startsWith('video/')) {
      res.status(404).json({ error: 'Video asset not found on the server. Regenerate or upload a file.' });
      return;
    }

    const effectivePrivacy = publishAt ? 'private' : privacyStatus || 'private';
    const metadata = {
      snippet: {
        title: title.slice(0, 100),
        description: (description || '').slice(0, 5000),
        tags: Array.isArray(tags) ? tags.slice(0, 30) : [],
        categoryId: categoryId || '24',
      },
      status: {
        privacyStatus: effectivePrivacy,
        ...(publishAt ? { publishAt: new Date(publishAt).toISOString() } : {}),
        selfDeclaredMadeForKids: Boolean(madeForKids),
      },
    };

    const fileStat = fs.statSync(videoFile.filePath);
    const initResp = await fetch(
      'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Length': String(fileStat.size),
          'X-Upload-Content-Type': videoFile.mimeType,
        },
        body: JSON.stringify(metadata),
      },
    );
    if (!initResp.ok) {
      const errText = await initResp.text();
      res.status(initResp.status).json({ error: `YouTube upload init failed: ${errText}` });
      return;
    }
    const uploadUrl = initResp.headers.get('location');
    if (!uploadUrl) {
      res.status(500).json({ error: 'YouTube did not return a resumable upload URL.' });
      return;
    }
    const uploadStream = Readable.toWeb(
      fs.createReadStream(videoFile.filePath),
    ) as unknown as BodyInit;
    const putResp = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': videoFile.mimeType,
        'Content-Length': String(fileStat.size),
      },
      body: uploadStream,
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });
    const uploaded = (await putResp.json()) as {
      id?: string;
      status?: { privacyStatus?: string; publishAt?: string };
      error?: { message?: string };
    };
    if (!putResp.ok || !uploaded.id) {
      res.status(putResp.status || 500).json({
        error: uploaded.error?.message || 'Video binary upload to YouTube failed.',
      });
      return;
    }

    let thumbnailApplied = false;
    if (thumbnailAssetId) {
      const thumbFile = readMediaFile(thumbnailAssetId);
      if (thumbFile && thumbFile.mimeType.startsWith('image/')) {
        const thumbBuf = fs.readFileSync(thumbFile.filePath);
        const tResp = await fetch(
          `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(uploaded.id)}&uploadType=media`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': thumbFile.mimeType,
            },
            body: thumbBuf,
          },
        );
        thumbnailApplied = tResp.ok;
      }
    }

    res.json({
      videoId: uploaded.id,
      watchUrl: `https://www.youtube.com/watch?v=${uploaded.id}`,
      privacyStatus: uploaded.status?.privacyStatus || effectivePrivacy,
      publishAt: uploaded.status?.publishAt || publishAt || '',
      thumbnailApplied,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
  }
});

app.post('/api/youtube/banner', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const token = await getYouTubeTokenOr401(req, res);
  if (!token) return;
  try {
    const { imageBase64, mimeType } = req.body as {
      imageBase64?: string;
      mimeType?: string;
    };
    if (!imageBase64) {
      res.status(400).json({ error: 'Banner image data is required.' });
      return;
    }
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    const safeMime = mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';

    const bannerResp = await fetch(
      'https://www.googleapis.com/upload/youtube/v3/channelBanners/insert?uploadType=media',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': safeMime,
        },
        body: buffer,
      },
    );
    const bannerJson = (await bannerResp.json()) as {
      url?: string;
      error?: { message?: string };
    };
    if (!bannerResp.ok || !bannerJson.url) {
      res.status(bannerResp.status || 500).json({
        error: bannerJson.error?.message || 'Banner image upload failed.',
      });
      return;
    }

    const chResp = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=brandingSettings&mine=true',
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const chJson = (await chResp.json()) as {
      items?: Array<{ id: string; brandingSettings?: Record<string, unknown> }>;
    };
    const channel = chJson.items?.[0];
    if (!channel) {
      res.status(404).json({ error: 'No YouTube channel found for this Google account.' });
      return;
    }

    const nextBranding = {
      ...(channel.brandingSettings || {}),
      image: {
        ...((channel.brandingSettings?.['image'] as Record<string, unknown>) || {}),
        bannerExternalUrl: bannerJson.url,
      },
    };
    const updateResp = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=brandingSettings',
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: channel.id,
          brandingSettings: nextBranding,
        }),
      },
    );
    if (!updateResp.ok) {
      const errJson = (await updateResp.json()) as { error?: { message?: string } };
      res.status(updateResp.status).json({
        error: errJson.error?.message || 'Failed to apply banner to channel branding.',
      });
      return;
    }
    res.json({ ok: true, bannerUrl: bannerJson.url });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Banner update failed.' });
  }
});

app.post('/api/youtube/description', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const token = await getYouTubeTokenOr401(req, res);
  if (!token) return;
  try {
    const { description } = req.body as { description?: string };
    const cleanDesc = String(description || '').trim().slice(0, 1000);
    if (!cleanDesc) {
      res.status(400).json({ error: 'Channel bio text is required.' });
      return;
    }

    const chResp = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=brandingSettings&mine=true',
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const chJson = (await chResp.json()) as {
      items?: Array<{ id: string; brandingSettings?: Record<string, unknown> }>;
      error?: { message?: string };
    };
    const channel = chJson.items?.[0];
    if (!chResp.ok || !channel) {
      res.status(chResp.ok ? 404 : chResp.status).json({
        error: chJson.error?.message || 'No YouTube channel found for this Google account.',
      });
      return;
    }

    const existingChannelSettings =
      (channel.brandingSettings?.['channel'] as Record<string, unknown>) || {};
    const nextBranding = {
      ...(channel.brandingSettings || {}),
      channel: {
        ...existingChannelSettings,
        description: cleanDesc,
      },
    };
    const updateResp = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=brandingSettings',
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: channel.id,
          brandingSettings: nextBranding,
        }),
      },
    );
    if (!updateResp.ok) {
      const errJson = (await updateResp.json()) as { error?: { message?: string } };
      res.status(updateResp.status).json({
        error: errJson.error?.message || 'Failed to update YouTube channel bio.',
      });
      return;
    }
    res.json({ ok: true, description: cleanDesc });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Channel bio update failed.',
    });
  }
});

app.post('/api/youtube/videos/update', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const token = await getYouTubeTokenOr401(req, res);
  if (!token) return;
  try {
    const { videoId, title, description, tags, madeForKids } = req.body as {
      videoId?: string;
      title?: string;
      description?: string;
      tags?: string[];
      madeForKids?: boolean;
    };
    const cleanId = String(videoId || '').trim();
    const cleanTitle = String(title || '').trim().slice(0, 100);
    if (!cleanId || !cleanTitle) {
      res.status(400).json({ error: 'Select a YouTube video and provide a title.' });
      return;
    }

    const existingResp = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id=${encodeURIComponent(cleanId)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const existingJson = (await existingResp.json()) as {
      items?: Array<{
        id: string;
        snippet?: Record<string, unknown>;
        status?: Record<string, unknown>;
      }>;
      error?: { message?: string };
    };
    const video = existingJson.items?.[0];
    if (!existingResp.ok || !video) {
      res.status(existingResp.ok ? 404 : existingResp.status).json({
        error:
          existingJson.error?.message ||
          'Could not find that video on your connected YouTube channel.',
      });
      return;
    }

    const cleanTags = Array.isArray(tags)
      ? tags
          .map((t) => String(t).replace(/^#+/, '').trim())
          .filter(Boolean)
          .slice(0, 30)
      : undefined;

    const existingSnippet = video.snippet || {};
    const nextSnippet: Record<string, unknown> = {
      title: cleanTitle,
      description: String(description ?? existingSnippet['description'] ?? '').slice(0, 5000),
      categoryId: String(existingSnippet['categoryId'] || '24'),
      ...(cleanTags !== undefined
        ? { tags: cleanTags }
        : existingSnippet['tags']
          ? { tags: existingSnippet['tags'] }
          : {}),
      ...(existingSnippet['defaultLanguage']
        ? { defaultLanguage: existingSnippet['defaultLanguage'] }
        : {}),
      ...(existingSnippet['defaultAudioLanguage']
        ? { defaultAudioLanguage: existingSnippet['defaultAudioLanguage'] }
        : {}),
    };

    const existingStatus = video.status || {};
    const nextStatus: Record<string, unknown> = {
      privacyStatus: String(existingStatus['privacyStatus'] || 'private'),
      ...(existingStatus['publishAt'] ? { publishAt: existingStatus['publishAt'] } : {}),
      ...(existingStatus['license'] ? { license: existingStatus['license'] } : {}),
      ...(typeof existingStatus['embeddable'] === 'boolean'
        ? { embeddable: existingStatus['embeddable'] }
        : {}),
      ...(typeof existingStatus['publicStatsViewable'] === 'boolean'
        ? { publicStatsViewable: existingStatus['publicStatsViewable'] }
        : {}),
      selfDeclaredMadeForKids:
        typeof madeForKids === 'boolean'
          ? madeForKids
          : Boolean(existingStatus['selfDeclaredMadeForKids']),
    };

    const updateResp = await fetch(
      'https://www.googleapis.com/youtube/v3/videos?part=snippet,status',
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: cleanId,
          snippet: nextSnippet,
          status: nextStatus,
        }),
      },
    );
    if (!updateResp.ok) {
      const errJson = (await updateResp.json()) as { error?: { message?: string } };
      res.status(updateResp.status).json({
        error: errJson.error?.message || 'Failed to update YouTube video SEO.',
      });
      return;
    }
    res.json({ ok: true, videoId: cleanId, title: cleanTitle });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'YouTube video update failed.',
    });
  }
});

app.post('/api/youtube/thumbnails', async (req, res) => {
  if (!requireOrigin(req, res)) return;
  const token = await getYouTubeTokenOr401(req, res);
  if (!token) return;
  try {
    const { videoId, imageBase64, mimeType } = req.body as {
      videoId?: string;
      imageBase64?: string;
      mimeType?: string;
    };
    if (!videoId || !imageBase64) {
      res.status(400).json({ error: 'Video ID and thumbnail image are required.' });
      return;
    }
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    const safeMime = mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';

    const resp = await fetch(
      `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': safeMime,
        },
        body: buffer,
      },
    );
    const json = (await resp.json()) as { error?: { message?: string } };
    if (!resp.ok) {
      res.status(resp.status).json({
        error: json.error?.message || 'Thumbnail upload failed. Verify custom thumbnails are enabled on your channel.',
      });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Thumbnail update failed.' });
  }
});

// ---------- AI Partner Routes (Gemini Helium + Search Grounding) ----------
app.post('/api/partner/chat', async (req, res) => {
  try {
    const { message, history, profile } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      profile?: Record<string, unknown>;
    };
    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }
    const contextSummary = profile
      ? `Current channel configuration: anchorPillar=${profile['anchorPillar']}, anchorMixTarget=${profile['anchorMixTarget']}%, cadence=${profile['shortsPerWeek']} Shorts + ${profile['longFormPerWeek']} long-form/week, defaultAudience=${profile['defaultAudience']}.`
      : '';
    const transcript = (history ?? [])
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'Creator' : 'Partner'}: ${m.content}`)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `${CHANNEL_SYSTEM_CONTEXT}\n${contextSummary}\nBe warm, concise, practical, and act like an invested co-producer. Format responses with clean readable paragraphs and short bullet lists when helpful.`,
      input: `${transcript ? `Recent conversation:\n${transcript}\n\n` : ''}Creator: ${message}`,
      store: false,
    });
    res.json({ reply: interaction.output_text || 'I could not generate a reply right now.' });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/partner/ideas', async (req, res) => {
  try {
    const { topicPrompt, anchorPillar, useSearchGrounding, existingTitles } = req.body as {
      topicPrompt?: string;
      anchorPillar?: string;
      useSearchGrounding?: boolean;
      existingTitles?: string[];
    };
    const promptText = `${CHANNEL_SYSTEM_CONTEXT}

Generate 6 original, high-retention video ideas for "The child in me" tailored to an all-ages audience (adults with an inner child + curious kids).
Anchor Pillar: ${anchorPillar || 'stories_wonder'} (aim for ~4 ideas from the anchor pillar and 2 from supporting recurring series).
Creator focus / prompt: ${topicPrompt || 'Strong launch ideas that earn immediate clicks and warm comments.'}
Avoid duplicating: ${(existingTitles ?? []).slice(0, 12).join('; ') || 'none yet'}.

Return ONLY valid JSON matching this array shape (no markdown fences):
[
  {
    "title": "Compelling clickable title under 65 chars",
    "hook": "Exact first 3-second spoken opening hook",
    "pillar": "stories_wonder | tech_wonder | crafts_curiosity | family_learning",
    "seriesLabel": "Short repeatable series name",
    "format": "short | long_form",
    "lensFit": "strong | needs_reframe",
    "lensNote": "1 sentence explaining why both adults and kids will click",
    "madeForKids": false,
    "audienceNote": "Why this works as general all-ages audience or needs a kids flag"
  }
]`;

    let interaction;
    if (useSearchGrounding) {
      interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptText,
        tools: [{ type: 'google_search' }],
        store: false,
      });
    } else {
      interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptText,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                hook: { type: 'string' },
                pillar: {
                  type: 'string',
                  enum: ['stories_wonder', 'tech_wonder', 'crafts_curiosity', 'family_learning'],
                },
                seriesLabel: { type: 'string' },
                format: { type: 'string', enum: ['short', 'long_form'] },
                lensFit: { type: 'string', enum: ['strong', 'needs_reframe'] },
                lensNote: { type: 'string' },
                madeForKids: { type: 'boolean' },
                audienceNote: { type: 'string' },
              },
              required: [
                'title',
                'hook',
                'pillar',
                'seriesLabel',
                'format',
                'lensFit',
                'lensNote',
                'madeForKids',
                'audienceNote',
              ],
            },
          },
        },
        store: false,
      });
    }

    const ideas = safeParseJson<Array<Record<string, unknown>>>(interaction.output_text, []);
    const sources = useSearchGrounding
      ? extractGroundingSources(interaction as { steps?: Array<Record<string, unknown>> })
      : [];
    res.json({ ideas, sources });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/partner/evaluate-idea', async (req, res) => {
  try {
    const { rawIdea, anchorPillar } = req.body as {
      rawIdea?: string;
      anchorPillar?: string;
    };
    if (!rawIdea) {
      res.status(400).json({ error: 'Please enter your video idea first.' });
      return;
    }
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: CHANNEL_SYSTEM_CONTEXT,
      input: `Evaluate this creator-pitched idea for "The child in me" (Anchor Pillar: ${anchorPillar || 'stories_wonder'}):
"${rawIdea}"

Check:
1. Does it pass the unifying "Wonder, explained simply" lens for BOTH adults and kids?
2. Could it dilute the audience algorithm, and how should it be reframed or packaged as a recurring series?
3. Should it be marked general all-ages (madeForKids: false) or strictly Made for Kids (madeForKids: true)?`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            hook: { type: 'string' },
            pillar: {
              type: 'string',
              enum: ['stories_wonder', 'tech_wonder', 'crafts_curiosity', 'family_learning'],
            },
            seriesLabel: { type: 'string' },
            format: { type: 'string', enum: ['short', 'long_form'] },
            lensFit: { type: 'string', enum: ['strong', 'needs_reframe', 'off_brand'] },
            lensNote: { type: 'string' },
            madeForKids: { type: 'boolean' },
            audienceNote: { type: 'string' },
          },
          required: [
            'title',
            'hook',
            'pillar',
            'seriesLabel',
            'format',
            'lensFit',
            'lensNote',
            'madeForKids',
            'audienceNote',
          ],
        },
      },
      store: false,
    });
    const evaluation = safeParseJson<Record<string, unknown>>(interaction.output_text, {});
    res.json({ evaluation });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/partner/script', async (req, res) => {
  try {
    const { title, hook, pillar, format, notes, visualStyle } = req.body as {
      title?: string;
      hook?: string;
      pillar?: string;
      format?: 'short' | 'long_form';
      notes?: string;
      visualStyle?: string;
    };
    const isShort = format !== 'long_form';
    const STYLE_MAP: Record<string, string> = {
      animated_3d:
        'Playful stylized 3D animated big-head mini-me look featuring the charming adult South Asian man with neat dark hair, thick dark rectangular glasses, charcoal-grey t-shirt, cuffed dark blue jeans, and brown canvas sneakers with white laces; joyful bouncy physics, wide-eyed wonder, warm golden sunlit lighting, colorful unbranded everyday environments, shallow depth of field, zero brand logos, zero text',
      claymation:
        'Cozy handcrafted stop-motion claymation look with soft modeling clay characters and subtle thumbprint textures, tactile miniature sets, warm golden window lighting, charming stepped stop-motion rhythm, shallow depth of field, zero text',
      paper_diorama:
        'Layered paper-cutout pop-up diorama aesthetic crafted from textured cream, pine green, honey amber, and sky-blue cardstock, warm directional sunlight casting crisp soft shadows between layers, charming animated storybook depth, zero text',
      macro_miniature:
        'Ultra-detailed macro miniature tilt-shift cinematography shrinking everyday objects into dramatic grand worlds, razor-thin shallow depth of field, warm golden-hour rim light, crisp micro-textures, wonder-filled camera sweeps, zero text',
      painted_storybook:
        'Warm hand-painted gouache and watercolor storybook illustration gently animated, soft cream paper grain, cozy golden morning wash, expressive brushstroke motion, timeless nostalgic picture-book charm, zero text',
      tabletop_diagrams:
        'Warm sunlit wooden kitchen table, vintage clothbound hardcover books, textured cream paper, cozy stoneware mug, hands clearly performing every step with subtle glowing honey-amber vector arrows and diagrams tracing how things work, zero text',
      storybook_tabletop:
        'Warm sunlit wooden kitchen table, vintage clothbound hardcover books, textured cream paper, cozy stoneware mug, hands clearly performing every step with subtle glowing honey-amber vector arrows and diagrams tracing how things work, zero text',
    };
    const styleDirective = STYLE_MAP[visualStyle || 'animated_3d'] || STYLE_MAP.animated_3d;
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: CHANNEL_SYSTEM_CONTEXT,
      input: `Write a production-ready ${isShort ? '45-second YouTube Short (9:16)' : '8-minute YouTube Long-Form (16:9)'} script and visual storyboard for:
Title: ${title || 'Untitled'}
Opening Hook: ${hook || 'Generate a strong opening hook'}
Pillar: ${pillar || 'stories_wonder'}
Visual Style: ${styleDirective}
Extra Creator Notes: ${notes || 'Keep tone warm, crisp, curious, and appealing to adults and kids alike.'}

Return JSON with:
- "scriptBody": Full spoken narration script with timestamps (e.g., [0:00-0:04] Hook...) ready to read into Text-to-Speech.
- "storyboardSummary": Beat-by-beat visual shot list separated by " || ". Start with "GLOBAL VISUAL STYLE: ${styleDirective}. || " then each beat formatted as "BEAT 1 [0:00-0:05] HOOK: ... AI Prompt: <self-contained action prompt in this exact visual style showing the physical step, never skipping to the final result>" so each clip can be generated in sequence (keep every beat 3–15 seconds).
- "suggestedVideoPrompt": One concise cinematic opening-beat prompt (under 60 words) in this exact visual style for generating a hook clip with gemini-omni-1.2-flash.`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            scriptBody: { type: 'string' },
            storyboardSummary: { type: 'string' },
            suggestedVideoPrompt: { type: 'string' },
          },
          required: ['scriptBody', 'storyboardSummary', 'suggestedVideoPrompt'],
        },
      },
      store: false,
    });
    res.json(safeParseJson(interaction.output_text, { scriptBody: '', storyboardSummary: '', suggestedVideoPrompt: '' }));
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

interface DialogueTurn {
  speaker: 'Narrator' | 'Curious';
  line: string;
}

async function generateInteractiveDialogue(params: {
  title?: string;
  scriptBody: string;
  pillar?: string;
  format?: 'short' | 'long_form';
}): Promise<{ turns: DialogueTurn[]; formattedScript: string }> {
  const isShort = params.format !== 'long_form';
  const cleanSource = params.scriptBody.replace(/\[[^\]]*\]/g, '').trim().slice(0, 3200);
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: CHANNEL_SYSTEM_CONTEXT,
    input: `Rewrite the following narration into a natural, lively, back-and-forth two-speaker conversation for "The child in me".
Title: ${params.title || 'Untitled Wonder Video'}
Pillar: ${params.pillar || 'stories_wonder'}
Format: ${isShort ? 'YouTube Short (~40-55 seconds, 6 to 8 snappy turns)' : 'Long-Form segment (8 to 12 engaging turns)'}

Original narration:
${cleanSource}

Guidelines:
- "Narrator" is the warm, knowledgeable storyteller who shares the steps and wonder clearly.
- "Curious" is an upbeat, relatable co-host who voices the exact questions adults and kids naturally think—jumping in briefly with playful curiosity, surprise, or follow-up questions (e.g., "Wait—how does a flat sheet hold a whole mug?", "No glue at all?", "Ooh, just like cardboard!").
- Keep ALL facts and physical how-to steps from the original narration intact.
- Make every line short, natural, spoken aloud—ready for Text-to-Speech. Avoid timestamps or stage directions in brackets. You may occasionally use subtle natural fillers like "|oh|" or "<gasp>" sparingly.`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          turns: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                speaker: { type: 'string', enum: ['Narrator', 'Curious'] },
                line: { type: 'string' },
              },
              required: ['speaker', 'line'],
            },
          },
        },
        required: ['turns'],
      },
    },
    store: false,
  });

  const parsed = safeParseJson<{ turns?: Array<{ speaker?: string; line?: string }> }>(
    interaction.output_text,
    { turns: [] },
  );
  const turns: DialogueTurn[] = (parsed.turns || [])
    .map((t): DialogueTurn => ({
      speaker: t.speaker === 'Curious' ? 'Curious' : 'Narrator',
      line: String(t.line || '').trim(),
    }))
    .filter((t) => t.line.length > 0)
    .slice(0, 14);

  if (turns.length === 0) {
    turns.push({ speaker: 'Narrator', line: cleanSource });
    turns.push({ speaker: 'Curious', line: 'Wait—that actually works with zero glue? I have to try that tonight!' });
  }

  const formattedScript = turns.map((t) => `${t.speaker}: ${t.line}`).join('\n');
  return { turns, formattedScript };
}

app.post('/api/partner/dialogue', async (req, res) => {
  try {
    const { title, scriptBody, pillar, format } = req.body as {
      title?: string;
      scriptBody?: string;
      pillar?: string;
      format?: 'short' | 'long_form';
    };
    if (!scriptBody?.trim()) {
      res.status(400).json({ error: 'Write or generate a script first before converting it to a conversation.' });
      return;
    }
    const result = await generateInteractiveDialogue({ title, scriptBody, pillar, format });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/partner/seo', async (req, res) => {
  try {
    const { title, scriptBody, pillar, format } = req.body as {
      title?: string;
      scriptBody?: string;
      pillar?: string;
      format?: string;
    };
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: CHANNEL_SYSTEM_CONTEXT,
      input: `Optimize YouTube reach, click-through rate, and audience compliance for:
Working Title: ${title || 'Untitled'}
Format: ${format || 'short'}
Pillar: ${pillar || 'stories_wonder'}
Script excerpt: ${(scriptBody || '').slice(0, 2200)}

Provide:
- 3 distinct high-CTR title options (each under 65 chars, curiosity-driven, honest, zero clickbait slop)
- A complete YouTube description (strong first-2-line hook, brief summary, ${format === 'long_form' ? 'sample chapters,' : ''} soft CTA, subtle mention of "The child in me")
- 10 search-friendly tags
- 4 concise hashtags (including #TheChildInMe)
- 1 engaging pinned comment prompt to spark adult & family conversation
- "madeForKids": boolean advisory (false for general all-ages, true only if strictly aimed at young children)
- "audienceNote": clear 1–2 sentence guidance explaining the COPPA/monetization trade-off for this exact script.`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            seoTitleOptions: { type: 'array', items: { type: 'string' } },
            seoDescription: { type: 'string' },
            seoTags: { type: 'array', items: { type: 'string' } },
            seoHashtags: { type: 'array', items: { type: 'string' } },
            pinnedComment: { type: 'string' },
            madeForKids: { type: 'boolean' },
            audienceNote: { type: 'string' },
          },
          required: [
            'seoTitleOptions',
            'seoDescription',
            'seoTags',
            'seoHashtags',
            'pinnedComment',
            'madeForKids',
            'audienceNote',
          ],
        },
      },
      store: false,
    });
    res.json(
      safeParseJson(interaction.output_text, {
        seoTitleOptions: [],
        seoDescription: '',
        seoTags: [],
        seoHashtags: [],
        pinnedComment: '',
        madeForKids: false,
        audienceNote: '',
      }),
    );
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/partner/setup', async (req, res) => {
  try {
    const { anchorPillar, creatorStrengths } = req.body as {
      anchorPillar?: string;
      creatorStrengths?: string;
    };
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: CHANNEL_SYSTEM_CONTEXT,
      input: `Create a launch-ready channel identity package for "The child in me" positioned as an all-ages channel ("Wonder, explained simply") for adults and curious kids alike.
Anchor Pillar: ${anchorPillar || 'stories_wonder'}
Creator strengths / background: ${creatorStrengths || 'First-time creator passionate about timeless stories, curiosity, and approachable tech.'}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            handleIdeas: { type: 'array', items: { type: 'string' } },
            tagline: { type: 'string' },
            lensStatement: { type: 'string' },
            bio: { type: 'string' },
          },
          required: ['handleIdeas', 'tagline', 'lensStatement', 'bio'],
        },
      },
      store: false,
    });
    res.json(safeParseJson(interaction.output_text, { handleIdeas: [], tagline: '', lensStatement: '', bio: '' }));
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/partner/report', async (req, res) => {
  try {
    const { dataSource, latestMetrics, pipelineSummary, anchorPillar, anchorMixTarget } = req.body as {
      dataSource?: 'youtube_api' | 'manual' | 'pipeline_only';
      latestMetrics?: Record<string, unknown>;
      pipelineSummary?: Record<string, unknown>;
      anchorPillar?: string;
      anchorMixTarget?: number;
    };
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: CHANNEL_SYSTEM_CONTEXT,
      input: `Write an honest, grounded weekly partner strategy report for "The child in me".
Data source: ${dataSource || 'pipeline_only'}
Real logged/synced metrics (do NOT invent extra stats): ${JSON.stringify(latestMetrics || {})}
Current production pipeline counts by stage/pillar: ${JSON.stringify(pipelineSummary || {})}
Target Anchor Pillar: ${anchorPillar || 'stories_wonder'} (${anchorMixTarget || 65}% target)
Today's date: ${new Date().toISOString().slice(0, 10)} (remember YPP full ad revenue thresholds double Feb 1, 2027 for new applicants!).`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            periodLabel: { type: 'string' },
            summary: { type: 'string' },
            wins: { type: 'array', items: { type: 'string' } },
            adjustments: { type: 'array', items: { type: 'string' } },
            nextWeekPlan: { type: 'array', items: { type: 'string' } },
            monetizationNote: { type: 'string' },
          },
          required: ['title', 'periodLabel', 'summary', 'wins', 'adjustments', 'nextWeekPlan', 'monetizationNote'],
        },
      },
      store: false,
    });
    res.json(
      safeParseJson(interaction.output_text, {
        title: 'Weekly Channel Review',
        periodLabel: new Date().toISOString().slice(0, 10),
        summary: '',
        wins: [],
        adjustments: [],
        nextWeekPlan: [],
        monetizationNote: '',
      }),
    );
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// ---------- AI Media Studio Routes (Images, Video, TTS, Music) ----------
app.post('/api/studio/image', async (req, res) => {
  try {
    const { prompt, aspectRatio, quality } = req.body as {
      prompt?: string;
      aspectRatio?: '16:9' | '9:16' | '1:1' | '4:3';
      quality?: 'standard' | 'high';
    };
    if (!prompt) {
      res.status(400).json({ error: 'Please provide an artwork prompt.' });
      return;
    }
    const model = quality === 'high' ? 'gemini-nano-banana-3' : 'gemini-3.1-flash-lite-image';
    const responseFormat: Record<string, unknown> = {
      type: 'image',
      aspect_ratio: aspectRatio || '16:9',
    };
    if (model === 'gemini-nano-banana-3') {
      responseFormat['image_size'] = '2K';
    }
    const interaction = await ai.interactions.create({
      model,
      input: `${prompt}. Do not include any written text, words, letters, or watermarks in the image.`,
      response_format: responseFormat as { type: 'image'; aspect_ratio?: '16:9' | '9:16' | '1:1' | '4:3'; image_size?: '1K' | '2K' | '4K' },
      store: false,
    });
    const img = interaction.output_image;
    if (!img?.data) {
      throw new Error('No image was returned. Try adjusting your prompt.');
    }
    const mimeType = img.mime_type || 'image/png';
    const buffer = Buffer.from(img.data, 'base64');
    const saved = saveMediaBuffer(buffer, mimeType);
    res.json({
      ...saved,
      modelUsed: model,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/studio/video', async (req, res) => {
  try {
    const { prompt, aspectRatio, duration, resolution, imageBase64, imageMimeType } = req.body as {
      prompt?: string;
      aspectRatio?: '9:16' | '16:9';
      duration?: string;
      resolution?: '720p' | '1080p';
      imageBase64?: string;
      imageMimeType?: string;
    };
    if (!prompt) {
      res.status(400).json({ error: 'Please describe the video clip you want to generate.' });
      return;
    }

    const input: string | Array<Record<string, unknown>> = imageBase64
      ? [
          {
            type: 'image',
            mime_type: imageMimeType || 'image/jpeg',
            data: imageBase64.replace(/^data:image\/\w+;base64,/, ''),
          },
          { type: 'text', text: prompt },
        ]
      : prompt;

    const parsedDur = Number.parseInt(String(duration || '8s').replace(/[^\d]/g, ''), 10);
    const clampedDur = Number.isFinite(parsedDur)
      ? Math.min(15, Math.max(3, parsedDur))
      : 8;
    const safeDuration = `${clampedDur}s`;

    const interaction = await mediaBetaAi.interactions.create(
      {
        model: 'gemini-omni-1.2-flash',
        input: input as string,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: aspectRatio === '16:9' ? '16:9' : '9:16',
          duration: safeDuration,
          resolution: resolution === '1080p' ? '1080p' : '720p',
        },
      },
      { timeout: 300_000 },
    );

    const videoPart = interaction.output_video;
    let videoBuffer: Buffer;
    if (videoPart?.data) {
      videoBuffer = Buffer.from(videoPart.data, 'base64');
    } else if (videoPart?.uri) {
      const parsedUri = new URL(videoPart.uri);
      if (
        parsedUri.protocol !== 'https:' ||
        parsedUri.hostname !== 'generativelanguage.googleapis.com'
      ) {
        throw new Error(`Unexpected video output host: ${parsedUri.origin}`);
      }
      const upstream = await fetch(parsedUri, {
        headers: { 'x-goog-api-key': process.env['GEMINI_API_KEY'] ?? '' },
      });
      if (!upstream.ok) {
        throw new Error(`Video download failed: HTTP ${upstream.status}`);
      }
      videoBuffer = Buffer.from(await upstream.arrayBuffer());
    } else {
      throw new Error(`No video output returned (status: ${interaction.status ?? 'unknown'}).`);
    }

    const saved = saveMediaBuffer(videoBuffer, videoPart.mime_type || 'video/mp4');
    res.json(saved);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/studio/voiceover', async (req, res) => {
  try {
    const {
      text,
      title,
      pillar,
      format,
      voice,
      style,
      dualSpeaker,
      secondSpeakerText,
      secondVoice,
      dialogueTurns,
    } = req.body as {
      text?: string;
      title?: string;
      pillar?: string;
      format?: 'short' | 'long_form';
      voice?: string;
      style?: string;
      dualSpeaker?: boolean;
      secondSpeakerText?: string;
      secondVoice?: string;
      dialogueTurns?: DialogueTurn[];
    };
    if (!text?.trim() && (!Array.isArray(dialogueTurns) || dialogueTurns.length === 0)) {
      res.status(400).json({ error: 'Narration text is required.' });
      return;
    }

    const primaryVoice = voice || 'Kore';
    const fallbackSecondVoice = primaryVoice === 'Puck' ? 'Zephyr' : 'Puck';
    const resolvedSecondVoice =
      secondVoice && secondVoice !== primaryVoice ? secondVoice : fallbackSecondVoice;
    const narratorStyle =
      style || 'Warm, curious, friendly storyteller speaking to adults and kids alike';
    const curiousStyle =
      'Playful, warm, inquisitive co-host reacting genuinely and asking relatable questions';

    let interaction;
    let usedTurns: DialogueTurn[] | undefined;
    let formattedScript: string | undefined;

    if (dualSpeaker) {
      if (Array.isArray(dialogueTurns) && dialogueTurns.length > 0) {
        usedTurns = dialogueTurns
          .map((t): DialogueTurn => ({
            speaker: t.speaker === 'Curious' ? 'Curious' : 'Narrator',
            line: String(t.line || '').trim(),
          }))
          .filter((t) => t.line.length > 0)
          .slice(0, 14);
        formattedScript = usedTurns.map((t) => `${t.speaker}: ${t.line}`).join('\n');
      } else if (secondSpeakerText?.trim()) {
        usedTurns = [
          { speaker: 'Narrator', line: String(text || '').trim() },
          { speaker: 'Curious', line: secondSpeakerText.trim() },
        ];
        formattedScript = usedTurns.map((t) => `${t.speaker}: ${t.line}`).join('\n');
      } else {
        const auto = await generateInteractiveDialogue({
          title,
          scriptBody: String(text || ''),
          pillar,
          format,
        });
        usedTurns = auto.turns;
        formattedScript = auto.formattedScript;
      }

      interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-tts',
        input: usedTurns.map((turn) => ({
          type: 'text',
          text: `${turn.speaker}: ${turn.line}`,
          annotations: [
            {
              type: 'speech_metadata',
              speaker: turn.speaker,
              style: turn.speaker === 'Curious' ? curiousStyle : narratorStyle,
            },
          ],
        })),
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: {
            speakers: [
              { speaker: 'Narrator', voice: primaryVoice },
              { speaker: 'Curious', voice: resolvedSecondVoice },
            ],
          },
        },
        store: false,
      });
    } else {
      interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: String(text || '').trim(),
            annotations: [{ type: 'speech_metadata', style: narratorStyle }],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language: 'en-US', voice: primaryVoice }],
        },
        store: false,
      });
    }

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('No voiceover audio was returned.');
    }
    const wavBuffer = Buffer.from(audio.data, 'base64');
    const saved = saveMediaBuffer(wavBuffer, audio.mime_type || 'audio/wav');
    res.json({
      ...saved,
      dialogueTurns: usedTurns,
      formattedScript,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/partner/music-suggest', async (req, res) => {
  try {
    const { title, pillar, format, visualStyle, scriptBody, dualSpeaker } = req.body as {
      title?: string;
      pillar?: string;
      format?: 'short' | 'long_form';
      visualStyle?: string;
      scriptBody?: string;
      dualSpeaker?: boolean;
    };
    const snippet = (scriptBody || '').replace(/\[[^\]]*\]/g, '').trim().slice(0, 1400);
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: CHANNEL_SYSTEM_CONTEXT,
      input: `You are the creative music director for the YouTube channel "The child in me".
Suggest the best background music mood and 2 fresh, specific, royalty-free-style instrumental soundtrack ideas tailored to this episode.

Title: ${title || 'Untitled Wonder Video'}
Content Pillar: ${pillar || 'stories_wonder'}
Format: ${format === 'long_form' ? 'Long-form (~3-6 min, looped smoothly)' : 'YouTube Short (~40-60s, looped smoothly)'}
Visual Style: ${visualStyle || 'animated_3d'}
Voiceover Mode: ${dualSpeaker ? 'Two-speaker playful conversation' : 'Single warm narrator'}
Script excerpt:
${snippet || '(Draft has no script yet — base suggestions on title, pillar, and visual style.)'}

Available preset IDs (pick the single best match for recommendedPresetId):
sunlit_storybook, paper_workshop, tinkering_spark, curious_kitchen, golden_lofi, minime_adventure, pocket_synth_joy, night_sky_wonder

Return strict JSON matching the schema. Keep every prompt strictly instrumental, friendly, uncluttered under voiceover, and loopable.`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            recommendedPresetId: {
              type: 'string',
              enum: [
                'sunlit_storybook',
                'paper_workshop',
                'tinkering_spark',
                'curious_kitchen',
                'golden_lofi',
                'minime_adventure',
                'pocket_synth_joy',
                'night_sky_wonder',
              ],
            },
            directorNote: { type: 'string' },
            suggestions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  vibe: { type: 'string' },
                  bpm: { type: 'string' },
                  whyItWorks: { type: 'string' },
                  ytSearch: { type: 'string' },
                  prompt: { type: 'string' },
                },
                required: ['label', 'vibe', 'bpm', 'whyItWorks', 'ytSearch', 'prompt'],
              },
            },
          },
          required: ['recommendedPresetId', 'directorNote', 'suggestions'],
        },
      },
      store: false,
    });

    const parsed = safeParseJson<{
      recommendedPresetId?: string;
      directorNote?: string;
      suggestions?: Array<{
        label?: string;
        vibe?: string;
        bpm?: string;
        whyItWorks?: string;
        ytSearch?: string;
        prompt?: string;
      }>;
    }>(interaction.output_text, {});

    const cleanSuggestions = (parsed.suggestions || [])
      .map((s) => ({
        label: String(s.label || '').trim(),
        vibe: String(s.vibe || '').trim(),
        bpm: String(s.bpm || '').trim(),
        whyItWorks: String(s.whyItWorks || '').trim(),
        ytSearch: String(s.ytSearch || '').trim(),
        prompt: String(s.prompt || '').trim(),
      }))
      .filter((s) => s.label && s.prompt)
      .slice(0, 3);

    res.json({
      recommendedPresetId: parsed.recommendedPresetId || 'sunlit_storybook',
      directorNote: String(parsed.directorNote || '').trim(),
      suggestions: cleanSuggestions,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/studio/music', async (req, res) => {
  try {
    const { prompt } = req.body as { prompt?: string };
    if (!prompt?.trim()) {
      res.status(400).json({ error: 'Please describe the mood for your background music loop.' });
      return;
    }
    const cleanPrompt = prompt.trim().slice(0, 600);
    const interaction = await mediaBetaAi.interactions.create({
      model: 'lyria-3-clip-preview',
      input: `Instrumental background music loop for a friendly YouTube video, no vocals, seamless loopable ending, uncluttered midrange space under narration: ${cleanPrompt}`,
      store: false,
    });
    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('No music track was returned.');
    }
    const buffer = Buffer.from(audio.data, 'base64');
    const saved = saveMediaBuffer(buffer, audio.mime_type || 'audio/mpeg');
    res.json(saved);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/studio/assemble', async (req, res) => {
  try {
    const {
      videoAssetId,
      clipAssetIds,
      voiceAssetId,
      musicAssetId,
      musicVolume,
      format,
      pillar,
      includeEggIntro,
      includeEggOutro,
    } = req.body as {
      videoAssetId?: string;
      clipAssetIds?: string[];
      voiceAssetId?: string;
      musicAssetId?: string;
      musicVolume?: number;
      format?: 'short' | 'long_form';
      pillar?: string;
      includeEggIntro?: boolean;
      includeEggOutro?: boolean;
    };
    const hasClips = Array.isArray(clipAssetIds) && clipAssetIds.length > 0;
    if (!videoAssetId && !hasClips) {
      res.status(400).json({ error: 'Generate at least one video clip before assembling your final video.' });
      return;
    }
    const result = await assembleFinalVideo({
      videoAssetId,
      clipAssetIds,
      voiceAssetId,
      musicAssetId,
      musicVolume,
      format,
      pillar,
      includeEggIntro,
      includeEggOutro,
    });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not assemble the final video.';
    res.status(400).json({ error: message });
  }
});

app.post('/api/studio/stitch-chapters', async (req, res) => {
  try {
    const { chapterAssetIds, format } = req.body as {
      chapterAssetIds?: string[];
      format?: 'short' | 'long_form';
    };
    if (!Array.isArray(chapterAssetIds) || chapterAssetIds.length < 2) {
      res.status(400).json({ error: 'Select at least 2 chapter videos to stitch together.' });
      return;
    }
    const result = await stitchChapters({
      chapterAssetIds,
      format,
    });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not stitch chapter videos.';
    res.status(400).json({ error: message });
  }
});

// Transcribe long spoken story narrations with Gemini 3.5 Transcribe (v1beta)
app.post(
  '/api/studio/transcribe',
  express.raw({
    type: [
      'audio/webm',
      'audio/ogg',
      'audio/mp4',
      'audio/x-m4a',
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/x-wav',
      'video/webm',
    ],
    limit: '50mb',
  }),
  async (req, res) => {
    try {
      const rawType = String(req.headers['content-type'] || 'audio/webm')
        .split(';')[0]
        .trim()
        .toLowerCase();
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'No audio recording received. Please try again.' });
        return;
      }
      const mimeType =
        rawType === 'video/webm'
          ? 'audio/webm'
          : rawType === 'audio/x-m4a'
            ? 'audio/mp4'
            : rawType === 'audio/x-wav'
              ? 'audio/wav'
              : rawType === 'audio/mp3'
                ? 'audio/mpeg'
                : rawType;

      const base64Audio = req.body.toString('base64');
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: base64Audio,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: 'Transcribe this spoken story or idea accurately with clean punctuation and paragraph breaks. Return only the transcribed words.',
          },
        ],
        store: false,
      });

      const transcript = (interaction.output_text || '').trim();
      if (!transcript) {
        res.status(422).json({
          error: 'Could not hear clear speech in the recording. Try speaking a bit closer to the mic.',
        });
        return;
      }
      res.json({ transcript });
    } catch (err) {
      res.status(500).json({ error: formatGeminiError(err) });
    }
  },
);

const MAX_STREAM_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB per clip/chapter

app.post('/api/media/upload', async (req, res) => {
  const contentType = String(req.headers['content-type'] || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (!isAllowedMediaMime(contentType)) {
    res.status(400).json({
      error:
        'Unsupported file format. Try MP4, MOV, WebM, WAV, MP3, M4A, PNG, JPG, or WebP.',
    });
    return;
  }
  try {
    const saved = await streamRequestToMedia(req, contentType, MAX_STREAM_UPLOAD_BYTES);
    res.json(saved);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upload failed.';
    res.status(400).json({ error: message });
  }
});

// Serve & download generated media assets safely
app.get('/api/media/:id', (req, res) => {
  const info = readMediaFile(req.params['id']);
  if (!info) {
    res.status(404).json({ error: 'Media asset not found.' });
    return;
  }
  res.setHeader('Content-Type', info.mimeType);
  res.setHeader('Content-Length', String(info.sizeBytes));
  res.setHeader('Cache-Control', 'public, max-age=3600');
  if (req.query['download'] === '1') {
    res.setHeader('Content-Disposition', `attachment; filename="${req.params['id']}.${info.ext}"`);
  }
  fs.createReadStream(info.filePath).pipe(res);
});

app.delete('/api/media/:id', (req, res) => {
  deleteMediaFile(req.params['id']);
  res.json({ ok: true });
});

// Mount Vite middleware in dev or serve built assets in production
async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`The child in me — Studio server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
