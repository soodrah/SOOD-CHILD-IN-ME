import {
  BarChart3,
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  HeartHandshake,
  Loader2,
  Plus,
  RefreshCw,
  Repeat,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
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
  const [adTierRule, setAdTierRule] = useState<'feb2027' | 'current'>('feb2027');

  const latestSnapshot = snapshots[0] ?? null;
  const subs = ytChannel ? ytChannel.subscribers : latestSnapshot?.subscribers ?? 0;
  const totalViews = ytChannel
    ? ytChannel.totalViews
    : latestSnapshot?.totalViews ?? 0;
  const watchHours = latestSnapshot?.publicWatchHours365 ?? ytAnalytics?.totals.watchHours ?? 0;
  const shortsViews = latestSnapshot?.shortsViews90 ?? 0;
  const uploads90 = latestSnapshot?.publicUploads90 ?? ytChannel?.videoCount ?? 0;

  const hasAnyStats = Boolean(ytChannel || latestSnapshot);

  // Days remaining before YouTube's Feb 1, 2027 YPP doubling
  const feb2027Cutoff = new Date('2027-02-01T00:00:00Z');
  const daysUntilFeb2027 = Math.max(
    0,
    Math.ceil((feb2027Cutoff.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
  );
  const activeFullTarget =
    adTierRule === 'feb2027' ? YPP_THRESHOLDS.fullFeb2027 : YPP_THRESHOLDS.fullCurrent;

  const pct = (value: number, target: number) =>
    Math.min(100, Math.round((Math.max(0, value) / Math.max(1, target)) * 100));
  const remaining = (value: number, target: number) =>
    Math.max(0, Math.round(target - Math.max(0, value)));

  const renderProgressBar = (label: string, current: number, target: number, unit = '') => {
    const p = pct(current, target);
    const left = remaining(current, target);
    const done = current >= target;
    return (
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="font-medium text-[#1F2421] flex items-center gap-1.5">
            {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#2E6F40] shrink-0" />}
            {label}
          </span>
          <span className="font-mono tabular-nums text-[#1F2421]">
            {current.toLocaleString()}
            <span className="text-[#5C635D]">
              {' '}
              / {target.toLocaleString()}
              {unit ? ` ${unit}` : ''}
            </span>
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-[#F3EFE7] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              done ? 'bg-[#2E6F40]' : 'bg-[#1F4E46]'
            }`}
            style={{ width: `${Math.max(current > 0 ? 2 : 0, p)}%` }}
          />
        </div>
        <p className="text-[11px] text-[#5C635D]">
          {done
            ? 'Goal reached!'
            : `${left.toLocaleString()}${unit ? ` ${unit}` : ''} more to go (${p}%)`}
        </p>
      </div>
    );
  };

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

      {/* Plain-English Monetization Roadmap & Live YPP Trackers */}
      <section className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1F2421]">
              How your channel makes money (YouTube Partner Program)
            </h2>
            <p className="text-sm text-[#5C635D] mt-1 max-w-2xl">
              YouTube unlocks income in <strong>2 stages</strong>. For each stage, hit the{' '}
              <strong>Subscribers</strong> goal plus <strong>either</strong> Long-form Watch
              Hours <strong>or</strong> Shorts Views—you never need both!
            </p>
          </div>
          {daysUntilFeb2027 > 0 && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#F8EFE3] border border-[#E6CEAC] text-xs text-[#7D4908] shrink-0 max-w-xs">
              <p className="font-semibold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                {daysUntilFeb2027} days before Feb 1, 2027 rule change
              </p>
              <p className="text-[11px] mt-0.5 leading-relaxed">
                New ad-revenue apps double on Feb 1 (4k→8k hrs, 10M→20M Shorts). Channels
                already accepted stay safe forever.
              </p>
            </div>
          )}
        </div>

        {/* 2 Visual Stage Cards with Live Progress Bars */}
        <div className="grid lg:grid-cols-2 gap-5">
          {/* STAGE 1 */}
          <article className="bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-5 flex flex-col">
            <div className="flex items-start justify-between gap-3 border-b border-[#E7E2D8] pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1F4E46]">
                  Stage 1 · First income
                </p>
                <h3 className="font-display text-xl font-semibold text-[#1F2421] mt-0.5">
                  Early Access (Fan Funding)
                </h3>
                <p className="text-xs text-[#5C635D] mt-1">
                  Unlocks <strong>Channel Memberships</strong>, <strong>Super Thanks</strong>{' '}
                  tips, <strong>Super Chats</strong>, and <strong>Shopping</strong> tags.
                  (No ad money yet—that’s Stage 2.)
                </p>
              </div>
              <HeartHandshake className="w-6 h-6 text-[#1F4E46] shrink-0 mt-1" />
            </div>

            <div className="space-y-4 flex-1">
              {renderProgressBar(
                'Subscribers',
                subs,
                YPP_THRESHOLDS.earlyAccess.subscribers,
              )}
              {renderProgressBar(
                'Public uploads (last 90 days)',
                uploads90,
                YPP_THRESHOLDS.earlyAccess.uploads90,
                'videos',
              )}

              <div className="pt-3 border-t border-dashed border-[#E7E2D8] space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5C635D]">
                  Plus reach EITHER one below:
                </p>
                {renderProgressBar(
                  'Option A: Long-form watch hours (last 12 mo)',
                  watchHours,
                  YPP_THRESHOLDS.earlyAccess.watchHours365,
                  'hrs',
                )}
                <p className="text-[11px] font-semibold text-center text-[#8A918B]">— OR —</p>
                {renderProgressBar(
                  'Option B: Shorts views (last 90 days)',
                  shortsViews,
                  YPP_THRESHOLDS.earlyAccess.shortsViews90,
                  'views',
                )}
              </div>
            </div>

            <p className="text-[11px] text-[#5C635D] bg-[#FAF8F4] border border-[#E7E2D8] rounded-lg px-3 py-2">
              <strong>Heads-up:</strong> Shorts watch time does <em>not</em> count toward
              Option A’s watch hours—only regular <strong>Long 16:9 videos</strong> count.
            </p>
          </article>

          {/* STAGE 2 */}
          <article className="bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-5 flex flex-col">
            <div className="flex items-start justify-between gap-3 border-b border-[#E7E2D8] pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#B4690E]">
                  Stage 2 · Real ad revenue
                </p>
                <h3 className="font-display text-xl font-semibold text-[#1F2421] mt-0.5">
                  Full Ad Revenue Partner
                </h3>
                <p className="text-xs text-[#5C635D] mt-1">
                  Unlocks <strong>ad money on every Long 16:9 video</strong>,{' '}
                  <strong>Shorts ad share</strong>, and{' '}
                  <strong>YouTube Premium payouts</strong>—plus everything in Stage 1.
                </p>
              </div>
              <DollarSign className="w-6 h-6 text-[#B4690E] shrink-0 mt-1" />
            </div>

            {/* Rule switcher */}
            <div className="inline-flex p-1 bg-[#F3EFE7] rounded-lg gap-1 self-start">
              <button
                type="button"
                onClick={() => setAdTierRule('feb2027')}
                className={`px-3 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                  adTierRule === 'feb2027'
                    ? 'bg-white text-[#1F2421] shadow-sm'
                    : 'text-[#5C635D] hover:text-[#1F2421]'
                }`}
              >
                Starting Feb 1, 2027
              </button>
              <button
                type="button"
                onClick={() => setAdTierRule('current')}
                className={`px-3 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                  adTierRule === 'current'
                    ? 'bg-white text-[#1F2421] shadow-sm'
                    : 'text-[#5C635D] hover:text-[#1F2421]'
                }`}
              >
                Before Feb 1, 2027
              </button>
            </div>

            <div className="space-y-4 flex-1">
              {renderProgressBar(
                'Subscribers (never changes)',
                subs,
                activeFullTarget.subscribers,
              )}

              <div className="pt-3 border-t border-dashed border-[#E7E2D8] space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5C635D]">
                  Plus reach EITHER one below:
                </p>
                {renderProgressBar(
                  'Option A: Long-form watch hours (last 12 mo)',
                  watchHours,
                  activeFullTarget.watchHours365,
                  'hrs',
                )}
                <p className="text-[11px] font-semibold text-center text-[#8A918B]">— OR —</p>
                {renderProgressBar(
                  'Option B: Shorts views (last 90 days)',
                  shortsViews,
                  activeFullTarget.shortsViews90,
                  'views',
                )}
              </div>
            </div>

            <p className="text-[11px] text-[#5C635D] bg-[#FAF8F4] border border-[#E7E2D8] rounded-lg px-3 py-2">
              {adTierRule === 'feb2027'
                ? 'Recommended goal for a brand-new channel: plan around the 8,000-hour target so you’re never surprised on Feb 1.'
                : 'If you somehow hit 1,000 subs + 4,000 hrs (or 10M Shorts views) before Jan 31, 2027, you lock in Full Ad Revenue for life!'}
            </p>
          </article>
        </div>

        {/* Plain-English Math: Why Long 16:9 + Shorts Together Wins */}
        <div className="bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-[#1F2421]">
              Which path actually gets you paid faster? (Real math)
            </h3>
            <span className="text-[11px] text-[#5C635D]">
              Example benchmarks for all-ages curiosity channels
            </span>
          </div>
          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-[#EAF1EF]/60 border border-[#C6DBD5] space-y-1.5">
              <p className="font-semibold text-[#1F4E46]">
                Best for Watch Hours & Real Money → Weekly Long 16:9
              </p>
              <p className="text-[#1F2421] leading-relaxed">
                If an <strong>8-minute episode</strong> holds viewers for 4 minutes on average,{' '}
                <strong>8,000 hours ≈ 120,000 total views</strong> across your library (for example,
                50 videos averaging ~2,400 views each). Long-form ads also pay far more—typically{' '}
                <strong>$2 to $8+ per 1,000 views</strong> for US/all-ages science &amp; wonder.
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] space-y-1.5">
              <p className="font-semibold text-[#1F2421]">
                Best for Subscribers & Discovery → Daily Shorts
              </p>
              <p className="text-[#5C635D] leading-relaxed">
                Hitting <strong>20M Shorts views in 90 days</strong> takes ~222,000 views{' '}
                <em>every single day</em>, and Shorts ads typically pay only{' '}
                <strong>$0.01 to $0.07 per 1,000 views</strong>. Instead, use Shorts as your{' '}
                <strong>free spotlight</strong> to pull curious viewers over to your Long 16:9
                episodes!
              </p>
            </div>
          </div>
        </div>

        {/* 4-Rule Algorithm Playbook */}
        <div className="bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#1F2421]">
              The 4 rules YouTube’s algorithm rewards most
            </h3>
            <p className="text-xs text-[#5C635D] mt-0.5">
              Every successful channel hits these four signals—build every episode around them.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] space-y-1.5">
              <Target className="w-4 h-4 text-[#1F4E46]" />
              <p className="font-semibold text-[#1F2421]">1. First 3 seconds (Hook)</p>
              <p className="text-[#5C635D] leading-relaxed">
                Show the payoff visual immediately (the mug on folded paper!)—no slow logo
                intros. Stop the scroll first, explain second.
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] space-y-1.5">
              <Eye className="w-4 h-4 text-[#B4690E]" />
              <p className="font-semibold text-[#1F2421]">2. Title + Thumbnail click</p>
              <p className="text-[#5C635D] leading-relaxed">
                Aim for <strong>5–8%+ click rate</strong> on Long 16:9. One visual surprise +
                3–4 huge words readable on a phone screen.
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] space-y-1.5">
              <TrendingUp className="w-4 h-4 text-[#355C7D]" />
              <p className="font-semibold text-[#1F2421]">3. Keep them watching</p>
              <p className="text-[#5C635D] leading-relaxed">
                Change visuals every 4–7 seconds, drop mini curiosity twists, and keep silent
                Mini-Me + Pip reacting to the narration.
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] space-y-1.5">
              <Repeat className="w-4 h-4 text-[#2E6F40]" />
              <p className="font-semibold text-[#1F2421]">4. Binge-worthy series</p>
              <p className="text-[#5C635D] leading-relaxed">
                Keep Mini-Me, Pip, and the blue-egg motif recognizable every episode so viewers
                watch 2+ videos in a row—YouTube’s #1 growth trigger.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7E2D8] text-xs text-[#5C635D] flex flex-wrap gap-x-6 gap-y-2">
            <span>
              <strong className="text-[#1F2421]">Extra income from Day 1:</strong> Affiliate
              links for craft/science kits &amp; books in descriptions.
            </span>
            <span>
              <strong className="text-[#1F2421]">“Not made for kids” edge:</strong> Keeps
              comments, Super Thanks, memberships &amp; full-rate ads turned ON.
            </span>
            <span>
              <strong className="text-[#1F2421]">Later upside:</strong> Family/STEM sponsors
              often pay more than YouTube ads alone.
            </span>
          </div>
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
