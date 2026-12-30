import { useMemo } from 'react';
import { CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import { DEFAULT_RECOVERY_STEPS } from '../data/threatData';
import {
  EMPTY_RECOVERY_STATE,
  type RecoveryState,
} from '../utils/threatAnalytics';

interface RecoveryTrackerViewProps {
  state: RecoveryState;
  onChange: (next: RecoveryState) => void;
  onNotify: (msg: string) => void;
}

export function RecoveryTrackerView({
  state,
  onChange,
  onNotify,
}: RecoveryTrackerViewProps) {
  const elapsedHours = useMemo(() => {
    if (!state.incidentDate) return null;
    const ts = new Date(state.incidentDate).getTime();
    if (Number.isNaN(ts)) return null;
    return Math.max(0, Math.round(((Date.now() - ts) / (1000 * 60 * 60)) * 10) / 10);
  }, [state.incidentDate]);

  const completedCount = state.completedIds.length;
  const totalCount = DEFAULT_RECOVERY_STEPS.length;
  const percent = Math.round((completedCount / totalCount) * 100);

  const toggleStep = (id: string) => {
    const exists = state.completedIds.includes(id);
    const nextIds = exists
      ? state.completedIds.filter((x) => x !== id)
      : [...state.completedIds, id];
    onChange({ ...state, completedIds: nextIds });
  };

  const handleReset = () => {
    onChange(EMPTY_RECOVERY_STATE);
    onNotify('Recovery checklist reset.');
  };

  return (
    <div className="mx-auto w-full max-w-[1000px] space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
            Post-Fraud Recovery Tracker
          </h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
            Keep track of golden-hour actions, your 12-digit UTR reference, and cybercrime.gov.in acknowledgement number. Saved privately on this device.
          </p>
        </div>

        {(completedCount > 0 || state.utrNumber || state.portalAckId) && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-medium text-[#475467] hover:bg-[#F7F8FA] whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Tracker</span>
          </button>
        )}
      </div>

      {/* Progress & Golden Hour Status */}
      <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#667085]">Checklist Progress</p>
            <p className="mt-0.5 font-mono text-2xl font-semibold text-[#101828] tabular-nums">
              {completedCount}/{totalCount} steps complete ({percent}%)
            </p>
          </div>
          {elapsedHours !== null && (
            <div
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold tabular-nums ${
                elapsedHours <= 24
                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                  : 'border-[#E4E7EC] bg-[#F9FAFB] text-[#475467]'
              }`}
            >
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {elapsedHours <= 24
                  ? `${elapsedHours}h elapsed — Inside 24h Golden Hour`
                  : `${elapsedHours}h elapsed since incident`}
              </span>
            </div>
          )}
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-[#E4E7EC]">
          <div
            className="h-full bg-[#1E3A5F] transition-all duration-200"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Case Details */}
        <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="rec-date" className="block text-xs font-medium text-[#344054]">
              Incident Date &amp; Time
            </label>
            <input
              id="rec-date"
              type="datetime-local"
              value={state.incidentDate}
              onChange={(e) => onChange({ ...state, incidentDate: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-xs text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="rec-amount" className="block text-xs font-medium text-[#344054]">
              Amount Debited (INR)
            </label>
            <input
              id="rec-amount"
              type="text"
              inputMode="decimal"
              value={state.amountInr}
              onChange={(e) => onChange({ ...state, amountInr: e.target.value })}
              placeholder="e.g. 12500"
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#101828] tabular-nums focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="rec-utr" className="block text-xs font-medium text-[#344054]">
              12-Digit UTR / Ref No.
            </label>
            <input
              id="rec-utr"
              type="text"
              value={state.utrNumber}
              onChange={(e) => onChange({ ...state, utrNumber: e.target.value })}
              placeholder="e.g. 432198765432"
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#101828] tabular-nums focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="rec-ack" className="block text-xs font-medium text-[#344054]">
              cybercrime.gov.in Ack. ID
            </label>
            <input
              id="rec-ack"
              type="text"
              value={state.portalAckId}
              onChange={(e) => onChange({ ...state, portalAckId: e.target.value })}
              placeholder="Acknowledgement number"
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Step-by-Step Checklist */}
      <section className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden">
        <ul className="divide-y divide-[#E4E7EC]">
          {DEFAULT_RECOVERY_STEPS.map((step) => {
            const done = state.completedIds.includes(step.id);
            return (
              <li key={step.id} className={done ? 'bg-[#F0FDF4]/60' : 'bg-white'}>
                <label className="flex cursor-pointer items-start gap-3.5 px-5 py-4 transition-colors hover:bg-[#F9FAFB]">
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => toggleStep(step.id)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#D0D5DD] text-[#1E3A5F] focus:ring-[#1E3A5F]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px]">
                      <span className="font-semibold text-[#1E3A5F]">{step.phase}</span>
                      {done && (
                        <>
                          <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Done
                          </span>
                        </>
                      )}
                    </div>
                    <p
                      className={`mt-1 text-sm font-semibold ${
                        done ? 'text-[#475467] line-through' : 'text-[#101828]'
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#475467]">
                      {step.detail}
                    </p>
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Personal Follow-up Notes */}
      <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6">
        <label htmlFor="rec-notes" className="block text-sm font-semibold text-[#101828]">
          Case Log &amp; Bank Ticket Notes
        </label>
        <textarea
          id="rec-notes"
          rows={3}
          value={state.notes}
          onChange={(e) => onChange({ ...state, notes: e.target.value })}
          placeholder="Record officer names, bank ticket numbers, timestamps, or callback promises…"
          className="mt-2 w-full resize-y rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] p-3 text-sm text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
        />
      </section>
    </div>
  );
}
