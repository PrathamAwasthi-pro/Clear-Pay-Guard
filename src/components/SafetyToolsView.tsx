import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  FileSearch,
  Link2,
  Loader2,
  PhoneOff,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  evaluateLiveCallTriage,
  inspectSuspiciousFileBytes,
  type FileInspectionReport,
  type TriageDemand,
  type TriagePressure,
  type TriageWho,
} from '../utils/threatAnalytics';
import { RISK_META } from './RiskUI';
import type { WatchlistEntry } from '../types/fraud';
import {
  BulkScannerPanel,
  ExtensionPanel,
  SmsThreadPanel,
} from './SafetyExtraTabs';

type ToolsTab = 'quick' | 'bulk' | 'thread' | 'extension';

interface SafetyToolsViewProps {
  watchlist?: WatchlistEntry[];
  onSendToChecker: (value: string) => void;
  onNotify: (msg: string) => void;
}

interface UnwrapResponse {
  originalUrl: string;
  finalUrl: string;
  hops: Array<{ url: string; status: number }>;
  error?: string;
}

export function SafetyToolsView({
  watchlist = [],
  onSendToChecker,
  onNotify,
}: SafetyToolsViewProps) {
  const [activeTab, setActiveTab] = useState<ToolsTab>('quick');

  // 1. URL Unwrapper
  const [urlInput, setUrlInput] = useState('');
  const [unwrapBusy, setUnwrapBusy] = useState(false);
  const [unwrapError, setUnwrapError] = useState('');
  const [unwrapResult, setUnwrapResult] = useState<UnwrapResponse | null>(null);

  // 2. APK / File Inspector
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [fileReport, setFileReport] = useState<FileInspectionReport | null>(null);
  const [fileError, setFileError] = useState('');

  // 3. Live Call Triage
  const [triageWho, setTriageWho] = useState<TriageWho>('police');
  const [triageDemand, setTriageDemand] = useState<TriageDemand>('money_upi');
  const [triagePressure, setTriagePressure] = useState<TriagePressure>('threatening');

  // 4. Bookmarklet
  const [bmCopied, setBmCopied] = useState(false);

  const appOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://clearpay.guard';
  const bookmarkletCode = `javascript:(()=>{const q=(window.getSelection()?.toString()||'').trim()||location.href;window.open('${appOrigin}/?text='+encodeURIComponent(q),'_blank');})();`;

  const handleUnwrap = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlInput.trim();
    if (!raw) {
      setUnwrapError('Enter a shortened or suspicious http/https link first.');
      return;
    }
    setUnwrapBusy(true);
    setUnwrapError('');
    setUnwrapResult(null);
    try {
      const resp = await fetch('/api/unwrap-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: raw }),
      });
      const data = (await resp.json()) as UnwrapResponse;
      if (!resp.ok || data.error) {
        setUnwrapError(data.error || 'Could not trace redirects for this link.');
      } else {
        setUnwrapResult(data);
      }
    } catch {
      setUnwrapError('Redirect tracing service is unavailable right now. Paste the URL into Pre-Check directly.');
    } finally {
      setUnwrapBusy(false);
    }
  };

  const handleFileInspect = async (file: File) => {
    setFileError('');
    try {
      const maxRead = Math.min(file.size, 2 * 1024 * 1024); // inspect up to first 2 MB locally
      const slice = file.slice(0, maxRead);
      const buffer = await slice.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const header = bytes.slice(0, 16);
      // Extract ASCII-readable strings safely
      let textSample = '';
      for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        textSample += b >= 32 && b <= 126 ? String.fromCharCode(b) : ' ';
      }
      const report = inspectSuspiciousFileBytes(file.name, file.size, header, textSample);
      setFileReport(report);
      onNotify(`Inspected ${file.name} locally.`);
    } catch {
      setFileError('Could not read this file locally.');
    }
  };

  const handleCopyBookmarklet = async () => {
    try {
      await navigator.clipboard.writeText(bookmarkletCode);
      setBmCopied(true);
      onNotify('Bookmarklet code copied.');
      window.setTimeout(() => setBmCopied(false), 2000);
    } catch {
      onNotify('Could not copy automatically. Select the code box manually.');
    }
  };

  const triage = evaluateLiveCallTriage(triageWho, triageDemand, triagePressure);
  const fileRiskMeta = fileReport ? RISK_META[fileReport.riskLevel] : null;

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
          Safety Tools
        </h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
          Triage active calls, unwrap short links, inspect suspicious files, scan batches or SMS threads locally, and download the Manifest V3 browser extension.
        </p>
      </div>

      {/* Tool Tabs */}
      <div
        role="tablist"
        aria-label="Safety tool sections"
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E4E7EC] bg-white p-1.5 sm:inline-flex sm:flex-wrap"
      >
        {(
          [
            { id: 'quick', label: 'Quick Safety' },
            { id: 'bulk', label: 'Bulk / CSV Scanner' },
            { id: 'thread', label: 'SMS Thread Parser' },
            { id: 'extension', label: 'Browser Extension' },
          ] as Array<{ id: ToolsTab; label: string }>
        ).map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                selected
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-[#475467] hover:bg-[#F2F4F7] hover:text-[#101828]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'bulk' && (
        <BulkScannerPanel
          watchlist={watchlist}
          onInspect={onSendToChecker}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'thread' && (
        <SmsThreadPanel
          watchlist={watchlist}
          onInspect={onSendToChecker}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'extension' && (
        <ExtensionPanel appOrigin={appOrigin} onNotify={onNotify} />
      )}

      {activeTab === 'quick' && (
      <>
      {/* Live 3-Tap Call Triage */}
      <section
        aria-label="Live call triage and safe hang-up script"
        className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6"
      >
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
          <PhoneOff className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
          <span>Live Call Triage (While on a Suspicious Call)</span>
        </h2>
        <p className="mt-1 text-xs text-[#667085]">
          Tap three quick answers to get an immediate verdict and a safe sentence to read aloud before hanging up.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="triage-who" className="block text-xs font-medium text-[#344054]">
              1. Who do they claim to be?
            </label>
            <select
              id="triage-who"
              value={triageWho}
              onChange={(e) => setTriageWho(e.target.value as TriageWho)}
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#101828]"
            >
              <option value="police">Police / CBI / Customs / TRAI</option>
              <option value="bank">Bank / Card / KYC Desk</option>
              <option value="utility">Electricity / Gas Utility</option>
              <option value="courier">Courier / FedEx / DHL</option>
              <option value="unknown">Other / Unknown</option>
            </select>
          </div>
          <div>
            <label htmlFor="triage-demand" className="block text-xs font-medium text-[#344054]">
              2. What are they asking for?
            </label>
            <select
              id="triage-demand"
              value={triageDemand}
              onChange={(e) => setTriageDemand(e.target.value as TriageDemand)}
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#101828]"
            >
              <option value="money_upi">Transfer money / UPI collect / escrow</option>
              <option value="otp_pin">Share OTP, CVV, or UPI PIN</option>
              <option value="screen_share">Install AnyDesk / APK / screen-share</option>
              <option value="stay_secret">Stay on video call / tell no one</option>
              <option value="info_only">Just checking or informing</option>
            </select>
          </div>
          <div>
            <label htmlFor="triage-pressure" className="block text-xs font-medium text-[#344054]">
              3. Tone &amp; urgency?
            </label>
            <select
              id="triage-pressure"
              value={triagePressure}
              onChange={(e) => setTriagePressure(e.target.value as TriagePressure)}
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#101828]"
            >
              <option value="threatening">Threatening arrest / legal action</option>
              <option value="urgent_deadline">Immediate cut-off / 1-hour deadline</option>
              <option value="calm">Calm / polite</option>
            </select>
          </div>
        </div>

        <div
          className={`mt-4 rounded-lg border p-4 ${
            triage.level === 'critical'
              ? 'border-[#FECACA] bg-[#FEF2F2]'
              : triage.level === 'high'
                ? 'border-[#FDE68A] bg-[#FFFBEB]'
                : 'border-[#E4E7EC] bg-[#F9FAFB]'
          }`}
        >
          <p
            className={`flex items-center gap-2 text-sm font-semibold ${
              triage.level === 'critical'
                ? 'text-[#991B1B]'
                : triage.level === 'high'
                  ? 'text-[#92400E]'
                  : 'text-[#101828]'
            }`}
          >
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{triage.headline}</span>
          </p>
          <p className="mt-2 rounded-md border border-[#101828]/10 bg-white px-3.5 py-2.5 text-sm font-medium text-[#101828]">
            Say: {triage.hangUpScript}
          </p>
          <p className="mt-2 text-xs text-[#344054]">{triage.nextStep}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* URL Redirect & Short-Link Unwrapper */}
        <section
          aria-label="URL redirect and short link unwrapper"
          className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
              <Link2 className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
              <span>Short-Link &amp; Redirect Unwrapper</span>
            </h2>
            <p className="mt-1 text-xs text-[#667085]">
              Follows up to 5 public redirects on the server without downloading page content, blocking private/internal addresses automatically.
            </p>
          </div>

          <form onSubmit={handleUnwrap} className="flex flex-col gap-2.5 sm:flex-row">
            <label htmlFor="unwrap-url" className="sr-only">
              Shortened or suspicious link
            </label>
            <input
              id="unwrap-url"
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (unwrapError) setUnwrapError('');
              }}
              placeholder="https://bit.ly/example"
              className="flex-1 rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
            />
            <button
              type="submit"
              disabled={unwrapBusy}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162B47] disabled:opacity-60 whitespace-nowrap"
            >
              {unwrapBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{unwrapBusy ? 'Tracing…' : 'Trace Link'}</span>
            </button>
          </form>

          {unwrapError && (
            <p role="alert" className="text-xs font-medium text-[#B91C1C]">
              {unwrapError}
            </p>
          )}

          {unwrapResult && (
            <div className="space-y-3 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-4">
              <div>
                <p className="text-[11px] font-medium text-[#667085]">Final Destination</p>
                <p className="mt-0.5 break-all font-mono text-xs font-semibold text-[#101828]">
                  {unwrapResult.finalUrl}
                </p>
              </div>
              {unwrapResult.hops.length > 0 && (
                <div>
                  <p className="text-[11px] font-medium text-[#667085]">
                    Redirect Chain ({unwrapResult.hops.length} hop{unwrapResult.hops.length === 1 ? '' : 's'})
                  </p>
                  <ol className="mt-1 space-y-1 text-[11px] font-mono text-[#475467]">
                    {unwrapResult.hops.map((hop, idx) => (
                      <li key={`${hop.url}-${idx}`} className="break-all">
                        {idx + 1}. [{hop.status}] {hop.url}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              <button
                type="button"
                onClick={() => onSendToChecker(unwrapResult.finalUrl)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#1E3A5F] hover:bg-[#F2F4F7]"
              >
                <span>Scan Destination in Pre-Check</span>
              </button>
            </div>
          )}
        </section>

        {/* APK & Suspicious File Inspector */}
        <section
          aria-label="APK and suspicious file inspector"
          className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
              <FileSearch className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
              <span>APK &amp; Suspicious File Inspector</span>
            </h2>
            <p className="mt-1 text-xs text-[#667085]">
              Inspects file headers, double extensions, and SMS/accessibility permission strings locally in your browser. Files are never uploaded.
            </p>
          </div>

          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileInspect(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center justify-center rounded-lg border border-dashed border-[#D0D5DD] bg-[#F9FAFB] px-4 py-6 text-center transition-colors hover:bg-[#F2F4F7]"
          >
            <Upload className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
            <span className="mt-2 text-xs font-semibold text-[#101828]">
              Select .apk, .pdf, .zip, or .eml file to inspect
            </span>
            <span className="mt-0.5 text-[11px] text-[#667085]">
              Static browser-only check — file never executes or leaves your device
            </span>
          </button>

          {fileError && (
            <p role="alert" className="text-xs font-medium text-[#B91C1C]">
              {fileError}
            </p>
          )}

          {fileReport && fileRiskMeta && (
            <div className={`rounded-lg border p-4 space-y-2.5 ${fileRiskMeta.bgClass} ${fileRiskMeta.borderClass}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={`text-xs font-semibold ${fileRiskMeta.textClass}`}>
                    {fileRiskMeta.label} · {fileReport.detectedKind}
                  </p>
                  <p className="mt-0.5 break-all font-mono text-xs font-medium text-[#101828]">
                    {fileReport.fileName} ({Math.max(1, Math.round(fileReport.sizeBytes / 1024))} KB)
                  </p>
                </div>
                <span className={`font-mono text-xl font-semibold tabular-nums ${fileRiskMeta.textClass}`}>
                  {fileReport.riskScore}/100
                </span>
              </div>

              <ul className="space-y-1.5 text-xs text-[#344054]">
                {fileReport.findings.map((f) => (
                  <li key={f.title} className="flex items-start gap-2">
                    {f.severity === 'critical' ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#991B1B]" aria-hidden="true" />
                    ) : f.severity === 'warning' ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" aria-hidden="true" />
                    )}
                    <span>
                      <strong className="font-semibold text-[#101828]">{f.title}:</strong> {f.detail}
                    </span>
                  </li>
                ))}
              </ul>

              {fileReport.permissionsFound.length > 0 && (
                <p className="break-all font-mono text-[11px] text-[#7F1D1D]">
                  Permissions: {fileReport.permissionsFound.join(', ')}
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Desktop Quick-Check Bookmarklet */}
      <section
        aria-label="Desktop quick-check bookmarklet"
        className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 space-y-3"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
              <Bookmark className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
              <span>Desktop Quick-Check Bookmarklet</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Create a new bookmark in Chrome, Edge, or Firefox and paste this code as its URL. Highlight any link, phone number, or UPI ID on a webpage and click the bookmark to inspect it in ClearPay Guard.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyBookmarklet}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap shrink-0"
          >
            {bmCopied ? (
              <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{bmCopied ? 'Copied' : 'Copy Code'}</span>
          </button>
        </div>
        <textarea
          readOnly
          rows={2}
          aria-label="Bookmarklet script code"
          value={bookmarkletCode}
          className="w-full resize-none rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-3 font-mono text-[11px] text-[#344054]"
        />
      </section>
      </>
      )}
    </div>
  );
}
