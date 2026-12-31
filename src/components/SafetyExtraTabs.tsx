import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  ListFilter,
  MessageSquareText,
  Package,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { WatchlistEntry } from '../types/fraud';
import {
  buildBulkCsv,
  parseBulkInput,
  parseSmsThread,
  runBulkScan,
  summarizeBulkScan,
  type BulkScanItem,
  type ParsedMessageBlock,
} from '../utils/batchParser';
import { buildExtensionFiles, buildZipBytes } from '../utils/extensionBuilder';
import { RISK_META } from './RiskUI';

interface BulkScannerPanelProps {
  watchlist: WatchlistEntry[];
  onInspect: (val: string) => void;
  onNotify: (msg: string) => void;
}

const SAMPLE_BULK = [
  'url,note',
  'upi://pay?pa=ramesh.helpdesk9821@oksbii&pn=SBI%20Refund&am=4999,WhatsApp cashback',
  'http://sbi-kyc-update-alert.xyz/login,KYC SMS link',
  '+92 300 0000012,Unknown caller',
  'upi://pay?pa=freshmart.grocery@okicici&pn=FreshMart&am=640&mc=5411,Local store',
  'https://bit.ly/free-reward-claim,Promo text',
].join('\n');

export function BulkScannerPanel({ watchlist, onInspect, onNotify }: BulkScannerPanelProps) {
  const [raw, setRaw] = useState('');
  const [results, setResults] = useState<BulkScanItem[]>([]);
  const [filterFlagged, setFilterFlagged] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleScan = (text = raw) => {
    const items = parseBulkInput(text);
    if (items.length === 0) {
      setError('Paste at least one URL, UPI link, phone number, or upload a CSV file.');
      setResults([]);
      return;
    }
    setError('');
    const scanned = runBulkScan(items, watchlist);
    setResults(scanned);
    onNotify(`Scanned ${scanned.length} item${scanned.length === 1 ? '' : 's'} locally.`);
  };

  const handleCsvUpload = async (file: File) => {
    try {
      const content = await file.text();
      setRaw(content);
      handleScan(content);
    } catch {
      setError('Could not read the CSV file.');
    }
  };

  const handleExportCsv = () => {
    const source = filterFlagged
      ? results.filter((r) => r.result.riskLevel === 'high' || r.result.riskLevel === 'critical')
      : results;
    const csv = buildBulkCsv(source);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clearpay-bulk-scan-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${source.length} scan row${source.length === 1 ? '' : 's'} to CSV.`);
  };

  const summary = summarizeBulkScan(results);
  const visible = filterFlagged
    ? results.filter((r) => r.result.riskLevel === 'high' || r.result.riskLevel === 'critical')
    : results;

  return (
    <section
      aria-label="Bulk link and message scanner"
      className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
            <ListFilter className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <span>Bulk Link, Phone &amp; CSV Scanner</span>
          </h2>
          <p className="mt-1 text-xs text-[#667085]">
            Paste up to 100 URLs, UPI links, phone numbers (one per line), or upload a CSV to score them all locally in one pass.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleCsvUpload(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRaw(SAMPLE_BULK);
              handleScan(SAMPLE_BULK);
            }}
            className="text-xs font-semibold text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 hover:text-[#101828] whitespace-nowrap"
          >
            Load Sample Batch
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <label htmlFor="bulk-input" className="sr-only">
          Paste URLs, UPI IDs, phone numbers, or CSV rows
        </label>
        <textarea
          id="bulk-input"
          rows={5}
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            if (error) setError('');
          }}
          placeholder="Paste one link, UPI ID, or phone number per line — or paste CSV rows…"
          className="w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] p-3 font-mono text-xs text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-[#667085]">
            Deduplicates entries automatically. Header rows like <span className="font-mono">url,note</span> are skipped.
          </p>
          <button
            type="button"
            onClick={() => handleScan()}
            className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162B47] whitespace-nowrap"
          >
            Scan Batch
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs font-medium text-[#B91C1C]">
            {error}
          </p>
        )}
      </div>

      {results.length > 0 && (
        <div className="space-y-4 border-t border-[#E4E7EC] pt-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="font-mono font-semibold text-[#101828] tabular-nums">
                {summary.total} scanned
              </span>
              <span className="font-mono text-[#991B1B] tabular-nums">
                {summary.critical} critical
              </span>
              <span className="font-mono text-[#B91C1C] tabular-nums">
                {summary.high} high
              </span>
              <span className="font-mono text-[#B45309] tabular-nums">
                {summary.caution} caution
              </span>
              <span className="font-mono text-[#15803D] tabular-nums">
                {summary.low} low
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilterFlagged((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  filterFlagged
                    ? 'border-[#1E3A5F] bg-[#EFF4F8] text-[#1E3A5F]'
                    : 'border-[#D0D5DD] bg-white text-[#344054] hover:bg-[#F7F8FA]'
                }`}
              >
                {filterFlagged ? 'Showing Flagged Only' : `Flagged Only (${summary.flagged})`}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#E4E7EC]">
            <table className="w-full min-w-[640px] divide-y divide-[#E4E7EC] text-left text-xs">
              <thead className="bg-[#F9FAFB] text-[#667085]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Input / Identifier</th>
                  <th className="px-4 py-2.5 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">Risk</th>
                  <th className="px-4 py-2.5 font-medium">Score</th>
                  <th className="px-4 py-2.5 font-medium">Verdict</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] bg-white">
                {visible.map((item) => {
                  const meta = RISK_META[item.result.riskLevel];
                  return (
                    <tr key={item.id} className="hover:bg-[#F9FAFB]">
                      <td className="max-w-[260px] truncate px-4 py-3 font-mono text-[#101828]">
                        {item.result.primaryIdentifier}
                      </td>
                      <td className="px-4 py-3 uppercase text-[#667085]">
                        {item.result.detectedType}
                      </td>
                      <td className={`px-4 py-3 font-semibold ${meta.textClass}`}>
                        {meta.label}
                      </td>
                      <td className={`px-4 py-3 font-mono font-semibold tabular-nums ${meta.textClass}`}>
                        {item.result.score}/100
                      </td>
                      <td className="px-4 py-3 text-[#344054]">
                        {item.result.verdictTitle}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspect(item.input)}
                          className="inline-flex items-center gap-1 font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap"
                        >
                          <span>Inspect</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

interface SmsThreadPanelProps {
  watchlist: WatchlistEntry[];
  onInspect: (val: string) => void;
  onNotify: (msg: string) => void;
}

const SAMPLE_THREAD = `[29/12/26, 10:12 AM] AD-HDFCBK-S: Rs 640.00 spent on HDFC Bank Card ending 4219 at FreshMart on 29-Dec-26. Not you? Report inside official HDFC app.

[29/12/26, 11:45 AM] VK-KYCALT: Dear customer, your SBI YONO account KYC expires in 2 hours! Update PAN immediately at http://sbi-kyc-update-alert.xyz/pay or share OTP to avoid block.

[29/12/26, 02:20 PM] +91 9821000011: URGENT power bill unpaid Rs 3,420. Electricity disconnected tonight at 9:30 PM. Install http://bescom-bill-update.xyz/bill.apk`;

export function SmsThreadPanel({ watchlist, onInspect, onNotify }: SmsThreadPanelProps) {
  const [raw, setRaw] = useState('');
  const [blocks, setBlocks] = useState<ParsedMessageBlock[]>([]);
  const [error, setError] = useState('');

  const handleParse = (text = raw) => {
    const parsed = parseSmsThread(text, watchlist);
    if (parsed.length === 0) {
      setError('Paste a multi-message SMS export, WhatsApp chat snippet, or bank alert thread.');
      setBlocks([]);
      return;
    }
    setError('');
    setBlocks(parsed);
    const flagged = parsed.filter(
      (b) => b.result.riskLevel === 'high' || b.result.riskLevel === 'critical'
    ).length;
    onNotify(`Parsed ${parsed.length} messages (${flagged} flagged).`);
  };

  return (
    <section
      aria-label="SMS and bank statement thread parser"
      className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
            <MessageSquareText className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <span>SMS &amp; Statement Thread Parser</span>
          </h2>
          <p className="mt-1 text-xs text-[#667085]">
            Paste a copied WhatsApp thread, SMS backup, or bank alert log. Automatically splits messages and extracts sender headers, INR amounts, links, and risk scores in sequence.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setRaw(SAMPLE_THREAD);
            handleParse(SAMPLE_THREAD);
          }}
          className="text-xs font-semibold text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 hover:text-[#101828] whitespace-nowrap shrink-0"
        >
          Load Sample Thread
        </button>
      </div>

      <div className="space-y-3">
        <label htmlFor="sms-thread-input" className="sr-only">
          Paste multi-message SMS or bank alert thread
        </label>
        <textarea
          id="sms-thread-input"
          rows={6}
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            if (error) setError('');
          }}
          placeholder="Paste multiple SMS alerts, blank-line separated messages, or WhatsApp export lines…"
          className="w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] p-3 font-mono text-xs text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
        />
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => handleParse()}
            className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162B47] whitespace-nowrap"
          >
            Parse &amp; Score Thread
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs font-medium text-[#B91C1C]">
            {error}
          </p>
        )}
      </div>

      {blocks.length > 0 && (
        <ol className="divide-y divide-[#E4E7EC] overflow-hidden rounded-lg border border-[#E4E7EC]">
          {blocks.map((block) => {
            const meta = RISK_META[block.result.riskLevel];
            return (
              <li
                key={block.id}
                className="flex flex-col gap-3 bg-white p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#667085]">
                    <span className="font-mono font-semibold text-[#101828]">
                      #{block.index}
                    </span>
                    {block.timestamp && (
                      <span className="font-mono tabular-nums">{block.timestamp}</span>
                    )}
                    {block.sender && (
                      <span className="font-mono font-semibold text-[#1E3A5F]">
                        {block.sender}
                      </span>
                    )}
                    <span className={`font-semibold ${meta.textClass}`}>
                      · {meta.label} ({block.result.score}/100)
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#101828] break-words">
                    {block.body}
                  </p>
                  {(block.amounts.length > 0 || block.links.length > 0) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 font-mono text-[11px] text-[#475467]">
                      {block.amounts.length > 0 && (
                        <span>Amounts: {block.amounts.join(', ')}</span>
                      )}
                      {block.links.length > 0 && (
                        <span className="break-all">Links/IDs: {block.links.join(', ')}</span>
                      )}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onInspect(block.sender ? `${block.sender}: ${block.body}` : block.body)}
                  className="shrink-0 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#1E3A5F] hover:bg-[#F7F8FA] whitespace-nowrap"
                >
                  Open in Pre-Check
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

interface ExtensionPanelProps {
  appOrigin: string;
  onNotify: (msg: string) => void;
}

export function ExtensionPanel({ appOrigin, onNotify }: ExtensionPanelProps) {
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
  const files = buildExtensionFiles(appOrigin);

  const handleDownloadZip = () => {
    const zipBytes = buildZipBytes(files);
    const blob = new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clearpay-guard-extension-mv3.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('Downloaded Manifest V3 extension ZIP package.');
  };

  const handleCopyFile = async (name: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedFile(name);
      onNotify(`Copied ${name.split('/').pop()}.`);
      window.setTimeout(() => setCopiedFile(null), 1800);
    } catch {
      onNotify('Could not copy automatically.');
    }
  };

  return (
    <section
      aria-label="Manifest V3 browser extension packager"
      className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
            <Package className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <span>Browser Extension Package (Manifest V3)</span>
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#667085]">
            Download a ready-to-load Chrome, Edge, or Brave extension. Adds a right-click “Inspect with ClearPay Guard” menu for any highlighted text, UPI ID, or link — using only the minimal <span className="font-mono">contextMenus</span> permission.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadZip}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162B47] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Download Extension (.zip)</span>
        </button>
      </div>

      <div className="rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-4">
        <p className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
          <ShieldCheck className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
          <span>Quick Install (Developer Mode)</span>
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-[#475467]">
          <li>Unzip <span className="font-mono">clearpay-guard-extension-mv3.zip</span> into a permanent folder.</li>
          <li>Open <span className="font-mono">chrome://extensions</span> or <span className="font-mono">edge://extensions</span>.</li>
          <li>Enable <strong>Developer mode</strong> in the top-right corner.</li>
          <li>Click <strong>Load unpacked</strong> and select the <span className="font-mono">clearpay-guard-extension</span> folder.</li>
        </ol>
      </div>

      <div className="space-y-3">
        {files.slice(0, 2).map((file) => {
          const shortName = file.name.split('/').pop() || file.name;
          return (
            <div key={file.name} className="overflow-hidden rounded-lg border border-[#E4E7EC]">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-[#F9FAFB] px-3.5 py-2">
                <span className="font-mono text-xs font-semibold text-[#101828]">
                  {shortName}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyFile(file.name, file.content)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
                >
                  {copiedFile === file.name ? (
                    <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedFile === file.name ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="max-h-48 overflow-auto bg-white p-3.5 font-mono text-[11px] leading-relaxed text-[#344054]">
                {file.content}
              </pre>
            </div>
          );
        })}
      </div>
    </section>
  );
}
