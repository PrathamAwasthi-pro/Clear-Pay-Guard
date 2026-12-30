import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, ShieldAlert, X } from 'lucide-react';
import type { AnalysisResult } from '../types/fraud';
import type { TranslationPack } from '../i18n/translations';
import { RISK_META } from './RiskUI';

interface PauseVerifyModalProps {
  open: boolean;
  result: AnalysisResult | null;
  t: TranslationPack;
  onClose: () => void;
  onConfirmReviewed: () => void;
}

export function PauseVerifyModal({
  open,
  result,
  t,
  onClose,
  onConfirmReviewed,
}: PauseVerifyModalProps) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(10);

  useEffect(() => {
    if (!open) return;
    setChecked({});
    setSecondsLeft(10);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  if (!open) return null;

  const checklistItems = t.pauseModal.checks;
  const allChecked = checklistItems.every((_, idx) => checked[String(idx)]);
  const canConfirm = allChecked && secondsLeft === 0;
  const riskMeta = result ? RISK_META[result.riskLevel] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#E4E7EC] bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-[#E4E7EC] px-6 py-5">
          <div>
            <h2
              id="pause-modal-title"
              className="font-display text-lg font-semibold text-[#101828]"
            >
              {t.pauseModal.title}
            </h2>
            <p className="mt-1 text-sm text-[#475467]">
              {t.pauseModal.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pause and verify dialog"
            className="rounded-md p-1.5 text-[#667085] hover:bg-[#F2F4F7] hover:text-[#101828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5">
          {result && riskMeta && (
            <div
              className={`mb-5 flex items-center justify-between rounded-lg border px-4 py-3 ${riskMeta.bgClass} ${riskMeta.borderClass}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <riskMeta.Icon
                  className={`h-4 w-4 shrink-0 ${riskMeta.textClass}`}
                  aria-hidden="true"
                />
                <span className={`truncate text-sm font-medium ${riskMeta.textClass}`}>
                  {riskMeta.label} · {result.primaryIdentifier}
                </span>
              </div>
              <span className={`ml-3 font-mono text-xs font-semibold tabular-nums shrink-0 ${riskMeta.textClass}`}>
                {result.score}/100
              </span>
            </div>
          )}

          <div className="space-y-3">
            {checklistItems.map((text, idx) => {
              const id = String(idx);
              const isChecked = Boolean(checked[id]);
              return (
                <label
                  key={id}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#E4E7EC] px-4 py-3 transition-colors hover:bg-[#F7F8FA]"
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) =>
                      setChecked((prev) => ({ ...prev, [id]: e.target.checked }))
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#D0D5DD] text-[#1E3A5F] focus:ring-[#1E3A5F]"
                  />
                  <span className="text-sm leading-relaxed text-[#344054]">
                    {text}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between text-xs text-[#475467]">
            <span className="flex items-center gap-1.5">
              {secondsLeft > 0 ? (
                <>
                  <Clock className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  <span className="tabular-nums">
                    {t.pauseModal.timerLabel} {secondsLeft}s
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                  <span>{t.pauseModal.timerDone}</span>
                </>
              )}
            </span>
            <span className="tabular-nums">
              {Object.values(checked).filter(Boolean).length} / {checklistItems.length}
            </span>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#E4E7EC] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-4 py-2 text-sm font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>{t.pauseModal.cancelWalkAway}</span>
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={onConfirmReviewed}
            className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
              canConfirm
                ? 'bg-[#1E3A5F] text-white hover:bg-[#162B47]'
                : 'cursor-not-allowed bg-[#E4E7EC] text-[#667085]'
            }`}
          >
            {t.pauseModal.completedBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
