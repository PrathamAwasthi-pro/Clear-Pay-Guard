import { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Database,
  FileWarning,
  Megaphone,
  PauseCircle,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  AnalysisResult,
  CallerClaim,
  CheckMode,
  DisputeReportContext,
  QuickSample,
  WatchlistEntry,
} from '../types/fraud';
import type { RegionalIncident } from '../data/threatData';
import type { AppLanguage, TranslationPack } from '../i18n/translations';
import { QUICK_SAMPLES } from '../data/samples';
import { analyzeInput, formatReportText } from '../utils/analyzer';
import { RISK_META, SEVERITY_META, TYPE_META } from './RiskUI';
import { ScreenshotOcrButton } from './ScreenshotOcrButton';
import { SpeakWarningButton } from './SpeakWarningButton';

interface CheckerViewProps {
  inputValue: string;
  onInputChange: (val: string) => void;
  mode: CheckMode;
  onModeChange: (mode: CheckMode) => void;
  callerClaim: CallerClaim;
  onCallerClaimChange: (claim: CallerClaim) => void;
  validationError: string;
  result: AnalysisResult | null;
  language: AppLanguage;
  t: TranslationPack;
  onAnalyze: () => void;
  onLoadSample: (sample: QuickSample) => void;
  onClear: () => void;
  onAddWatchlist: (status: 'blocked' | 'trusted', result: AnalysisResult) => void;
  onOpenPauseModal: () => void;
  onOpenDisputePacket: (ctx: DisputeReportContext) => void;
  onOpenFamilyAlert: (ctx: DisputeReportContext) => void;
  onInspectEntity: (value: string, type: 'upi' | 'url' | 'phone') => void;
  onReportToCommunity?: (result: AnalysisResult) => void;
  watchlist?: WatchlistEntry[];
  communityReports?: RegionalIncident[];
  onNotify: (msg: string) => void;
}

const MODE_OPTIONS: Array<{ id: CheckMode; label: string }> = [
  { id: 'auto', label: 'Auto Detect' },
  { id: 'upi', label: 'UPI Link / ID' },
  { id: 'call', label: 'Phone Call' },
  { id: 'message', label: 'Message / URL' },
];

const CLAIM_OPTIONS: Array<{ value: CallerClaim; label: string }> = [
  { value: 'unknown', label: 'Not specified' },
  { value: 'bank', label: 'Bank / Card / KYC Desk' },
  { value: 'police', label: 'Police / CBI / Customs / TRAI' },
  { value: 'courier', label: 'Courier / FedEx / DHL' },
  { value: 'utility', label: 'Electricity / Gas Utility' },
  { value: 'tech_support', label: 'Tech Support / Refund Agent' },
  { value: 'relative', label: 'Friend / Relative in Emergency' },
];

export function CheckerView({
  inputValue,
  onInputChange,
  mode,
  onModeChange,
  callerClaim,
  onCallerClaimChange,
  validationError,
  result,
  language,
  t,
  onAnalyze,
  onLoadSample,
  onClear,
  onAddWatchlist,
  onOpenPauseModal,
  onOpenDisputePacket,
  onOpenFamilyAlert,
  onInspectEntity,
  onReportToCommunity,
  watchlist = [],
  communityReports = [],
  onNotify,
}: CheckerViewProps) {
  const [copied, setCopied] = useState(false);
  const [livePreview, setLivePreview] = useState<AnalysisResult | null>(null);

  // Real-time debounced scan against heuristics, known scam DB, watchlist, and community reports
  useEffect(() => {
    const trimmed = inputValue.trim();
    if (trimmed.length < 4) {
      setLivePreview(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setLivePreview(
        analyzeInput(trimmed, mode, watchlist, callerClaim, communityReports)
      );
    }, 160);
    return () => window.clearTimeout(timer);
  }, [inputValue, mode, callerClaim, watchlist, communityReports]);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onInputChange(text);
        onNotify('Pasted text from clipboard.');
      }
    } catch {
      onNotify('Clipboard access was denied. Paste directly with Ctrl+V or Cmd+V.');
    }
  };

  const handleCopyReport = async () => {
    if (!result) return;
    const text = formatReportText(result);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify('Risk summary copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Could not copy automatically.');
    }
  };

  const buildDisputeContext = (res: AnalysisResult): DisputeReportContext => ({
    identifier: res.primaryIdentifier,
    entityType: res.detectedType,
    riskLevel: res.riskLevel,
    score: res.score,
    verdictTitle: res.verdictTitle,
    summary: res.summary,
    rawInput: res.rawInput,
    timestamp: res.timestamp,
    signals: res.signals
      .filter((s) => s.severity !== 'info')
      .map((s) => `${s.title}: ${s.explanation}`),
  });

  const showCallerClaim =
    mode === 'call' ||
    (mode === 'auto' &&
      inputValue.trim().length > 0 &&
      /^\+?[\d\s().-]{5,18}$/.test(inputValue.trim()));

  const riskMeta = result ? RISK_META[result.riskLevel] : null;
  const typeMeta = result ? TYPE_META[result.detectedType] : null;

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
          Check before you pay, call back, or click
        </h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
          Paste a UPI payment link or ID, a suspicious caller number, a web link, or an urgent SMS / WhatsApp message to scan in real time against known scam databases and verified community warnings.
        </p>
      </div>

      {/* Input Workbench */}
      <section
        aria-label="Pre-transaction input inspector"
        className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Check type"
            className="grid w-full grid-cols-2 gap-1 rounded-lg bg-[#F2F4F7] p-1 sm:inline-flex sm:w-auto sm:flex-nowrap sm:items-center"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onModeChange(opt.id)}
                  className={`flex items-center justify-center rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                    active
                      ? 'bg-white text-[#101828] shadow-xs'
                      : 'text-[#475467] hover:text-[#101828]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ScreenshotOcrButton
              label="OCR Screenshot"
              onExtracted={(text) => {
                onInputChange(text);
                onNotify('Extracted text from screenshot — click Run Pre-Check to inspect.');
              }}
              onError={onNotify}
            />
            <button
              type="button"
              onClick={handlePaste}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Paste</span>
            </button>
            {inputValue.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#475467] transition-colors hover:bg-[#F2F4F7] hover:text-[#101828] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAnalyze();
          }}
          className="mt-4 space-y-4"
        >
          <div>
            <label
              htmlFor="precheck-input"
              className="block text-sm font-medium text-[#344054]"
            >
              {mode === 'upi'
                ? 'UPI link (upi://pay?...) or UPI ID (name@bank)'
                : mode === 'call'
                  ? 'Phone number from caller ID'
                  : mode === 'message'
                    ? 'SMS, WhatsApp message, email excerpt, or link'
                    : 'Paste a UPI link, phone number, web link, or message'}
            </label>
            <textarea
              id="precheck-input"
              value={inputValue}
              onChange={(e) => onInputChange(e.target.value)}
              rows={mode === 'call' ? 2 : 4}
              placeholder={
                mode === 'upi'
                  ? 'upi://pay?pa=example@okaxis&pn=Merchant&am=500&tn=Order'
                  : mode === 'call'
                    ? '+91 98765 43210 or 1408823410 or +44 20 12345678'
                    : 'Paste the full UPI link, phone number, URL, or suspicious message here…'
              }
              aria-invalid={Boolean(validationError)}
              className={`mt-1.5 w-full resize-y rounded-lg border bg-[#F9FAFB] px-3.5 py-3 font-mono text-[13px] leading-relaxed text-[#101828] placeholder:font-sans placeholder:text-[#667085] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 ${
                validationError
                  ? 'border-[#DC2626] focus:border-[#DC2626]'
                  : 'border-[#D0D5DD] focus:border-[#1E3A5F]'
              }`}
            />
            {validationError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                {validationError}
              </p>
            )}

            {/* Real-Time Live Risk Scan Preview */}
            {livePreview && (
              <div
                data-testid="live-scan-preview"
                aria-live="polite"
                className={`mt-3 flex flex-col gap-2.5 rounded-lg border px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between ${RISK_META[livePreview.riskLevel].bgClass} ${RISK_META[livePreview.riskLevel].borderClass}`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className={`inline-flex items-center gap-1 font-semibold ${RISK_META[livePreview.riskLevel].textClass}`}>
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Live Scan · {t.risk[livePreview.riskLevel]}</span>
                    </span>
                    <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                    <span className="font-medium text-[#344054]">
                      {TYPE_META[livePreview.detectedType].label}
                    </span>
                    {(livePreview.databaseMatchCount || 0) > 0 && (
                      <>
                        <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C]">
                          <Database className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {livePreview.databaseMatchCount} scam DB / community match
                            {livePreview.databaseMatchCount === 1 ? '' : 'es'}
                          </span>
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs font-medium text-[#101828] truncate">
                    {livePreview.verdictTitle} — {livePreview.verdictAction}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <p className={`font-mono text-lg font-semibold leading-none tabular-nums ${RISK_META[livePreview.riskLevel].textClass}`}>
                      {livePreview.score}
                      <span className="text-xs font-normal text-[#667085]">/100</span>
                    </p>
                    <p className="mt-0.5 text-[10px] font-medium text-[#667085]">
                      Live score
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onAnalyze}
                    className="rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#101828] hover:bg-[#F7F8FA] whitespace-nowrap"
                  >
                    Full Report
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className={showCallerClaim ? 'w-full sm:max-w-xs' : 'flex-1'}>
              {showCallerClaim ? (
                <div>
                  <label
                    htmlFor="caller-claim-select"
                    className="block text-xs font-medium text-[#475467]"
                  >
                    Who did the caller claim to be? (optional)
                  </label>
                  <select
                    id="caller-claim-select"
                    value={callerClaim}
                    onChange={(e) => onCallerClaimChange(e.target.value as CallerClaim)}
                    className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                  >
                    {CLAIM_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="text-xs text-[#667085]">
                  Detects UPI collect traps, lookalike domains, spoofed numbers, and impersonation cues.
                </p>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#162B47] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{t.actions.runPreCheck}</span>
            </button>
          </div>
        </form>

        {/* Quick Sample Strip */}
        <div className="mt-5 border-t border-[#E4E7EC] pt-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <span className="font-medium text-[#667085]">Try a sample:</span>
            {QUICK_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onLoadSample(sample)}
                title={sample.shortDesc}
                className="font-medium text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 transition-colors hover:text-[#101828] hover:decoration-[#101828] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded-sm"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Verdict Output */}
      {result && riskMeta && typeMeta ? (
        <section
          aria-label="Risk analysis result"
          data-testid="analysis-result"
          className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden"
        >
          {/* Verdict Banner */}
          <div
            className={`border-b border-[#E4E7EC] px-5 py-5 sm:px-6 ${riskMeta.bgClass}`}
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0 max-w-2xl">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#475467]">
                  <span className={`inline-flex items-center gap-1.5 font-semibold ${riskMeta.textClass}`}>
                    <riskMeta.Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.risk[result.riskLevel]}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <typeMeta.Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{typeMeta.label}</span>
                  </span>
                  {result.watchlistMatch && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#101828]">
                        {result.watchlistMatch.status === 'blocked'
                          ? 'Blocked on your watchlist'
                          : 'Trusted on your watchlist'}
                      </span>
                    </>
                  )}
                  {(result.databaseMatchCount || 0) > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C]">
                        <Database className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          {result.databaseMatchCount} known scam DB match
                          {result.databaseMatchCount === 1 ? '' : 'es'}
                        </span>
                      </span>
                    </>
                  )}
                </div>

                <h2 className="mt-2 font-display text-xl font-semibold text-[#101828]">
                  {result.verdictTitle}
                </h2>
                <p className={`mt-0.5 text-sm font-semibold ${riskMeta.textClass}`}>
                  {result.verdictAction}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#344054]">
                  {result.summary}
                </p>
              </div>

              {/* Heuristic Risk Score */}
              <div className="shrink-0 md:text-right md:min-w-[168px]">
                <p className="text-xs font-medium text-[#475467]">
                  Heuristic Risk Index
                </p>
                <p
                  className={`mt-0.5 font-mono text-3xl font-semibold tabular-nums ${riskMeta.textClass}`}
                >
                  {result.score}
                  <span className="text-base font-normal text-[#667085]">/100</span>
                </p>
                <div
                  className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/80 border border-[#E4E7EC]"
                  role="meter"
                  aria-label="Heuristic risk score"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={result.score}
                >
                  <div
                    className={`h-full transition-all duration-200 ${riskMeta.barClass}`}
                    style={{ width: `${Math.max(4, result.score)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[#667085]">
                  Rule-based estimate, not bank clearance
                </p>
              </div>
            </div>

            {/* Action Bar */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#101828]/10 pt-4">
              <button
                type="button"
                onClick={onOpenPauseModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#162B47] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.actions.pauseVerify}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenDisputePacket(buildDisputeContext(result))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.actions.reportPacket}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenFamilyAlert(buildDisputeContext(result))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.actions.alertFamily}</span>
              </button>

              <SpeakWarningButton
                language={language}
                label={t.actions.speakWarning}
                stopLabel={t.actions.stopAudio}
                text={`${t.risk[result.riskLevel]}. ${result.verdictTitle}. ${
                  result.riskLevel === 'critical'
                    ? t.banner.stopDoNotPay
                    : result.riskLevel === 'high'
                      ? t.banner.pauseAndVerify
                      : result.verdictAction
                }`}
              />

              {result.watchlistMatch?.status !== 'blocked' && (
                <button
                  type="button"
                  onClick={() => onAddWatchlist('blocked', result)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Block on Watchlist</span>
                </button>
              )}

              {onReportToCommunity && result.riskLevel !== 'low' && (
                <button
                  type="button"
                  onClick={() => onReportToCommunity(result)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1E3A5F] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                >
                  <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Report to Community</span>
                </button>
              )}

              {result.watchlistMatch?.status !== 'trusted' && result.riskLevel === 'low' && (
                <button
                  type="button"
                  onClick={() => onAddWatchlist('trusted', result)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#15803D] transition-colors hover:bg-[#F0FDF4] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mark Trusted</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied' : 'Copy Summary'}</span>
              </button>
            </div>
          </div>

          {/* Detailed Breakdown Grid */}
          <div className="grid grid-cols-1 divide-y divide-[#E4E7EC] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Signals Column */}
            <div className="p-5 sm:p-6 lg:col-span-7">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-base font-semibold text-[#101828]">
                  Triggered Risk Signals
                </h3>
                <span className="font-mono text-xs text-[#667085] tabular-nums">
                  {result.signals.filter((s) => s.severity !== 'info').length} flagged
                </span>
              </div>

              <ul className="mt-4 divide-y divide-[#E4E7EC]">
                {result.signals.map((sig) => {
                  const sMeta = SEVERITY_META[sig.severity];
                  return (
                    <li key={sig.id} className="py-4 first:pt-1 last:pb-0">
                      <div className="flex items-start gap-3">
                        <sMeta.Icon
                          className={`mt-0.5 h-4 w-4 shrink-0 ${sMeta.textClass}`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#667085]">
                            <span className={`font-semibold ${sMeta.textClass}`}>
                              {sMeta.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{sig.category}</span>
                            {sig.weight > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">+{sig.weight}</span>
                              </>
                            )}
                          </div>
                          <p className="mt-1 text-sm font-semibold text-[#101828]">
                            {sig.title}
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-[#475467]">
                            {sig.explanation}
                          </p>
                          {sig.evidence && (
                            <p className="mt-2 break-all font-mono text-xs text-[#344054]">
                              Matched: “{sig.evidence}”
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Decoded Details + Next Steps Column */}
            <div className="divide-y divide-[#E4E7EC] lg:col-span-5">
              <div className="p-5 sm:p-6">
                <h3 className="font-display text-base font-semibold text-[#101828]">
                  Decoded Details
                </h3>
                <dl className="mt-4 divide-y divide-[#F2F4F7] text-sm">
                  {result.decodedFields.map((field) => (
                    <div
                      key={field.label}
                      className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                    >
                      <dt className="shrink-0 text-xs font-medium text-[#667085]">
                        {field.label}
                      </dt>
                      <dd className="min-w-0 sm:text-right">
                        <span
                          className={`break-all text-[13px] font-medium ${
                            field.flagged ? 'text-[#B91C1C]' : 'text-[#101828]'
                          } ${field.mono ? 'font-mono' : ''}`}
                        >
                          {field.value}
                        </span>
                        {field.note && (
                          <p className="mt-0.5 text-xs text-[#667085]">{field.note}</p>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {result.extractedEntities.length > 0 && (
                <div className="p-5 sm:p-6">
                  <h3 className="font-display text-base font-semibold text-[#101828]">
                    Found Inside Message
                  </h3>
                  <ul className="mt-3 divide-y divide-[#F2F4F7]">
                    {result.extractedEntities.map((entity) => {
                      const eMeta = RISK_META[entity.riskLevel];
                      return (
                        <li
                          key={`${entity.type}-${entity.value}`}
                          className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs text-[#667085]">
                              <span className="font-medium text-[#344054]">
                                {entity.type.toUpperCase()}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-semibold ${eMeta.textClass}`}>
                                {eMeta.shortLabel}
                              </span>
                            </div>
                            <p className="mt-0.5 break-all font-mono text-xs text-[#101828]">
                              {entity.value}
                            </p>
                            <p className="mt-0.5 text-xs text-[#667085]">{entity.summary}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectEntity(entity.value, entity.type)}
                            className="shrink-0 text-xs font-medium text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 hover:text-[#101828] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded-sm"
                          >
                            Inspect
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="p-5 sm:p-6">
                <h3 className="font-display text-base font-semibold text-[#101828]">
                  What to Do Next
                </h3>
                <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#344054]">
                  {result.nextSteps.map((step, i) => (
                    <li key={step} className="flex gap-2.5">
                      <span className="font-mono text-xs font-semibold text-[#667085] tabular-nums mt-0.5">
                        {i + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>
      ) : (
        /* Quiet structured primer before first check */
        <section
          aria-label="What ClearPay Guard checks"
          className="grid grid-cols-1 divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white md:grid-cols-3 md:divide-x md:divide-y-0"
        >
          <div className="p-6">
            <h2 className="font-display text-[15px] font-semibold text-[#101828]">
              01. UPI Links &amp; Handles
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Decodes payee IDs, amounts, and notes to catch hidden collect or autopay mandate traps, spoofed bank handles, and cashback refund lures.
            </p>
          </div>
          <div className="p-6">
            <h2 className="font-display text-[15px] font-semibold text-[#101828]">
              02. Spoofed Calls &amp; Prefixes
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Checks international VoIP origins, repeating caller-ID patterns, 140 promotional prefixes, spoofed 1800 numbers, and personal mobiles posing as authorities.
            </p>
          </div>
          <div className="p-6">
            <h2 className="font-display text-[15px] font-semibold text-[#101828]">
              03. Impersonation &amp; Links
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Flags digital arrest threats, urgency deadlines, remote-access app requests, OTP harvesting, and extracts embedded phishing links or .apk traps.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
