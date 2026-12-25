import {
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { createContentItem, savePartnerMessage } from '../lib/channelDb';
import { getStarterLaunchDrafts } from '../lib/starterKit';
import { VoiceInputButton } from './VoiceInputButton';
import {
  LENS_FIT_LABELS,
  PILLAR_MAP,
  PILLARS,
  type ChannelProfile,
  type ContentFormat,
  type ContentItem,
  type LensFit,
  type PartnerMessage,
  type PillarId,
} from '../types/channel';

interface GeneratedIdea {
  title: string;
  hook: string;
  pillar: PillarId;
  seriesLabel: string;
  format: ContentFormat;
  lensFit: LensFit;
  lensNote: string;
  madeForKids: boolean;
  audienceNote: string;
}

interface IdeasPartnerViewProps {
  uid: string;
  profile: ChannelProfile | null;
  messages: PartnerMessage[];
  contentItems: ContentItem[];
  onPromoteToStudio: (contentId: string) => void;
  onNotify: (msg: string) => void;
}

export function IdeasPartnerView({
  uid,
  profile,
  messages,
  contentItems,
  onPromoteToStudio,
  onNotify,
}: IdeasPartnerViewProps) {
  const [topicPrompt, setTopicPrompt] = useState('');
  const [useSearch, setUseSearch] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [loadingStarter, setLoadingStarter] = useState(false);
  const [ideas, setIdeas] = useState<GeneratedIdea[]>([]);
  const [sources, setSources] = useState<Array<{ url: string; title?: string }>>([]);
  const [pillarFilter, setPillarFilter] = useState<'all' | PillarId>('all');

  // Pitch your own idea (Brand Lens & Dilution check)
  const [rawIdea, setRawIdea] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [evaluated, setEvaluated] = useState<GeneratedIdea | null>(null);
  const [uploadingMemo, setUploadingMemo] = useState(false);

  // Co-producer chat
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const appendText = (prev: string, added: string) =>
    prev.trim() ? `${prev.trim()}\n\n${added.trim()}` : added.trim();

  const handleUploadVoiceMemo = async (file: File | undefined) => {
    if (!file) return;
    setUploadingMemo(true);
    try {
      const mimeType = (file.type || 'audio/mp4').split(';')[0].trim();
      const resp = await fetch('/api/studio/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': mimeType },
        body: file,
      });
      const data = (await resp.json().catch(() => ({}))) as {
        transcript?: string;
        error?: string;
      };
      if (!resp.ok || !data.transcript) {
        throw new Error(data.error || 'Could not transcribe audio memo.');
      }
      setRawIdea((prev) => appendText(prev, data.transcript!));
      onNotify('Voice memo transcribed into your story box!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Audio transcription failed.');
    } finally {
      setUploadingMemo(false);
    }
  };

  const handleGenerateIdeas = async () => {
    setGenerating(true);
    try {
      const resp = await fetch('/api/partner/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicPrompt: topicPrompt.trim(),
          anchorPillar: profile?.anchorPillar || 'stories_wonder',
          useSearchGrounding: useSearch,
          existingTitles: contentItems.map((i) => i.title),
        }),
      });
      const data = (await resp.json()) as {
        ideas?: GeneratedIdea[];
        sources?: Array<{ url: string; title?: string }>;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Could not generate ideas.');
      setIdeas(data.ideas ?? []);
      setSources(data.sources ?? []);
      if (!data.ideas?.length) {
        onNotify('Try refining your topic prompt for more specific ideas.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Idea generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleLoadStarterDrafts = async () => {
    setLoadingStarter(true);
    try {
      const anchor = profile?.anchorPillar || 'stories_wonder';
      const starterDrafts = getStarterLaunchDrafts(anchor);
      const existingSet = new Set(contentItems.map((i) => i.title.trim().toLowerCase()));
      let addedCount = 0;
      for (const draft of starterDrafts) {
        if (existingSet.has(draft.title.trim().toLowerCase())) continue;
        await createContentItem(uid, {
          ...draft,
          stage: 'idea',
          source: 'partner',
        });
        addedCount += 1;
      }
      setIdeas(starterDrafts);
      setPillarFilter('all');
      if (addedCount > 0) {
        onNotify(`Added ${addedCount} balanced starter drafts to Production Studio.`);
      } else {
        onNotify('All 6 starter launch drafts are already in your Production Studio.');
      }
    } catch {
      onNotify('Could not add starter drafts. Please try again.');
    } finally {
      setLoadingStarter(false);
    }
  };

  const handleEvaluateIdea = async () => {
    if (!rawIdea.trim()) return;
    setEvaluating(true);
    try {
      const resp = await fetch('/api/partner/evaluate-idea', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawIdea: rawIdea.trim(),
          anchorPillar: profile?.anchorPillar || 'stories_wonder',
        }),
      });
      const data = (await resp.json()) as {
        evaluation?: GeneratedIdea;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Could not evaluate idea.');
      if (data.evaluation?.title) setEvaluated(data.evaluation);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setEvaluating(false);
    }
  };

  const handlePromote = async (idea: GeneratedIdea, source: 'partner' | 'user') => {
    try {
      const id = await createContentItem(uid, {
        title: idea.title,
        hook: idea.hook,
        pillar: idea.pillar,
        seriesLabel: idea.seriesLabel,
        format: idea.format,
        stage: 'idea',
        lensFit: idea.lensFit,
        lensNote: idea.lensNote,
        madeForKids: Boolean(idea.madeForKids),
        audienceNote: idea.audienceNote,
        source,
      });
      onNotify(`Added "${idea.title}" to Production Studio.`);
      onPromoteToStudio(id);
    } catch {
      onNotify('Could not save draft. Please try again.');
    }
  };

  const handleSendChat = async () => {
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;
    setChatInput('');
    setChatLoading(true);
    try {
      await savePartnerMessage(uid, 'user', trimmed);
      const resp = await fetch('/api/partner/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          profile,
        }),
      });
      const data = (await resp.json()) as { reply?: string; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Partner reply failed.');
      await savePartnerMessage(uid, 'assistant', data.reply || 'Let us brainstorm that together.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Message failed.');
    } finally {
      setChatLoading(false);
    }
  };

  const existingTitleSet = new Set(contentItems.map((i) => i.title.trim().toLowerCase()));

  const filteredIdeas =
    pillarFilter === 'all' ? ideas : ideas.filter((i) => i.pillar === pillarFilter);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E7E2D8] pb-6">
        <p className="text-xs font-medium text-[#5C635D] mb-2">
          Ideas & Co-Producer Partner · Anchor: {PILLAR_MAP[profile?.anchorPillar || 'stories_wonder'].shortLabel}
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#1F2421]">
          Bring an idea or brainstorm together
        </h1>
        <p className="text-sm text-[#5C635D] mt-1.5 max-w-[65ch]">
          Every idea is checked against the unifying <strong>Wonder, explained simply</strong>{' '}
          lens so both adults and kids click—and flagged before upload if it reads as
          strictly child-directed.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Idea Generator + Pitch Evaluator */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-semibold text-[#1F2421]">
                Generate batch ideas
              </h2>
              <button
                type="button"
                onClick={() => setUseSearch((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  useSearch
                    ? 'border-[#1F4E46] bg-[#EAF1EF] text-[#1F4E46]'
                    : 'border-[#E7E2D8] bg-[#FAF8F4] text-[#5C635D]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {useSearch ? 'Web trends on' : 'Web trends off'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
              <div className="flex-1 flex items-center gap-2">
                <input
                  type="text"
                  value={topicPrompt}
                  onChange={(e) => setTopicPrompt(e.target.value)}
                  placeholder="Type or tap the mic (e.g., how phones remember Wi-Fi, timeless kindness fables)"
                  className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm focus:outline-none focus:border-[#1F4E46]"
                />
                <VoiceInputButton
                  onTranscript={(text) =>
                    setTopicPrompt((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text))
                  }
                  onNotify={onNotify}
                  ariaLabel="Dictate topic angle with microphone"
                  disabled={generating}
                />
              </div>
              <button
                type="button"
                onClick={handleGenerateIdeas}
                disabled={generating}
                className="px-5 py-2.5 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {generating ? 'Researching...' : 'Generate 6 ideas'}
              </button>
            </div>

            {ideas.length === 0 && (
              <div className="pt-2 border-t border-[#E7E2D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#5C635D]">
                  Want a quick head start? Load 6 balanced drafts (4 Anchor + 2 supporting series).
                </p>
                <button
                  type="button"
                  onClick={() => void handleLoadStarterDrafts()}
                  disabled={loadingStarter}
                  className="px-3.5 py-1.5 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {loadingStarter ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  {loadingStarter ? 'Adding drafts...' : 'Add 6 starter drafts'}
                </button>
              </div>
            )}

            {ideas.length > 0 && (
              <>
                <div className="flex flex-wrap gap-1 p-1 bg-[#F3EFE7] rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => setPillarFilter('all')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      pillarFilter === 'all'
                        ? 'bg-white text-[#1F2421] shadow-sm'
                        : 'text-[#5C635D] hover:text-[#1F2421]'
                    }`}
                  >
                    All ({ideas.length})
                  </button>
                  {PILLARS.map((p) => {
                    const count = ideas.filter((i) => i.pillar === p.id).length;
                    if (count === 0) return null;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPillarFilter(p.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          pillarFilter === p.id
                            ? 'bg-white text-[#1F2421] shadow-sm'
                            : 'text-[#5C635D] hover:text-[#1F2421]'
                        }`}
                      >
                        {p.shortLabel} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="divide-y divide-[#E7E2D8] border-t border-[#E7E2D8]">
                  {filteredIdeas.map((idea, idx) => (
                    <article key={`${idea.title}-${idx}`} className="py-4 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-[#5C635D] mb-1">
                            {PILLAR_MAP[idea.pillar]?.shortLabel || idea.pillar} ·{' '}
                            {idea.format === 'short' ? 'Short 9:16' : 'Long-form 16:9'} ·{' '}
                            {idea.seriesLabel}
                          </p>
                          <h3 className="text-base font-semibold text-[#1F2421]">
                            {idea.title}
                          </h3>
                        </div>
                        {(() => {
                          const alreadyAdded = existingTitleSet.has(
                            idea.title.trim().toLowerCase(),
                          );
                          return (
                            <button
                              type="button"
                              onClick={() => void handlePromote(idea, 'partner')}
                              disabled={alreadyAdded}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                                alreadyAdded
                                  ? 'bg-[#EAF1EF] text-[#1F4E46] cursor-default'
                                  : 'bg-[#F3EFE7] text-[#1F2421] hover:bg-[#1F4E46] hover:text-white'
                              }`}
                            >
                              {!alreadyAdded && <Plus className="w-3.5 h-3.5" />}
                              {alreadyAdded ? 'In studio' : 'Create draft'}
                            </button>
                          );
                        })()}
                      </div>
                      <p className="text-xs text-[#1F2421] leading-relaxed">
                        <span className="font-medium">Opening hook:</span> “{idea.hook}”
                      </p>
                      <p className="text-xs text-[#5C635D] leading-relaxed">
                        <span
                          className={
                            idea.lensFit === 'strong'
                              ? 'text-[#2E6F40] font-medium'
                              : 'text-[#B4690E] font-medium'
                          }
                        >
                          {LENS_FIT_LABELS[idea.lensFit] || idea.lensFit}
                        </span>
                        {' · '}
                        {idea.lensNote} ({idea.madeForKids ? 'Made for Kids' : 'General all-ages'})
                      </p>
                    </article>
                  ))}
                </div>
              </>
            )}

            {sources.length > 0 && (
              <div className="pt-3 border-t border-[#E7E2D8]">
                <p className="text-[11px] font-medium text-[#5C635D] mb-2">
                  Research sources
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {sources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[#355C7D] hover:underline"
                    >
                      <span className="truncate max-w-[220px]">
                        {src.title || src.url}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Pitch your own idea */}
          <section className="bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1F2421]">
                Pitch your own idea (Brand Lens check)
              </h2>
              <p className="text-xs text-[#5C635D] mt-1">
                Drop in any rough concept. Your partner checks whether it dilutes your
                audience, reframes it for adults and kids alike, and advises on COPPA.
              </p>
            </div>
            <div className="space-y-3">
              <textarea
                rows={4}
                value={rawIdea}
                onChange={(e) => setRawIdea(e.target.value)}
                placeholder="Type or click Narrate story to tell your full idea out loud—even long multi-minute stories work cleanly and stay here for editing..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm leading-relaxed focus:outline-none focus:border-[#1F4E46] resize-y"
              />
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <VoiceInputButton
                    label="Narrate story"
                    ariaLabel="Narrate your long story idea with microphone"
                    onTranscript={(text) => setRawIdea((prev) => appendText(prev, text))}
                    onNotify={onNotify}
                    disabled={evaluating || uploadingMemo}
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-xs font-medium text-[#5C635D] hover:text-[#1F2421] hover:border-[#1F4E46] cursor-pointer whitespace-nowrap">
                    {uploadingMemo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingMemo ? 'Transcribing...' : 'Upload voice memo'}</span>
                    <input
                      type="file"
                      accept="audio/*,.m4a,.mp3,.wav,.webm,.ogg"
                      className="hidden"
                      disabled={uploadingMemo}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        void handleUploadVoiceMemo(f);
                      }}
                    />
                  </label>
                  {rawIdea.trim() && (
                    <span className="text-[11px] text-[#5C635D] font-mono tabular-nums">
                      {rawIdea.trim().split(/\s+/).length} words
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {rawIdea.trim() && (
                    <button
                      type="button"
                      onClick={() => setRawIdea('')}
                      className="px-3 py-2 rounded-lg text-xs text-[#5C635D] hover:text-[#1F2421]"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleEvaluateIdea}
                    disabled={evaluating || !rawIdea.trim()}
                    className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    {evaluating ? 'Checking...' : 'Check fit'}
                  </button>
                </div>
              </div>
            </div>

            {evaluated && (
              <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#5C635D]">
                      {PILLAR_MAP[evaluated.pillar]?.shortLabel} · {evaluated.seriesLabel} ·{' '}
                      <span
                        className={
                          evaluated.lensFit === 'strong'
                            ? 'text-[#2E6F40] font-medium'
                            : 'text-[#B4690E] font-medium'
                        }
                      >
                        {LENS_FIT_LABELS[evaluated.lensFit]}
                      </span>
                    </p>
                    <h3 className="text-sm font-semibold text-[#1F2421] mt-0.5">
                      {evaluated.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handlePromote(evaluated, 'user')}
                    className="px-3 py-1.5 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] whitespace-nowrap"
                  >
                    Move to studio
                  </button>
                </div>
                <p className="text-xs text-[#1F2421]">
                  <span className="font-medium">Reframed hook:</span> “{evaluated.hook}”
                </p>
                <p className="text-xs text-[#5C635D] leading-relaxed">
                  {evaluated.lensNote} — {evaluated.audienceNote}
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Right: Co-Producer Partner Chat */}
        <section className="lg:col-span-5 bg-white border border-[#E7E2D8] rounded-xl flex flex-col h-[620px]">
          <div className="px-5 py-4 border-b border-[#E7E2D8]">
            <h2 className="font-display text-lg font-semibold text-[#1F2421]">
              Co-producer chat
            </h2>
            <p className="text-xs text-[#5C635D] mt-0.5">
              Ask anything about hooks, pacing, niches, or monetization
            </p>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {messages.length === 0 ? (
              <div className="py-8 space-y-3">
                <p className="text-sm text-[#1F2421] font-medium">
                  Good morning, partner. What should we build next?
                </p>
                <p className="text-xs text-[#5C635D] leading-relaxed">
                  Try asking:
                </p>
                {[
                  'Should my first 10 Shorts lean more on moral stories or tech wonder?',
                  'How do I keep a tech Short interesting for both a 10-year-old and a 40-year-old?',
                  'Plan a realistic weekly posting schedule for a beginner creator.',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setChatInput(prompt)}
                    className="w-full text-left px-3.5 py-2.5 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] text-xs text-[#1F2421] hover:border-[#1F4E46] transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#1F4E46] text-white'
                        : 'bg-[#FAF8F4] border border-[#E7E2D8] text-[#1F2421]'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))
            )}
            {chatLoading && (
              <div className="flex justify-start">
                <div className="px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] text-xs text-[#5C635D] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Thinking with you...
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendChat();
            }}
            className="p-3.5 border-t border-[#E7E2D8] flex items-end gap-2"
          >
            <textarea
              rows={2}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendChat();
                }
              }}
              placeholder="Ask or narrate a long question..."
              className="flex-1 px-3.5 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm leading-snug focus:outline-none focus:border-[#1F4E46] resize-none"
            />
            <VoiceInputButton
              onTranscript={(text) =>
                setChatInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text))
              }
              onNotify={onNotify}
              ariaLabel="Narrate chat message with microphone"
              disabled={chatLoading}
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="p-2.5 rounded-lg bg-[#1F4E46] text-white hover:bg-[#163A34] transition-colors disabled:opacity-50 shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
