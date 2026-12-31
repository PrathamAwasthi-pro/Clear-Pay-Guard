import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Check,
  Cloud,
  Download,
  ExternalLink,
  MapPin,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  FRAUD_CATEGORIES,
  INDIAN_REGIONS,
  type FraudCategory,
  type RegionalIncident,
} from '../data/threatData';
import {
  computeDailyTrend,
  computeHeatmapMatrix,
  computeRegionTotals,
  formatInrCompact,
  type HeatmapCell,
} from '../utils/threatAnalytics';

interface ThreatRadarViewProps {
  localIncidents: RegionalIncident[];
  communityIncidents?: RegionalIncident[];
  communityStatus?: 'connecting' | 'live' | 'error';
  referenceIncidents: RegionalIncident[];
  isDark?: boolean;
  isSignedIn?: boolean;
  currentUserUid?: string | null;
  onSignIn?: () => void;
  onAddLocalIncident: (incident: Omit<RegionalIncident, 'id' | 'source' | 'daysAgo' | 'createdAt'>) => void;
  onPublishCommunityReport?: (incident: Omit<RegionalIncident, 'id' | 'source' | 'daysAgo' | 'createdAt' | 'authorUid'>) => Promise<boolean>;
  onConfirmCommunityReport?: (reportId: string) => void;
  onDeleteCommunityReport?: (reportId: string) => void;
  onInspectPattern: (pattern: string) => void;
  onNotify: (msg: string) => void;
}

const HEAT_COLORS = (
  count: number,
  maxCount: number,
  isDark: boolean
): { bg: string; text: string; border: string } => {
  if (count === 0) {
    return isDark
      ? { bg: '#0E1626', text: '#6E8099', border: '#243247' }
      : { bg: '#F9FAFB', text: '#98A2B3', border: '#E4E7EC' };
  }
  const ratio = count / Math.max(1, maxCount);
  if (isDark) {
    if (ratio >= 0.72) return { bg: '#991B1B', text: '#FEE2E2', border: '#F87171' };
    if (ratio >= 0.48) return { bg: '#B91C1C', text: '#FEE2E2', border: '#F87171' };
    if (ratio >= 0.25) return { bg: 'rgba(217, 119, 6, 0.34)', text: '#FDE68A', border: 'rgba(251, 191, 36, 0.5)' };
    return { bg: 'rgba(37, 74, 120, 0.48)', text: '#BFDBFE', border: 'rgba(147, 197, 253, 0.45)' };
  }
  if (ratio >= 0.72) return { bg: '#991B1B', text: '#FFFFFF', border: '#7F1D1D' };
  if (ratio >= 0.48) return { bg: '#DC2626', text: '#FFFFFF', border: '#B91C1C' };
  if (ratio >= 0.25) return { bg: '#FDE68A', text: '#78350F', border: '#F59E0B' };
  return { bg: '#DBEAFE', text: '#1E3A5F', border: '#93C5FD' };
};

export function ThreatRadarView({
  localIncidents,
  communityIncidents = [],
  communityStatus = 'connecting',
  referenceIncidents,
  isDark = false,
  isSignedIn = false,
  currentUserUid = null,
  onSignIn,
  onAddLocalIncident,
  onPublishCommunityReport,
  onConfirmCommunityReport,
  onDeleteCommunityReport,
  onInspectPattern,
  onNotify,
}: ThreatRadarViewProps) {
  const allIncidents = useMemo(
    () => [...communityIncidents, ...localIncidents, ...referenceIncidents],
    [communityIncidents, localIncidents, referenceIncidents]
  );

  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);

  const [tickerPaused, setTickerPaused] = useState(false);
  const [tickerIndex, setTickerIndex] = useState(0);

  const [showReportForm, setShowReportForm] = useState(false);
  const [repRegion, setRepRegion] = useState(INDIAN_REGIONS[0]);
  const [repCity, setRepCity] = useState('');
  const [repCategory, setRepCategory] = useState<FraudCategory>('upi_collect');
  const [repHeadline, setRepHeadline] = useState('');
  const [repPattern, setRepPattern] = useState('');
  const [repLoss, setRepLoss] = useState('');
  const [repSharePublic, setRepSharePublic] = useState(true);
  const [repSubmitting, setRepSubmitting] = useState(false);
  const [repError, setRepError] = useState('');

  const tickerItems = useMemo(
    () => allIncidents.slice().sort((a, b) => a.daysAgo - b.daysAgo).slice(0, 12),
    [allIncidents]
  );

  useEffect(() => {
    if (tickerPaused || tickerItems.length === 0) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % tickerItems.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [tickerPaused, tickerItems.length]);

  const heatmapCells = useMemo(
    () => computeHeatmapMatrix(allIncidents),
    [allIncidents]
  );

  const maxCellCount = useMemo(
    () => Math.max(1, ...heatmapCells.map((c) => c.count)),
    [heatmapCells]
  );

  const regionChartData = useMemo(
    () => computeRegionTotals(allIncidents),
    [allIncidents]
  );

  const trendData = useMemo(
    () => computeDailyTrend(allIncidents, 12, selectedRegion, selectedCategory),
    [allIncidents, selectedRegion, selectedCategory]
  );

  const totalReports = useMemo(
    () => allIncidents.reduce((sum, item) => sum + item.reportedCount, 0),
    [allIncidents]
  );

  const avgLossAll = useMemo(() => {
    const weighted = allIncidents.reduce((sum, item) => sum + item.avgLossInr * item.reportedCount, 0);
    return totalReports > 0 ? Math.round(weighted / totalReports) : 0;
  }, [allIncidents, totalReports]);

  const topRegion = regionChartData[0];

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repCity.trim()) {
      setRepError('Enter a city or district name.');
      return;
    }
    if (!repHeadline.trim() || repHeadline.trim().length < 4) {
      setRepError('Add a short summary of at least 4 characters.');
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
        isSignedIn && repSharePublic
          ? 'Shared by a verified ClearPay Guard community member.'
          : 'Locally logged community scam report saved on this device.',
      samplePattern: repPattern.trim() || repHeadline.trim(),
      reportedCount: 1,
      avgLossInr: Number.isFinite(parsedLoss) && parsedLoss > 0 ? Math.round(parsedLoss) : 0,
    };

    if (isSignedIn && repSharePublic && onPublishCommunityReport) {
      setRepSubmitting(true);
      const ok = await onPublishCommunityReport(payload);
      setRepSubmitting(false);
      if (!ok) return;
    } else {
      onAddLocalIncident(payload);
    }

    setRepCity('');
    setRepHeadline('');
    setRepPattern('');
    setRepLoss('');
    setRepError('');
    setShowReportForm(false);
    setSelectedRegion(repRegion);
  };

  const handleExportIncidents = () => {
    const blob = new Blob([JSON.stringify(localIncidents, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clearpay-community-reports-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('Exported locally submitted incident reports.');
  };

  const activeTicker = tickerItems[tickerIndex] || tickerItems[0];
  const categoryLabel = (id: FraudCategory) =>
    FRAUD_CATEGORIES.find((c) => c.id === id)?.label || id;

  const chartGridStroke = isDark ? '#243247' : '#E4E7EC';
  const chartTickFill = isDark ? '#A8B6C8' : '#475467';
  const chartMutedTickFill = isDark ? '#8C9CB2' : '#667085';
  const chartAreaStroke = isDark ? '#60A5FA' : '#1E3A5F';
  const chartTooltipStyle = isDark
    ? {
        borderRadius: '8px',
        backgroundColor: '#162236',
        border: '1px solid #33445E',
        color: '#EEF2F7',
        fontSize: '12px',
        boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
      }
    : {
        borderRadius: '8px',
        border: '1px solid #E4E7EC',
        fontSize: '12px',
        boxShadow: '0 4px 12px rgba(16,24,40,0.08)',
      };
  const chartTooltipLabelStyle = { color: isDark ? '#EEF2F7' : '#101828', fontWeight: 600 };
  const chartTooltipItemStyle = { color: isDark ? '#CBD5E1' : '#344054' };

  return (
    <div className="mx-auto w-full max-w-[1220px] space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
            Community Threat Radar
          </h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
            Explore regional cyber fraud hotspots, localized scam waves, and category trends. Merged live from {communityStatus === 'live' ? `${communityIncidents.length} shared community report${communityIncidents.length === 1 ? '' : 's'}, ` : ''}your local logs, and our offline reference dataset.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {localIncidents.length > 0 && (
            <button
              type="button"
              onClick={handleExportIncidents}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export Local ({localIncidents.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowReportForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162B47] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showReportForm ? 'Close Form' : 'Report Local Incident'}</span>
          </button>
        </div>
      </div>

      {/* Recent Localized Fraud Incident Ticker */}
      {activeTicker && (
        <section
          aria-label="Recent localized fraud incident ticker"
          data-testid="incident-ticker"
          className="rounded-xl border border-[#E4E7EC] bg-white px-4 py-3 sm:px-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <AlertTriangle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  activeTicker.severity === 'critical'
                    ? 'text-[#991B1B]'
                    : activeTicker.severity === 'high'
                      ? 'text-[#B91C1C]'
                      : 'text-[#B45309]'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#667085]">
                  <span className="font-semibold text-[#101828]">
                    Recent Alert · {activeTicker.city}, {activeTicker.region}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{categoryLabel(activeTicker.category)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {activeTicker.daysAgo === 0
                      ? 'Today'
                      : `${activeTicker.daysAgo}d ago`}
                  </span>
                  {activeTicker.source === 'community' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                        <Cloud className="h-3 w-3" aria-hidden="true" />
                        <span>Live Community Report</span>
                      </span>
                    </>
                  )}
                  {activeTicker.source === 'local' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#1E3A5F]">Your Local Report</span>
                    </>
                  )}
                </div>
                <p className="mt-0.5 text-sm font-medium text-[#101828] sm:truncate">
                  {activeTicker.headline}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {activeTicker.source === 'community' && onConfirmCommunityReport && (
                <button
                  type="button"
                  onClick={() => onConfirmCommunityReport(activeTicker.id)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 text-xs font-medium text-[#15803D] hover:bg-[#DCFCE7] whitespace-nowrap"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>Confirm ({activeTicker.reportedCount})</span>
                </button>
              )}
              {activeTicker.source === 'community' &&
                currentUserUid &&
                activeTicker.authorUid === currentUserUid &&
                onDeleteCommunityReport && (
                  <button
                    type="button"
                    onClick={() => onDeleteCommunityReport(activeTicker.id)}
                    aria-label="Delete your community report"
                    className="rounded-md border border-[#D0D5DD] bg-white p-1 text-[#667085] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              <button
                type="button"
                onClick={() => onInspectPattern(activeTicker.samplePattern)}
                className="inline-flex items-center gap-1 rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1 text-xs font-medium text-[#1E3A5F] hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>Test Pattern</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setTickerIndex((prev) => (prev + 1) % tickerItems.length)
                }
                className="rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                Next
              </button>
              <button
                type="button"
                onClick={() => setTickerPaused((p) => !p)}
                aria-label={tickerPaused ? 'Resume incident ticker' : 'Pause incident ticker'}
                className="inline-flex items-center gap-1 rounded-md border border-[#D0D5DD] bg-white px-2 py-1 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA]"
              >
                {tickerPaused ? (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Optional Local Incident Submission Form */}
      {showReportForm && (
        <section
          aria-label="Submit a local fraud incident report"
          className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6"
        >
          <h2 className="font-display text-base font-semibold text-[#101828]">
            Report a Scam Incident
          </h2>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#475467]">
              {isSignedIn
                ? 'Share anonymously (no personal info) to the live community radar, or keep it local on this device.'
                : 'Saves locally on this device. Sign in with Google to publish anonymously to the live community radar.'}
            </p>
            {!isSignedIn && onSignIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E3A5F] hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign in to share live</span>
              </button>
            )}
          </div>
          <form onSubmit={(e) => void handleSubmitReport(e)} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-3">
              <label htmlFor="rep-region" className="block text-xs font-medium text-[#344054]">
                State / Region
              </label>
              <select
                id="rep-region"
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
              <label htmlFor="rep-city" className="block text-xs font-medium text-[#344054]">
                City / District
              </label>
              <input
                id="rep-city"
                type="text"
                value={repCity}
                onChange={(e) => {
                  setRepCity(e.target.value);
                  if (repError) setRepError('');
                }}
                placeholder="e.g. Pune"
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-sm text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="rep-cat" className="block text-xs font-medium text-[#344054]">
                Scam Category
              </label>
              <select
                id="rep-cat"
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
              <label htmlFor="rep-loss" className="block text-xs font-medium text-[#344054]">
                Est. Exposure (INR, optional)
              </label>
              <input
                id="rep-loss"
                type="text"
                inputMode="decimal"
                value={repLoss}
                onChange={(e) => setRepLoss(e.target.value)}
                placeholder="e.g. 5000"
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-sm text-[#101828] tabular-nums focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="md:col-span-6">
              <label htmlFor="rep-headline" className="block text-xs font-medium text-[#344054]">
                Short Summary
              </label>
              <input
                id="rep-headline"
                type="text"
                value={repHeadline}
                onChange={(e) => {
                  setRepHeadline(e.target.value);
                  if (repError) setRepError('');
                }}
                placeholder="e.g. Fake refund QR sent on WhatsApp"
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-sm text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="md:col-span-4">
              <label htmlFor="rep-pattern" className="block text-xs font-medium text-[#344054]">
                Redacted Link / Pattern (optional)
              </label>
              <input
                id="rep-pattern"
                type="text"
                value={repPattern}
                onChange={(e) => setRepPattern(e.target.value)}
                placeholder="e.g. fake-refund@oksbii"
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={repSubmitting}
                className="h-[38px] w-full rounded-lg bg-[#1E3A5F] px-4 text-xs font-semibold text-white hover:bg-[#162B47] disabled:opacity-60 whitespace-nowrap"
              >
                {repSubmitting ? 'Saving...' : isSignedIn && repSharePublic ? 'Publish Live' : 'Save Local'}
              </button>
            </div>

            {isSignedIn && (
              <label className="flex items-center gap-2 text-xs text-[#475467] md:col-span-12 cursor-pointer">
                <input
                  type="checkbox"
                  checked={repSharePublic}
                  onChange={(e) => setRepSharePublic(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D0D5DD] accent-[#1E3A5F]"
                />
                <span>Publish anonymously to the shared community Threat Radar (never include personal phone numbers or OTPs).</span>
              </label>
            )}

            {repError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C] md:col-span-12">
                {repError}
              </p>
            )}
          </form>
        </section>
      )}

      {/* Key Metrics Strip */}
      <section
        aria-label="Regional fraud summary metrics"
        className="grid grid-cols-1 divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Tracked Reports (12 Days)</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-[#101828] tabular-nums">
            {totalReports}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            Reference + {communityIncidents.length} live shared + {localIncidents.length} local
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Highest Activity Region</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#101828]">
            {topRegion?.region || '—'}
          </p>
          <p className="mt-1 font-mono text-xs text-[#B91C1C] tabular-nums">
            {topRegion?.totalReports || 0} reports logged
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Weighted Avg. Loss Exposure</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-[#101828] tabular-nums">
            {formatInrCompact(avgLossAll)}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            Highest in Digital Arrest &amp; IPO task scams
          </p>
        </div>
      </section>

      {/* Interactive Community Scam Heatmap */}
      <section
        aria-label="Interactive regional scam heatmap"
        className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
              <MapPin className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
              <span>Regional Scam Intensity Heatmap</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Click any region/category cell to inspect the active tactic and filter the trend chart below.
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#667085]">
            <span>Low</span>
            <span className="h-3 w-5 rounded-xs border border-[#93C5FD] bg-[#DBEAFE]" aria-hidden="true" />
            <span className="h-3 w-5 rounded-xs border border-[#F59E0B] bg-[#FDE68A]" aria-hidden="true" />
            <span className="h-3 w-5 rounded-xs border border-[#B91C1C] bg-[#DC2626]" aria-hidden="true" />
            <span className="h-3 w-5 rounded-xs border border-[#7F1D1D] bg-[#991B1B]" aria-hidden="true" />
            <span>High</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-separate border-spacing-1.5 text-left">
            <thead>
              <tr>
                <th className="w-36 px-2 py-1 text-xs font-medium text-[#667085]">
                  Region
                </th>
                {FRAUD_CATEGORIES.map((cat) => (
                  <th
                    key={cat.id}
                    className="px-2 py-1 text-center text-xs font-medium text-[#475467]"
                  >
                    {cat.shortLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {INDIAN_REGIONS.map((region) => (
                <tr key={region}>
                  <th className="px-2 py-1 text-xs font-semibold text-[#101828] whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedRegion((prev) => (prev === region ? 'all' : region))
                      }
                      className={`text-left hover:underline ${
                        selectedRegion === region ? 'text-[#1E3A5F] underline' : ''
                      }`}
                    >
                      {region}
                    </button>
                  </th>
                  {FRAUD_CATEGORIES.map((cat) => {
                    const cell = heatmapCells.find(
                      (c) => c.region === region && c.category === cat.id
                    )!;
                    const palette = HEAT_COLORS(cell.count, maxCellCount, isDark);
                    const isSelected =
                      selectedCell?.region === region &&
                      selectedCell?.category === cat.id;
                    return (
                      <td key={cat.id} className="p-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCell(cell);
                            setSelectedRegion(region);
                            setSelectedCategory(cat.id);
                          }}
                          style={{
                            backgroundColor: palette.bg,
                            color: palette.text,
                            borderColor: isSelected
                              ? isDark
                                ? '#93C5FD'
                                : '#101828'
                              : palette.border,
                          }}
                          className={`flex h-10 w-full items-center justify-center rounded-md border font-mono text-xs font-semibold tabular-nums transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                            isSelected ? 'ring-2 ring-[#101828] ring-offset-1' : ''
                          }`}
                          aria-label={`${region}, ${cat.label}: ${cell.count} reports`}
                        >
                          {cell.count > 0 ? cell.count : '—'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selectedCell && (
          <div className="flex flex-col gap-3 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#667085]">
                <span className="font-semibold text-[#101828]">{selectedCell.region}</span>
                <span aria-hidden="true">·</span>
                <span>{categoryLabel(selectedCell.category)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#B91C1C]">
                  {selectedCell.count} reports
                </span>
                {selectedCell.avgLossInr > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Avg. {formatInrCompact(selectedCell.avgLossInr)}
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-sm font-medium text-[#101828]">
                {selectedCell.topIncident
                  ? selectedCell.topIncident.headline
                  : 'No reports recorded for this combination yet.'}
              </p>
              {selectedCell.topIncident && (
                <p className="mt-0.5 text-xs text-[#475467]">
                  {selectedCell.topIncident.summary}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {selectedCell.topIncident && (
                <button
                  type="button"
                  onClick={() => onInspectPattern(selectedCell.topIncident!.samplePattern)}
                  className="rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162B47] whitespace-nowrap"
                >
                  Inspect Pattern
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedCell(null);
                  setSelectedRegion('all');
                  setSelectedCategory('all');
                }}
                className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                Reset Filter
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Recharts Visualizations */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section
          aria-label="Reports by region and category chart"
          className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
                <ShieldAlert className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                <span>Reports by Region &amp; Category</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Stacked breakdown across top scam vectors (hover bars for exact counts).
              </p>
            </div>
          </div>

          <div className="mt-4 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={regionChartData.slice(0, 8)}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} vertical={false} />
                <XAxis
                  dataKey="shortRegion"
                  tick={{ fontSize: 11, fill: chartTickFill }}
                  axisLine={{ stroke: chartGridStroke }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: chartMutedTickFill }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                  cursor={{ fill: isDark ? 'rgba(147, 197, 253, 0.08)' : 'rgba(16, 24, 40, 0.04)' }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px' }}
                  formatter={(value) => (
                    <span style={{ color: isDark ? '#CBD5E1' : '#344054' }}>
                      {value}
                    </span>
                  )}
                />
                {FRAUD_CATEGORIES.map((cat) => {
                  const darkBarPalette: Record<string, string> = {
                    '#1E3A5F': '#3B82F6',
                    '#B45309': '#F59E0B',
                    '#991B1B': '#EF4444',
                    '#7C2D12': '#EA580C',
                    '#475467': '#94A3B8',
                    '#0F766E': '#14B8A6',
                  };
                  return (
                    <Bar
                      key={cat.id}
                      dataKey={cat.id}
                      name={cat.shortLabel}
                      stackId="scams"
                      fill={isDark ? darkBarPalette[cat.color] || cat.color : cat.color}
                    />
                  );
                })}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section
          aria-label="12-day scam volume trend chart"
          className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex flex-col gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
              <TrendingUp className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
              <span>12-Day Incident Volume</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter trend by region"
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1 text-xs text-[#344054]"
              >
                <option value="all">All regions</option>
                {INDIAN_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter trend by category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1 text-xs text-[#344054]"
              >
                <option value="all">All categories</option>
                {FRAUD_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 h-[276px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={trendData}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="radarAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartAreaStroke} stopOpacity={isDark ? 0.32 : 0.25} />
                    <stop offset="95%" stopColor={chartAreaStroke} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} vertical={false} />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fontSize: 10, fill: chartTickFill }}
                  axisLine={{ stroke: chartGridStroke }}
                  tickLine={false}
                  interval={2}
                  padding={{ left: 12, right: 12 }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: chartMutedTickFill }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                />
                <Area
                  type="monotone"
                  dataKey="reports"
                  name="Reports"
                  stroke={chartAreaStroke}
                  strokeWidth={2}
                  dot={{ r: 3, fill: chartAreaStroke, strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                  fill="url(#radarAreaGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
