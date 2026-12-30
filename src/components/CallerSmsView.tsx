import { useMemo } from 'react';
import {
  Ban,
  BookmarkPlus,
  Database,
  FileWarning,
  MessageSquareWarning,
  PhoneCall,
  RotateCcw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type {
  AnalysisResult,
  CallerClaim,
  DisputeReportContext,
  WatchlistEntry,
} from '../types/fraud';
import type { AppLanguage, TranslationPack } from '../i18n/translations';
import { analyzeCallerSmsRealtime } from '../utils/realtimeScanners';
import { analyzeInput } from '../utils/analyzer';
import { RISK_META, SEVERITY_META } from './RiskUI';
import { ScreenshotOcrButton } from './ScreenshotOcrButton';
import { SpeakWarningButton } from './SpeakWarningButton';

interface CallerSmsViewProps {
  phoneInput: string;
  senderInput: string;
  messageInput: string;
  callerClaim: CallerClaim;
  onPhoneChange: (val: string) => void;
  onSenderChange: (val: string) => void;
  onMessageChange: (val: string) => void;
  onCallerClaimChange: (val: CallerClaim) => void;
  watchlist: WatchlistEntry[];
  language: AppLanguage;
  t: TranslationPack;
  onSaveToLog: (result: AnalysisResult) => void;
  onBlockEntity: (value: string, type: 'phone' | 'upi' | 'domain', label: string) => void;
  onInspectUpi: (upiValue: string) => void;
  onOpenDisputePacket: (ctx: DisputeReportContext) => void;
  onOpenFamilyAlert: (ctx: DisputeReportContext) => void;
  onNotify: (msg: string) => void;
}

const CLAIM_OPTIONS: Array<{ value: CallerClaim; label: string }> = [
  { value: 'unknown', label: 'Unspecified' },
  { value: 'bank', label: 'Bank / Card / KYC Desk' },
  { value: 'police', label: 'Police / CBI / Customs / TRAI' },
  { value: 'courier', label: 'Courier / FedEx / DHL' },
  { value: 'utility', label: 'Electricity / Gas Utility' },
  { value: 'tech_support', label: 'Tech Support / Refund Agent' },
  { value: 'relative', label: 'Friend / Relative Emergency' },
];

const SCENARIOS = [
  {
    id: 'cs-kyc',
    label: 'SBI KYC Phishing SMS',
    phone: '+91 9821000011',
    sender: 'SBI-KYC',
    claim: 'bank' as CallerClaim,
    message:
      'Dear customer, your SBI YONO account KYC expired today. Update PAN immediately at http://sbi-kyc-update-alert.xyz or share OTP to avoid account suspension.',
  },
  {
    id: 'cs-reward',
    label: 'Reward Points Card Trap',
    phone: '1408823410',
    sender: 'AX-REWRDS-P',
    claim: 'bank' as CallerClaim,
    message:
      'Your HDFC credit card reward points worth Rs 8,940 expire tonight! Redeem cash now via http://hdfc-kyc-update.xyz/claim and enter card CVV.',
  },
  {
    id: 'cs-arrest',
    label: 'Digital Arrest Call + SMS',
    phone: '+44 20 12345678',
    sender: '+442012345678',
    claim: 'police' as CallerClaim,
    message:
      'CBI & FedEx notice: illegal parcel linked to your Aadhaar. Stay on Skype video call and transfer Rs 50,000 verification deposit to cybercell.verify@ybl. Do not tell anyone.',
  },
  {
    id: 'cs-utility',
    label: 'Electricity Cut-Off Alert',
    phone: '+91 9821000011',
    sender: '+919821000011',
    claim: 'utility' as CallerClaim,
    message:
      'Electricity power will be disconnected tonight at 9:30 PM because your bill is unpaid. Call officer immediately or install http://bescom-bill-update.xyz/bill.apk',
  },
  {
    id: 'cs-legit',
    label: 'Legitimate HDFC Alert',
    phone: '',
    sender: 'AD-HDFCBK-S',
    claim: 'unknown' as CallerClaim,
    message:
      'Rs 450.00 spent on HDFC Bank Card ending 4219 at FreshMart on 29-Dec-26. Avl limit Rs 48,200. Not you? Report inside official HDFC app.',
  },
];

export function CallerSmsView({
  phoneInput,
  senderInput,
  messageInput,
  callerClaim,
  onPhoneChange,
  onSenderChange,
  onMessageChange,
  onCallerClaimChange,
  watchlist,
  language,
  t,
  onSaveToLog,
  onBlockEntity,
  onInspectUpi,
  onOpenDisputePacket,
  onOpenFamilyAlert,
  onNotify,
}: CallerSmsViewProps) {
  const result = useMemo(
    () =>
      analyzeCallerSmsRealtime(
        phoneInput,
        senderInput,
        messageInput,
        callerClaim,
        watchlist
      ),
    [phoneInput, senderInput, messageInput, callerClaim, watchlist]
  );

  const handleLoadScenario = (sc: (typeof SCENARIOS)[number]) => {
    onPhoneChange(sc.phone);
    onSenderChange(sc.sender);
    onCallerClaimChange(sc.claim);
    onMessageChange(sc.message);
  };

  const handleClear = () => {
    onPhoneChange('');
    onSenderChange('');
    onMessageChange('');
    onCallerClaimChange('unknown');
  };

  const handleSave = () => {
    if (!result) return;
    const raw = [result.phoneInput, result.senderInput, result.messageInput]
      .filter(Boolean)
      .join(' | ');
    const base = analyzeInput(
      result.messageInput || result.phoneInput || result.senderInput,
      result.messageInput ? 'message' : 'call',
      watchlist,
      result.callerClaim
    );
    onSaveToLog({
      ...base,
      rawInput: raw,
      score: result.riskScore,
      riskLevel: result.warningLevel,
      verdictTitle: result.bannerTitle,
    });
  };

  const buildDisputeContext = (): DisputeReportContext | null => {
    if (!result) return null;
    const raw = [result.phoneInput, result.senderInput, result.messageInput]
      .filter(Boolean)
      .join(' | ');
    return {
      identifier: result.phoneInput || result.senderInput || 'SMS / Call',
      entityType: result.phoneInput ? 'phone' : 'message',
      riskLevel: result.warningLevel,
      score: result.riskScore,
      verdictTitle: result.bannerTitle,
      summary: result.bannerSummary,
      rawInput: raw,
      signals: result.signals
        .filter((s) => s.severity !== 'info')
        .map((s) => `${s.title}: ${s.explanation}`),
    };
  };

  const hasInput = Boolean(phoneInput.trim() || senderInput.trim() || messageInput.trim());
  const riskMeta = result ? RISK_META[result.warningLevel] : null;

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
          Caller ID &amp; SMS Shield
        </h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
          Cross-reference incoming calls, SMS sender headers, and message text in real time against DLT header rules, banking impersonation tactics, and our offline fraud database to surface instant warning banners.
        </p>
      </div>

      {/* Instant Live Warning Banner */}
      {result && riskMeta && (
        <div
          role="alert"
          data-testid="instant-warning-banner"
          className={`rounded-xl border px-5 py-4 sm:px-6 ${riskMeta.bgClass} ${riskMeta.borderClass}`}
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="flex items-start gap-3 min-w-0 max-w-3xl">
              <riskMeta.Icon
                className={`mt-0.5 h-5 w-5 shrink-0 ${riskMeta.textClass}`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#475467]">
                  <span className={`font-semibold ${riskMeta.textClass}`}>
                    {t.risk[result.warningLevel]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Instant Warning Banner</span>
                  {result.fraudDbMatches.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#101828]">
                        {result.fraudDbMatches.length} fraud DB match{result.fraudDbMatches.length > 1 ? 'es' : ''}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="mt-1 font-display text-lg font-semibold text-[#101828]">
                  {result.bannerTitle}
                </h2>
                <p className={`mt-0.5 text-sm font-semibold ${riskMeta.textClass}`}>
                  {result.warningLevel === 'critical'
                    ? t.banner.stopDoNotPay
                    : result.warningLevel === 'high'
                      ? t.banner.pauseAndVerify
                      : result.bannerAction}
                </p>
                <p className="mt-1 text-sm text-[#344054]">{result.bannerSummary}</p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 md:flex-col md:items-end">
              <p className={`font-mono text-2xl font-semibold tabular-nums ${riskMeta.textClass}`}>
                {result.riskScore}
                <span className="text-sm font-normal text-[#667085]">/100 risk</span>
              </p>
              <div className="flex flex-wrap items-center gap-2 md:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const ctx = buildDisputeContext();
                    if (ctx) onOpenDisputePacket(ctx);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.actions.alertFamily}</span>
                </button>
                <SpeakWarningButton
                  language={language}
                  label={t.actions.speakWarning}
                  stopLabel={t.actions.stopAudio}
                  text={`${t.risk[result.warningLevel]}. ${result.bannerTitle}. ${
                    result.warningLevel === 'critical'
                      ? t.banner.stopDoNotPay
                      : result.warningLevel === 'high'
                        ? t.banner.pauseAndVerify
                        : result.bannerAction
                  }`}
                />
                {result.phoneInput &&
                  !watchlist.some((w) => {
                    if (w.entityType !== 'phone' || w.status !== 'blocked') return false;
                    const inputDigits = result.phoneInput.replace(/\D/g, '');
                    const entryDigits = w.normalizedValue.replace(/\D/g, '');
                    if (!inputDigits || !entryDigits) return false;
                    if (inputDigits === entryDigits) return true;
                    return inputDigits.length >= 10 && entryDigits.length >= 10 && entryDigits.endsWith(inputDigits.slice(-10));
                  }) && (
                  <button
                    type="button"
                    onClick={() =>
                      onBlockEntity(result.phoneInput, 'phone', result.bannerTitle)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] whitespace-nowrap"
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Block Number</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save to Log</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dual Input Form */}
      <section
        aria-label="Caller ID and SMS analyzer inputs"
        className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-[#101828]">
            Incoming Call &amp; Message Details
          </h2>
          {hasInput && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#475467] hover:bg-[#F2F4F7] hover:text-[#101828] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear All</span>
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="cs-phone" className="block text-xs font-medium text-[#344054]">
              Incoming Caller Number
            </label>
            <input
              id="cs-phone"
              type="text"
              value={phoneInput}
              onChange={(e) => onPhoneChange(e.target.value)}
              placeholder="+91 98210 00011 or +44..."
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-sm text-[#101828] placeholder:font-sans placeholder:text-[#667085] focus:bg-white focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>

          <div>
            <label htmlFor="cs-sender" className="block text-xs font-medium text-[#344054]">
              SMS Sender Header (optional)
            </label>
            <input
              id="cs-sender"
              type="text"
              value={senderInput}
              onChange={(e) => onSenderChange(e.target.value)}
              placeholder="e.g. VM-HDFCBK or SBI-KYC"
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-sm text-[#101828] placeholder:font-sans placeholder:text-[#667085] focus:bg-white focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>

          <div>
            <label htmlFor="cs-claim" className="block text-xs font-medium text-[#344054]">
              Caller / Sender Claims to Be
            </label>
            <select
              id="cs-claim"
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

          <div className="md:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="cs-message" className="block text-xs font-medium text-[#344054]">
                SMS, WhatsApp message, or transcript of what the caller said
              </label>
              <ScreenshotOcrButton
                label="Scan Screenshot (OCR)"
                onExtracted={(text) => {
                  onMessageChange(text);
                  onNotify('Extracted text from screenshot — analyzed locally.');
                }}
                onError={onNotify}
              />
            </div>
            <textarea
              id="cs-message"
              value={messageInput}
              onChange={(e) => onMessageChange(e.target.value)}
              rows={3}
              placeholder="Paste the SMS text or type what the caller asked you to do…"
              className="mt-1.5 w-full resize-y rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3.5 py-3 text-sm leading-relaxed text-[#101828] placeholder:text-[#667085] focus:bg-white focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#E4E7EC] pt-4 text-xs">
          <span className="font-medium text-[#667085]">Test a scenario:</span>
          {SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => handleLoadScenario(sc)}
              className="font-medium text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 transition-colors hover:text-[#101828] hover:decoration-[#101828] whitespace-nowrap rounded-sm"
            >
              {sc.label}
            </button>
          ))}
        </div>
      </section>

      {result ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Impersonation Tactics & Fraud DB Matches */}
          <div className="space-y-5 lg:col-span-7">
            {/* Fraud DB Cross-Reference */}
            <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
                  <Database className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                  <span>Fraud Database Cross-Reference</span>
                </h3>
                <span className="font-mono text-xs text-[#667085] tabular-nums">
                  {result.fraudDbMatches.length} matched
                </span>
              </div>

              {result.fraudDbMatches.length === 0 ? (
                <p className="mt-3 text-sm text-[#475467]">
                  No exact identifier match in the bundled offline reference fraud database. Always stay cautious with new or rotated numbers and links.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[#E4E7EC]">
                  {result.fraudDbMatches.map((hit) => (
                    <li key={hit.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-semibold text-[#991B1B]">
                          {hit.category}
                        </span>
                        <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                        <span className="text-[#667085]">{hit.type.toUpperCase()}</span>
                      </div>
                      <p className="mt-1 break-all font-mono text-[13px] font-medium text-[#101828]">
                        {hit.value}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                        {hit.tactic}. {hit.summary}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Banking Impersonation Tactics */}
            <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
                  <ShieldAlert className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                  <span>Banking Impersonation Tactics</span>
                </h3>
                <span className="font-mono text-xs text-[#667085] tabular-nums">
                  {result.tacticsMatched.length} detected
                </span>
              </div>

              {result.tacticsMatched.length === 0 ? (
                <p className="mt-3 text-sm text-[#475467]">
                  No banking impersonation scripts matched in this message text.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[#E4E7EC]">
                  {result.tacticsMatched.map((tac) => (
                    <li key={tac.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-semibold text-[#B91C1C]">
                          {tac.severity === 'critical' ? 'Critical' : 'High'}
                        </span>
                        <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                        <span className="text-[#667085]">{tac.targetBrand}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#101828]">
                        {tac.name}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                        {tac.explanation}
                      </p>
                      <p className="mt-1.5 text-xs font-medium text-[#15803D]">
                        Rule: {tac.officialRule}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right: Sender Header Analysis + Signals + Extracted Entities */}
          <div className="space-y-5 lg:col-span-5">
            {result.senderInput && (
              <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6">
                <h3 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
                  <MessageSquareWarning className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                  <span>SMS Sender Header Check</span>
                </h3>
                <p className="mt-3 font-mono text-sm font-semibold text-[#101828]">
                  {result.senderAnalysis.rawSender}
                </p>
                <p
                  className={`mt-1 text-xs font-semibold ${
                    result.senderAnalysis.flagged ? 'text-[#B91C1C]' : 'text-[#15803D]'
                  }`}
                >
                  {result.senderAnalysis.label}
                </p>
                {result.senderAnalysis.channelType && (
                  <p className="mt-1 text-xs text-[#667085]">
                    Channel: {result.senderAnalysis.channelType}
                  </p>
                )}
                {result.senderAnalysis.warning && (
                  <p className="mt-2 text-xs leading-relaxed text-[#475467]">
                    {result.senderAnalysis.warning}
                  </p>
                )}
              </section>
            )}

            <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <h3 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
                <PhoneCall className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                <span>Detected Signals</span>
              </h3>
              <ul className="mt-3 divide-y divide-[#F2F4F7]">
                {result.signals.map((sig) => {
                  const sMeta = SEVERITY_META[sig.severity];
                  return (
                    <li key={sig.id} className="flex items-start gap-2.5 py-3 first:pt-0 last:pb-0">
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
            </section>

            {result.extractedEntities.length > 0 && (
              <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6">
                <h3 className="font-display text-base font-semibold text-[#101828]">
                  Extracted Links &amp; UPI IDs
                </h3>
                <ul className="mt-3 divide-y divide-[#F2F4F7]">
                  {result.extractedEntities.map((entity) => (
                    <li
                      key={`${entity.type}-${entity.value}`}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#667085]">
                          {entity.type.toUpperCase()} ·{' '}
                          <span className={RISK_META[entity.riskLevel].textClass}>
                            {RISK_META[entity.riskLevel].shortLabel}
                          </span>
                        </p>
                        <p className="mt-0.5 break-all font-mono text-xs text-[#101828]">
                          {entity.value}
                        </p>
                      </div>
                      {entity.type === 'upi' && (
                        <button
                          type="button"
                          onClick={() => onInspectUpi(entity.value)}
                          className="shrink-0 text-xs font-semibold text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 hover:text-[#101828] whitespace-nowrap"
                        >
                          Scan UPI
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      ) : (
        <section className="grid grid-cols-1 divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="p-6">
            <h2 className="font-display text-[15px] font-semibold text-[#101828]">
              01. Instant Warning Banners
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Surfaces live alerts the moment a known scam number, fake sender ID, or coercion script is entered.
            </p>
          </div>
          <div className="p-6">
            <h2 className="font-display text-[15px] font-semibold text-[#101828]">
              02. DLT Sender Header Rules
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Distinguishes registered bank headers (like AD-HDFCBK-S) from promotional headers, personal mobiles, and spoofed labels.
            </p>
          </div>
          <div className="p-6">
            <h2 className="font-display text-[15px] font-semibold text-[#101828]">
              03. Offline Fraud Database
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Cross-references inputs locally against documented UPI refund traps, phishing domains, spoofed numbers, and bank impersonation tactics.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
