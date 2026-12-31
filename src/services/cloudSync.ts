import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  FRAUD_CATEGORIES,
  INDIAN_REGIONS,
  type FraudCategory,
  type RegionalIncident,
} from '../data/threatData';
import type {
  AnalysisResult,
  TrustedContact,
  WatchlistEntry,
} from '../types/fraud';

export interface CloudHouseholdLink {
  householdId: string;
  householdName: string;
  role: 'owner' | 'caregiver';
}

export interface CloudHouseholdMeta {
  id: string;
  ownerId: string;
  name: string;
  inviteCode: string;
  memberCount: number;
}

export interface CloudHouseholdAlert {
  id: string;
  ownerId: string;
  primaryIdentifier: string;
  detectedType: AnalysisResult['detectedType'];
  riskLevel: 'high' | 'critical';
  score: number;
  verdictTitle: string;
  summary: string;
  reviewed: boolean;
  reviewedBy: string;
  createdAtIso: string;
}

export interface CloudHouseholdMember {
  memberUid: string;
  displayName: string;
  role: 'owner' | 'caregiver';
}

function clampStr(value: string, max: number, fallback = ''): string {
  const clean = value.trim();
  return (clean || fallback).slice(0, max);
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10).replace(/[^a-zA-Z0-9]/g, 'x');
  return `${prefix}-${Date.now()}-${rand}`;
}

export function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function daysSinceIso(iso: string): number {
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < 0) return 0;
  return Math.min(11, Math.floor(ms / 86_400_000));
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(result.user);
  return result.user;
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Guard User', 80, 'Guard User'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Community Threat Radar Sync ----

export function subscribeCommunityReports(
  onReports: (reports: RegionalIncident[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'communityReports';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: RegionalIncident[] = snapshot.docs.map((d) => {
        const data = d.data();
        const createdAt = tsToIso(data.createdAt);
        const rawCat = String(data.category || 'upi_collect');
        const category = (FRAUD_CATEGORIES.some((c) => c.id === rawCat)
          ? rawCat
          : 'upi_collect') as FraudCategory;
        const rawSev = String(data.severity || 'high');
        const severity: 'caution' | 'high' | 'critical' =
          rawSev === 'critical' || rawSev === 'caution' ? rawSev : 'high';
        return {
          id: d.id,
          region: typeof data.region === 'string' ? data.region : INDIAN_REGIONS[0],
          city: typeof data.city === 'string' ? data.city : 'Unknown',
          category,
          severity,
          headline: typeof data.headline === 'string' ? data.headline : 'Community report',
          summary: typeof data.summary === 'string' ? data.summary : '',
          samplePattern: typeof data.samplePattern === 'string' ? data.samplePattern : '',
          reportedCount: typeof data.reportedCount === 'number' ? data.reportedCount : 1,
          avgLossInr: typeof data.avgLossInr === 'number' ? data.avgLossInr : 0,
          daysAgo: daysSinceIso(createdAt),
          source: 'community',
          createdAt,
          authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
        };
      });
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onReports(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function publishCommunityReport(
  user: User,
  payload: Omit<RegionalIncident, 'id' | 'source' | 'daysAgo' | 'createdAt' | 'authorUid'>
): Promise<string> {
  const id = makeDocId('cr');
  const path = `communityReports/${id}`;
  const region = INDIAN_REGIONS.includes(payload.region) ? payload.region : INDIAN_REGIONS[0];
  const category = FRAUD_CATEGORIES.some((c) => c.id === payload.category)
    ? payload.category
    : 'upi_collect';
  const severity: 'caution' | 'high' | 'critical' =
    payload.severity === 'critical' || payload.severity === 'caution' ? payload.severity : 'high';
  const avgLossInr = Math.max(0, Math.min(50_000_000, Math.round(Number(payload.avgLossInr) || 0)));

  try {
    await setDoc(doc(db, 'communityReports', id), {
      authorUid: user.uid,
      isPublic: true,
      region,
      city: clampStr(payload.city, 60, 'Unknown'),
      category,
      severity,
      headline: clampStr(payload.headline, 140, 'Reported scam attempt'),
      summary: clampStr(
        payload.summary || 'Shared by a verified ClearPay Guard community member.',
        320,
        'Community scam report.'
      ),
      samplePattern: clampStr(payload.samplePattern || payload.headline, 280, 'Scam report'),
      reportedCount: 1,
      avgLossInr,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function confirmCommunityReport(user: User, reportId: string): Promise<boolean> {
  const confirmPath = `communityReports/${reportId}/confirmations/${user.uid}`;
  const confirmRef = doc(db, 'communityReports', reportId, 'confirmations', user.uid);
  const reportRef = doc(db, 'communityReports', reportId);

  try {
    const existing = await getDoc(confirmRef);
    if (existing.exists()) return false;

    const batch = writeBatch(db);
    batch.set(confirmRef, {
      voterId: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.update(reportRef, {
      reportedCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, confirmPath);
  }
}

export async function deleteCommunityReport(reportId: string): Promise<void> {
  const path = `communityReports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'communityReports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Household Cloud Sync ----

export async function fetchUserHouseholdLinks(uid: string): Promise<CloudHouseholdLink[]> {
  const path = `users/${uid}/householdLinks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'householdLinks'),
      where('ownerId', '==', uid),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        householdId: d.id,
        householdName: typeof data.householdName === 'string' ? data.householdName : 'Household',
        role: data.role === 'owner' ? 'owner' : 'caregiver',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchHouseholdMeta(householdId: string): Promise<CloudHouseholdMeta | null> {
  const path = `households/${householdId}`;
  try {
    const snap = await getDoc(doc(db, 'households', householdId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      ownerId: String(data.ownerId || ''),
      name: String(data.name || 'Household'),
      inviteCode: String(data.inviteCode || ''),
      memberCount: Number(data.memberCount || 1),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createCloudHousehold(
  user: User,
  name: string
): Promise<CloudHouseholdMeta> {
  const householdId = makeDocId('hh');
  const inviteCode = generateInviteCode();
  const cleanName = clampStr(name, 60, 'My Household');
  const displayName = clampStr(user.displayName || user.email?.split('@')[0] || 'Owner', 80, 'Owner');

  const batch = writeBatch(db);
  batch.set(doc(db, 'households', householdId), {
    ownerId: user.uid,
    name: cleanName,
    inviteCode,
    memberCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'households', householdId, 'members', user.uid), {
    memberUid: user.uid,
    displayName,
    role: 'owner',
    inviteCode,
    joinedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'householdInvites', inviteCode), {
    ownerId: user.uid,
    householdId,
    householdName: cleanName,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', user.uid, 'householdLinks', householdId), {
    ownerId: user.uid,
    householdId,
    householdName: cleanName,
    role: 'owner',
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      id: householdId,
      ownerId: user.uid,
      name: cleanName,
      inviteCode,
      memberCount: 1,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `households/${householdId}`);
  }
}

export async function joinCloudHouseholdByCode(
  user: User,
  rawCode: string
): Promise<{ householdId: string; householdName: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 8 || code.length > 12) {
    throw new Error('Enter the 8-character household invite code.');
  }

  const invitePath = `householdInvites/${code}`;
  let householdId = '';
  let householdName = 'Shared Household';

  try {
    const inviteSnap = await getDoc(doc(db, 'householdInvites', code));
    if (!inviteSnap.exists()) {
      throw new Error('Invite code not found. Double-check the code with your family owner.');
    }
    const data = inviteSnap.data();
    householdId = String(data.householdId || '');
    householdName = String(data.householdName || 'Shared Household');
  } catch (error) {
    if (error instanceof Error && error.message.includes('Invite code not found')) throw error;
    handleFirestoreError(error, OperationType.GET, invitePath);
  }

  const displayName = clampStr(
    user.displayName || user.email?.split('@')[0] || 'Caregiver',
    80,
    'Caregiver'
  );

  // If already a member, just ensure link exists
  const memberRef = doc(db, 'households', householdId, 'members', user.uid);
  try {
    const existingMember = await getDoc(memberRef);
    if (existingMember.exists()) {
      await setDoc(doc(db, 'users', user.uid, 'householdLinks', householdId), {
        ownerId: user.uid,
        householdId,
        householdName,
        role: existingMember.data().role === 'owner' ? 'owner' : 'caregiver',
        joinedAt: serverTimestamp(),
      });
      return { householdId, householdName };
    }
  } catch {
    // Proceed to join batch
  }

  const batch = writeBatch(db);
  batch.set(memberRef, {
    memberUid: user.uid,
    displayName,
    role: 'caregiver',
    inviteCode: code,
    joinedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'households', householdId), {
    memberCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', user.uid, 'householdLinks', householdId), {
    ownerId: user.uid,
    householdId,
    householdName,
    role: 'caregiver',
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { householdId, householdName };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `households/${householdId}/members/${user.uid}`);
  }
}

export async function renameCloudHousehold(
  uid: string,
  householdId: string,
  newName: string
): Promise<void> {
  const cleanName = clampStr(newName, 60, 'My Household');
  const path = `households/${householdId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'households', householdId), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'householdLinks', householdId), {
      householdName: cleanName,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeHouseholdCollections(
  householdId: string,
  callbacks: {
    onContacts: (contacts: TrustedContact[]) => void;
    onAlerts: (alerts: CloudHouseholdAlert[]) => void;
    onWatchlist: (entries: WatchlistEntry[]) => void;
    onMembers: (members: CloudHouseholdMember[]) => void;
  },
  onError: (err: unknown) => void
): () => void {
  const base = `households/${householdId}`;
  const wrapErr = (sub: string) => (error: unknown) => {
    try {
      handleFirestoreError(error, OperationType.LIST, `${base}/${sub}`);
    } catch (wrapped) {
      onError(wrapped);
    }
  };

  const unsubContacts = onSnapshot(
    query(collection(db, base, 'contacts'), limit(40)),
    (snap) => {
      callbacks.onContacts(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            relation: String(data.relation || 'Family'),
            phone: String(data.phone || ''),
            email: String(data.email || ''),
          };
        })
      );
    },
    wrapErr('contacts')
  );

  const unsubAlerts = onSnapshot(
    query(collection(db, base, 'alerts'), limit(50)),
    (snap) => {
      const items: CloudHouseholdAlert[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || ''),
          primaryIdentifier: String(data.primaryIdentifier || ''),
          detectedType: (['upi', 'call', 'message', 'url'].includes(String(data.detectedType))
            ? data.detectedType
            : 'message') as AnalysisResult['detectedType'],
          riskLevel: data.riskLevel === 'critical' ? 'critical' : 'high',
          score: Number(data.score || 0),
          verdictTitle: String(data.verdictTitle || ''),
          summary: String(data.summary || ''),
          reviewed: Boolean(data.reviewed),
          reviewedBy: String(data.reviewedBy || ''),
          createdAtIso: tsToIso(data.createdAt),
        };
      });
      items.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      callbacks.onAlerts(items);
    },
    wrapErr('alerts')
  );

  const unsubWatchlist = onSnapshot(
    query(collection(db, base, 'watchlist'), limit(60)),
    (snap) => {
      callbacks.onWatchlist(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            value: String(data.value || ''),
            normalizedValue: String(data.normalizedValue || ''),
            entityType: (['upi', 'phone', 'domain'].includes(String(data.entityType))
              ? data.entityType
              : 'upi') as WatchlistEntry['entityType'],
            status: data.status === 'trusted' ? 'trusted' : 'blocked',
            label: String(data.label || ''),
            notes: String(data.notes || ''),
            addedAt: tsToIso(data.createdAt),
          };
        })
      );
    },
    wrapErr('watchlist')
  );

  const unsubMembers = onSnapshot(
    query(collection(db, base, 'members'), limit(25)),
    (snap) => {
      callbacks.onMembers(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            memberUid: d.id,
            displayName: String(data.displayName || 'Member'),
            role: data.role === 'owner' ? 'owner' : 'caregiver',
          };
        })
      );
    },
    wrapErr('members')
  );

  return () => {
    unsubContacts();
    unsubAlerts();
    unsubWatchlist();
    unsubMembers();
  };
}

export async function addCloudContact(
  user: User,
  householdId: string,
  contact: Omit<TrustedContact, 'id'>
): Promise<void> {
  const id = makeDocId('ct');
  const path = `households/${householdId}/contacts/${id}`;
  const phone = clampStr(contact.phone, 32);
  const email = clampStr(contact.email, 120);
  if (!phone && !email) throw new Error('Provide a phone number or email.');

  try {
    await setDoc(doc(db, 'households', householdId, 'contacts', id), {
      ownerId: user.uid,
      name: clampStr(contact.name, 80, 'Caregiver'),
      relation: clampStr(contact.relation, 40, 'Family'),
      phone,
      email,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudContact(householdId: string, contactId: string): Promise<void> {
  const path = `households/${householdId}/contacts/${contactId}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'contacts', contactId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function pushCloudAlert(
  user: User,
  householdId: string,
  result: AnalysisResult
): Promise<void> {
  if (result.riskLevel !== 'high' && result.riskLevel !== 'critical') return;
  const id = result.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || makeDocId('al');
  const path = `households/${householdId}/alerts/${id}`;
  try {
    await setDoc(doc(db, 'households', householdId, 'alerts', id), {
      ownerId: user.uid,
      primaryIdentifier: clampStr(result.primaryIdentifier, 180, 'Flagged item'),
      detectedType: result.detectedType,
      riskLevel: result.riskLevel,
      score: Math.max(0, Math.min(100, Math.round(result.score))),
      verdictTitle: clampStr(result.verdictTitle, 140, 'High-risk check'),
      summary: clampStr(result.summary, 320),
      reviewed: false,
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleCloudAlertReviewed(
  user: User,
  householdId: string,
  alertId: string,
  nextReviewed: boolean
): Promise<void> {
  const path = `households/${householdId}/alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'households', householdId, 'alerts', alertId), {
      reviewed: nextReviewed,
      reviewedBy: nextReviewed ? user.uid : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertCloudWatchlistEntry(
  user: User,
  householdId: string,
  entry: Omit<WatchlistEntry, 'id' | 'addedAt'> & { id?: string }
): Promise<void> {
  const id = (entry.id || makeDocId('wl')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const path = `households/${householdId}/watchlist/${id}`;
  try {
    const ref = doc(db, 'households', householdId, 'watchlist', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        status: entry.status,
        label: clampStr(entry.label, 120),
        notes: clampStr(entry.notes, 240),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: user.uid,
        value: clampStr(entry.value, 180, 'identifier'),
        normalizedValue: clampStr(entry.normalizedValue, 180, 'identifier'),
        entityType: entry.entityType,
        status: entry.status,
        label: clampStr(entry.label, 120),
        notes: clampStr(entry.notes, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudWatchlistEntry(
  householdId: string,
  entryId: string
): Promise<void> {
  const path = `households/${householdId}/watchlist/${entryId}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'watchlist', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
