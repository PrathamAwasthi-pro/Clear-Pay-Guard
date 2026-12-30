import { useMemo, useState } from 'react';
import { ArrowUpRight, Download, Search, Trash2 } from 'lucide-react';
import type { AnalysisResult, DetectedType, RiskLevel } from '../types/fraud';
import { historyToCsv } from '../utils/storage';
import { formatShortDate, RISK_META, TYPE_META } from './RiskUI';

interface CheckLogViewProps {
  entries: AnalysisResult[];
  onReopen: (entry: AnalysisResult) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onGoToChecker: () => void;
  onNotify: (msg: string) => void;
}

export function CheckLogView({
  entries,
  onReopen,
  onDelete,
  onClearAll,
  onGoToChecker,
  onNotify,
}: CheckLogViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | DetectedType>('all');
  const [riskFilter, setRiskFilter] = useState<'all' | RiskLevel>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      if (typeFilter !== 'all' && item.detectedType !== typeFilter) return false;
      if (riskFilter !== 'all' && item.riskLevel !== riskFilter) return false;
      if (!q) return true;
      return (
        item.primaryIdentifier.toLowerCase().includes(q) ||
        item.verdictTitle.toLowerCase().includes(q) ||
        item.rawInput.toLowerCase().includes(q)
      );
    });
  }, [entries, search, typeFilter, riskFilter]);

  const counts = useMemo(() => {
    const highOrCritical = entries.filter(
      (e) => e.riskLevel === 'high' || e.riskLevel === 'critical'
    ).length;
    const upi = entries.filter((e) => e.detectedType === 'upi').length;
    const calls = entries.filter((e) => e.detectedType === 'call').length;
    return { total: entries.length, highOrCritical, upi, calls };
  }, [entries]);

  const handleExportCsv = () => {
    const csv = historyToCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clearpay-guard-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filtered.length} check log entries as CSV.`);
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
            Check Log
          </h1>
          <p className="mt-1 text-sm text-[#475467]">
            Saved locally on this device. Re-open any past check or export a summary for reporting.
          </p>
        </div>

        {entries.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download CSV</span>
            </button>

            {confirmClear ? (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="rounded-lg bg-[#B91C1C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#991B1B] whitespace-nowrap"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg px-2.5 py-2 text-xs font-medium text-[#475467] hover:bg-[#F2F4F7] whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#475467] transition-colors hover:bg-[#F2F4F7] hover:text-[#101828] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-2 divide-x divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white sm:grid-cols-4 sm:divide-y-0">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#667085]">Total Checks</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#101828] tabular-nums">
            {counts.total}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#667085]">High / Critical</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#B91C1C] tabular-nums">
            {counts.highOrCritical}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#667085]">UPI Checks</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#101828] tabular-nums">
            {counts.upi}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#667085]">Call Checks</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#101828] tabular-nums">
            {counts.calls}
          </p>
        </div>
      </div>

      {/* Filters + Table */}
      <section className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#E4E7EC] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]"
              aria-hidden="true"
            />
            <label htmlFor="log-search" className="sr-only">
              Search check log
            </label>
            <input
              id="log-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search UPI ID, number, or verdict…"
              className="w-full rounded-lg border border-[#D0D5DD] bg-white py-2 pl-9 pr-3 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-lg bg-[#F2F4F7] p-1"
              role="group"
              aria-label="Filter by check type"
            >
              {(['all', 'upi', 'call', 'message', 'url'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  aria-pressed={typeFilter === t}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    typeFilter === t
                      ? 'bg-white text-[#101828] shadow-xs'
                      : 'text-[#475467] hover:text-[#101828]'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'upi' ? 'UPI' : t === 'call' ? 'Call' : t === 'url' ? 'URL' : 'Message'}
                </button>
              ))}
            </div>

            <label htmlFor="risk-filter" className="sr-only">
              Filter by risk level
            </label>
            <select
              id="risk-filter"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as 'all' | RiskLevel)}
              className="rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] focus:border-[#1E3A5F] focus:outline-none"
            >
              <option value="all">All Risk Levels</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="caution">Caution</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#101828]">No checks saved yet</p>
            <p className="mt-1 text-sm text-[#667085]">
              Run a pre-transaction check on a UPI link, caller number, or message to build your log.
            </p>
            <button
              type="button"
              onClick={onGoToChecker}
              className="mt-4 inline-flex items-center rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162B47]"
            >
              Run First Check
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#101828]">No matching log entries</p>
            <p className="mt-1 text-sm text-[#667085]">
              Try clearing your search term or switching filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTypeFilter('all');
                setRiskFilter('all');
              }}
              className="mt-3 text-sm font-medium text-[#1E3A5F] underline underline-offset-4 hover:text-[#101828]"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-xs font-medium text-[#667085]">
                <tr>
                  <th scope="col" className="px-5 py-3">Identifier</th>
                  <th scope="col" className="px-4 py-3">Type</th>
                  <th scope="col" className="px-4 py-3">Verdict</th>
                  <th scope="col" className="px-4 py-3 text-right">Score</th>
                  <th scope="col" className="px-4 py-3">Checked</th>
                  <th scope="col" className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {filtered.map((entry) => {
                  const rMeta = RISK_META[entry.riskLevel];
                  const tMeta = TYPE_META[entry.detectedType];
                  return (
                    <tr
                      key={entry.id}
                      className="transition-colors hover:bg-[#F9FAFB]"
                    >
                      <td className="max-w-[260px] px-5 py-3.5">
                        <p className="truncate font-mono text-[13px] font-medium text-[#101828]">
                          {entry.primaryIdentifier}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#667085]">
                          {entry.verdictTitle}
                          {entry.isSample ? ' · Sample' : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#475467] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <tMeta.Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{tMeta.label}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${rMeta.textClass}`}>
                          <rMeta.Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{rMeta.shortLabel}</span>
                        </span>
                      </td>
                      <td className={`px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${rMeta.textClass}`}>
                        {entry.score}/100
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#667085] tabular-nums whitespace-nowrap">
                        {formatShortDate(entry.timestamp)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onReopen(entry)}
                            aria-label={`Open check for ${entry.primaryIdentifier}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:text-[#101828]"
                          >
                            <span>Open</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(entry.id)}
                            aria-label={`Delete check for ${entry.primaryIdentifier}`}
                            className="rounded p-1 text-[#667085] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
