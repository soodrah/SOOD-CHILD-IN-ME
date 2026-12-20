import { BarChart3, Loader2, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { saveAnalyticsSnapshot, savePartnerReport } from '../lib/channelDb';
import {
  YPP_THRESHOLDS,
  type AnalyticsSnapshot,
  type ChannelProfile,
  type ContentItem,
  type PartnerReport,
  type YouTubeAnalyticsResponse,
  type YouTubeChannelInfo,
} from '../types/channel';

interface AnalyticsViewProps {
  uid: string;
  profile: ChannelProfile | null;
  contentItems: ContentItem[];
  snapshots: AnalyticsSnapshot[];
  reports: PartnerReport[];
  youtubeConnected: boolean;
  ytChannel: YouTubeChannelInfo | null;
  ytAnalytics: YouTubeAnalyticsResponse | null;
  loadingAnalytics: boolean;
  onRefreshYouTube: () => void;
  onRequireYouTubeConnect: () => void;
  onReportSaved: () => void;
  onNotify: (msg: string) => void;
}

export function AnalyticsView({
  uid,
  profile,
  contentItems,
  snapshots,
  reports,
  youtubeConnected,
  ytChannel,
  ytAnalytics,
  loadingAnalytics,
  onRefreshYouTube,
  onRequireYouTubeConnect,
  onReportSaved,
  onNotify,
}: AnalyticsViewProps) {
  const [showLogForm, setShowLogForm] = useState(false);
  const [logSubs, setLogSubs] = useState('0');
  const [logHours, setLogHours] = useState('0');
  const [logShortsViews, setLogShortsViews] = useState('0');
  const [logTotalViews, setLogTotalViews] = useState('0');
  const [logUploads, setLogUploads] = useState('0');
  const [logNote, setLogNote] = useState('');
  const [savingLog, setSavingLog] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);

  const latestSnapshot = snapshots[0] ?? null;
  const subs = ytChannel ? ytChannel.subscribers : latestSnapshot?.subscribers ?? 0;
  const totalViews = ytChannel
    ? ytChannel.totalViews
    : latestSnapshot?.totalViews ?? 0;
  const watchHours = latestSnapshot?.publicWatchHours365 ?? ytAnalytics?.totals.watchHours ?? 0;
  const shortsViews = latestSnapshot?.shortsViews90 ?? 0;
  const uploads90 = latestSnapshot?.publicUploads90 ?? ytChannel?.videoCount ?? 0;

  const hasAnyStats = Boolean(ytChannel || latestSnapshot);

  const handleSaveSnapshot = async () => {
    setSavingLog(true);
    try {
      await saveAnalyticsSnapshot(uid, {
        date: new Date().toISOString().slice(0, 10),
        source: 'manual',
        subscribers: Number(logSubs) || 0,
        publicWatchHours365: Number(logHours) || 0,
        shortsViews90: Number(logShortsViews) || 0,
        totalViews: Number(logTotalViews) || 0,
        publicUploads90: Number(logUploads) || 0,
        note: logNote,
      });
      setShowLogForm(false);
      setLogNote('');
      onNotify('Manual milestone snapshot logged.');
    } catch {
      onNotify('Could not save snapshot.');
    } finally {
      setSavingLog(false);
    }
  };

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    try {
      const dataSource: PartnerReport['dataSource'] = ytChannel
        ? 'youtube_api'
        : latestSnapshot
          ? 'manual'
          : 'pipeline_only';
      const byPillar: Record<string, number> = {};
      const byStage: Record<string, number> = {};
      for (const item of contentItems) {
        byPillar[item.pillar] = (byPillar[item.pillar] || 0) + 1;
        byStage[item.stage] = (byStage[item.stage] || 0) + 1;
      }

      const resp = await fetch('/api/partner/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataSource,
          latestMetrics: hasAnyStats
            ? {
                subscribers: subs,
                totalViews,
                publicWatchHours365: watchHours,
                shortsViews90: shortsViews,
                publicUploads90: uploads90,
                recent28DayViews: ytAnalytics?.totals.views,
                recent28DayWatchHours: ytAnalytics?.totals.watchHours,
              }
            : {},
          pipelineSummary: { total: contentItems.length, byPillar, byStage },
          anchorPillar: profile?.anchorPillar || 'stories_wonder',
          anchorMixTarget: profile?.anchorMixTarget ?? 65,
        }),
      });
      const data = (await resp.json()) as {
        title?: string;
        periodLabel?: string;
        summary?: string;
        wins?: string[];
        adjustments?: string[];
        nextWeekPlan?: string[];
        monetizationNote?: string;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Could not generate report.');
      await savePartnerReport(uid, {
        title: data.title || 'Weekly Channel Review',
        periodLabel: data.periodLabel || new Date().toISOString().slice(0, 10),
        dataSource,
        summary: data.summary || '',
        wins: data.wins || [],
        adjustments: data.adjustments || [],
        nextWeekPlan: data.nextWeekPlan || [],
        monetizationNote: data.monetizationNote || '',
      });
      onReportSaved();
      onNotify('Weekly partner strategy report saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Report generation failed.');
    } finally {
      setGeneratingReport(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E2D8] pb-5">
        <div>
          <p className="text-xs font-medium text-[#5C635D] mb-1.5">
            Analytics & Reports ·{' '}
            {ytChannel
              ? 'Live YouTube Analytics sync'
              : latestSnapshot
                ? `Manual milestone log · ${latestSnapshot.date}`
                : 'Awaiting real channel data'}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1F2421]">
            Growth & monetization tracker
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {youtubeConnected ? (
            <button
              type="button"
              onClick={onRefreshYouTube}
              disabled={loadingAnalytics}
              className="px-4 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAnalytics ? 'animate-spin' : ''}`} />
              Sync live stats
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequireYouTubeConnect}
              className="px-4 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] whitespace-nowrap"
            >
              Connect YouTube
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowLogForm((v) => !v)}
            className="px-4 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Log snapshot
          </button>
          <button
            type="button"
            onClick={() => void handleGenerateReport()}
            disabled={generatingReport}
            className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
          >
            {generatingReport ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {generatingReport ? 'Writing report...' : 'Generate weekly report'}
          </button>
        </div>
      </div>

      {showLogForm && (
        <section className="bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#1F2421]">
            Log real milestone snapshot (manual entry)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <label className="block">
              <span className="text-[11px] text-[#5C635D] block mb-1">Subscribers</span>
              <input
                type="number"
                min={0}
                value={logSubs}
                onChange={(e) => setLogSubs(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[#5C635D] block mb-1">Watch hrs (365d)</span>
              <input
                type="number"
                min={0}
                step="0.5"
                value={logHours}
                onChange={(e) => setLogHours(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[#5C635D] block mb-1">Shorts views (90d)</span>
              <input
                type="number"
                min={0}
                value={logShortsViews}
                onChange={(e) => setLogShortsViews(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[#5C635D] block mb-1">Total views</span>
              <input
                type="number"
                min={0}
                value={logTotalViews}
                onChange={(e) => setLogTotalViews(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[#5C635D] block mb-1">Uploads (90d)</span>
              <input
                type="number"
                min={0}
                value={logUploads}
                onChange={(e) => setLogUploads(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-mono tabular-nums"
              />
            </label>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="Optional note (e.g., Week 1 launch stats from YouTube Studio)"
              className="flex-1 px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs"
            />
            <button
              type="button"
              onClick={() => void handleSaveSnapshot()}
              disabled={savingLog}
              className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium whitespace-nowrap"
            >
              {savingLog ? 'Saving...' : 'Save snapshot'}
            </button>
          </div>
        </section>
      )}

      {/* Honest KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E7E2D8] rounded-xl p-5">
          <p className="text-xs text-[#5C635D] mb-1">Subscribers</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2421] tabular-nums">
            {hasAnyStats ? subs.toLocaleString() : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#E7E2D8] rounded-xl p-5">
          <p className="text-xs text-[#5C635D] mb-1">Public watch hours</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2421] tabular-nums">
            {hasAnyStats ? watchHours.toLocaleString() : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#E7E2D8] rounded-xl p-5">
          <p className="text-xs text-[#5C635D] mb-1">Shorts views (90d)</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2421] tabular-nums">
            {hasAnyStats ? shortsViews.toLocaleString() : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#E7E2D8] rounded-xl p-5">
          <p className="text-xs text-[#5C635D] mb-1">Total channel views</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2421] tabular-nums">
            {hasAnyStats ? totalViews.toLocaleString() : '—'}
          </p>
        </div>
      </div>

      {/* Real chart or honest empty state */}
      <section className="bg-white border border-[#E7E2D8] rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="font-display text-xl font-semibold text-[#1F2421]">
            28-day views trend
          </h2>
          {ytAnalytics && (
            <span className="font-mono text-xs text-[#5C635D] tabular-nums">
              {ytAnalytics.startDate} → {ytAnalytics.endDate}
            </span>
          )}
        </div>

        {ytAnalytics && ytAnalytics.days.length > 0 ? (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ytAnalytics.days}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E2D8" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#5C635D' }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis tick={{ fontSize: 11, fill: '#5C635D' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="views"
                  stroke="#1F4E46"
                  fill="#1F4E46"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="py-12 text-center border border-dashed border-[#E7E2D8] rounded-lg bg-[#FAF8F4]">
            <BarChart3 className="w-6 h-6 text-[#5C635D] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#1F2421] mb-1">
              No live YouTube Analytics data synced yet
            </p>
            <p className="text-xs text-[#5C635D] max-w-md mx-auto">
              We never display fake metrics. Connect your YouTube account to pull real
              daily views and watch time, or log a manual milestone snapshot above.
            </p>
          </div>
        )}
      </section>

      {/* YPP Threshold Reference Table */}
      <section className="bg-white border border-[#E7E2D8] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7E2D8]">
          <h2 className="font-display text-lg font-semibold text-[#1F2421]">
            YouTube Partner Program milestones
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#FAF8F4] border-b border-[#E7E2D8] text-left text-xs font-medium text-[#5C635D]">
                <th className="px-6 py-3">Tier</th>
                <th className="px-4 py-3 text-right">Subscribers</th>
                <th className="px-4 py-3 text-right">Long-form hours (365d)</th>
                <th className="px-4 py-3 text-right">OR Shorts views (90d)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E2D8] font-mono text-xs tabular-nums">
              <tr>
                <td className="px-6 py-3 font-sans font-medium text-[#1F2421]">
                  {YPP_THRESHOLDS.earlyAccess.label}
                </td>
                <td className="px-4 py-3 text-right">500</td>
                <td className="px-4 py-3 text-right">3,000 hrs</td>
                <td className="px-4 py-3 text-right">3,000,000</td>
              </tr>
              <tr>
                <td className="px-6 py-3 font-sans font-medium text-[#1F2421]">
                  {YPP_THRESHOLDS.fullCurrent.label}
                </td>
                <td className="px-4 py-3 text-right">1,000</td>
                <td className="px-4 py-3 text-right">4,000 hrs</td>
                <td className="px-4 py-3 text-right">10,000,000</td>
              </tr>
              <tr className="bg-[#F8EFE3]/40">
                <td className="px-6 py-3 font-sans font-medium text-[#B4690E]">
                  {YPP_THRESHOLDS.fullFeb2027.label}
                </td>
                <td className="px-4 py-3 text-right">1,000</td>
                <td className="px-4 py-3 text-right">8,000 hrs</td>
                <td className="px-4 py-3 text-right">20,000,000</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Saved AI Partner Reports */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#1F2421]">
          Partner strategy reports ({reports.length})
        </h2>
        {reports.length === 0 ? (
          <div className="bg-white border border-[#E7E2D8] rounded-xl p-8 text-center text-xs text-[#5C635D]">
            Click <strong>Generate weekly report</strong> above to review your real
            pipeline balance, monetization pacing, and next week's recommended videos.
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((rep) => (
              <article
                key={rep.id}
                className="bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-[#1F2421]">
                    {rep.title}
                  </h3>
                  <span className="font-mono text-xs text-[#5C635D]">
                    {rep.periodLabel} · {rep.dataSource.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-sm text-[#1F2421] leading-relaxed">{rep.summary}</p>
                <div className="grid sm:grid-cols-3 gap-4 pt-3 border-t border-[#E7E2D8] text-xs">
                  <div>
                    <p className="font-semibold text-[#2E6F40] mb-1.5">Wins</p>
                    <ul className="space-y-1 text-[#5C635D] list-disc pl-4">
                      {(rep.wins || []).map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-[#B4690E] mb-1.5">Adjustments</p>
                    <ul className="space-y-1 text-[#5C635D] list-disc pl-4">
                      {(rep.adjustments || []).map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-[#1F4E46] mb-1.5">Next week</p>
                    <ul className="space-y-1 text-[#5C635D] list-disc pl-4">
                      {(rep.nextWeekPlan || []).map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                {rep.monetizationNote && (
                  <p className="text-xs text-[#5C635D] pt-3 border-t border-[#E7E2D8]">
                    <span className="font-semibold text-[#1F2421]">Monetization focus: </span>
                    {rep.monetizationNote}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
