import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ClipboardPaste,
  FileWarning,
  PauseCircle,
  RotateCcw,
  Share2,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  AnalysisResult,
  DisputeReportContext,
  WatchlistEntry,
} from '../types/fraud';
import type { AppLanguage, TranslationPack } from '../i18n/translations';
import { scanUpiLinkRealtime } from '../utils/realtimeScanners';
import { analyzeInput } from '../utils/analyzer';
import { RISK_META, SEVERITY_META } from './RiskUI';
import { QrScannerPanel } from './QrScannerPanel';
import { SpeakWarningButton } from './SpeakWarningButton';

interface UpiScannerViewProps {
  inputValue: string;
  onInputChange: (val: string) => void;
  watchlist: WatchlistEntry[];
  language: AppLanguage;
  t: TranslationPack;
  onSaveToLog: (result: AnalysisResult) => void;
  onBlockVpa: (vpa: string, label: string) => void;
  onOpenPauseModal: (result: AnalysisResult) => void;
  onOpenDisputePacket: (ctx: DisputeReportContext) => void;
  onOpenFamilyAlert: (ctx: DisputeReportContext) => void;
  onNotify: (msg: string) => void;
}

const UPI_TEST_LINKS = [
  {
    id: 'upi-t1',
    label: 'Fake Cashback (@oksbii)',
    value:
      'upi://pay?pa=ramesh.helpdesk9821@oksbii&pn=SBI%20Cashback%20Refund&am=4999&cu=INR&tn=Verify%20KYC%20cashback%20receive',
  },
  {
    id: 'upi-t2',
    label: 'Autopay Mandate Trap',
    value:
      'upi://mandate?pa=quickcash.prize@yblbank&pn=Reward%20Autopay%20Claim&am=14999&cu=INR&tn=Claim%20lottery%20prize',
  },
  {
    id: 'upi-t3',
    label: 'OLX Army Collect',
    value:
      'upi://collect?pa=olxbuyer.army9912@paytmrefund&pn=Indian%20Army%20Buyer&am=12000&cu=INR&tn=Receive%20advance%20token',
  },
  {
    id: 'upi-t4',
    label: 'Valid Grocery Merchant',
    value:
      'upi://pay?pa=freshmart.grocery@okicici&pn=FreshMart%20Grocery&am=640&cu=INR&mc=5411&tn=Order%204821',
  },
];

export function UpiScannerView({
  inputValue,
  onInputChange,
  watchlist,
  language,
  t,
  onSaveToLog,
  onBlockVpa,
  onOpenPauseModal,
  onOpenDisputePacket,
  onOpenFamilyAlert,
  onNotify,
}: UpiScannerViewProps) {
  const [sharedCopied, setSharedCopied] = useState(false);

  const scan = useMemo(
    () => scanUpiLinkRealtime(inputValue, watchlist),
    [inputValue, watchlist]
  );

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onInputChange(text);
        onNotify('Pasted payment link — scanned automatically.');
      }
    } catch {
      onNotify('Clipboard access denied. Paste directly with Ctrl+V or Cmd+V.');
    }
  };

  const handleShareScan = async () => {
    if (!scan) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?upi=${encodeURIComponent(scan.rawInput)}`;
    const shareData = {
      title: `ClearPay Guard — UPI Check (${scan.safetyScore}/100 Safety)`,
      text: `${scan.verdictHeadline} · ${scan.pa || scan.rawInput} · Safety Score ${scan.safetyScore}/100`,
      url: shareUrl,
    };

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // Fallback to copy link if user cancels or share unavailable
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setSharedCopied(true);
      onNotify('Shareable scan link copied to clipboard.');
      window.setTimeout(() => setSharedCopied(false), 2000);
    } catch {
      onNotify('Could not copy share link automatically.');
    }
  };

  const handleSave = () => {
    if (!scan) return;
    const full = analyzeInput(scan.rawInput, 'upi', watchlist);
    onSaveToLog({
      ...full,
      score: scan.riskScore,
      riskLevel: scan.riskLevel,
      verdictTitle: scan.verdictHeadline,
    });
  };

  const buildDisputeContext = (): DisputeReportContext | null => {
    if (!scan) return null;
    return {
      identifier: scan.pa || scan.rawInput,
      entityType: 'upi',
      riskLevel: scan.riskLevel,
      score: scan.riskScore,
      verdictTitle: scan.verdictHeadline,
      summary: scan.verdictRecommendation,
      rawInput: scan.rawInput,
      signals: scan.signals
        .filter((s) => s.severity !== 'info')
        .map((s) => `${s.title}: ${s.explanation}`),
    };
  };

  const riskMeta = scan ? RISK_META[scan.riskLevel] : null;
  const safetyBarColor = !scan
    ? 'bg-[#E4E7EC]'
    : scan.safetyScore >= 80
      ? 'bg-[#15803D]'
      : scan.safetyScore >= 55
        ? 'bg-[#D97706]'
        : 'bg-[#B91C1C]';

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
          Real-Time UPI Link Scanner
        </h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
          Paste or share any upi:// link or UPI ID to inspect its live safety score, issuing bank handle, merchant category code, and destination validity before entering your PIN.
        </p>
      </div>

      {/* Live Input Card */}
      <section
        aria-label="UPI link live scanner input"
        className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label
            htmlFor="upi-scanner-input"
            className="text-sm font-medium text-[#344054]"
          >
            Payment link or UPI ID (updates live as you type or paste)
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePaste}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Paste Link</span>
            </button>
            {inputValue.length > 0 && (
              <button
                type="button"
                onClick={() => onInputChange('')}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#475467] transition-colors hover:bg-[#F2F4F7] hover:text-[#101828] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        <textarea
          id="upi-scanner-input"
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          rows={3}
          placeholder="upi://pay?pa=merchant@okicici&pn=Merchant%20Name&am=500&cu=INR&mc=5411"
          className="mt-2.5 w-full resize-y rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3.5 py-3 font-mono text-[13px] leading-relaxed text-[#101828] placeholder:text-[#667085] focus:bg-white focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
        />

        <div className="mt-3 pt-3 border-t border-[#F2F4F7]">
          <QrScannerPanel
            onDecoded={(decoded) => {
              onInputChange(decoded);
              onNotify('QR code decoded locally — scanned immediately.');
            }}
            onError={onNotify}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#E4E7EC] pt-4 text-xs">
          <span className="font-medium text-[#667085]">Test a link:</span>
          {UPI_TEST_LINKS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onInputChange(sample.value)}
              className="font-medium text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 transition-colors hover:text-[#101828] hover:decoration-[#101828] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded-sm"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </section>

      {scan && riskMeta ? (
        <section
          aria-label="Live UPI scan results"
          data-testid="upi-scan-result"
          className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden"
        >
          {/* Safety Score & Verdict Header */}
          <div className={`border-b border-[#E4E7EC] px-5 py-5 sm:px-6 ${riskMeta.bgClass}`}>
            <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0 max-w-2xl">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#475467]">
                  <span className={`inline-flex items-center gap-1.5 font-semibold ${riskMeta.textClass}`}>
                    <riskMeta.Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.risk[scan.riskLevel]}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#101828]">
                    {scan.destinationLabel}
                  </span>
                  {scan.pspInfo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {scan.pspInfo.institution} ({scan.pspInfo.appName})
                      </span>
                    </>
                  )}
                </div>

                <h2 className="mt-2 font-display text-xl font-semibold text-[#101828]">
                  {scan.verdictHeadline}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#344054]">
                  {scan.verdictRecommendation}
                </p>
              </div>

              {/* Prominent Safety Score */}
              <div className="shrink-0 md:text-right md:min-w-[180px]">
                <p className="text-xs font-medium text-[#475467]">
                  Safety Score
                </p>
                <p
                  className={`mt-0.5 font-mono text-4xl font-semibold tabular-nums ${
                    scan.safetyScore >= 80
                      ? 'text-[#15803D]'
                      : scan.safetyScore >= 55
                        ? 'text-[#B45309]'
                        : 'text-[#B91C1C]'
                  }`}
                >
                  {scan.safetyScore}
                  <span className="text-base font-normal text-[#667085]">/100</span>
                </p>
                <div
                  className="mt-2 h-2 w-full overflow-hidden rounded-full border border-[#E4E7EC] bg-white/90"
                  role="meter"
                  aria-label="UPI link safety score"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={scan.safetyScore}
                >
                  <div
                    className={`h-full transition-all duration-200 ${safetyBarColor}`}
                    style={{ width: `${Math.max(4, scan.safetyScore)}%` }}
                  />
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#667085] tabular-nums">
                  Risk index {scan.riskScore}/100 · Offline rules
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#101828]/10 pt-4">
              <button
                type="button"
                onClick={() => {
                  const full = analyzeInput(scan.rawInput, 'upi', watchlist);
                  onOpenPauseModal({
                    ...full,
                    score: scan.riskScore,
                    riskLevel: scan.riskLevel,
                    verdictTitle: scan.verdictHeadline,
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#162B47] whitespace-nowrap"
              >
                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.actions.pauseVerify}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const ctx = buildDisputeContext();
                  if (ctx) onOpenDisputePacket(ctx);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.actions.reportPacket}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const ctx = buildDisputeContext();
                  if (ctx) onOpenFamilyAlert(ctx);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.actions.alertFamily}</span>
              </button>

              <SpeakWarningButton
                language={language}
                label={t.actions.speakWarning}
                stopLabel={t.actions.stopAudio}
                text={`${t.risk[scan.riskLevel]}. ${scan.verdictHeadline}. ${
                  scan.riskLevel === 'critical'
                    ? t.banner.stopDoNotPay
                    : scan.riskLevel === 'high'
                      ? t.banner.pauseAndVerify
                      : t.banner.confirmRecipient
                }`}
              />

              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save to Log</span>
              </button>

              <button
                type="button"
                onClick={handleShareScan}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                {sharedCopied ? (
                  <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{sharedCopied ? 'Link Copied' : 'Share Check Link'}</span>
              </button>

              {scan.pa && scan.watchlistStatus !== 'blocked' && (
                <button
                  type="button"
                  onClick={() => onBlockVpa(scan.pa, scan.verdictHeadline)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] whitespace-nowrap"
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Block VPA</span>
                </button>
              )}
            </div>
          </div>

          {/* Two-Column Breakdown */}
          <div className="grid grid-cols-1 divide-y divide-[#E4E7EC] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Destination Validity Checks */}
            <div className="p-5 sm:p-6 lg:col-span-6">
              <h3 className="font-display text-base font-semibold text-[#101828]">
                Destination Validity Checks
              </h3>
              <ul className="mt-4 divide-y divide-[#F2F4F7]">
                {scan.validityChecks.map((chk) => {
                  const Icon =
                    chk.status === 'pass'
                      ? CheckCircle2
                      : chk.status === 'warn'
                        ? AlertTriangle
                        : XCircle;
                  const colorClass =
                    chk.status === 'pass'
                      ? 'text-[#15803D]'
                      : chk.status === 'warn'
                        ? 'text-[#B45309]'
                        : 'text-[#B91C1C]';
                  const labelText =
                    chk.status === 'pass'
                      ? 'Valid'
                      : chk.status === 'warn'
                        ? 'Unverified'
                        : 'Failed';
                  return (
                    <li key={chk.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${colorClass}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#101828]">
                            {chk.label}
                          </span>
                          <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                          <span className={`font-semibold ${colorClass}`}>
                            {labelText}
                          </span>
                        </div>
                        <p className="mt-0.5 break-all text-xs leading-relaxed text-[#475467]">
                          {chk.detail}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Decoded Destination + Flags */}
            <div className="divide-y divide-[#E4E7EC] lg:col-span-6">
              <div className="p-5 sm:p-6">
                <h3 className="font-display text-base font-semibold text-[#101828]">
                  Parsed Payment Destination
                </h3>
                <dl className="mt-3 divide-y divide-[#F2F4F7] text-sm">
                  <div className="flex items-start justify-between gap-4 py-2 first:pt-0">
                    <dt className="text-xs font-medium text-[#667085]">Intent Action</dt>
                    <dd className="font-mono text-xs font-semibold text-[#101828]">
                      upi://{scan.action}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-2">
                    <dt className="text-xs font-medium text-[#667085]">Payee VPA (pa)</dt>
                    <dd className="break-all text-right font-mono text-xs font-medium text-[#101828]">
                      {scan.pa || 'Missing'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-2">
                    <dt className="text-xs font-medium text-[#667085]">Display Name (pn)</dt>
                    <dd className="text-right text-xs font-medium text-[#101828]">
                      {scan.pn || 'Not provided'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-2">
                    <dt className="text-xs font-medium text-[#667085]">Issuer Handle</dt>
                    <dd className="text-right text-xs font-medium text-[#101828]">
                      {scan.pspInfo
                        ? `${scan.pspInfo.institution} (${scan.pspInfo.appName})`
                        : scan.lookalikeHandle
                          ? `Suspicious — mimics @${scan.lookalikeHandle.handle}`
                          : 'Unrecognized'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-2">
                    <dt className="text-xs font-medium text-[#667085]">Amount (am)</dt>
                    <dd className="text-right font-mono text-xs font-medium text-[#101828] tabular-nums">
                      {scan.am ? `${scan.cu || 'INR'} ${scan.am}` : 'Open amount'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-2">
                    <dt className="text-xs font-medium text-[#667085]">Merchant Code (mc)</dt>
                    <dd className="text-right text-xs font-medium text-[#101828]">
                      {scan.mc
                        ? `${scan.mc}${scan.mccLabel ? ` — ${scan.mccLabel}` : ''}`
                        : 'Not provided'}
                    </dd>
                  </div>
                  {scan.tn && (
                    <div className="flex items-start justify-between gap-4 py-2 last:pb-0">
                      <dt className="text-xs font-medium text-[#667085]">Note (tn)</dt>
                      <dd className="break-all text-right text-xs font-medium text-[#101828]">
                        {scan.tn}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {scan.signals.some((s) => s.severity !== 'info') && (
                <div className="p-5 sm:p-6">
                  <h3 className="font-display text-base font-semibold text-[#101828]">
                    Triggered Warnings
                  </h3>
                  <ul className="mt-3 space-y-3">
                    {scan.signals
                      .filter((s) => s.severity !== 'info')
                      .map((sig) => {
                        const sMeta = SEVERITY_META[sig.severity];
                        return (
                          <li key={sig.id} className="flex items-start gap-2.5">
                            <sMeta.Icon
                              className={`mt-0.5 h-4 w-4 shrink-0 ${sMeta.textClass}`}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#101828]">
                                {sig.title}
                              </p>
                              <p className="mt-0.5 text-xs leading-relaxed text-[#475467]">
                                {sig.explanation}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="p-6">
            <h2 className="font-display text-[15px] font-semibold text-[#101828]">
              01. Live Safety Score
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Results calculate immediately as you type or paste a payment link — no submit button required.
            </p>
          </div>
          <div className="p-6">
            <h2 className="font-display text-[15px] font-semibold text-[#101828]">
              02. Issuing Bank &amp; Typosquats
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Maps recognized NPCI handles to their real bank and detects lookalike spellings such as @oksbii imitating @oksbi.
            </p>
          </div>
          <div className="p-6">
            <h2 className="font-display text-[15px] font-semibold text-[#101828]">
              03. Shareable Check Links
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Generate a shareable link to send a safety check to family members before anyone authorizes a transfer.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
