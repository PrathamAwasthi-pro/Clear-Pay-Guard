import { useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { loadDrillBest, saveDrillBest } from '../utils/disputeAndContacts';
import type { AppLanguage } from '../i18n/translations';
import { DRILL_SCENARIO_TRANSLATIONS, DRILL_UI } from '../i18n/guideTranslations';

interface DrillScenario {
  id: string;
  channel: string;
  senderOrLink: string;
  message: string;
  answer: 'scam' | 'safe';
  headline: string;
  explanation: string;
  takeaway: string;
}

const DRILL_SCENARIOS: DrillScenario[] = [
  {
    id: 'd1',
    channel: 'UPI Link',
    senderOrLink: 'upi://pay?pa=olxbuyer.army9912@paytmrefund&pn=Advance%20Token&am=12000&tn=Receive%20Money',
    message:
      'A buyer says they are relocating Army personnel and asks you to tap this link and enter your UPI PIN to receive Rs 12,000 advance payment.',
    answer: 'scam',
    headline: 'Fake Receive-Money / Lookalike Handle Trap',
    explanation:
      'Entering a UPI PIN always debits money from your account. The handle @paytmrefund also mimics a real PSP bank suffix to look official.',
    takeaway: 'Never enter a UPI PIN or scan a QR code to receive money or refunds.',
  },
  {
    id: 'd2',
    channel: 'Official SMS Alert',
    senderOrLink: 'AD-HDFCBK-S',
    message:
      'Rs 450.00 spent on HDFC Bank Card ending 4219 at FreshMart on 29-Dec-26. Avl limit Rs 48,200. Not you? Report inside the official HDFC app.',
    answer: 'safe',
    headline: 'Standard Transactional Bank Alert',
    explanation:
      'It uses a registered DLT service header (-S suffix), contains no shortened or unknown link, asks for no OTP/PIN, and tells you to open the official app directly.',
    takeaway: 'Legitimate alerts point you back to the official app without urgency links.',
  },
  {
    id: 'd3',
    channel: 'Incoming Video Call',
    senderOrLink: '+44 20 8492 1034',
    message:
      'Caller claims to be CBI & Customs officer holding an illegal parcel linked to your Aadhaar. Demands you stay on video call under "digital arrest" and transfer Rs 50,000 to verify your account.',
    answer: 'scam',
    headline: 'Digital Arrest Impersonation Script',
    explanation:
      'Indian police, CBI, and customs never conduct video-call interrogations or demand refundable verification transfers over WhatsApp or Skype.',
    takeaway: 'Hang up immediately, do not isolate yourself, and dial 1930.',
  },
  {
    id: 'd4',
    channel: 'SMS Message',
    senderOrLink: 'SBI-KYC',
    message:
      'Dear customer, your SBI YONO account KYC expires in 2 hours. Update PAN immediately at http://sbi-kyc-update-alert.xyz or share the OTP to stop account freeze.',
    answer: 'scam',
    headline: 'Phishing Domain & Fake Sender Header',
    explanation:
      'SBI-KYC is not a valid DLT transactional header format, the domain uses a cheap .xyz lookalike host over plain HTTP, and banks never ask for OTPs via links.',
    takeaway: 'Check KYC status only inside your bank’s verified app or branch.',
  },
  {
    id: 'd5',
    channel: 'Store Checkout QR',
    senderOrLink: 'upi://pay?pa=freshmart.grocery@okicici&pn=FreshMart%20Grocery&am=640&cu=INR&mc=5411',
    message:
      'You are standing at the FreshMart billing counter paying Rs 640 for groceries. Your UPI app shows FreshMart Grocery and merchant category code 5411 (Supermarket).',
    answer: 'safe',
    headline: 'Verified Merchant Checkout QR',
    explanation:
      'You initiated the payment yourself, the handle @okicici belongs to ICICI Bank, the MCC 5411 matches a grocery store, and the amount matches your bill.',
    takeaway: 'Always confirm the bank-registered payee name matches the shop before entering your PIN.',
  },
  {
    id: 'd6',
    channel: 'Phone Call',
    senderOrLink: '+91 98210 00011',
    message:
      'Caller posing as electricity board warns power will be cut at 9:30 PM tonight unless you install AnyDesk or QuickSupport to verify a Rs 10 bill receipt.',
    answer: 'scam',
    headline: 'Remote-Access Screen-Share Trap',
    explanation:
      'Utilities never send disconnect threats from personal mobile numbers or ask you to install remote-access apps like AnyDesk, which let attackers watch your OTPs.',
    takeaway: 'Never install screen-sharing apps for any bill, refund, or bank call.',
  },
  {
    id: 'd7',
    channel: 'SMS Message',
    senderOrLink: 'AX-REWRDS-P',
    message:
      'Credit card reward points worth Rs 8,940 expire tonight! Redeem cash directly to your bank by entering your card number and CVV at http://card-pts-redeem.top.',
    answer: 'scam',
    headline: 'Promotional Reward Points Phishing',
    explanation:
      'The -P suffix marks a promotional header, not a transactional bank alert. Card CVVs are never needed to redeem reward points.',
    takeaway: 'Ignore expiring-points links and check rewards inside your card issuer app.',
  },
];

interface ScamDrillViewProps {
  language?: AppLanguage;
}

export function ScamDrillView({ language = 'en' }: ScamDrillViewProps) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<'scam' | 'safe' | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [best, setBest] = useState<{ score: number; total: number } | null>(() =>
    loadDrillBest()
  );

  const ui = DRILL_UI[language];
  const scenario = DRILL_SCENARIOS[index];
  const loc = language === 'en' ? null : DRILL_SCENARIO_TRANSLATIONS[language]?.[scenario.id];
  const activeChannel = loc?.channel || scenario.channel;
  const activeMessage = loc?.message || scenario.message;
  const activeHeadline = loc?.headline || scenario.headline;
  const activeExplanation = loc?.explanation || scenario.explanation;
  const activeTakeaway = loc?.takeaway || scenario.takeaway;
  const isCorrect = selected !== null && selected === scenario.answer;

  const handleAnswer = (choice: 'scam' | 'safe') => {
    if (selected !== null) return;
    setSelected(choice);
    if (choice === scenario.answer) {
      setScore((prev) => prev + 1);
    }
  };

  const handleNext = () => {
    if (index + 1 >= DRILL_SCENARIOS.length) {
      setFinished(true);
      const currentBest = best;
      if (!currentBest || score > currentBest.score) {
        const nextBest = { score, total: DRILL_SCENARIOS.length };
        setBest(nextBest);
        saveDrillBest(nextBest.score, nextBest.total);
      }
    } else {
      setIndex((prev) => prev + 1);
      setSelected(null);
    }
  };

  const handleRestart = () => {
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  return (
    <div className="mx-auto w-full max-w-[920px] space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
            {ui.heading}
          </h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
            {ui.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#475467] shrink-0">
          <span className="font-mono font-semibold text-[#101828] tabular-nums">
            {ui.scoreLabel} {score}/{DRILL_SCENARIOS.length}
          </span>
          {best && (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#1E3A5F]">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              {ui.bestLabel} {best.score}/{best.total}
            </span>
          )}
        </div>
      </div>

      {finished ? (
        <section
          aria-label="Scam drill results"
          className="rounded-xl border border-[#E4E7EC] bg-white p-6 sm:p-8 text-center"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF4F8] text-[#1E3A5F]">
            <Award className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-semibold text-[#101828]">
            {ui.completeHeading} — {score}/{DRILL_SCENARIOS.length}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#475467]">
            {score === DRILL_SCENARIOS.length
              ? ui.perfectMsg
              : score >= 5
                ? ui.goodMsg
                : ui.retryMsg}
          </p>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#162B47]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{ui.practiceAgainBtn}</span>
            </button>
          </div>
        </section>
      ) : (
        <section
          aria-label={`Scenario ${index + 1} of ${DRILL_SCENARIOS.length}`}
          className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden"
        >
          {/* Progress header */}
          <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-[#F9FAFB] px-5 py-3 text-xs text-[#475467] sm:px-6">
            <span className="font-medium text-[#101828]">
              {ui.scenarioLabel} <span className="font-mono tabular-nums">{index + 1}</span>{' '}
              {ui.ofLabel}{' '}
              <span className="font-mono tabular-nums">{DRILL_SCENARIOS.length}</span>
            </span>
            <span>{activeChannel}</span>
          </div>

          <div className="h-1 w-full bg-[#E4E7EC]">
            <div
              className="h-full bg-[#1E3A5F] transition-all duration-200"
              style={{ width: `${((index + (selected ? 1 : 0)) / DRILL_SCENARIOS.length) * 100}%` }}
            />
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-[#667085]">
                {ui.fromLabel}
              </p>
              <p className="mt-1 break-all rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-3.5 py-2.5 font-mono text-xs text-[#101828]">
                {scenario.senderOrLink}
              </p>
            </div>

            <p className="text-[15px] leading-relaxed text-[#101828]">
              {activeMessage}
            </p>

            {/* Choices */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={selected !== null}
                onClick={() => handleAnswer('scam')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                  selected === null
                    ? 'border-[#D0D5DD] bg-white text-[#B91C1C] hover:bg-[#FEF2F2] hover:border-[#FCA5A5]'
                    : selected === 'scam' && scenario.answer === 'scam'
                      ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D]'
                      : selected === 'scam' && scenario.answer !== 'scam'
                        ? 'border-[#DC2626] bg-[#FEF2F2] text-[#B91C1C]'
                        : 'border-[#E4E7EC] bg-[#F9FAFB] text-[#667085]'
                }`}
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <span>{ui.scamBtn}</span>
              </button>

              <button
                type="button"
                disabled={selected !== null}
                onClick={() => handleAnswer('safe')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                  selected === null
                    ? 'border-[#D0D5DD] bg-white text-[#15803D] hover:bg-[#F0FDF4] hover:border-[#86EFAC]'
                    : selected === 'safe' && scenario.answer === 'safe'
                      ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D]'
                      : selected === 'safe' && scenario.answer !== 'safe'
                        ? 'border-[#DC2626] bg-[#FEF2F2] text-[#B91C1C]'
                        : 'border-[#E4E7EC] bg-[#F9FAFB] text-[#667085]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>{ui.safeBtn}</span>
              </button>
            </div>

            {selected !== null && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-lg border p-4 space-y-2 ${
                  isCorrect
                    ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                    : 'border-[#FECACA] bg-[#FEF2F2]'
                }`}
              >
                <div className="flex items-center gap-2">
                  {isCorrect ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                  )}
                  <p
                    className={`text-sm font-semibold ${
                      isCorrect ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {isCorrect ? ui.correctPrefix : ui.wrongPrefix}
                    {activeHeadline}
                  </p>
                </div>
                <p className="text-sm leading-relaxed text-[#344054]">
                  {activeExplanation}
                </p>
                <p className="text-xs font-semibold text-[#101828]">
                  {ui.keyRuleLabel} {activeTakeaway}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#162B47]"
                  >
                    <span>
                      {index + 1 >= DRILL_SCENARIOS.length ? ui.viewResultsBtn : ui.nextBtn}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
