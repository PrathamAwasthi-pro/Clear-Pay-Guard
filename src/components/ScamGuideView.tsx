import { ArrowRight } from 'lucide-react';
import { SCAM_PLAYBOOKS } from '../data/samples';
import type { ScamPlaybook } from '../types/fraud';
import type { AppLanguage } from '../i18n/translations';
import { GUIDE_UI, PLAYBOOK_TRANSLATIONS } from '../i18n/guideTranslations';

interface ScamGuideViewProps {
  language?: AppLanguage;
  onTestPlaybook: (playbook: ScamPlaybook) => void;
}

export function ScamGuideView({ language = 'en', onTestPlaybook }: ScamGuideViewProps) {
  const ui = GUIDE_UI[language];
  const locMap = language === 'en' ? null : PLAYBOOK_TRANSLATIONS[language];

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
          {ui.heading}
        </h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
          {ui.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {SCAM_PLAYBOOKS.map((book, idx) => {
          const localized = locMap?.[book.id];
          const title = localized?.title || book.title;
          const channel = localized?.channel || book.channel;
          const summary = localized?.summary || book.summary;
          const redFlags = localized?.redFlags || book.redFlags;
          const sampleQuote = localized?.sampleQuote || book.sampleQuote;
          const neverDo = localized?.neverDo || book.neverDo;
          const safeAction = localized?.safeAction || book.safeAction;

          return (
            <article
              key={book.id}
              className="flex flex-col rounded-xl border border-[#E4E7EC] bg-white p-6"
            >
              <div className="flex items-center gap-2 text-xs text-[#667085]">
                <span className="font-mono font-medium text-[#1E3A5F] tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{channel}</span>
              </div>

              <h2 className="mt-2 font-display text-lg font-semibold text-[#101828]">
                {title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                {summary}
              </p>

              <blockquote className="mt-4 rounded-lg bg-[#F7F8FA] px-4 py-3 text-[13px] italic leading-relaxed text-[#344054]">
                {sampleQuote}
              </blockquote>

              <div className="mt-4">
                <h3 className="text-xs font-semibold text-[#101828]">{ui.redFlags}</h3>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[#475467]">
                  {redFlags.map((flag) => (
                    <li key={flag} className="flex gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#667085]" aria-hidden="true" />
                      <span>{flag}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#E4E7EC] pt-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-[#B91C1C]">{ui.neverDo}</p>
                  <p className="mt-1 leading-relaxed text-[#475467]">{neverDo}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#15803D]">{ui.safeAction}</p>
                  <p className="mt-1 leading-relaxed text-[#475467]">{safeAction}</p>
                </div>
              </div>

              <div className="mt-auto pt-5">
                <button
                  type="button"
                  onClick={() => onTestPlaybook(book)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 transition-colors hover:text-[#101828] hover:decoration-[#101828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded-sm"
                >
                  <span>{ui.testExample}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
