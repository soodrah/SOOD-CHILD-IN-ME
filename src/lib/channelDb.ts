import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_CHECKLIST_TEMPLATES,
  type AnalyticsSnapshot,
  type ChannelProfile,
  type ChecklistItem,
  type ContentItem,
  type MediaAsset,
  type PartnerMessage,
  type PartnerReport,
} from '../types/channel';
import { OperationType, db, handleFirestoreError } from './firebase';

function clip(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

function clipList(items: string[] | undefined, maxItems: number, maxLen = 80): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((s) => String(s ?? '').trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

// ---------- Channel Profile ----------
export async function ensureWorkspaceInitialized(uid: string): Promise<void> {
  const profilePath = `users/${uid}/profile/main`;
  try {
    const profileRef = doc(db, 'users', uid, 'profile', 'main');
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      await setDoc(profileRef, {
        ownerId: uid,
        channelName: 'The child in me',
        handle: '@thechildinme',
        lensStatement: 'Wonder, explained simply — for grown-ups who never stopped asking why, and curious kids beside them.',
        tagline: 'Stories, curiosity & everyday tech through wide-eyed wonder.',
        bio: 'Welcome to The child in me — a wholesome, all-ages corner of YouTube for adults who kept their inner child and curious kids watching alongside them. We explore timeless moral stories, playful desk-table experiments, and everyday tech explained simply.',
        anchorPillar: 'stories_wonder',
        anchorMixTarget: 65,
        shortsPerWeek: 5,
        longFormPerWeek: 1,
        defaultAudience: 'all_ages_general',
        yppTargetTier: 'early_access',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const checklistCol = collection(db, 'users', uid, 'checklist');
    const existingChecklist = await getDocs(
      query(checklistCol, where('ownerId', '==', uid), limit(1)),
    );
    if (existingChecklist.empty) {
      const batch = writeBatch(db);
      for (const item of DEFAULT_CHECKLIST_TEMPLATES) {
        const ref = doc(db, 'users', uid, 'checklist', `step_${item.sortOrder}`);
        batch.set(ref, {
          ownerId: uid,
          title: item.title,
          category: item.category,
          description: item.description,
          completed: false,
          sortOrder: item.sortOrder,
          notes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function updateChannelProfile(
  uid: string,
  patch: Partial<
    Pick<
      ChannelProfile,
      | 'channelName'
      | 'handle'
      | 'lensStatement'
      | 'tagline'
      | 'bio'
      | 'anchorPillar'
      | 'anchorMixTarget'
      | 'shortsPerWeek'
      | 'longFormPerWeek'
      | 'defaultAudience'
      | 'yppTargetTier'
    >
  >,
): Promise<void> {
  const path = `users/${uid}/profile/main`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.channelName !== undefined) payload['channelName'] = clip(patch.channelName, 120) || 'The child in me';
  if (patch.handle !== undefined) payload['handle'] = clip(patch.handle, 80);
  if (patch.lensStatement !== undefined) payload['lensStatement'] = clip(patch.lensStatement, 240);
  if (patch.tagline !== undefined) payload['tagline'] = clip(patch.tagline, 200);
  if (patch.bio !== undefined) payload['bio'] = clip(patch.bio, 1200);
  if (patch.anchorPillar !== undefined) payload['anchorPillar'] = patch.anchorPillar;
  if (patch.anchorMixTarget !== undefined) {
    payload['anchorMixTarget'] = Math.min(90, Math.max(30, Math.round(patch.anchorMixTarget)));
  }
  if (patch.shortsPerWeek !== undefined) {
    payload['shortsPerWeek'] = Math.min(21, Math.max(0, Math.round(patch.shortsPerWeek)));
  }
  if (patch.longFormPerWeek !== undefined) {
    payload['longFormPerWeek'] = Math.min(7, Math.max(0, Math.round(patch.longFormPerWeek)));
  }
  if (patch.defaultAudience !== undefined) payload['defaultAudience'] = patch.defaultAudience;
  if (patch.yppTargetTier !== undefined) payload['yppTargetTier'] = patch.yppTargetTier;
  try {
    await updateDoc(doc(db, 'users', uid, 'profile', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Checklist ----------
export async function toggleChecklistItem(
  uid: string,
  itemId: string,
  completed: boolean,
): Promise<void> {
  const path = `users/${uid}/checklist/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'checklist', itemId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateChecklistNotes(
  uid: string,
  itemId: string,
  notes: string,
): Promise<void> {
  const path = `users/${uid}/checklist/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'checklist', itemId), {
      notes: clip(notes, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Content Items ----------
export async function createContentItem(
  uid: string,
  input: Partial<Omit<ContentItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> & {
    title: string;
    pillar: ContentItem['pillar'];
    format: ContentItem['format'];
  },
): Promise<string> {
  const colPath = `users/${uid}/content`;
  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'content'), {
      ownerId: uid,
      title: clip(input.title, 140) || 'Untitled video idea',
      hook: clip(input.hook, 300),
      pillar: input.pillar,
      seriesLabel: clip(input.seriesLabel, 80),
      format: input.format,
      stage: input.stage || 'idea',
      lensFit: input.lensFit || 'strong',
      lensNote: clip(input.lensNote, 400),
      scriptBody: clip(input.scriptBody, 12000),
      storyboardSummary: clip(input.storyboardSummary, 4000),
      seoTitleOptions: clipList(input.seoTitleOptions, 5, 100),
      seoDescription: clip(input.seoDescription, 5000),
      seoTags: clipList(input.seoTags, 30, 50),
      seoHashtags: clipList(input.seoHashtags, 10, 40),
      pinnedComment: clip(input.pinnedComment, 800),
      madeForKids: Boolean(input.madeForKids),
      audienceNote: clip(input.audienceNote, 500),
      scheduledAt: clip(input.scheduledAt, 64),
      videoMediaId: clip(input.videoMediaId, 128),
      voiceoverMediaId: clip(input.voiceoverMediaId, 128),
      musicMediaId: clip(input.musicMediaId, 128),
      thumbnailMediaId: clip(input.thumbnailMediaId, 128),
      youtubeVideoId: clip(input.youtubeVideoId, 64),
      source: input.source || 'user',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

export async function updateContentItem(
  uid: string,
  contentId: string,
  patch: Partial<Omit<ContentItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'source'>>,
): Promise<void> {
  const path = `users/${uid}/content/${contentId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) payload['title'] = clip(patch.title, 140) || 'Untitled video';
  if (patch.hook !== undefined) payload['hook'] = clip(patch.hook, 300);
  if (patch.pillar !== undefined) payload['pillar'] = patch.pillar;
  if (patch.seriesLabel !== undefined) payload['seriesLabel'] = clip(patch.seriesLabel, 80);
  if (patch.format !== undefined) payload['format'] = patch.format;
  if (patch.stage !== undefined) payload['stage'] = patch.stage;
  if (patch.lensFit !== undefined) payload['lensFit'] = patch.lensFit;
  if (patch.lensNote !== undefined) payload['lensNote'] = clip(patch.lensNote, 400);
  if (patch.scriptBody !== undefined) payload['scriptBody'] = clip(patch.scriptBody, 12000);
  if (patch.storyboardSummary !== undefined) payload['storyboardSummary'] = clip(patch.storyboardSummary, 4000);
  if (patch.seoTitleOptions !== undefined) payload['seoTitleOptions'] = clipList(patch.seoTitleOptions, 5, 100);
  if (patch.seoDescription !== undefined) payload['seoDescription'] = clip(patch.seoDescription, 5000);
  if (patch.seoTags !== undefined) payload['seoTags'] = clipList(patch.seoTags, 30, 50);
  if (patch.seoHashtags !== undefined) payload['seoHashtags'] = clipList(patch.seoHashtags, 10, 40);
  if (patch.pinnedComment !== undefined) payload['pinnedComment'] = clip(patch.pinnedComment, 800);
  if (patch.madeForKids !== undefined) payload['madeForKids'] = Boolean(patch.madeForKids);
  if (patch.audienceNote !== undefined) payload['audienceNote'] = clip(patch.audienceNote, 500);
  if (patch.scheduledAt !== undefined) payload['scheduledAt'] = clip(patch.scheduledAt, 64);
  if (patch.videoMediaId !== undefined) payload['videoMediaId'] = clip(patch.videoMediaId, 128);
  if (patch.voiceoverMediaId !== undefined) payload['voiceoverMediaId'] = clip(patch.voiceoverMediaId, 128);
  if (patch.musicMediaId !== undefined) payload['musicMediaId'] = clip(patch.musicMediaId, 128);
  if (patch.thumbnailMediaId !== undefined) payload['thumbnailMediaId'] = clip(patch.thumbnailMediaId, 128);
  if (patch.youtubeVideoId !== undefined) payload['youtubeVideoId'] = clip(patch.youtubeVideoId, 64);
  try {
    await updateDoc(doc(db, 'users', uid, 'content', contentId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContentItem(uid: string, contentId: string): Promise<void> {
  const path = `users/${uid}/content/${contentId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'content', contentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Media Assets ----------
export async function saveMediaAssetRecord(
  uid: string,
  asset: Omit<MediaAsset, 'id' | 'ownerId' | 'createdAt'>,
): Promise<string> {
  const colPath = `users/${uid}/media`;
  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'media'), {
      ownerId: uid,
      assetId: clip(asset.assetId, 128),
      kind: asset.kind,
      label: clip(asset.label, 140) || 'Generated asset',
      mimeType: clip(asset.mimeType, 80) || 'application/octet-stream',
      aspectRatio: clip(asset.aspectRatio, 16),
      prompt: clip(asset.prompt, 1200),
      contentItemId: clip(asset.contentItemId, 128),
      url: clip(asset.url, 300),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

// ---------- Partner Messages ----------
export async function savePartnerMessage(
  uid: string,
  role: PartnerMessage['role'],
  content: string,
): Promise<void> {
  const colPath = `users/${uid}/partnerMessages`;
  try {
    await addDoc(collection(db, 'users', uid, 'partnerMessages'), {
      ownerId: uid,
      role,
      content: clip(content, 6000) || ' ',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

// ---------- Analytics Snapshots & Reports ----------
export async function saveAnalyticsSnapshot(
  uid: string,
  input: Omit<AnalyticsSnapshot, 'id' | 'ownerId' | 'createdAt'>,
): Promise<void> {
  const colPath = `users/${uid}/analyticsSnapshots`;
  try {
    await addDoc(collection(db, 'users', uid, 'analyticsSnapshots'), {
      ownerId: uid,
      date: input.date,
      source: input.source,
      subscribers: Math.max(0, Math.round(input.subscribers)),
      publicWatchHours365: Math.max(0, Number(input.publicWatchHours365)),
      shortsViews90: Math.max(0, Math.round(input.shortsViews90)),
      totalViews: Math.max(0, Math.round(input.totalViews)),
      publicUploads90: Math.max(0, Math.round(input.publicUploads90)),
      note: clip(input.note, 400),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

export async function savePartnerReport(
  uid: string,
  report: Omit<PartnerReport, 'id' | 'ownerId' | 'createdAt'>,
): Promise<void> {
  const colPath = `users/${uid}/partnerReports`;
  try {
    await addDoc(collection(db, 'users', uid, 'partnerReports'), {
      ownerId: uid,
      title: clip(report.title, 140) || 'Weekly Channel Review',
      periodLabel: clip(report.periodLabel, 64),
      dataSource: report.dataSource,
      summary: clip(report.summary, 1000) || 'Review completed.',
      wins: clipList(report.wins, 10, 240),
      adjustments: clipList(report.adjustments, 10, 240),
      nextWeekPlan: clipList(report.nextWeekPlan, 10, 240),
      monetizationNote: clip(report.monetizationNote, 800),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

export async function loadChannelReports(uid: string): Promise<PartnerReport[]> {
  const colPath = `users/${uid}/partnerReports`;
  try {
    const q = query(
      collection(db, 'users', uid, 'partnerReports'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PartnerReport, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export type {
  AnalyticsSnapshot,
  ChannelProfile,
  ChecklistItem,
  ContentItem,
  MediaAsset,
  PartnerMessage,
  PartnerReport,
};
