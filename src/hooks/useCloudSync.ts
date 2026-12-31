import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, formatCloudError, testConnection } from '../services/firebase';
import {
  addCloudContact,
  confirmCommunityReport,
  createCloudHousehold,
  deleteCloudContact,
  deleteCloudWatchlistEntry,
  deleteCommunityReport,
  fetchHouseholdMeta,
  fetchUserHouseholdLinks,
  joinCloudHouseholdByCode,
  publishCommunityReport,
  pushCloudAlert,
  renameCloudHousehold,
  signInWithGoogle,
  signOutCloud,
  subscribeCommunityReports,
  subscribeHouseholdCollections,
  toggleCloudAlertReviewed,
  upsertCloudWatchlistEntry,
  type CloudHouseholdAlert,
  type CloudHouseholdLink,
  type CloudHouseholdMember,
  type CloudHouseholdMeta,
} from '../services/cloudSync';
import type { RegionalIncident } from '../data/threatData';
import type { AnalysisResult, TrustedContact, WatchlistEntry } from '../types/fraud';

const ACTIVE_HOUSEHOLD_KEY = 'clearpay_guard_active_household_v1';

export function useCloudSync(onNotify: (msg: string) => void) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [communityReports, setCommunityReports] = useState<RegionalIncident[]>([]);
  const [communityStatus, setCommunityStatus] = useState<'connecting' | 'live' | 'error'>('connecting');
  const [communityError, setCommunityError] = useState('');

  const [householdLinks, setHouseholdLinks] = useState<CloudHouseholdLink[]>([]);
  const [activeHouseholdId, setActiveHouseholdId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(ACTIVE_HOUSEHOLD_KEY);
    } catch {
      return null;
    }
  });
  const [activeHouseholdMeta, setActiveHouseholdMeta] = useState<CloudHouseholdMeta | null>(null);
  const [cloudContacts, setCloudContacts] = useState<TrustedContact[]>([]);
  const [cloudAlerts, setCloudAlerts] = useState<CloudHouseholdAlert[]>([]);
  const [cloudWatchlist, setCloudWatchlist] = useState<WatchlistEntry[]>([]);
  const [cloudMembers, setCloudMembers] = useState<CloudHouseholdMember[]>([]);
  const [householdError, setHouseholdError] = useState('');
  const [householdBusy, setHouseholdBusy] = useState(false);

  // Startup connectivity check + auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Public community reports live feed (non-PII, bounded to 50 docs)
  useEffect(() => {
    const unsub = subscribeCommunityReports(
      (reports) => {
        setCommunityReports(reports);
        setCommunityStatus('live');
        setCommunityError('');
      },
      (err) => {
        setCommunityStatus('error');
        setCommunityError(formatCloudError(err));
      }
    );
    return unsub;
  }, []);

  // Persist active household selection
  useEffect(() => {
    try {
      if (activeHouseholdId) {
        window.localStorage.setItem(ACTIVE_HOUSEHOLD_KEY, activeHouseholdId);
      } else {
        window.localStorage.removeItem(ACTIVE_HOUSEHOLD_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeHouseholdId]);

  const uid = user?.uid || null;

  // Load user's household links when authenticated
  const refreshHouseholdLinks = useCallback(async (userId: string) => {
    try {
      const links = await fetchUserHouseholdLinks(userId);
      setHouseholdLinks(links);
      setActiveHouseholdId((prev) => {
        if (prev && links.some((l) => l.householdId === prev)) return prev;
        return links[0]?.householdId || null;
      });
      setHouseholdError('');
    } catch (err) {
      setHouseholdError(formatCloudError(err));
    }
  }, []);

  useEffect(() => {
    if (!authReady || !uid) {
      setHouseholdLinks([]);
      setActiveHouseholdMeta(null);
      setCloudContacts([]);
      setCloudAlerts([]);
      setCloudWatchlist([]);
      setCloudMembers([]);
      return;
    }
    void refreshHouseholdLinks(uid);
  }, [authReady, uid, refreshHouseholdLinks]);

  // Subscribe to active household's collections in real time
  useEffect(() => {
    if (!authReady || !uid || !activeHouseholdId) {
      setActiveHouseholdMeta(null);
      return;
    }

    let cancelled = false;
    void fetchHouseholdMeta(activeHouseholdId)
      .then((meta) => {
        if (!cancelled) setActiveHouseholdMeta(meta);
      })
      .catch((err) => {
        if (!cancelled) setHouseholdError(formatCloudError(err));
      });

    const unsub = subscribeHouseholdCollections(
      activeHouseholdId,
      {
        onContacts: setCloudContacts,
        onAlerts: setCloudAlerts,
        onWatchlist: setCloudWatchlist,
        onMembers: setCloudMembers,
      },
      (err) => {
        setHouseholdError(formatCloudError(err));
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, activeHouseholdId]);

  const signIn = useCallback(async () => {
    setAuthBusy(true);
    setHouseholdError('');
    try {
      const signedIn = await signInWithGoogle();
      onNotify(`Signed in as ${signedIn.displayName || signedIn.email}. Cloud sync is active.`);
    } catch (err) {
      onNotify(formatCloudError(err));
    } finally {
      setAuthBusy(false);
    }
  }, [onNotify]);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutCloud();
      setActiveHouseholdId(null);
      onNotify('Signed out. Local data remains available on this device.');
    } catch (err) {
      onNotify(formatCloudError(err));
    } finally {
      setAuthBusy(false);
    }
  }, [onNotify]);

  const publishReport = useCallback(
    async (
      payload: Omit<RegionalIncident, 'id' | 'source' | 'daysAgo' | 'createdAt' | 'authorUid'>
    ): Promise<boolean> => {
      if (!user) return false;
      try {
        await publishCommunityReport(user, payload);
        onNotify(`Published report for ${payload.city}, ${payload.region} to live Threat Radar.`);
        return true;
      } catch (err) {
        onNotify(formatCloudError(err));
        return false;
      }
    },
    [user, onNotify]
  );

  const confirmReport = useCallback(
    async (reportId: string) => {
      if (!user) {
        onNotify('Sign in with Google to confirm community reports.');
        return;
      }
      try {
        const added = await confirmCommunityReport(user, reportId);
        onNotify(added ? 'Confirmed report sighting (+1).' : 'You already confirmed this report.');
      } catch (err) {
        onNotify(formatCloudError(err));
      }
    },
    [user, onNotify]
  );

  const removeReport = useCallback(
    async (reportId: string) => {
      if (!user) return;
      try {
        await deleteCommunityReport(reportId);
        onNotify('Deleted your community report.');
      } catch (err) {
        onNotify(formatCloudError(err));
      }
    },
    [user, onNotify]
  );

  const createHousehold = useCallback(
    async (name: string) => {
      if (!user) return;
      setHouseholdBusy(true);
      setHouseholdError('');
      try {
        const meta = await createCloudHousehold(user, name);
        await refreshHouseholdLinks(user.uid);
        setActiveHouseholdId(meta.id);
        setActiveHouseholdMeta(meta);
        onNotify(`Created synced household "${meta.name}". Share invite code ${meta.inviteCode}.`);
      } catch (err) {
        setHouseholdError(formatCloudError(err));
      } finally {
        setHouseholdBusy(false);
      }
    },
    [user, refreshHouseholdLinks, onNotify]
  );

  const joinHousehold = useCallback(
    async (code: string) => {
      if (!user) return;
      setHouseholdBusy(true);
      setHouseholdError('');
      try {
        const joined = await joinCloudHouseholdByCode(user, code);
        await refreshHouseholdLinks(user.uid);
        setActiveHouseholdId(joined.householdId);
        onNotify(`Joined household "${joined.householdName}".`);
      } catch (err) {
        setHouseholdError(formatCloudError(err));
      } finally {
        setHouseholdBusy(false);
      }
    },
    [user, refreshHouseholdLinks, onNotify]
  );

  const renameHousehold = useCallback(
    async (name: string) => {
      if (!user || !activeHouseholdId) return;
      try {
        await renameCloudHousehold(user.uid, activeHouseholdId, name);
        setActiveHouseholdMeta((prev) => (prev ? { ...prev, name } : prev));
        setHouseholdLinks((prev) =>
          prev.map((l) => (l.householdId === activeHouseholdId ? { ...l, householdName: name } : l))
        );
        onNotify('Updated shared household name.');
      } catch (err) {
        setHouseholdError(formatCloudError(err));
      }
    },
    [user, activeHouseholdId, onNotify]
  );

  const addContact = useCallback(
    async (contact: Omit<TrustedContact, 'id'>) => {
      if (!user || !activeHouseholdId) return false;
      try {
        await addCloudContact(user, activeHouseholdId, contact);
        onNotify(`Synced caregiver ${contact.name} to household.`);
        return true;
      } catch (err) {
        setHouseholdError(formatCloudError(err));
        return false;
      }
    },
    [user, activeHouseholdId, onNotify]
  );

  const removeContact = useCallback(
    async (contactId: string) => {
      if (!activeHouseholdId) return false;
      try {
        await deleteCloudContact(activeHouseholdId, contactId);
        onNotify('Removed caregiver from shared household.');
        return true;
      } catch (err) {
        setHouseholdError(formatCloudError(err));
        return false;
      }
    },
    [activeHouseholdId, onNotify]
  );

  const shareAlert = useCallback(
    async (result: AnalysisResult) => {
      if (!user || !activeHouseholdId) return;
      if (result.riskLevel !== 'high' && result.riskLevel !== 'critical') return;
      try {
        await pushCloudAlert(user, activeHouseholdId, result);
      } catch (err) {
        setHouseholdError(formatCloudError(err));
      }
    },
    [user, activeHouseholdId]
  );

  const toggleAlertReviewed = useCallback(
    async (alertId: string, nextReviewed: boolean) => {
      if (!user || !activeHouseholdId) return false;
      try {
        await toggleCloudAlertReviewed(user, activeHouseholdId, alertId, nextReviewed);
        return true;
      } catch (err) {
        setHouseholdError(formatCloudError(err));
        return false;
      }
    },
    [user, activeHouseholdId]
  );

  const upsertWatchlist = useCallback(
    async (entry: Omit<WatchlistEntry, 'id' | 'addedAt'> & { id?: string }) => {
      if (!user || !activeHouseholdId) return;
      try {
        await upsertCloudWatchlistEntry(user, activeHouseholdId, entry);
      } catch (err) {
        setHouseholdError(formatCloudError(err));
      }
    },
    [user, activeHouseholdId]
  );

  const removeWatchlist = useCallback(
    async (entryId: string) => {
      if (!activeHouseholdId) return;
      try {
        await deleteCloudWatchlistEntry(activeHouseholdId, entryId);
      } catch (err) {
        setHouseholdError(formatCloudError(err));
      }
    },
    [activeHouseholdId]
  );

  return {
    authReady,
    user,
    authBusy,
    signIn,
    signOutUser,
    communityReports,
    communityStatus,
    communityError,
    publishReport,
    confirmReport,
    removeReport,
    householdLinks,
    activeHouseholdId,
    setActiveHouseholdId,
    activeHouseholdMeta,
    cloudContacts,
    cloudAlerts,
    cloudWatchlist,
    cloudMembers,
    householdError,
    householdBusy,
    createHousehold,
    joinHousehold,
    renameHousehold,
    addContact,
    removeContact,
    shareAlert,
    toggleAlertReviewed,
    upsertWatchlist,
    removeWatchlist,
  };
}
