import { Check, Download, ExternalLink, Loader2, Sparkles, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  createContentItem,
  toggleChecklistItem,
  updateChannelProfile,
  updateChecklistNotes,
} from '../lib/channelDb';
import { getStarterLaunchDrafts, STARTER_IDENTITY } from '../lib/starterKit';
import {
  PILLARS,
  STUDIO_ASSETS,
  type AppView,
  type ChannelProfile,
  type ChecklistItem,
  type PillarId,
} from '../types/channel';

interface LaunchSetupViewProps {
  uid: string;
  profile: ChannelProfile | null;
  checklist: ChecklistItem[];
  existingContentTitles?: string[];
  youtubeConnected?: boolean;
  onRequireYouTubeConnect?: () => void;
  onNotify: (msg: string) => void;
  onNavigate: (view: AppView) => void;
}

export function LaunchSetupView({
  uid,
  profile,
  checklist,
  existingContentTitles = [],
  youtubeConnected = false,
  onRequireYouTubeConnect,
  onNotify,
  onNavigate,
}: LaunchSetupViewProps) {
  const [anchorPillar, setAnchorPillar] = useState<PillarId>(
    profile?.anchorPillar || 'stories_wonder',
  );
  const [anchorMixTarget, setAnchorMixTarget] = useState<number>(
    profile?.anchorMixTarget ?? 65,
  );
  const [shortsPerWeek, setShortsPerWeek] = useState<number>(
    profile?.shortsPerWeek ?? 5,
  );
  const [longFormPerWeek, setLongFormPerWeek] = useState<number>(
    profile?.longFormPerWeek ?? 1,
  );
  const [defaultAudience, setDefaultAudience] = useState<
    'all_ages_general' | 'made_for_kids'
  >(profile?.defaultAudience || 'all_ages_general');
  const [handle, setHandle] = useState(profile?.handle || '@thechildinme');
  const [tagline, setTagline] = useState(profile?.tagline || '');
  const [lensStatement, setLensStatement] = useState(profile?.lensStatement || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [handleSuggestions, setHandleSuggestions] = useState<string[]>([]);
  const [strengths, setStrengths] = useState('');
  const [saving, setSaving] = useState(false);
  const [applyingKit, setApplyingKit] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [pushingBio, setPushingBio] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setAnchorPillar(profile.anchorPillar);
    setAnchorMixTarget(profile.anchorMixTarget);
    setShortsPerWeek(profile.shortsPerWeek);
    setLongFormPerWeek(profile.longFormPerWeek);
    setDefaultAudience(profile.defaultAudience);
    setHandle(profile.handle);
    setTagline(profile.tagline);
    setLensStatement(profile.lensStatement);
    setBio(profile.bio);
  }, [profile]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateChannelProfile(uid, {
        anchorPillar,
        anchorMixTarget,
        shortsPerWeek,
        longFormPerWeek,
        defaultAudience,
        handle,
        tagline,
        lensStatement,
        bio,
      });
      onNotify('Channel strategy saved.');
    } catch {
      onNotify('Could not save profile changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateIdentity = async () => {
    setGenerating(true);
    try {
      const resp = await fetch('/api/partner/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anchorPillar,
          creatorStrengths: strengths,
        }),
      });
      const data = (await resp.json()) as {
        handleIdeas?: string[];
        tagline?: string;
        lensStatement?: string;
        bio?: string;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Failed to generate identity');
      if (data.handleIdeas?.length) {
        setHandleSuggestions(data.handleIdeas);
        setHandle(data.handleIdeas[0]);
      }
      if (data.tagline) setTagline(data.tagline);
      if (data.lensStatement) setLensStatement(data.lensStatement);
      if (data.bio) setBio(data.bio);
      onNotify('Channel identity drafted. Review and click Save strategy.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleApplyStarterKit = async () => {
    setApplyingKit(true);
    try {
      const nextHandle = handle.trim() || STARTER_IDENTITY.handle;
      const nextTagline = tagline.trim() || STARTER_IDENTITY.tagline;
      const nextLens = lensStatement.trim() || STARTER_IDENTITY.lensStatement;
      const nextBio = bio.trim() || STARTER_IDENTITY.bio;

      setAnchorMixTarget(65);
      setShortsPerWeek(5);
      setLongFormPerWeek(1);
      setDefaultAudience('all_ages_general');
      setHandle(nextHandle);
      setTagline(nextTagline);
      setLensStatement(nextLens);
      setBio(nextBio);

      await updateChannelProfile(uid, {
        anchorPillar,
        anchorMixTarget: 65,
        shortsPerWeek: 5,
        longFormPerWeek: 1,
        defaultAudience: 'all_ages_general',
        handle: nextHandle,
        tagline: nextTagline,
        lensStatement: nextLens,
        bio: nextBio,
      });

      const stepOne = checklist.find((c) => c.id === 'step_1');
      if (stepOne && !stepOne.completed) {
        await toggleChecklistItem(uid, 'step_1', true);
      }

      const existingSet = new Set(existingContentTitles.map((t) => t.trim().toLowerCase()));
      const starterDrafts = getStarterLaunchDrafts(anchorPillar);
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

      if (addedCount > 0) {
        onNotify(
          `Starter launch setup saved, step 1 checked off, and ${addedCount} balanced drafts added.`,
        );
      } else {
        onNotify('Starter launch setup saved and step 1 checked off (drafts already added).');
      }
    } catch {
      onNotify('Could not apply the starter launch kit. Please try again.');
    } finally {
      setApplyingKit(false);
    }
  };

  const handlePushBioToYouTube = async () => {
    if (!youtubeConnected) {
      onRequireYouTubeConnect?.();
      return;
    }
    const cleanBio = bio.trim();
    if (!cleanBio) {
      onNotify('Write or draft your channel bio first.');
      return;
    }
    setPushingBio(true);
    try {
      const resp = await fetch('/api/youtube/description', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: cleanBio }),
      });
      const data = (await resp.json()) as { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Could not update YouTube channel bio.');
      await updateChannelProfile(uid, { bio: cleanBio });
      onNotify('Channel bio pushed live to your YouTube About page!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bio update failed.');
    } finally {
      setPushingBio(false);
    }
  };

  const sortedChecklist = [...checklist].sort((a, b) => a.sortOrder - b.sortOrder);
  const doneCount = sortedChecklist.filter((i) => i.completed).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E7E2D8] pb-6">
        <div>
          <p className="text-xs font-medium text-[#5C635D] mb-2">
            Launch Setup · {doneCount} of {sortedChecklist.length || 8} steps complete
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1F2421]">
            Set up The child in me to grow
          </h1>
          <p className="text-sm text-[#5C635D] mt-1.5 max-w-[65ch]">
            Anchor your all-ages positioning once so your banner, Shorts, long-form
            episodes, and upload defaults reinforce each other from video one.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save strategy'}
        </button>
      </div>

      {/* One-click starter launch kit */}
      <div className="bg-[#F3EFE7] border border-[#E7E2D8] rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5 min-w-0">
          <p className="text-sm font-semibold text-[#1F2421]">
            Ready-to-go starter launch setup
          </p>
          <p className="text-xs text-[#5C635D] leading-relaxed">
            Saves your 65% anchor focus, 5 Shorts + 1 long-form weekly cadence, all-ages bio,
            checks off step 1, and loads 6 balanced drafts into your studio pipeline.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleApplyStarterKit()}
          disabled={applyingKit}
          className="px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-60"
        >
          {applyingKit ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {applyingKit ? 'Applying setup...' : 'Apply starter setup'}
        </button>
      </div>

      {/* Brand preview banner */}
      <div className="bg-white border border-[#E7E2D8] rounded-xl overflow-hidden">
        <div className="relative h-52 sm:h-56 bg-[#F3EFE7] overflow-hidden">
          <img
            src={STUDIO_ASSETS.bannerStarter}
            alt="The child in me playful 3D animated channel banner featuring a man cradling a glowing blue surprise egg"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 flex items-center bg-gradient-to-r from-[#FAF8F4]/90 via-[#FAF8F4]/55 to-transparent">
            <div className="text-left pl-6 sm:pl-10 pr-4 max-w-md">
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2421]">
                The child in me
              </p>
              <p className="text-xs sm:text-sm text-[#1F2421]/85 mt-1.5 leading-relaxed">
                {tagline || 'Stories, curiosity & everyday tech through wide-eyed wonder.'}
              </p>
            </div>
          </div>
        </div>
        <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={STUDIO_ASSETS.avatarStarter}
              alt="Channel avatar starter"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover border border-[#E7E2D8]"
            />
            <div>
              <p className="text-sm font-semibold text-[#1F2421]">
                The child in me · {handle || '@thechildinme'}
              </p>
              <p className="text-xs text-[#5C635D]">
                Starter brand kit ready to customize and export with safe-zone guides
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('artwork')}
            className="px-4 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-xs font-medium hover:bg-[#E7E2D8] transition-colors whitespace-nowrap"
          >
            Customize in Artwork Lab
          </button>
        </div>
      </div>

      {/* Strategy & Anti-Dilution Controls */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-6">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1F2421]">
              Anchor pillar & anti-dilution focus
            </h2>
            <p className="text-xs text-[#5C635D] mt-1">
              Pick one pillar for 60–70% of your launch videos. The other pillars stay
              active as predictable named weekly series so your audience doesn't dilute.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {PILLARS.map((pillar) => {
              const selected = anchorPillar === pillar.id;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => setAnchorPillar(pillar.id)}
                  className={`text-left p-4 rounded-lg border transition-colors ${
                    selected
                      ? 'border-[#1F4E46] bg-[#EAF1EF]/60'
                      : 'border-[#E7E2D8] bg-[#FAF8F4] hover:border-[#1F4E46]/40'
                  }`}
                >
                  <div className="text-sm font-semibold text-[#1F2421]">
                    {pillar.shortLabel}
                  </div>
                  <p className="text-xs text-[#5C635D] mt-1 leading-relaxed">
                    {pillar.description}
                  </p>
                  <p className="text-[11px] font-medium text-[#1F4E46] mt-2">
                    Series: {pillar.seriesExample}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-[#E7E2D8]">
            <label className="block">
              <span className="text-xs font-medium text-[#1F2421] block mb-1.5">
                Anchor mix target (%)
              </span>
              <input
                type="number"
                min={30}
                max={90}
                value={anchorMixTarget}
                onChange={(e) => setAnchorMixTarget(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-mono tabular-nums focus:outline-none focus:border-[#1F4E46]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#1F2421] block mb-1.5">
                Shorts per week
              </span>
              <input
                type="number"
                min={0}
                max={21}
                value={shortsPerWeek}
                onChange={(e) => setShortsPerWeek(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-mono tabular-nums focus:outline-none focus:border-[#1F4E46]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#1F2421] block mb-1.5">
                Long-form per week
              </span>
              <input
                type="number"
                min={0}
                max={7}
                value={longFormPerWeek}
                onChange={(e) => setLongFormPerWeek(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-mono tabular-nums focus:outline-none focus:border-[#1F4E46]"
              />
            </label>
          </div>

          <div className="pt-2 border-t border-[#E7E2D8]">
            <p className="text-xs font-medium text-[#1F2421] mb-2">
              Default upload audience posture
            </p>
            <div className="inline-flex p-1 rounded-lg bg-[#F3EFE7] gap-1">
              <button
                type="button"
                onClick={() => setDefaultAudience('all_ages_general')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  defaultAudience === 'all_ages_general'
                    ? 'bg-white text-[#1F2421] shadow-sm'
                    : 'text-[#5C635D] hover:text-[#1F2421]'
                }`}
              >
                All-ages general audience (recommended)
              </button>
              <button
                type="button"
                onClick={() => setDefaultAudience('made_for_kids')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  defaultAudience === 'made_for_kids'
                    ? 'bg-white text-[#1F2421] shadow-sm'
                    : 'text-[#5C635D] hover:text-[#1F2421]'
                }`}
              >
                Strictly Made for Kids
              </button>
            </div>
            <p className="text-xs text-[#5C635D] mt-2 leading-relaxed">
              Keeping mixed-age storytelling and tech Shorts as general audience keeps
              comments, notifications, memberships, and full personalized ad revenue
              unlocked. Always flag individual videos if strictly aimed at young kids.
            </p>
          </div>
        </section>

        {/* Identity & Bio Generator */}
        <section className="lg:col-span-5 bg-white border border-[#E7E2D8] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1F2421]">
              Handle, tagline & bio
            </h2>
            <p className="text-xs text-[#5C635D] mt-1">
              Let your co-producer draft polished copy for your YouTube About page.
            </p>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#1F2421] block mb-1.5">
              Your strengths or story (optional)
            </span>
            <input
              type="text"
              value={strengths}
              onChange={(e) => setStrengths(e.target.value)}
              placeholder="e.g., I work in tech and love telling simple moral stories"
              className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm focus:outline-none focus:border-[#1F4E46]"
            />
          </label>

          <button
            type="button"
            onClick={handleGenerateIdentity}
            disabled={generating}
            className="w-full px-4 py-2 rounded-lg bg-[#F3EFE7] text-[#1F2421] text-sm font-medium hover:bg-[#E7E2D8] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#B4690E]" />
            )}
            {generating ? 'Drafting identity...' : 'Draft handle & bio with partner'}
          </button>

          {handleSuggestions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-[#5C635D]">
                Suggested handles (click to apply):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {handleSuggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => setHandle(sug)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono border transition-colors ${
                      handle === sug
                        ? 'border-[#1F4E46] bg-[#EAF1EF] text-[#1F4E46]'
                        : 'border-[#E7E2D8] bg-[#FAF8F4] text-[#1F2421] hover:border-[#1F4E46]/50'
                    }`}
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="block">
            <span className="text-xs font-medium text-[#1F2421] block mb-1">
              Channel handle
            </span>
            <input
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm font-mono focus:outline-none focus:border-[#1F4E46]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#1F2421] block mb-1">
              Unifying lens statement
            </span>
            <input
              type="text"
              value={lensStatement}
              onChange={(e) => setLensStatement(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm focus:outline-none focus:border-[#1F4E46]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#1F2421] block mb-1">
              Banner tagline
            </span>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm focus:outline-none focus:border-[#1F4E46]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#1F2421] block mb-1">
              Channel bio (About page)
            </span>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E7E2D8] bg-[#FAF8F4] text-sm leading-relaxed focus:outline-none focus:border-[#1F4E46]"
            />
          </label>
          <button
            type="button"
            onClick={() => void handlePushBioToYouTube()}
            disabled={pushingBio || !bio.trim()}
            className="w-full px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium hover:bg-[#163A34] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {pushingBio ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {pushingBio
              ? 'Publishing bio...'
              : youtubeConnected
                ? 'Push bio directly to YouTube'
                : 'Connect YouTube to push bio'}
          </button>
        </section>
      </div>

      {/* Persistent Launch Checklist */}
      <section className="bg-white border border-[#E7E2D8] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7E2D8] flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#1F2421]">
            First-time launch checklist
          </h2>
          <span className="font-mono text-xs text-[#5C635D] tabular-nums">
            {doneCount}/{sortedChecklist.length} complete
          </span>
        </div>

        <ul className="divide-y divide-[#E7E2D8]">
          {sortedChecklist.map((item) => (
            <li key={item.id} className="px-6 py-4 flex items-start gap-4">
              <button
                type="button"
                onClick={() => void toggleChecklistItem(uid, item.id, !item.completed)}
                className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                  item.completed
                    ? 'bg-[#1F4E46] border-[#1F4E46] text-white'
                    : 'bg-white border-[#C9C1B3] hover:border-[#1F4E46]'
                }`}
                aria-label={`Mark "${item.title}" ${item.completed ? 'incomplete' : 'complete'}`}
              >
                {item.completed && <Check className="w-3.5 h-3.5" />}
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <p
                    className={`text-sm font-medium ${
                      item.completed ? 'line-through text-[#5C635D]' : 'text-[#1F2421]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <span className="text-[11px] text-[#5C635D] capitalize">
                    · {item.category}
                  </span>
                </div>
                <p className="text-xs text-[#5C635D] mt-1 leading-relaxed">
                  {item.description}
                </p>

                {/* Quick one-click actions (automates what YouTube API permits; links directly where Google requires manual confirmation) */}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {item.id === 'step_2' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handlePushBioToYouTube()}
                        disabled={pushingBio || !bio.trim()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EAF1EF] text-[#1F4E46] text-[11px] font-medium hover:bg-[#DCE8E4] disabled:opacity-50"
                      >
                        <Upload className="w-3 h-3" />
                        Push bio via API
                      </button>
                      <a
                        href="https://studio.youtube.com/channel/editing/details"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF8F4] border border-[#E7E2D8] text-[#1F2421] text-[11px] font-medium hover:bg-[#F3EFE7]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Open handle in YT Studio
                      </a>
                    </>
                  )}
                  {item.id === 'step_3' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigate('artwork')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EAF1EF] text-[#1F4E46] text-[11px] font-medium hover:bg-[#DCE8E4]"
                      >
                        <Upload className="w-3 h-3" />
                        Push banner in Artwork Lab
                      </button>
                      <a
                        href={STUDIO_ASSETS.avatarStarter}
                        download="the-child-in-me-avatar-800x800.jpg"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF8F4] border border-[#E7E2D8] text-[#1F2421] text-[11px] font-medium hover:bg-[#F3EFE7]"
                      >
                        <Download className="w-3 h-3" />
                        Save Avatar (manual)
                      </a>
                    </>
                  )}
                  {item.id === 'step_4' && (
                    <a
                      href="https://myaccount.google.com/security"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF8F4] border border-[#E7E2D8] text-[#1F2421] text-[11px] font-medium hover:bg-[#F3EFE7]"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open Google Security
                    </a>
                  )}
                  {item.id === 'step_5' && (
                    <a
                      href="https://studio.youtube.com"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF8F4] border border-[#E7E2D8] text-[#1F2421] text-[11px] font-medium hover:bg-[#F3EFE7]"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open YT Studio Settings
                    </a>
                  )}
                  {(item.id === 'step_6' || item.id === 'step_7') && (
                    <button
                      type="button"
                      onClick={() => onNavigate('studio')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF8F4] border border-[#E7E2D8] text-[#1F2421] text-[11px] font-medium hover:bg-[#F3EFE7]"
                    >
                      Open Production Studio
                    </button>
                  )}
                  {item.id === 'step_8' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('youtube')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF8F4] border border-[#E7E2D8] text-[#1F2421] text-[11px] font-medium hover:bg-[#F3EFE7]"
                    >
                      Open YouTube Sync
                    </button>
                  )}
                </div>

                {editingNoteId === item.id ? (
                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      type="text"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Add a quick note..."
                      className="flex-1 px-3 py-1.5 rounded-md border border-[#E7E2D8] bg-[#FAF8F4] text-xs focus:outline-none focus:border-[#1F4E46]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await updateChecklistNotes(uid, item.id, noteDraft);
                        setEditingNoteId(null);
                      }}
                      className="px-3 py-1.5 rounded-md bg-[#1F4E46] text-white text-xs font-medium whitespace-nowrap"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingNoteId(null)}
                      className="px-2 py-1.5 text-xs text-[#5C635D]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="mt-1.5 flex items-center gap-3">
                    {item.notes && (
                      <p className="text-xs text-[#1F4E46]">{item.notes}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(item.id);
                        setNoteDraft(item.notes || '');
                      }}
                      className="text-[11px] text-[#5C635D] hover:text-[#1F2421] underline"
                    >
                      {item.notes ? 'Edit note' : 'Add note'}
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
