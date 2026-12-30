import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileWarning,
  Mail,
  X,
} from 'lucide-react';
import type { DisputeReportContext } from '../types/fraud';
import {
  buildBankDisputeEmail,
  buildCybercrimePacket,
} from '../utils/disputeAndContacts';
import { RISK_META } from './RiskUI';

interface DisputePacketModalProps {
  context: DisputeReportContext | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type PacketTab = 'cybercrime' | 'bank';

export function DisputePacketModal({
  context,
  onClose,
  onNotify,
}: DisputePacketModalProps) {
  const [tab, setTab] = useState<PacketTab>('cybercrime');
  const [amountLost, setAmountLost] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (context) {
      setTab('cybercrime');
      setAmountLost('');
      setCopied(false);
    }
  }, [context]);

  const cyberPacket = useMemo(
    () => (context ? buildCybercrimePacket(context, amountLost) : ''),
    [context, amountLost]
  );

  const bankDraft = useMemo(
    () => (context ? buildBankDisputeEmail(context, amountLost) : { subject: '', body: '' }),
    [context, amountLost]
  );

  if (!context) return null;

  const riskMeta = RISK_META[context.riskLevel];
  const activeText =
    tab === 'cybercrime'
      ? cyberPacket
      : `Subject: ${bankDraft.subject}\n\n${bankDraft.body}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      onNotify(
        tab === 'cybercrime'
          ? '1930 / cybercrime.gov.in report packet copied.'
          : 'Bank dispute email draft copied.'
      );
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Could not copy automatically. Select the preview text to copy.');
    }
  };

  const handleDownload = () => {
    const filename =
      tab === 'cybercrime'
        ? `clearpay-1930-report-${Date.now()}.txt`
        : `clearpay-bank-dispute-${Date.now()}.txt`;
    const blob = new Blob([activeText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('Downloaded report packet (.txt).');
  };

  const mailtoHref = `mailto:?subject=${encodeURIComponent(
    bankDraft.subject
  )}&body=${encodeURIComponent(bankDraft.body)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dispute-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-[#E4E7EC] bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-[#E4E7EC] px-6 py-4">
          <div className="min-w-0">
            <h2
              id="dispute-modal-title"
              className="flex items-center gap-2 font-display text-lg font-semibold text-[#101828]"
            >
              <FileWarning className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
              <span>Dispute &amp; Official Report Packet</span>
            </h2>
            <p className="mt-1 text-xs text-[#475467]">
              Ready-to-file documentation for National Cyber Crime Helpline 1930, cybercrime.gov.in, or your bank dispute team.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report packet dialog"
            className="rounded-md p-1.5 text-[#667085] hover:bg-[#F2F4F7] hover:text-[#101828]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs ${riskMeta.bgClass} ${riskMeta.borderClass}`}
          >
            <span className={`inline-flex items-center gap-1.5 font-semibold ${riskMeta.textClass}`}>
              <riskMeta.Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{riskMeta.label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono break-all text-[#101828]">{context.identifier}</span>
            </span>
            <span className={`font-mono font-semibold tabular-nums ${riskMeta.textClass}`}>
              {context.score}/100
            </span>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div
              role="tablist"
              aria-label="Report format"
              className="inline-flex w-full rounded-lg bg-[#F2F4F7] p-1 sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'cybercrime'}
                onClick={() => setTab('cybercrime')}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:flex-none ${
                  tab === 'cybercrime'
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                1930 / Portal Packet
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'bank'}
                onClick={() => setTab('bank')}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:flex-none ${
                  tab === 'bank'
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                Bank Dispute Email
              </button>
            </div>

            <div className="w-full sm:w-52">
              <label
                htmlFor="dispute-amount"
                className="block text-xs font-medium text-[#344054]"
              >
                Amount debited (INR, optional)
              </label>
              <input
                id="dispute-amount"
                type="text"
                inputMode="decimal"
                value={amountLost}
                onChange={(e) => setAmountLost(e.target.value)}
                placeholder="e.g. 4999"
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-1.5 font-mono text-xs text-[#101828] tabular-nums placeholder:font-sans placeholder:text-[#667085] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="dispute-preview" className="sr-only">
              Generated report preview
            </label>
            <textarea
              id="dispute-preview"
              readOnly
              rows={13}
              value={activeText}
              className="w-full resize-y rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-3.5 font-mono text-xs leading-relaxed text-[#101828] focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          <p className="text-xs leading-relaxed text-[#667085]">
            ClearPay Guard prepares this packet locally in your browser and never submits complaints automatically. If money was debited, call <strong className="font-semibold text-[#101828]">1930</strong> immediately and attach your 12-digit UTR number at{' '}
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-2 hover:text-[#101828]"
            >
              cybercrime.gov.in
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#162B47] whitespace-nowrap"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download .txt</span>
            </button>

            {tab === 'bank' && (
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Mail Draft</span>
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-xs font-medium text-[#475467] hover:bg-[#F2F4F7] hover:text-[#101828]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
