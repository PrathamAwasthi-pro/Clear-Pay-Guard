import {
  REFERENCE_FRAUD_DB,
  type FraudDbEntry,
} from '../data/fraudDatabase';
import type { RegionalIncident } from '../data/threatData';

export interface ScamDatabaseMatch {
  id: string;
  source: 'reference_db' | 'community_verified' | 'community_reported';
  entityType: 'upi' | 'phone' | 'domain' | 'sender' | 'pattern';
  matchedValue: string;
  category: string;
  severity: 'high' | 'critical';
  title: string;
  summary: string;
  reportCount: number;
  region?: string;
}

const PHONE_REGEX = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d[\d\s.-]{6,14}\d/g;
const UPI_REGEX = /[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}/g;
const DOMAIN_REGEX = /(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:\/[^\s<>()"']*)?/gi;

export function extractComparableTokens(text: string): {
  upis: string[];
  phones: string[];
  phoneTails: string[];
  domains: string[];
  upperText: string;
} {
  const trimmed = text.trim();
  const upiSet = new Set<string>();
  const phoneSet = new Set<string>();
  const tailSet = new Set<string>();
  const domainSet = new Set<string>();

  // Extract UPI pa= parameter if upi:// URI present
  const paMatches = trimmed.matchAll(/[?&]pa=([^&\s#]+)/gi);
  for (const m of paMatches) {
    try {
      upiSet.add(decodeURIComponent(m[1]).trim().toLowerCase());
    } catch {
      upiSet.add(m[1].trim().toLowerCase());
    }
  }

  for (const m of trimmed.match(UPI_REGEX) || []) {
    const lower = m.toLowerCase();
    const handle = lower.split('@')[1] || '';
    const isWebmail =
      /\.(com|org|net|in|co|io|gov|edu)$/.test(handle) ||
      ['gmail', 'yahoo', 'outlook', 'hotmail', 'icloud', 'proton'].some((e) =>
        handle.includes(e)
      );
    if (!isWebmail) upiSet.add(lower);
  }

  for (const m of trimmed.match(PHONE_REGEX) || []) {
    const digits = m.replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 15) {
      phoneSet.add(m.trim().startsWith('+') ? `+${digits}` : digits);
      if (digits.length >= 10) {
        tailSet.add(digits.slice(-10));
      }
    }
  }

  let dm: RegExpExecArray | null;
  DOMAIN_REGEX.lastIndex = 0;
  while ((dm = DOMAIN_REGEX.exec(trimmed)) !== null) {
    const host = dm[1].toLowerCase().replace(/^www\./, '');
    if (host.includes('.') && !/^\d+\.\d+$/.test(host)) {
      domainSet.add(host);
    }
  }

  return {
    upis: Array.from(upiSet),
    phones: Array.from(phoneSet),
    phoneTails: Array.from(tailSet),
    domains: Array.from(domainSet),
    upperText: trimmed.toUpperCase(),
  };
}

function entryMatchesTokens(
  entry: FraudDbEntry,
  tokens: ReturnType<typeof extractComparableTokens>
): boolean {
  const norm = entry.value.trim().toLowerCase();
  if (entry.type === 'upi') {
    return tokens.upis.some((u) => u === norm);
  }
  if (entry.type === 'phone') {
    const dbDigits = norm.replace(/\D/g, '');
    const dbTail = dbDigits.length >= 10 ? dbDigits.slice(-10) : '';
    return (
      tokens.phones.some((p) => p.replace(/\D/g, '') === dbDigits) ||
      (dbTail !== '' && tokens.phoneTails.includes(dbTail))
    );
  }
  if (entry.type === 'domain') {
    return tokens.domains.some((d) => d === norm || d.endsWith(`.${norm}`));
  }
  // sender header (exact word boundary match to avoid false positives)
  const escaped = entry.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^A-Z0-9])${escaped.toUpperCase()}(?:$|[^A-Z0-9])`).test(
    tokens.upperText
  );
}

export function matchScamDatabases(
  rawInput: string,
  communityReports: RegionalIncident[] = [],
  referenceDb: FraudDbEntry[] = REFERENCE_FRAUD_DB
): ScamDatabaseMatch[] {
  const trimmed = rawInput.trim();
  if (trimmed.length < 4) return [];

  const tokens = extractComparableTokens(trimmed);
  const matches: ScamDatabaseMatch[] = [];
  const seenKeys = new Set<string>();

  // 1. Check reference scam intelligence database
  for (const entry of referenceDb) {
    if (entryMatchesTokens(entry, tokens)) {
      const key = `ref:${entry.type}:${entry.value.toLowerCase()}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      matches.push({
        id: entry.id,
        source: 'reference_db',
        entityType: entry.type,
        matchedValue: entry.value,
        category: entry.category,
        severity: entry.severity,
        title: `Known Scam DB Match · ${entry.category}`,
        summary: entry.summary,
        reportCount: 1,
      });
    }
  }

  // 2. Check live community-reported & verified incidents
  for (const report of communityReports) {
    if (report.source !== 'community' && report.source !== 'local') continue;
    const sample = (report.samplePattern || '').trim();
    if (sample.length < 5) continue;

    const repTokens = extractComparableTokens(sample);
    let matchedVal = '';
    let entityType: ScamDatabaseMatch['entityType'] = 'pattern';

    const matchedUpi = tokens.upis.find((u) => repTokens.upis.includes(u));
    if (matchedUpi) {
      matchedVal = matchedUpi;
      entityType = 'upi';
    }

    if (!matchedVal) {
      const matchedTail = tokens.phoneTails.find((t) => repTokens.phoneTails.includes(t));
      if (matchedTail) {
        matchedVal =
          tokens.phones.find((p) => p.replace(/\D/g, '').endsWith(matchedTail)) ||
          matchedTail;
        entityType = 'phone';
      }
    }

    if (!matchedVal) {
      const matchedDomain = tokens.domains.find((d) =>
        repTokens.domains.some((rd) => d === rd || d.endsWith(`.${rd}`))
      );
      if (matchedDomain) {
        matchedVal = matchedDomain;
        entityType = 'domain';
      }
    }

    if (matchedVal) {
      const isVerified = report.reportedCount >= 2;
      const key = `comm:${entityType}:${matchedVal.toLowerCase()}:${report.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      matches.push({
        id: report.id,
        source: isVerified ? 'community_verified' : 'community_reported',
        entityType,
        matchedValue: matchedVal,
        category: report.category.replace('_', ' '),
        severity: report.severity === 'critical' ? 'critical' : 'high',
        title: isVerified
          ? `Community Verified Alert (${report.reportedCount} reports)`
          : 'Reported in Community Alert Feed',
        summary: `${report.headline} (${report.city}, ${report.region}).`,
        reportCount: report.reportedCount,
        region: `${report.city}, ${report.region}`,
      });
    }
  }

  return matches;
}

export function getVerificationTier(
  incident: Pick<RegionalIncident, 'source' | 'reportedCount'>
): 'verified' | 'corroborated' | 'reported' | 'reference' {
  if (incident.source === 'reference') return 'reference';
  if (incident.reportedCount >= 3) return 'verified';
  if (incident.reportedCount >= 2) return 'corroborated';
  return 'reported';
}

export function inferAlertVector(incident: RegionalIncident): 'spoofed_number' | 'upi' | 'impersonation_sms' | 'phishing_link' {
  if (incident.category === 'upi_collect') return 'upi';
  if (incident.category === 'digital_arrest') return 'spoofed_number';
  if (incident.category === 'apk_remote') return 'phishing_link';
  const sample = `${incident.samplePattern} ${incident.headline}`.toLowerCase();
  if (sample.includes('upi://') || /[a-z0-9._-]+@[a-z]{2,}/i.test(sample)) return 'upi';
  if (/^\+?\d[\d\s()-]{6,}$/.test(incident.samplePattern.trim())) return 'spoofed_number';
  if (/https?:\/\/|\.xyz|\.top|\.apk/i.test(sample)) return 'phishing_link';
  return 'impersonation_sms';
}

export interface AlertFeedFilter {
  search: string;
  vector: 'all' | 'spoofed_number' | 'upi' | 'impersonation_sms' | 'phishing_link';
  status: 'all' | 'verified' | 'community' | 'reference';
  region: string;
}

export function filterAlertFeed(
  incidents: RegionalIncident[],
  filter: AlertFeedFilter
): RegionalIncident[] {
  const q = filter.search.trim().toLowerCase();
  return incidents
    .filter((inc) => {
      if (filter.region !== 'all' && inc.region !== filter.region) return false;
      if (filter.vector !== 'all' && inferAlertVector(inc) !== filter.vector) return false;
      if (filter.status === 'verified') {
        if (inc.source === 'reference' || inc.reportedCount < 2) return false;
      } else if (filter.status === 'community') {
        if (inc.source === 'reference') return false;
      } else if (filter.status === 'reference') {
        if (inc.source !== 'reference') return false;
      }
      if (q) {
        const hay = `${inc.headline} ${inc.summary} ${inc.samplePattern} ${inc.city} ${inc.region} ${inc.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => {
      // Live community items first, then higher report count, then recency
      const aLive = a.source === 'community' ? 2 : a.source === 'local' ? 1 : 0;
      const bLive = b.source === 'community' ? 2 : b.source === 'local' ? 1 : 0;
      if (aLive !== bLive) return bLive - aLive;
      if (a.daysAgo !== b.daysAgo) return a.daysAgo - b.daysAgo;
      return b.reportedCount - a.reportedCount;
    });
}
