import type { AnalysisResult, TrustedContact, WatchlistEntry } from '../types/fraud';

export const REVIEWED_ALERTS_KEY = 'clearpay_guard_reviewed_alerts_v1';
export const HOUSEHOLD_NAME_KEY = 'clearpay_guard_household_name_v1';

export interface HouseholdSnapshot {
  version: 1;
  householdName: string;
  exportedAt: string;
  contacts: TrustedContact[];
  watchlist: WatchlistEntry[];
  highRiskChecks: Array<{
    id: string;
    timestamp: string;
    primaryIdentifier: string;
    detectedType: AnalysisResult['detectedType'];
    riskLevel: AnalysisResult['riskLevel'];
    score: number;
    verdictTitle: string;
    summary: string;
  }>;
}

export function loadReviewedAlertIds(): string[] {
  try {
    const raw = window.localStorage.getItem(REVIEWED_ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveReviewedAlertIds(ids: string[]): void {
  try {
    window.localStorage.setItem(REVIEWED_ALERTS_KEY, JSON.stringify(ids.slice(0, 200)));
  } catch {
    // Ignore storage errors
  }
}

export function loadHouseholdName(): string {
  try {
    return window.localStorage.getItem(HOUSEHOLD_NAME_KEY) || 'My Household';
  } catch {
    return 'My Household';
  }
}

export function saveHouseholdName(name: string): void {
  try {
    window.localStorage.setItem(HOUSEHOLD_NAME_KEY, name.slice(0, 60));
  } catch {
    // Ignore storage errors
  }
}

export function buildHouseholdSnapshot(
  householdName: string,
  contacts: TrustedContact[],
  watchlist: WatchlistEntry[],
  history: AnalysisResult[]
): HouseholdSnapshot {
  const highRiskChecks = history
    .filter((item) => item.riskLevel === 'high' || item.riskLevel === 'critical')
    .slice(0, 40)
    .map((item) => ({
      id: item.id,
      timestamp: item.timestamp,
      primaryIdentifier: item.primaryIdentifier,
      detectedType: item.detectedType,
      riskLevel: item.riskLevel,
      score: item.score,
      verdictTitle: item.verdictTitle,
      summary: item.summary,
    }));

  return {
    version: 1,
    householdName: householdName.trim() || 'My Household',
    exportedAt: new Date().toISOString(),
    contacts,
    watchlist,
    highRiskChecks,
  };
}

export function parseHouseholdSnapshot(raw: string): {
  snapshot?: HouseholdSnapshot;
  error?: string;
} {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || data.version !== 1) {
      return { error: 'Not a valid ClearPay Guard household snapshot file.' };
    }
    if (!Array.isArray(data.contacts) || !Array.isArray(data.watchlist)) {
      return { error: 'Snapshot is missing contacts or watchlist arrays.' };
    }
    return {
      snapshot: {
        version: 1,
        householdName:
          typeof data.householdName === 'string' && data.householdName.trim()
            ? data.householdName.trim().slice(0, 60)
            : 'Shared Household',
        exportedAt:
          typeof data.exportedAt === 'string' ? data.exportedAt : new Date().toISOString(),
        contacts: data.contacts.filter(
          (c: unknown): c is TrustedContact =>
            !!c &&
            typeof c === 'object' &&
            typeof (c as TrustedContact).name === 'string' &&
            typeof (c as TrustedContact).phone === 'string'
        ),
        watchlist: data.watchlist.filter(
          (w: unknown): w is WatchlistEntry =>
            !!w &&
            typeof w === 'object' &&
            typeof (w as WatchlistEntry).value === 'string' &&
            typeof (w as WatchlistEntry).normalizedValue === 'string' &&
            ((w as WatchlistEntry).status === 'blocked' ||
              (w as WatchlistEntry).status === 'trusted')
        ),
        highRiskChecks: Array.isArray(data.highRiskChecks) ? data.highRiskChecks : [],
      },
    };
  } catch {
    return { error: 'Could not read JSON file. Please pick a valid household snapshot.' };
  }
}
