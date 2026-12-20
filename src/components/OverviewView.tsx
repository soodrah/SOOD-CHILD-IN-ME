import { ArrowRight, Calendar, Film, Lightbulb, Sparkles } from 'lucide-react';
import {
  PILLAR_MAP,
  PILLARS,
  STAGE_LABELS,
  YPP_THRESHOLDS,
  type AnalyticsSnapshot,
  type AppView,
  type ChannelProfile,
  type ChecklistItem,
  type ContentItem,
  type YouTubeChannelInfo,
} from '../types/channel';

interface OverviewViewProps {
  profile: ChannelProfile | null;
  checklist: ChecklistItem[];
  contentItems: ContentItem[];
  snapshots: AnalyticsSnapshot[];
  ytChannel: YouTubeChannelInfo | null;
  onNavigate: (view: AppView) => void;
  onOpenContent: (id: string) => void;
  onQuickCreate: () => void;
}

export function OverviewView({
  profile,
  checklist,
  contentItems,
  snapshots,
  ytChannel,
  onNavigate,
  onOpenContent,
  onQuickCreate,
}: OverviewViewProps) {
  const anchorPillar = profile?.anchorPillar || 'stories_wonder';
  const anchorTarget = profile?.anchorMixTarget ?? 65;
  const completedSteps = checklist.filter((c) => c.completed).length;

  const activeItems = contentItems.filter((i) => i.stage !== 'published');
  const scheduledItems = contentItems
    .filter((i) => i.stage === 'scheduled' || Boolean(i.scheduledAt))
    .sort((a, b) => (a.scheduledAt || '9999').localeCompare(b.scheduledAt || '9999'))
    .slice(0, 5);

  const totalCount = contentItems.length;
  const anchorCount = contentItems.filter((i) => i.pillar === anchorPillar).length;
  const anchorShare = totalCount > 0 ? Math.round((anchorCount / totalCount) * 100) : 0;

  // Use live YouTube channel stats if connected; otherwise latest manual snapshot; otherwise honest zeros
  const latestSnapshot = snapshots[0] ?? null;
  const subs = ytChannel ? ytChannel.subscribers : latestSnapshot?.subscribers ?? 0;
  const watchHours = latestSnapshot?.publicWatchHours365 ?? 0;
  const shortsViews = latestSnapshot?.shortsViews90 ?? 0;
  const dataSourceLabel = ytChannel
    ? 'Live YouTube sync'
    : latestSnapshot
      ? `Manual log · ${latestSnapshot.date}`
      : 'Not synced yet';

  const earlySubsPct = Math.min(100, Math.round((subs / YPP_THRESHOLDS.earlyAccess.subscribers) * 100));
  const fullHoursPct = Math.min(100, Math.round((watchHours / YPP_THRESHOLDS.fullCurrent.watchHours365) * 100));
  const full2027HoursPct = Math.min(100, Math.round((watchHours / YPP_THRESHOLDS.fullFeb2027.watchHours365) * 100));

  const febCutoff = new Date('2027-02-01T00:00:00Z');
  const daysToFeb2027 = Math.max(
    0,
    Math.ceil((febCutoff.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E2D8] pb-6">
        <div>
          <p className="text-xs font-medium text-[#5C635D] mb-2">
            Channel Headquarters · {profile?.defaultAudience === 'made_for_kids' ? 'Kids-directed' : 'All-ages general audience'} · {dataSourceLabel}
          </p>
          <h1
            className="font-display text-3xl font-semibold text-[#1F2421] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {profile?.channelName || 'The child in me'}
          </h1>
          <p className="text-sm text-[#5C635D] mt-1.5 max-w-[65ch]">
            {profile?.lensStatement ||
              'Wonder, explained simply — for grown-ups who never stopped asking why, and curious kids beside them.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('ideas')}
            className="px-4 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-sm font-medium hover:bg-[#E7E2D8] transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <Lightbulb className="w-4 h-4" />
            Brainstorm ideas
          </button>
          <button
            type="button"
            onClick={onQuickCreate}
            className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <Film className="w-4 h-4" />
            New video draft
          </button>
        </div>
      </div>

      {/* Key metrics row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E7E2D8] rounded-xl p-5">
          <p className="text-xs text-[#5C635D] mb-2">Launch checklist</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2421] tabular-nums">
            {completedSteps}/{checklist.length || 8}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#1F4E46] hover:underline whitespace-nowrap"
          >
            Open setup <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="bg-white border border-[#E7E2D8] rounded-xl p-5">
          <p className="text-xs text-[#5C635D] mb-2">Active drafts</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2421] tabular-nums">
            {activeItems.length}
          </p>
          <p className="text-xs text-[#5C635D] mt-2 tabular-nums">
            Target: {profile?.shortsPerWeek ?? 5} Shorts · {profile?.longFormPerWeek ?? 1} long / wk
          </p>
        </div>

        <div className="bg-white border border-[#E7E2D8] rounded-xl p-5">
          <p className="text-xs text-[#5C635D] mb-2">Anchor pillar share</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2421] tabular-nums">
            {totalCount > 0 ? `${anchorShare}%` : '—'}
          </p>
          <p className="text-xs text-[#5C635D] mt-2 truncate">
            Goal {anchorTarget}% · {PILLAR_MAP[anchorPillar].shortLabel}
          </p>
        </div>

        <div className="bg-white border border-[#E7E2D8] rounded-xl p-5">
          <p className="text-xs text-[#5C635D] mb-2">Subscribers</p>
          <p className="font-mono text-2xl font-semibold text-[#1F2421] tabular-nums">
            {ytChannel || latestSnapshot ? subs.toLocaleString() : '—'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate(ytChannel ? 'analytics' : 'youtube')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#1F4E46] hover:underline whitespace-nowrap"
          >
            {ytChannel ? 'View analytics' : 'Connect YouTube'} <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Main 2-column split: Anti-dilution mix + YPP Monetization Roadmap */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-[#E7E2D8] rounded-xl p-6 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1F2421]">
                Anti-dilution pillar balance
              </h2>
              <p className="text-xs text-[#5C635D] mt-1">
                Keep {anchorTarget}% of your first 30 uploads in your Anchor Pillar so
                YouTube quickly learns who clicks and watches.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('setup')}
              className="text-xs font-medium text-[#1F4E46] hover:underline whitespace-nowrap shrink-0"
            >
              Adjust mix
            </button>
          </div>

          <div className="space-y-4 flex-1">
            {PILLARS.map((pillar) => {
              const count = contentItems.filter((i) => i.pillar === pillar.id).length;
              const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
              const isAnchor = pillar.id === anchorPillar;
              return (
                <div key={pillar.id}>
                  <div className="flex items-baseline justify-between gap-3 mb-1.5">
                    <div className="text-sm font-medium text-[#1F2421]">
                      {pillar.shortLabel}
                      {isAnchor && (
                        <span className="ml-2 text-xs font-normal text-[#1F4E46]">
                          · Anchor pillar
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-xs text-[#5C635D] tabular-nums shrink-0">
                      {count} video{count === 1 ? '' : 's'} · {pct}%
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#F3EFE7] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(totalCount > 0 && count > 0 ? 4 : 0, pct)}%`,
                        backgroundColor: pillar.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {totalCount === 0 && (
            <div className="mt-6 pt-5 border-t border-[#E7E2D8] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#5C635D]">
                No video pieces drafted yet. Start with 3–5 Anchor Pillar Shorts.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('ideas')}
                className="text-xs font-medium text-[#1F4E46] hover:underline whitespace-nowrap"
              >
                Generate launch ideas
              </button>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E7E2D8] rounded-xl p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1F2421]">
                Monetization roadmap
              </h2>
              <p className="text-xs text-[#5C635D] mt-1">
                Real YouTube Partner Program requirements
              </p>
            </div>
            <span className="font-mono text-xs text-[#B4690E] tabular-nums shrink-0">
              {daysToFeb2027}d to Feb 1
            </span>
          </div>

          <div className="space-y-4 flex-1">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#1F2421] font-medium">
                  Early Access · 500 subscribers
                </span>
                <span className="font-mono text-[#5C635D] tabular-nums">
                  {subs.toLocaleString()} / 500
                </span>
              </div>
              <div className="h-2 bg-[#F3EFE7] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1F4E46] rounded-full"
                  style={{ width: `${earlySubsPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#1F2421] font-medium">
                  Full Ads · Watch hours (thru Jan 31, 2027)
                </span>
                <span className="font-mono text-[#5C635D] tabular-nums">
                  {watchHours.toLocaleString()} / 4,000h
                </span>
              </div>
              <div className="h-2 bg-[#F3EFE7] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#355C7D] rounded-full"
                  style={{ width: `${fullHoursPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#1F2421] font-medium">
                  Full Ads · Starting Feb 1, 2027 (doubled)
                </span>
                <span className="font-mono text-[#5C635D] tabular-nums">
                  {watchHours.toLocaleString()} / 8,000h
                </span>
              </div>
              <div className="h-2 bg-[#F3EFE7] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#B4690E] rounded-full"
                  style={{ width: `${full2027HoursPct}%` }}
                />
              </div>
            </div>

            <p className="text-xs text-[#5C635D] leading-relaxed pt-2 border-t border-[#E7E2D8]">
              Shorts views in 90 days ({shortsViews.toLocaleString()}) count on a
              separate track from long-form watch hours (3M for Early Access, 10M through
              Jan 31, 2027, 20M starting Feb 1, 2027).
            </p>
          </div>
        </section>
      </div>

      {/* Upcoming schedule & recent pipeline */}
      <section className="bg-white border border-[#E7E2D8] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7E2D8] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#5C635D]" />
            <h2 className="font-display text-lg font-semibold text-[#1F2421]">
              Upcoming & active pipeline
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="text-xs font-medium text-[#1F4E46] hover:underline whitespace-nowrap"
          >
            Open calendar
          </button>
        </div>

        {contentItems.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Sparkles className="w-6 h-6 text-[#B4690E] mx-auto mb-3" />
            <p className="text-sm font-medium text-[#1F2421] mb-1">
              Your channel pipeline is ready for its first ideas
            </p>
            <p className="text-xs text-[#5C635D] max-w-md mx-auto mb-5">
              Brainstorm all-ages Shorts and your first weekly long-form episode with
              your co-producer partner.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('ideas')}
              className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] transition-colors whitespace-nowrap"
            >
              Generate first 6 ideas
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E7E2D8] bg-[#FAF8F4] text-left text-xs font-medium text-[#5C635D]">
                  <th className="px-6 py-3">Title</th>
                  <th className="px-4 py-3">Pillar & format</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Scheduled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E2D8]">
                {(scheduledItems.length > 0 ? scheduledItems : contentItems.slice(0, 6)).map(
                  (item) => (
                    <tr
                      key={item.id}
                      onClick={() => onOpenContent(item.id)}
                      className="hover:bg-[#FAF8F4] cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-3.5 font-medium text-[#1F2421]">
                        <div className="truncate max-w-[340px]">{item.title}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#5C635D] whitespace-nowrap">
                        {PILLAR_MAP[item.pillar].shortLabel} ·{' '}
                        {item.format === 'short' ? 'Short 9:16' : 'Long-form 16:9'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#1F2421] whitespace-nowrap">
                        {STAGE_LABELS[item.stage]}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-mono text-[#5C635D] text-right tabular-nums whitespace-nowrap">
                        {item.scheduledAt
                          ? item.scheduledAt.slice(0, 10)
                          : 'Unscheduled'}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
