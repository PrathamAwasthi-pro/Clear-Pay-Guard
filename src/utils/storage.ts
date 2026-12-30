import type { AnalysisResult, WatchlistEntry } from '../types/fraud';
import { buildSeedHistory, SEED_WATCHLIST } from '../data/samples';

const HISTORY_KEY = 'clearpay_guard_history_v1';
const WATCHLIST_KEY = 'clearpay_guard_watchlist_v1';

export function loadHistory(): AnalysisResult[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return buildSeedHistory();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return buildSeedHistory();
    return parsed as AnalysisResult[];
  } catch {
    return buildSeedHistory();
  }
}

export function saveHistory(entries: AnalysisResult[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, 60)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadWatchlist(): WatchlistEntry[] {
  try {
    const raw = window.localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return SEED_WATCHLIST;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return SEED_WATCHLIST;
    return parsed as WatchlistEntry[];
  } catch {
    return SEED_WATCHLIST;
  }
}

export function saveWatchlist(entries: WatchlistEntry[]): void {
  try {
    window.localStorage.setItem(WATCHLIST_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function historyToCsv(entries: AnalysisResult[]): string {
  const escape = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
  const header = ['Timestamp', 'Type', 'Identifier', 'Risk Level', 'Score', 'Verdict', 'Input'];
  const rows = entries.map((e) => [
    e.timestamp,
    e.detectedType,
    e.primaryIdentifier,
    e.riskLevel,
    String(e.score),
    e.verdictTitle,
    e.rawInput.replace(/\s+/g, ' ').slice(0, 200),
  ]);
  return [header, ...rows].map((row) => row.map(escape).join(',')).join('\n');
}
