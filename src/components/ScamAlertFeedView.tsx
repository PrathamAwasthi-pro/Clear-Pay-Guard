import { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  Database,
  ExternalLink,
  Megaphone,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  FRAUD_CATEGORIES,
  INDIAN_REGIONS,
  type FraudCategory,
  type RegionalIncident,
} from '../data/threatData';
import { REFERENCE_FRAUD_DB } from '../data/fraudDatabase';
import {
  filterAlertFeed,
  getVerificationTier,
  inferAlertVector,
  type AlertFeedFilter,
} from '../utils/scamDatabaseMatcher';
import { normalizeEntityValue } from '../utils/analyzer';

export interface AlertReportDraft {
  category: FraudCategory;
  headline: string;
  samplePattern: string;
  summary: string;
}

interface ScamAlertFeedViewProps {
  communityIncidents: RegionalIncident[];
  localIncidents: RegionalIncident[];
  referenceIncidents: RegionalIncident[];
  communityStatus: 'connecting' | 'live' | 'error';
  isSignedIn: boolean;
  currentUserUid: string | null;
  draftReport?: AlertReportDraft | null;
  onClearDraft?: () => void;
  onSignIn: () => void;
  onPublishCommunityReport: (
    incident: Omit<RegionalIncident, 'id' | 'source' | 'daysAgo' | 'createdAt' | 'authorUid'>
  ) => Promise<boolean>;
  onAddLocalIncident: (
    incident: Omit<RegionalIncident, 'id' | 'source' | 'daysAgo' | 'createdAt'>
  ) => void;
  onConfirmCommunityReport: (reportId: string) => void;
  onDeleteCommunityReport: (reportId: string) => void;
  onInspectPattern: (pattern: string) => void;
  onBlockIdentifier: (value: string, entityType: 'upi' | 'phone' | 'domain', label: string) => void;
  onNotify: (msg: string) => void;
}

const VECTOR_OPTIONS: Array<{ id: AlertFeedFilter['vector']; label: string }> = [
  { id: 'all', label: 'All Types' },
  { id: 'spoofed_number', label: 'Spoofed Numbers' },
  { id: 'upi', label: 'UPI Traps' },
  { id: 'impersonation_sms', label: 'Impersonation SMS' },
  { id: 'phishing_link', label: 'Phishing / APK' },
];

const STATUS_OPTIONS: Array<{ id: AlertFeedFilter['status']; label: string }> = [
  { id: 'all', label: 'All Sources' },
  { id: 'verified', label: 'Verified (2+ Reports)' },
  { id: 'community', label: 'Community Reports' },
  { id: 'reference', label: 'Reference Patterns' },
];

const VECTOR_LABELS: Record<Exclude<AlertFeedFilter['vector'], 'all'>, string> = {
  spoofed_number: 'Spoofed Number',
  upi: 'UPI / Refund Trap',
  impersonation_sms: 'Impersonation SMS',
  phishing_link: 'Phishing / APK',
};

function guessBlockType(pattern: string): 'upi' | 'phone' | 'domain' {
  const clean = pattern.trim();
  if (/^upi:\/\//i.test(clean) || /[a-z0-9._-]+@[a-z]{2,}/i.test(clean)) return 'upi';
  if (/^\+?[\d\s().-]{7,18}$/.test(clean)) return 'phone';
  return 'domain';
}

export function ScamAlertFeedView({
  communityIncidents,
  localIncidents,
  referenceIncidents,
  communityStatus,
  isSignedIn,
  currentUserUid,
  draftReport,
  onClearDraft,
  onSignIn,
  onPublishCommunityReport,
  onAddLocalIncident,
  onConfirmCommunityReport,
  onDeleteCommunityReport,
  onInspectPattern,
  onBlockIdentifier,
  onNotify,
}: ScamAlertFeedViewProps) {
  const [showForm, setShowForm] = useState(Boolean(draftReport));
  const [repRegion, setRepRegion] = useState(INDIAN_REGIONS[0]);
  const [repCity, setRepCity] = useState('');
  const [repCategory, setRepCategory] = useState<FraudCategory>(
    draftReport?.category || 'digital_arrest'
  );
  const [repHeadline, setRepHeadline] = useState(draftReport?.headline || '');
  const [repPattern, setRepPattern] = useState(draftReport?.samplePattern || '');
  const [repSummary, setRepSummary] = useState(draftReport?.summary || '');
  const [repLoss, setRepLoss] = useState('');
  const [sharePublic, setSharePublic] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [filter, setFilter] = useState<AlertFeedFilter>({
    search: '',
    vector: 'all',
    status: 'all',
    region: 'all',
  });
  const [showSignatureDb, setShowSignatureDb] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!draftReport) return;
    setShowForm(true);
    setRepCategory(draftReport.category);
    setRepHeadline(draftReport.headline);
    setRepPattern(draftReport.samplePattern);
    setRepSummary(draftReport.summary);
    onClearDraft?.();
  }, [draftReport, onClearDraft]);

  const allAlerts = useMemo(
    () => [...communityIncidents, ...localIncidents, ...referenceIncidents],
    [communityIncidents, localIncidents, referenceIncidents]
  );

  const filteredAlerts = useMemo(
    () => filterAlertFeed(allAlerts, filter),
    [allAlerts, filter]
  );

  const verifiedCommunityCount = useMemo(
    () => communityIncidents.filter((r) => r.reportedCount >= 2).length,
    [communityIncidents]
  );

  const categoryLabel = (id: FraudCategory) =>
    FRAUD_CATEGORIES.find((c) => c.id === id)?.label || id;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repCity.trim()) {
      setFormError('Enter the city or district where this scam occurred.');
      return;
    }
    if (repPattern.trim().length < 4) {
      setFormError('Enter the spoofed phone number, UPI ID, link, or excerpt.');
      return;
    }
    if (repHeadline.trim().length < 4) {
      setFormError('Add a concise headline describing the impersonation attempt.');
      return;
    }

    const parsedLoss = Number(repLoss.replace(/[^\d.]/g, ''));
    const payload = {
      region: repRegion,
      city: repCity.trim(),
      category: repCategory,
      severity: (repCategory === 'digital_arrest' || repCategory === 'apk_remote'
        ? 'critical'
        : 'high') as 'high' | 'critical',
      headline: repHeadline.trim(),
      summary:
        repSummary.trim() ||
        'Reported impersonation attempt — verify independently before responding.',
      samplePattern: repPattern.trim(),
      reportedCount: 1,
      avgLossInr: Number.isFinite(parsedLoss) && parsedLoss > 0 ? Math.round(parsedLoss) : 0,
    };

    if (isSignedIn && sharePublic) {
      setSubmitting(true);
      const ok = await onPublishCommunityReport(payload);
      setSubmitting(false);
      if (!ok) return;
    } else {
      onAddLocalIncident(payload);
    }

    setRepCity('');
    setRepHeadline('');
    setRepPattern('');
    setRepSummary('');
    setRepLoss('');
    setFormError('');
    setShowForm(false);
  };

  const handleCopyPattern = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      onNotify('Copied indicator to clipboard.');
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Could not copy automatically.');
    }
  };

  const handleBlock = (inc: RegionalIncident) => {
    const raw = inc.samplePattern.trim();
    let entityType = guessBlockType(raw);
    let candidate = raw;
    const upiMatch = raw.match(/[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}/);
    const phoneMatch = raw.match(/\+?\d[\d\s().-]{7,16}\d/);
    const domainMatch = raw.match(/(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)/i);

    if (upiMatch) {
      entityType = 'upi';
      candidate = upiMatch[0];
    } else if (phoneMatch) {
      entityType = 'phone';
      candidate = phoneMatch[0].trim();
    } else if (domainMatch) {
      entityType = 'domain';
      candidate = normalizeEntityValue(domainMatch[1], 'domain');
    } else {
      candidate = inc.headline.slice(0, 40);
    }

    onBlockIdentifier(candidate, entityType, inc.headline);
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
            Community Scam Alert Feed
          </h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
            Report new impersonation scripts, spoofed caller IDs, and phishing handles. Browse verified warnings corroborated by other users and scan any indicator instantly.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#162B47] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{showForm ? 'Close Report Form' : 'Report Scam Warning'}</span>
        </button>
      </div>

      {/* Metrics Strip */}
      <section
        aria-label="Community alert summary metrics"
        className="grid grid-cols-1 divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Live Community Reports</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-[#101828] tabular-nums">
            {communityIncidents.length}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            {communityStatus === 'live'
              ? 'Synced live from verified users'
              : 'Connecting to community feed…'}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Corroborated / Verified</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-[#15803D] tabular-nums">
            {verifiedCommunityCount}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            Community reports confirmed by 2+ users
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Known Scam DB Signatures</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums">
            {REFERENCE_FRAUD_DB.length + communityIncidents.length}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            Checked automatically on every Pre-Check
          </p>
        </div>
      </section>

      {/* Report New Impersonation / Spoofed Number Form */}
      {showForm && (
        <section
          aria-label="Report new impersonation attempt or spoofed number"
          className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
                <Megaphone className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                <span>Report Impersonation Attempt or Spoofed Number</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#475467]">
                {isSignedIn
                  ? 'Published warnings appear immediately in the community feed and boost real-time Pre-Check detection. Never include your own phone number, OTP, or bank account.'
                  : 'Sign in with Google to publish live warnings for everyone, or save this report locally on your device.'}
              </p>
            </div>
            {!isSignedIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E3A5F] hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign in to publish live</span>
              </button>
            )}
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-3">
              <label htmlFor="feed-region" className="block text-xs font-medium text-[#344054]">
                State / Region
              </label>
              <select
                id="feed-region"
                value={repRegion}
                onChange={(e) => setRepRegion(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#101828]"
              >
                {INDIAN_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="feed-city" className="block text-xs font-medium text-[#344054]">
                City / District
              </label>
              <input
                id="feed-city"
                type="text"
                value={repCity}
                onChange={(e) => {
                  setRepCity(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="e.g. Bengaluru"
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-sm text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="feed-cat" className="block text-xs font-medium text-[#344054]">
                Scam Type
              </label>
              <select
                id="feed-cat"
                value={repCategory}
                onChange={(e) => setRepCategory(e.target.value as FraudCategory)}
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#101828]"
              >
                {FRAUD_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="feed-loss" className="block text-xs font-medium text-[#344054]">
                Est. Demand (INR, optional)
              </label>
              <input
                id="feed-loss"
                type="text"
                inputMode="decimal"
                value={repLoss}
                onChange={(e) => setRepLoss(e.target.value)}
                placeholder="e.g. 15000"
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-sm text-[#101828] tabular-nums focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="md:col-span-6">
              <label htmlFor="feed-pattern" className="block text-xs font-medium text-[#344054]">
                Spoofed Number, UPI ID, or Phishing Link
              </label>
              <input
                id="feed-pattern"
                type="text"
                value={repPattern}
                onChange={(e) => {
                  setRepPattern(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="e.g. +91 98210 00011 or fake-kyc.xyz or refund@oksbii"
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="md:col-span-6">
              <label htmlFor="feed-headline" className="block text-xs font-medium text-[#344054]">
                Warning Headline
              </label>
              <input
                id="feed-headline"
                type="text"
                value={repHeadline}
                onChange={(e) => {
                  setRepHeadline(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="e.g. Fake CBI officer threatening arrest from +44 VoIP number"
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-sm text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="md:col-span-9">
              <label htmlFor="feed-summary" className="block text-xs font-medium text-[#344054]">
                What Happened / Tactic Used (optional)
              </label>
              <input
                id="feed-summary"
                type="text"
                value={repSummary}
                onChange={(e) => setRepSummary(e.target.value)}
                placeholder="e.g. Demanded staying on video call and transferring verification deposit."
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-sm text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="flex items-end md:col-span-3">
              <button
                type="submit"
                disabled={submitting}
                className="h-[38px] w-full rounded-lg bg-[#1E3A5F] px-4 text-xs font-semibold text-white hover:bg-[#162B47] disabled:opacity-60 whitespace-nowrap"
              >
                {submitting
                  ? 'Publishing…'
                  : isSignedIn && sharePublic
                    ? 'Publish Alert Live'
                    : 'Save Alert Locally'}
              </button>
            </div>

            {isSignedIn && (
              <label className="flex items-center gap-2 text-xs text-[#475467] md:col-span-12 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sharePublic}
                  onChange={(e) => setSharePublic(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D0D5DD] accent-[#1E3A5F]"
                />
                <span>Share anonymously with all ClearPay Guard users and real-time Pre-Check scanning.</span>
              </label>
            )}

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C] md:col-span-12">
                {formError}
              </p>
            )}
          </form>
        </section>
      )}

      {/* Search & Filter Toolbar */}
      <section
        aria-label="Filter community scam alerts"
        className="rounded-xl border border-[#E4E7EC] bg-white p-4 space-y-3"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search scam alerts"
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
              placeholder="Search phone number, UPI ID, domain, brand, or city…"
              className="w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] py-2 pl-9 pr-3 text-sm text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Filter by verification status"
              value={filter.status}
              onChange={(e) =>
                setFilter((f) => ({
                  ...f,
                  status: e.target.value as AlertFeedFilter['status'],
                }))
              }
              className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-medium text-[#344054]"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by region"
              value={filter.region}
              onChange={(e) => setFilter((f) => ({ ...f, region: e.target.value }))}
              className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-medium text-[#344054]"
            >
              <option value="all">All Regions</option>
              {INDIAN_REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {VECTOR_OPTIONS.map((opt) => {
            const active = filter.vector === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter((f) => ({ ...f, vector: opt.id }))}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1E3A5F] text-white'
                    : 'bg-[#F2F4F7] text-[#475467] hover:text-[#101828]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
          <span className="ml-auto font-mono text-xs text-[#667085] tabular-nums">
            {filteredAlerts.length} alert{filteredAlerts.length === 1 ? '' : 's'}
          </span>
        </div>
      </section>

      {/* Alert Feed Cards */}
      {filteredAlerts.length === 0 ? (
        <section className="rounded-xl border border-[#E4E7EC] bg-white p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#101828]">
            No scam warnings match your current filters.
          </p>
          <p className="text-xs text-[#667085]">
            Clear your search or be the first to report a new impersonation attempt or spoofed number.
          </p>
          <button
            type="button"
            onClick={() =>
              setFilter({ search: '', vector: 'all', status: 'all', region: 'all' })
            }
            className="mt-2 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA]"
          >
            Reset Filters
          </button>
        </section>
      ) : (
        <ul className="space-y-3" data-testid="scam-alert-feed-list">
          {filteredAlerts.map((inc) => {
            const tier = getVerificationTier(inc);
            const vector = inferAlertVector(inc);
            const isCommunity = inc.source === 'community';
            const isOwner = Boolean(currentUserUid && inc.authorUid === currentUserUid);

            return (
              <li
                key={inc.id}
                className="rounded-xl border border-[#E4E7EC] bg-white p-5 space-y-3"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      {tier === 'verified' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Verified Warning · {inc.reportedCount} reports</span>
                        </span>
                      )}
                      {tier === 'corroborated' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Corroborated · {inc.reportedCount} reports</span>
                        </span>
                      )}
                      {tier === 'reported' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#B45309]">
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {isCommunity ? 'Community Report' : 'Local Draft'} · {inc.reportedCount}
                          </span>
                        </span>
                      )}
                      {tier === 'reference' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#1E3A5F]">
                          <Database className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reference Pattern · {inc.reportedCount} cases</span>
                        </span>
                      )}

                      <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                      <span className="font-medium text-[#344054]">{VECTOR_LABELS[vector]}</span>
                      <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                      <span className="text-[#667085]">{categoryLabel(inc.category)}</span>
                      <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                      <span className="text-[#667085]">
                        {inc.city}, {inc.region}
                      </span>
                      <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                      <span className="tabular-nums text-[#667085]">
                        {inc.daysAgo === 0 ? 'Today' : `${inc.daysAgo}d ago`}
                      </span>
                    </div>

                    <h3 className="font-display text-base font-semibold text-[#101828]">
                      {inc.headline}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#475467]">
                      {inc.summary}
                    </p>
                  </div>

                  {inc.avgLossInr > 0 && (
                    <div className="shrink-0 text-left sm:text-right">
                      <p className="text-[11px] font-medium text-[#667085]">Est. exposure</p>
                      <p className="font-mono text-sm font-semibold text-[#B91C1C] tabular-nums">
                        ₹{inc.avgLossInr.toLocaleString('en-IN')}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-3 py-2">
                  <code className="min-w-0 break-all font-mono text-xs text-[#101828]">
                    {inc.samplePattern}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyPattern(inc.id, inc.samplePattern)}
                    aria-label="Copy reported indicator"
                    className="shrink-0 rounded-md p-1 text-[#667085] hover:bg-[#E4E7EC] hover:text-[#101828]"
                  >
                    {copiedId === inc.id ? (
                      <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {isCommunity && (
                    <button
                      type="button"
                      onClick={() => onConfirmCommunityReport(inc.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-[#DCFCE7] whitespace-nowrap"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>I saw this too (+1)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onInspectPattern(inc.samplePattern)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] hover:bg-[#F7F8FA] whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Scan in Pre-Check</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleBlock(inc)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] whitespace-nowrap"
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Block Identifier</span>
                  </button>

                  {isCommunity && isOwner && (
                    <button
                      type="button"
                      onClick={() => onDeleteCommunityReport(inc.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#667085] hover:bg-[#FEF2F2] hover:text-[#B91C1C] whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Known Scam Signature Reference Directory */}
      <section className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSignatureDb((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#F7F8FA]"
        >
          <div>
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-[#101828]">
              <Database className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
              <span>Reference Scam Signature Database ({REFERENCE_FRAUD_DB.length} indicators)</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Documented spoofed numbers, UPI refund traps, phishing domains, and fake SMS headers checked automatically by Pre-Check.
            </p>
          </div>
          {showSignatureDb ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#667085]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#667085]" aria-hidden="true" />
          )}
        </button>

        {showSignatureDb && (
          <div className="overflow-x-auto border-t border-[#E4E7EC]">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-[#F9FAFB] text-[#667085]">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">Indicator</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 font-medium">Tactic</th>
                  <th className="px-5 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {REFERENCE_FRAUD_DB.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-5 py-3 font-medium uppercase text-[#475467]">
                      {entry.type}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#101828]">
                      {entry.value}
                    </td>
                    <td className="px-4 py-3 text-[#344054]">{entry.category}</td>
                    <td className="px-4 py-3 text-[#667085]">{entry.tactic}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectPattern(entry.value)}
                        className="font-medium text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 hover:text-[#101828] whitespace-nowrap"
                      >
                        Test Match
                      </button>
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
