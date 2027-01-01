import {
  BookOpen,
  ClipboardCheck,
  Globe,
  GraduationCap,
  History,
  ListChecks,
  Megaphone,
  PhoneCall,
  QrCode,
  Radar,
  ShieldCheck,
  Siren,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { NavView } from '../types/fraud';
import {
  LANGUAGE_OPTIONS,
  type AppLanguage,
  type TranslationPack,
} from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  historyCount: number;
  watchlistCount: number;
  communityCount?: number;
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  t: TranslationPack;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavView;
  Icon: typeof ShieldCheck;
}> = [
  { id: 'checker', Icon: ShieldCheck },
  { id: 'alert_feed', Icon: Megaphone },
  { id: 'upi_scanner', Icon: QrCode },
  { id: 'caller_sms', Icon: PhoneCall },
  { id: 'radar', Icon: Radar },
  { id: 'tools', Icon: Wrench },
  { id: 'emergency', Icon: Siren },
  { id: 'recovery', Icon: ClipboardCheck },
  { id: 'drill', Icon: GraduationCap },
  { id: 'log', Icon: History },
  { id: 'watchlist', Icon: ListChecks },
  { id: 'family', Icon: Users },
  { id: 'guide', Icon: BookOpen },
];

export function Sidebar({
  activeView,
  onSelectView,
  historyCount,
  watchlistCount,
  communityCount = 0,
  language,
  onLanguageChange,
  t,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (view: NavView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-[#E4E7EC]">
      <div className="flex h-16 items-center justify-between px-6 border-b border-[#E4E7EC]">
        <button
          type="button"
          onClick={() => handleSelect('checker')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded-md"
        >
          <ShieldCheck className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
          <span className="font-display text-[17px] font-bold tracking-tight text-[#101828]">
            ClearPay Guard
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-md p-2 text-[#475467] hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Primary navigation">
        <ul className="space-y-1">
          {NAV_ITEMS.map(({ id, Icon }) => {
            const active = activeView === id;
            const count =
              id === 'log'
                ? historyCount
                : id === 'watchlist'
                  ? watchlistCount
                  : id === 'alert_feed' && communityCount > 0
                    ? communityCount
                    : undefined;
            const label = t.nav[id];
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => handleSelect(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                    active
                      ? 'bg-[#1E3A5F] text-white'
                      : 'text-[#475467] hover:bg-[#F2F4F7] hover:text-[#101828]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  {count !== undefined && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-white/80' : 'text-[#667085]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-[#E4E7EC] px-4 py-4 space-y-3 text-xs text-[#475467]">
        <div>
          <label
            htmlFor="sidebar-lang-select"
            className="flex items-center gap-1.5 text-[11px] font-medium text-[#667085]"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Language</span>
          </label>
          <select
            id="sidebar-lang-select"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as AppLanguage)}
            className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#101828] focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel}
              </option>
            ))}
          </select>
        </div>

        <PWAInstallButton label={t.actions.installApp} />

        <div className="border-t border-[#F2F4F7] pt-3">
          <p className="font-semibold text-[#101828]">{t.banner.helplineTitle}</p>
          <p className="mt-1 font-mono text-sm font-semibold text-[#1E3A5F] tabular-nums">
            Dial 1930
          </p>
          <p className="mt-1 leading-relaxed text-[#667085]">
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#D0D5DD] underline-offset-2 hover:text-[#101828]"
            >
              cybercrime.gov.in
            </a>
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-[#667085]">
            {t.banner.privacyNote}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-[248px] lg:shrink-0">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button
            type="button"
            className="fixed inset-0 bg-[#101828]/40"
            onClick={onCloseMobile}
            aria-label="Close navigation backdrop"
          />
          <div className="relative h-full w-[264px] max-w-[82vw]">{navContent}</div>
        </div>
      )}
    </>
  );
}
