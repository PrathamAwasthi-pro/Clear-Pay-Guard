import { ArrowRight } from 'lucide-react';
import { SCAM_PLAYBOOKS } from '../data/samples';
import type { ScamPlaybook } from '../types/fraud';

interface ScamGuideViewProps {
  onTestPlaybook: (playbook: ScamPlaybook) => void;
}

export function ScamGuideView({ onTestPlaybook }: ScamGuideViewProps) {
  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
          Scam Playbook &amp; Field Guide
        </h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
          Recognize the six most common pre-transaction fraud scripts targeting UPI users, bank customers, and families. Load any example directly into the checker to inspect its warning breakdown.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {SCAM_PLAYBOOKS.map((book, idx) => (
          <article
            key={book.id}
            className="flex flex-col rounded-xl border border-[#E4E7EC] bg-white p-6"
          >
            <div className="flex items-center gap-2 text-xs text-[#667085]">
              <span className="font-mono font-medium text-[#1E3A5F] tabular-nums">
                0{idx + 1}.
              </span>
              <span>{book.channel}</span>
            </div>

            <h2 className="mt-2 font-display text-lg font-semibold text-[#101828]">
              {book.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              {book.summary}
            </p>

            <blockquote className="mt-4 rounded-lg bg-[#F7F8FA] px-4 py-3 text-[13px] italic leading-relaxed text-[#344054]">
              {book.sampleQuote}
            </blockquote>

            <div className="mt-4">
              <h3 className="text-xs font-semibold text-[#101828]">Red Flags</h3>
              <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[#475467]">
                {book.redFlags.map((flag) => (
                  <li key={flag} className="flex gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#667085]" aria-hidden="true" />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#E4E7EC] pt-4 text-xs sm:grid-cols-2">
              <div>
                <p className="font-semibold text-[#B91C1C]">Never Do</p>
                <p className="mt-1 leading-relaxed text-[#475467]">{book.neverDo}</p>
              </div>
              <div>
                <p className="font-semibold text-[#15803D]">Safe Action</p>
                <p className="mt-1 leading-relaxed text-[#475467]">{book.safeAction}</p>
              </div>
            </div>

            <div className="mt-auto pt-5">
              <button
                type="button"
                onClick={() => onTestPlaybook(book)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 transition-colors hover:text-[#101828] hover:decoration-[#101828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded-sm"
              >
                <span>Test Example in Checker</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
