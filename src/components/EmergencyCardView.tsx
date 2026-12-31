import { useMemo, useState } from 'react';
import {
  ExternalLink,
  Eye,
  EyeOff,
  PhoneCall,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { BANK_HELPLINES, OFFICIAL_PORTALS } from '../data/threatData';
import type { TrustedContact } from '../types/fraud';

interface EmergencyCardViewProps {
  trustedContacts?: TrustedContact[];
}

export function EmergencyCardView({ trustedContacts = [] }: EmergencyCardViewProps) {
  const [query, setQuery] = useState('');
  const [showFridgePreview, setShowFridgePreview] = useState(false);

  const filteredBanks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return BANK_HELPLINES;
    return BANK_HELPLINES.filter(
      (b) =>
        b.bankName.toLowerCase().includes(q) ||
        b.officialDomain.toLowerCase().includes(q) ||
        b.fraudPhone.toLowerCase().includes(q)
    );
  }, [query]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
            Emergency Freeze &amp; Call Card
          </h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
            Verified official bank fraud helplines and national cybercrime portals in one place — never search Google for customer-care numbers during an emergency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowFridgePreview((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-semibold text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
          >
            {showFridgePreview ? (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{showFridgePreview ? 'Hide Fridge Card' : 'Preview Fridge Card'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162B47] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print Fridge Card (PDF)</span>
          </button>
        </div>
      </div>

      {/* Printable Senior-Friendly Fridge Card */}
      <section
        aria-label="Printable senior-friendly emergency fridge card"
        className={`fridge-card-sheet rounded-xl border-2 border-[#101828] bg-white p-6 sm:p-8 space-y-5 ${
          showFridgePreview ? 'block' : 'hidden print:block'
        }`}
      >
        <div className="flex flex-col gap-3 border-b-2 border-[#101828] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 shrink-0 text-[#1E3A5F]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-2xl font-bold text-[#101828]">
                Family Scam Safety Fridge Card
              </h2>
              <p className="text-sm text-[#344054]">
                Keep near your phone or fridge. Do not panic — hang up and call a trusted number below.
              </p>
            </div>
          </div>
          <div className="rounded-lg border-2 border-[#991B1B] bg-[#FEF2F2] px-4 py-2 text-center shrink-0">
            <p className="text-xs font-bold uppercase tracking-wide text-[#991B1B]">
              Cyber Fraud Helpline
            </p>
            <p className="font-mono text-3xl font-bold text-[#101828] tabular-nums">
              1930
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="space-y-2.5">
            <h3 className="font-display text-base font-bold uppercase tracking-wide text-[#101828]">
              4 Golden Safety Rules
            </h3>
            <ol className="list-decimal space-y-2 pl-5 text-base font-medium leading-snug text-[#101828]">
              <li>Never enter a UPI PIN or scan a QR code to receive money or refunds.</li>
              <li>Never share OTP, CVV, Aadhaar, or ATM PIN over any phone call.</li>
              <li>Police, CBI, or Customs never do video-call “digital arrests.” Hang up.</li>
              <li>Never install AnyDesk or QuickSupport for a bill, refund, or bank call.</li>
            </ol>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-display text-base font-bold uppercase tracking-wide text-[#101828]">
              Call Family First
            </h3>
            {trustedContacts.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#D0D5DD] p-3 text-sm text-[#475467]">
                Add trusted family contacts inside Family Hub so their names and numbers print right here.
              </p>
            ) : (
              <ul className="space-y-2">
                {trustedContacts.slice(0, 5).map((ct) => (
                  <li
                    key={ct.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#E4E7EC] px-3.5 py-2"
                  >
                    <div>
                      <p className="text-base font-bold text-[#101828]">{ct.name}</p>
                      <p className="text-xs text-[#475467]">{ct.relation}</p>
                    </div>
                    <span className="font-mono text-base font-bold text-[#101828] tabular-nums">
                      {ct.phone}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="border-t-2 border-[#E4E7EC] pt-4">
          <h3 className="font-display text-sm font-bold uppercase tracking-wide text-[#101828]">
            Official Bank Fraud Numbers (Verify on card back)
          </h3>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            {BANK_HELPLINES.slice(0, 6).map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 rounded-md border border-[#E4E7EC] px-3 py-2"
              >
                <span className="font-semibold text-[#101828] truncate">
                  {b.bankName.replace(/\s*\(.*?\)/, '')}
                </span>
                <span className="font-mono text-xs font-bold text-[#101828] tabular-nums whitespace-nowrap">
                  {b.fraudPhone}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-[#475467]">
            Official reporting portal: <span className="font-mono font-semibold">cybercrime.gov.in</span> ·
            Suspect calls/SMS: <span className="font-mono font-semibold">sancharsaathi.gov.in</span>
          </p>
        </div>
      </section>

      {/* Top Priority National Action */}
      <section className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 sm:p-6 print:hidden">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#991B1B]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#101828]">
                Lost Money or Shared an OTP? Call 1930 Immediately
              </h2>
              <p className="mt-1 text-sm text-[#344054]">
                Reporting within the first few hours lets banking nodal officers place a freeze before funds are withdrawn.
              </p>
            </div>
          </div>
          <a
            href="tel:1930"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#991B1B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#7F1D1D] whitespace-nowrap shrink-0"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span>Dial 1930 Now</span>
          </a>
        </div>
      </section>

      {/* Official Portals */}
      <section
        aria-label="Official fraud reporting portals"
        className="grid grid-cols-1 gap-4 md:grid-cols-2 print:hidden"
      >
        {OFFICIAL_PORTALS.map((portal) => (
          <div
            key={portal.id}
            className="flex flex-col justify-between rounded-xl border border-[#E4E7EC] bg-white p-5"
          >
            <div>
              <p className="font-mono text-xs font-semibold text-[#1E3A5F]">
                {portal.contact}
              </p>
              <h3 className="mt-1 font-display text-base font-semibold text-[#101828]">
                {portal.name}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475467]">
                {portal.description}
              </p>
            </div>
            <div className="mt-4">
              <a
                href={portal.url}
                target={portal.url.startsWith('http') ? '_blank' : undefined}
                rel={portal.url.startsWith('http') ? 'noreferrer' : undefined}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 hover:text-[#101828]"
              >
                <span>{portal.url.startsWith('tel:') ? 'Call Helpline' : 'Open Official Portal'}</span>
                {portal.url.startsWith('http') && (
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </a>
            </div>
          </div>
        ))}
      </section>

      {/* Bank Fraud Desk Directory */}
      <section className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden print:hidden">
        <div className="flex flex-col gap-3 border-b border-[#E4E7EC] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#101828]">
              Verified Bank Fraud Desks
            </h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Always double-check numbers on the back of your physical debit/credit card before calling.
            </p>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]"
              aria-hidden="true"
            />
            <label htmlFor="bank-search" className="sr-only">
              Search bank helplines
            </label>
            <input
              id="bank-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search bank name…"
              className="w-full rounded-lg border border-[#D0D5DD] bg-white py-2 pl-9 pr-3 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>
        </div>

        <ul className="divide-y divide-[#E4E7EC]">
          {filteredBanks.map((bank) => (
            <li
              key={bank.id}
              className="flex flex-col gap-3 px-5 py-4 hover:bg-[#F9FAFB] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#101828]">
                  {bank.bankName}{' '}
                  <span className="font-mono text-xs font-normal text-[#667085]">
                    · {bank.officialDomain}
                  </span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                  {bank.cardBlockTip}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <a
                  href={`tel:${bank.fraudPhone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#1E3A5F] hover:bg-[#EFF4F8] whitespace-nowrap tabular-nums"
                >
                  <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bank.fraudPhone}</span>
                </a>
                {bank.altPhone && (
                  <a
                    href={`tel:${bank.altPhone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-2.5 py-1.5 font-mono text-xs text-[#475467] hover:bg-[#F2F4F7] whitespace-nowrap tabular-nums"
                  >
                    {bank.altPhone}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
