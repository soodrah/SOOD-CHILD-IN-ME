import { collection, doc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { Loader2, Menu, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { ArtworkLabView } from './components/ArtworkLabView';
import { CalendarView } from './components/CalendarView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IdeasPartnerView } from './components/IdeasPartnerView';
import { LaunchSetupView } from './components/LaunchSetupView';
import { OverviewView } from './components/OverviewView';
import { ProductionStudioView } from './components/ProductionStudioView';
import { Sidebar } from './components/Sidebar';
import { SignedOutLanding } from './components/SignedOutLanding';
import { YouTubeConnectView } from './components/YouTubeConnectView';
import {
  createContentItem,
  ensureWorkspaceInitialized,
  loadChannelReports,
  type AnalyticsSnapshot,
  type ChannelProfile,
  type ChecklistItem,
  type ContentItem,
  type MediaAsset,
  type PartnerMessage,
  type PartnerReport,
} from './lib/channelDb';
import {
  OperationType,
  db,
  handleFirestoreError,
  signInWithGoogle,
  signOutUser,
  subscribeToAuth,
} from './lib/firebase';
import type {
  AppView,
  YouTubeAnalyticsResponse,
  YouTubeChannelInfo,
  YouTubeVideoInfo,
} from './types/channel';

const VIEW_TITLES: Record<AppView, string> = {
  overview: 'Overview',
  setup: 'Launch Setup',
  ideas: 'Ideas & Partner',
  studio: 'Production Studio',
  artwork: 'Artwork Lab',
  calendar: 'Publish Calendar',
  analytics: 'Analytics & Reports',
  youtube: 'YouTube Sync',
};

function StudioApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [selectedContentId, setSelectedContentId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Firestore synced workspace state
  const [profile, setProfile] = useState<ChannelProfile | null>(null);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [messages, setMessages] = useState<PartnerMessage[]>([]);
  const [snapshots, setSnapshots] = useState<AnalyticsSnapshot[]>([]);
  const [reports, setReports] = useState<PartnerReport[]>([]);

  // YouTube OAuth & live API state
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [ytConnected, setYtConnected] = useState(false);
  const [redirectUri, setRedirectUri] = useState('');
  const [ytChannel, setYtChannel] = useState<YouTubeChannelInfo | null>(null);
  const [ytVideos, setYtVideos] = useState<YouTubeVideoInfo[]>([]);
  const [ytAnalytics, setYtAnalytics] = useState<YouTubeAnalyticsResponse | null>(null);
  const [loadingYt, setLoadingYt] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  useEffect(() => {
    return subscribeToAuth(async (signedIn) => {
      setUser(signedIn);
      setAuthReady(true);
      if (signedIn) {
        try {
          await ensureWorkspaceInitialized(signedIn.uid);
        } catch (err) {
          console.error('Failed to initialize workspace:', err);
        }
      }
    });
  }, []);

  // Load bounded Firestore listeners when authenticated
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setProfile(null);
      setChecklist([]);
      setContentItems([]);
      setMediaAssets([]);
      setMessages([]);
      setSnapshots([]);
      setReports([]);
      return;
    }

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid, 'profile', 'main'),
      (snap) => {
        if (snap.exists()) {
          setProfile({ id: snap.id, ...(snap.data() as Omit<ChannelProfile, 'id'>) });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/profile/main`),
    );

    const unsubChecklist = onSnapshot(
      query(collection(db, 'users', uid, 'checklist'), where('ownerId', '==', uid), limit(30)),
      (snap) => {
        setChecklist(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChecklistItem, 'id'>) })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/checklist`),
    );

    const unsubContent = onSnapshot(
      query(
        collection(db, 'users', uid, 'content'),
        where('ownerId', '==', uid),
        orderBy('updatedAt', 'desc'),
        limit(80),
      ),
      (snap) => {
        setContentItems(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContentItem, 'id'>) })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/content`),
    );

    const unsubMedia = onSnapshot(
      query(
        collection(db, 'users', uid, 'media'),
        where('ownerId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(50),
      ),
      (snap) => {
        setMediaAssets(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAsset, 'id'>) })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/media`),
    );

    const unsubMessages = onSnapshot(
      query(
        collection(db, 'users', uid, 'partnerMessages'),
        where('ownerId', '==', uid),
        orderBy('createdAt', 'asc'),
        limit(60),
      ),
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PartnerMessage, 'id'>) })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/partnerMessages`),
    );

    const unsubSnapshots = onSnapshot(
      query(
        collection(db, 'users', uid, 'analyticsSnapshots'),
        where('ownerId', '==', uid),
        orderBy('date', 'desc'),
        limit(30),
      ),
      (snap) => {
        setSnapshots(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AnalyticsSnapshot, 'id'>),
          })),
        );
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/analyticsSnapshots`),
    );

    void loadChannelReports(uid).then(setReports).catch(() => {});

    return () => {
      unsubProfile();
      unsubChecklist();
      unsubContent();
      unsubMedia();
      unsubMessages();
      unsubSnapshots();
    };
  }, [authReady, uid]);

  const fetchYouTubeData = useCallback(
    async (showFeedback = false) => {
      setLoadingYt(true);
      try {
        const ts = Date.now();
        const [chRes, vidRes, anRes] = await Promise.all([
          fetch(`/api/youtube/channel?_=${ts}`, { credentials: 'include', cache: 'no-store' }),
          fetch(`/api/youtube/videos?_=${ts}`, { credentials: 'include', cache: 'no-store' }),
          fetch(`/api/youtube/analytics?days=28&_=${ts}`, {
            credentials: 'include',
            cache: 'no-store',
          }),
        ]);
        let anyOk = false;
        let errMsg = '';
        if (chRes.ok) {
          const j = (await chRes.json()) as { channel?: YouTubeChannelInfo | null };
          setYtChannel(j.channel ?? null);
          anyOk = true;
        } else {
          const e = (await chRes.json().catch(() => ({}))) as { error?: string };
          errMsg = e.error || `Channel sync failed (${chRes.status})`;
        }
        if (vidRes.ok) {
          const j = (await vidRes.json()) as { videos?: YouTubeVideoInfo[] };
          setYtVideos(j.videos ?? []);
          anyOk = true;
        }
        if (anRes.ok) {
          const j = (await anRes.json()) as YouTubeAnalyticsResponse;
          setYtAnalytics(j);
          anyOk = true;
        }
        if (anyOk) {
          setLastSyncedAt(
            new Date().toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
              second: '2-digit',
            }),
          );
        }
        if (showFeedback) {
          notify(
            errMsg && !anyOk
              ? errMsg
              : errMsg
                ? `Partially refreshed — ${errMsg}`
                : 'YouTube stats refreshed!',
          );
        }
      } catch {
        if (showFeedback) {
          notify('Could not reach YouTube right now. Please try again.');
        }
      } finally {
        setLoadingYt(false);
      }
    },
    [notify],
  );

  const checkYouTubeStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/auth/status', { credentials: 'include' });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        configured?: boolean;
        connected?: boolean;
        redirectUri?: string;
      };
      setOauthConfigured(Boolean(data.configured));
      setYtConnected(Boolean(data.connected));
      setRedirectUri(data.redirectUri || '');
      if (data.connected) {
        await fetchYouTubeData();
      }
    } catch {
      // offline or transient
    }
  }, [fetchYouTubeData]);

  useEffect(() => {
    if (user) {
      void checkYouTubeStatus();
    }
  }, [user, checkYouTubeStatus]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthNotice(null);
    try {
      await signInWithGoogle();
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleQuickCreate = async () => {
    if (!uid) return;
    const id = await createContentItem(uid, {
      title: 'Untitled Wonder Short',
      pillar: profile?.anchorPillar || 'stories_wonder',
      format: 'short',
      stage: 'idea',
      madeForKids: false,
      source: 'user',
    });
    setSelectedContentId(id);
    setActiveView('studio');
    notify('Created a new draft in Production Studio.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1F4E46]" />
      </div>
    );
  }

  if (!user) {
    return (
      <SignedOutLanding
        onSignIn={() => void handleSignIn()}
        isSigningIn={signingIn}
        notice={authNotice}
      />
    );
  }

  const checklistDone = checklist.filter((c) => c.completed).length;

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1F2421]">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        userEmail={user.email || ''}
        userName={user.displayName || ''}
        youtubeConnected={ytConnected}
        checklistDone={checklistDone}
        checklistTotal={checklist.length}
        onSignOut={() => void signOutUser()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-[256px] min-h-screen flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-[#FAF8F4]/95 backdrop-blur-sm border-b border-[#E7E2D8] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#1F2421] hover:bg-[#F3EFE7] rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs sm:text-sm text-[#5C635D] truncate whitespace-nowrap">
              The child in me <span aria-hidden="true">/</span>{' '}
              <span className="text-[#1F2421] font-medium">
                {VIEW_TITLES[activeView]}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleQuickCreate()}
            className="px-3.5 py-2 rounded-lg bg-[#1F4E46] text-white text-xs sm:text-sm font-medium hover:bg-[#163A34] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New draft
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-8 py-8">
          {activeView === 'overview' && (
            <OverviewView
              profile={profile}
              checklist={checklist}
              contentItems={contentItems}
              snapshots={snapshots}
              ytChannel={ytChannel}
              onNavigate={setActiveView}
              onOpenContent={(id) => {
                setSelectedContentId(id);
                setActiveView('studio');
              }}
              onQuickCreate={() => void handleQuickCreate()}
            />
          )}

          {activeView === 'setup' && (
            <LaunchSetupView
              uid={user.uid}
              profile={profile}
              checklist={checklist}
              existingContentTitles={contentItems.map((item) => item.title)}
              youtubeConnected={ytConnected}
              onRequireYouTubeConnect={() => setActiveView('youtube')}
              onNotify={notify}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'ideas' && (
            <IdeasPartnerView
              uid={user.uid}
              profile={profile}
              messages={messages}
              contentItems={contentItems}
              onPromoteToStudio={(id) => {
                setSelectedContentId(id);
                setActiveView('studio');
              }}
              onNotify={notify}
            />
          )}

          {activeView === 'studio' && (
            <ProductionStudioView
              uid={user.uid}
              contentItems={contentItems}
              mediaAssets={mediaAssets}
              selectedId={selectedContentId}
              onSelectId={setSelectedContentId}
              youtubeConnected={ytConnected}
              ytVideos={ytVideos}
              onRefreshYouTube={() => void fetchYouTubeData(false)}
              onRequireYouTubeConnect={() => setActiveView('youtube')}
              onNotify={notify}
            />
          )}

          {activeView === 'artwork' && (
            <ArtworkLabView
              uid={user.uid}
              mediaAssets={mediaAssets}
              youtubeConnected={ytConnected}
              ytVideos={ytVideos}
              onRequireYouTubeConnect={() => setActiveView('youtube')}
              onNotify={notify}
            />
          )}

          {activeView === 'calendar' && (
            <CalendarView
              uid={user.uid}
              contentItems={contentItems}
              onOpenContent={(id) => {
                setSelectedContentId(id);
                setActiveView('studio');
              }}
              onQuickCreate={() => void handleQuickCreate()}
              onNotify={notify}
            />
          )}

          {activeView === 'analytics' && (
            <AnalyticsView
              uid={user.uid}
              profile={profile}
              contentItems={contentItems}
              snapshots={snapshots}
              reports={reports}
              youtubeConnected={ytConnected}
              ytChannel={ytChannel}
              ytAnalytics={ytAnalytics}
              loadingAnalytics={loadingYt}
              onRefreshYouTube={() => void fetchYouTubeData(true)}
              onRequireYouTubeConnect={() => setActiveView('youtube')}
              onReportSaved={() => {
                void loadChannelReports(user.uid).then(setReports).catch(() => {});
              }}
              onNotify={notify}
            />
          )}

          {activeView === 'youtube' && (
            <YouTubeConnectView
              oauthConfigured={oauthConfigured}
              connected={ytConnected}
              redirectUri={redirectUri}
              ytChannel={ytChannel}
              ytVideos={ytVideos}
              refreshing={loadingYt}
              lastSyncedAt={lastSyncedAt}
              onConnected={() => {
                setYtConnected(true);
                void fetchYouTubeData(true);
                notify('YouTube channel connected.');
              }}
              onDisconnected={() => {
                setYtConnected(false);
                setYtChannel(null);
                setYtVideos([]);
                setYtAnalytics(null);
                setLastSyncedAt(null);
              }}
              onRefresh={() => void fetchYouTubeData(true)}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 left-5 sm:left-auto z-50 max-w-md px-4 py-2.5 rounded-lg bg-[#1F2421] text-white text-xs font-medium leading-relaxed shadow-lg break-words"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioApp />
    </ErrorBoundary>
  );
}
