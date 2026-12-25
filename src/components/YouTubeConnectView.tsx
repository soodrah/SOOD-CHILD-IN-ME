import { Check, Copy, ExternalLink, Link2, LogOut, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { isTrustedOAuthOrigin } from '../lib/oauthOrigin';
import type { YouTubeChannelInfo, YouTubeVideoInfo } from '../types/channel';

interface YouTubeConnectViewProps {
  oauthConfigured: boolean;
  connected: boolean;
  redirectUri: string;
  ytChannel: YouTubeChannelInfo | null;
  ytVideos: YouTubeVideoInfo[];
  refreshing?: boolean;
  lastSyncedAt?: string | null;
  onConnected: () => void;
  onDisconnected: () => void;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

export function YouTubeConnectView({
  oauthConfigured,
  connected,
  redirectUri,
  ytChannel,
  ytVideos,
  refreshing = false,
  lastSyncedAt = null,
  onConnected,
  onDisconnected,
  onRefresh,
  onNotify,
}: YouTubeConnectViewProps) {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        onConnected();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(event.data.error || 'Could not complete YouTube sign-in.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onConnected]);

  const handleConnect = async () => {
    setError(null);
    setConnecting(true);
    try {
      const resp = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'Could not start YouTube connection.');
      }
      const popup = window.open(data.url, 'yt_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setConnecting(false);
        setError('Please allow pop-ups in your browser to connect YouTube.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        try {
          const st = await fetch('/api/auth/status', { credentials: 'include' });
          if (st.ok) {
            const json = (await st.json()) as { connected?: boolean };
            if (json.connected) onConnected();
          }
        } catch {
          // ignore
        }
      }, 500);
    } catch (err) {
      setConnecting(false);
      setError(err instanceof Error ? err.message : 'Connection failed.');
    }
  };

  const handleDisconnect = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      onDisconnected();
      onNotify('YouTube channel disconnected.');
    } catch {
      onNotify('Could not disconnect cleanly.');
    }
  };

  const displayCallback = redirectUri || `${window.location.origin}/auth/callback`;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E2D8] pb-5">
        <div>
          <p className="text-xs font-medium text-[#5C635D] mb-1.5">
            Direct YouTube Sync · Data API v3 & Analytics API
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1F2421]">
            YouTube channel connection
          </h1>
        </div>
        {connected && (
          <div className="flex flex-wrap items-center gap-2">
            {lastSyncedAt && (
              <span className="text-[11px] text-[#5C635D] font-mono tabular-nums mr-1">
                Synced {lastSyncedAt}
              </span>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="px-3.5 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={() => void handleDisconnect()}
              className="px-3.5 py-2 rounded-lg border border-[#E7E2D8] bg-white text-[#B42318] text-xs font-medium hover:bg-[#FAF8F4] flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Disconnect
            </button>
          </div>
        )}
      </div>

      {!connected ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Link2 className="w-5 h-5 text-[#1F4E46]" />
              <h2 className="font-display text-xl font-semibold text-[#1F2421]">
                Connect your YouTube account
              </h2>
            </div>
            <p className="text-sm text-[#5C635D] leading-relaxed">
              Grant permission once so this studio can upload scheduled videos as private
              releases, apply thumbnails and banners, and pull real channel analytics.
              Every upload or banner change always asks for your confirmation first.
            </p>
            <button
              type="button"
              onClick={() => void handleConnect()}
              disabled={connecting || !oauthConfigured}
              className="px-5 py-2.5 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] transition-colors disabled:opacity-50"
            >
              {connecting ? 'Opening Google consent...' : 'Connect YouTube Channel'}
            </button>
            {!oauthConfigured && (
              <p className="text-xs text-[#B4690E]">
                Add <strong>YOUTUBE_CLIENT_ID</strong> and{' '}
                <strong>YOUTUBE_CLIENT_SECRET</strong> in Settings &gt; Secrets to enable
                direct sync. All creative, scripting, artwork, and export features work
                without it.
              </p>
            )}
            {error && (
              <p className="text-xs text-[#B42318]" role="alert">
                {error}
              </p>
            )}
          </section>

          <section className="lg:col-span-6 bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1F2421]">
              One-time Google Cloud setup
            </h2>
            <ol className="space-y-2.5 text-xs text-[#5C635D] list-decimal pl-4 leading-relaxed">
              <li>
                Open{' '}
                <a
                  href="https://console.cloud.google.com/apis/library"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#355C7D] underline inline-flex items-center gap-0.5"
                >
                  Google Cloud Console <ExternalLink className="w-3 h-3" />
                </a>{' '}
                and enable <strong>YouTube Data API v3</strong> and{' '}
                <strong>YouTube Analytics API</strong>.
              </li>
              <li>
                Create an OAuth 2.0 Web Application credential and add this exact callback
                URI:
              </li>
            </ol>
            <div className="flex items-center gap-2 bg-[#FAF8F4] border border-[#E7E2D8] rounded-lg px-3 py-2">
              <code className="text-[11px] font-mono text-[#1F2421] truncate flex-1">
                {displayCallback}
              </code>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(displayCallback);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                }}
                className="text-[#1F4E46] p-1 shrink-0"
                aria-label="Copy callback URL"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="text-xs text-[#5C635D] leading-relaxed">
              3. Paste the Client ID and Client Secret into AI Studio{' '}
              <strong>Settings &gt; Secrets</strong> as{' '}
              <code className="font-mono text-[11px]">YOUTUBE_CLIENT_ID</code> and{' '}
              <code className="font-mono text-[11px]">YOUTUBE_CLIENT_SECRET</code>.
            </p>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          {ytChannel && (
            <section className="bg-white border border-[#E7E2D8] rounded-xl p-6 flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                {ytChannel.thumbnailUrl && (
                  <img
                    src={ytChannel.thumbnailUrl}
                    alt={ytChannel.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-full object-cover border border-[#E7E2D8]"
                  />
                )}
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#1F2421]">
                    {ytChannel.title}
                  </h2>
                  <p className="text-xs text-[#5C635D] font-mono">
                    {ytChannel.customUrl || ytChannel.id}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-8 font-mono tabular-nums text-right">
                <div>
                  <div className="text-lg font-semibold text-[#1F2421]">
                    {ytChannel.subscribers.toLocaleString()}
                  </div>
                  <div className="font-sans text-[11px] text-[#5C635D]">Subscribers</div>
                </div>
                <div>
                  <div className="text-lg font-semibold text-[#1F2421]">
                    {ytChannel.totalViews.toLocaleString()}
                  </div>
                  <div className="font-sans text-[11px] text-[#5C635D]">Total views</div>
                </div>
                <div>
                  <div className="text-lg font-semibold text-[#1F2421]">
                    {ytChannel.videoCount.toLocaleString()}
                  </div>
                  <div className="font-sans text-[11px] text-[#5C635D]">Videos</div>
                </div>
              </div>
              <p className="w-full text-[11px] text-[#5C635D] pt-3 border-t border-[#E7E2D8]">
                Note: YouTube updates individual video views quickly, but its channel-wide{' '}
                <strong>Total views</strong> counter can lag by several hours (and skips
                unlisted/private videos).
              </p>
            </section>
          )}

          <section className="bg-white border border-[#E7E2D8] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7E2D8]">
              <h3 className="font-display text-lg font-semibold text-[#1F2421]">
                Recent YouTube uploads ({ytVideos.length})
              </h3>
            </div>
            {ytVideos.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-[#5C635D]">
                No videos found on this channel yet. Upload your first Short from the
                Production Studio.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#FAF8F4] border-b border-[#E7E2D8] text-left text-xs font-medium text-[#5C635D]">
                      <th className="px-6 py-3">Title</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Views</th>
                      <th className="px-4 py-3 text-right">Likes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E2D8]">
                    {ytVideos.map((v) => (
                      <tr key={v.id}>
                        <td className="px-6 py-3 font-medium text-[#1F2421]">
                          <a
                            href={`https://www.youtube.com/watch?v=${v.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:underline"
                          >
                            {v.title}
                          </a>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#5C635D]">
                          {v.publishAt ? `Scheduled ${v.publishAt.slice(0, 10)}` : v.privacyStatus}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                          {v.views.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                          {v.likes.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
