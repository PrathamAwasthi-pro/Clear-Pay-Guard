import { useMemo, useState } from 'react';
import { ExternalLink, PhoneCall, Search, ShieldAlert } from 'lucide-react';
import { BANK_HELPLINES, OFFICIAL_PORTALS } from '../data/threatData';

export function EmergencyCardView() {
  const [query, setQuery] = useState('');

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

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
          Emergency Freeze &amp; Call Card
        </h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
          Verified official bank fraud helplines and national cybercrime portals in one place — never search Google for customer-care numbers during an emergency.
        </p>
      </div>

      {/* Top Priority National Action */}
      <section className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 sm:p-6">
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
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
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
      <section className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden">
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
