import { Calendar, Plus } from 'lucide-react';
import { useState } from 'react';
import { updateContentItem } from '../lib/channelDb';
import {
  PILLAR_MAP,
  PILLARS,
  STAGE_LABELS,
  type ContentFormat,
  type ContentItem,
  type PillarId,
} from '../types/channel';

interface CalendarViewProps {
  uid: string;
  contentItems: ContentItem[];
  onOpenContent: (id: string) => void;
  onQuickCreate: () => void;
  onNotify: (msg: string) => void;
}

export function CalendarView({
  uid,
  contentItems,
  onOpenContent,
  onQuickCreate,
  onNotify,
}: CalendarViewProps) {
  const [formatFilter, setFormatFilter] = useState<'all' | ContentFormat>('all');
  const [pillarFilter, setPillarFilter] = useState<'all' | PillarId>('all');

  const filtered = contentItems
    .filter((i) => (formatFilter === 'all' ? true : i.format === formatFilter))
    .filter((i) => (pillarFilter === 'all' ? true : i.pillar === pillarFilter))
    .sort((a, b) => (a.scheduledAt || '9999').localeCompare(b.scheduledAt || '9999'));

  const handleScheduleChange = async (id: string, value: string) => {
    try {
      await updateContentItem(uid, id, {
        scheduledAt: value ? new Date(`${value}T15:00:00Z`).toISOString() : '',
        stage: value ? 'scheduled' : 'ready',
      });
      onNotify(value ? `Scheduled for ${value}.` : 'Removed from schedule.');
    } catch {
      onNotify('Could not update schedule date.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E2D8] pb-5">
        <div>
          <p className="text-xs font-medium text-[#5C635D] mb-1.5">
            Publish Calendar · Shorts-First + Weekly Long-Form
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1F2421]">
            Schedule & cadence
          </h1>
        </div>
        <button
          type="button"
          onClick={onQuickCreate}
          className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add slot
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex p-1 bg-[#F3EFE7] rounded-lg gap-1">
          {(
            [
              ['all', 'All formats'],
              ['short', 'Shorts (9:16)'],
              ['long_form', 'Long-form (16:9)'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFormatFilter(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                formatFilter === id
                  ? 'bg-white text-[#1F2421] shadow-sm'
                  : 'text-[#5C635D] hover:text-[#1F2421]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          value={pillarFilter}
          onChange={(e) => setPillarFilter(e.target.value as 'all' | PillarId)}
          className="px-3 py-2 rounded-lg border border-[#E7E2D8] bg-white text-xs text-[#1F2421]"
        >
          <option value="all">All pillars</option>
          {PILLARS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.shortLabel}
            </option>
          ))}
        </select>
      </div>

      {/* Table view */}
      <section className="bg-white border border-[#E7E2D8] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Calendar className="w-6 h-6 text-[#5C635D] mx-auto mb-3" />
            <p className="text-sm font-medium text-[#1F2421] mb-1">
              No videos match this filter yet
            </p>
            <p className="text-xs text-[#5C635D]">
              Add a draft or generate ideas to start filling your weekly cadence.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E7E2D8] bg-[#FAF8F4] text-left text-xs font-medium text-[#5C635D]">
                  <th className="px-6 py-3">Video</th>
                  <th className="px-4 py-3">Pillar & format</th>
                  <th className="px-4 py-3">Audience</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Target date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E2D8]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF8F4] transition-colors">
                    <td className="px-6 py-3.5">
                      <button
                        type="button"
                        onClick={() => onOpenContent(item.id)}
                        className="text-left font-medium text-[#1F2421] hover:text-[#1F4E46] hover:underline truncate max-w-[300px] block"
                      >
                        {item.title}
                      </button>
                      {item.seriesLabel && (
                        <span className="text-[11px] text-[#5C635D]">
                          {item.seriesLabel}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#5C635D] whitespace-nowrap">
                      {PILLAR_MAP[item.pillar].shortLabel} ·{' '}
                      {item.format === 'short' ? 'Short' : 'Long-form'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#5C635D] whitespace-nowrap">
                      {item.madeForKids ? 'Made for Kids' : 'All-ages'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#1F2421] whitespace-nowrap">
                      {STAGE_LABELS[item.stage]}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <input
                        type="date"
                        value={item.scheduledAt ? item.scheduledAt.slice(0, 10) : ''}
                        onChange={(e) => void handleScheduleChange(item.id, e.target.value)}
                        className="px-2.5 py-1 rounded border border-[#E7E2D8] bg-white text-xs font-mono tabular-nums"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
