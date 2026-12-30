import { useMemo, useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { WatchlistEntry, WatchlistStatus } from '../types/fraud';
import { parseImportedWatchlist } from '../utils/disputeAndContacts';
import { formatShortDate } from './RiskUI';

interface WatchlistViewProps {
  entries: WatchlistEntry[];
  onAdd: (payload: {
    value: string;
    entityType: 'upi' | 'phone' | 'domain';
    status: WatchlistStatus;
    label: string;
    notes: string;
  }) => { error?: string };
  onImportEntries: (imported: WatchlistEntry[]) => number;
  onToggleStatus: (id: string) => void;
  onDelete: (id: string) => void;
  onCheckNow: (entry: WatchlistEntry) => void;
  onNotify: (msg: string) => void;
}

export function WatchlistView({
  entries,
  onAdd,
  onImportEntries,
  onToggleStatus,
  onDelete,
  onCheckNow,
  onNotify,
}: WatchlistViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | WatchlistStatus>('all');
  const [search, setSearch] = useState('');

  const [value, setValue] = useState('');
  const [entityType, setEntityType] = useState<'upi' | 'phone' | 'domain'>('upi');
  const [status, setStatus] = useState<WatchlistStatus>('blocked');
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.value.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q)
      );
    });
  }, [entries, statusFilter, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    const trimmedLabel = label.trim();
    if (!trimmed) {
      setFormError('Enter a UPI ID, phone number, or domain to save.');
      return;
    }
    if (!trimmedLabel) {
      setFormError('Add a short label so you remember why this entry is listed.');
      return;
    }
    const res = onAdd({
      value: trimmed,
      entityType,
      status,
      label: trimmedLabel,
      notes: notes.trim(),
    });
    if (res.error) {
      setFormError(res.error);
      return;
    }
    setFormError('');
    setValue('');
    setLabel('');
    setNotes('');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clearpay-watchlist-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${entries.length} watchlist entries as JSON.`);
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseImportedWatchlist(text);
      if (parsed.error) {
        setImportError(parsed.error);
        return;
      }
      setImportError('');
      const added = onImportEntries(parsed.entries);
      onNotify(
        added > 0
          ? `Imported ${added} new watchlist entr${added === 1 ? 'y' : 'ies'}.`
          : 'All entries in this backup are already on your watchlist.'
      );
    } catch {
      setImportError('Could not read the selected file.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
            Personal Watchlist
          </h1>
          <p className="mt-1 text-sm text-[#475467]">
            Entries saved here actively adjust every Pre-Check. Export or import JSON backups to share lists across devices locally.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>
      {importError && (
        <p role="alert" className="text-xs font-medium text-[#B91C1C]">
          {importError}
        </p>
      )}

      {/* Add Entry Form */}
      <section
        aria-label="Add watchlist entry"
        className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6"
      >
        <h2 className="font-display text-base font-semibold text-[#101828]">
          Add Identifier
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="wl-value" className="block text-xs font-medium text-[#344054]">
              UPI ID, Phone Number, or Domain
            </label>
            <input
              id="wl-value"
              type="text"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder={
                entityType === 'upi'
                  ? 'name@okaxis'
                  : entityType === 'phone'
                    ? '+91 98765 43210'
                    : 'example-verify.xyz'
              }
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-sm text-[#101828] placeholder:font-sans placeholder:text-[#667085] focus:bg-white focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="wl-type" className="block text-xs font-medium text-[#344054]">
              Type
            </label>
            <select
              id="wl-type"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value as 'upi' | 'phone' | 'domain')}
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#1E3A5F] focus:outline-none"
            >
              <option value="upi">UPI ID</option>
              <option value="phone">Phone</option>
              <option value="domain">Domain</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="wl-status" className="block text-xs font-medium text-[#344054]">
              Action
            </label>
            <select
              id="wl-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as WatchlistStatus)}
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#1E3A5F] focus:outline-none"
            >
              <option value="blocked">Block</option>
              <option value="trusted">Trust</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="wl-label" className="block text-xs font-medium text-[#344054]">
              Short Label
            </label>
            <input
              id="wl-label"
              type="text"
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="e.g. Fake refund caller"
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:bg-white focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>

          <div className="md:col-span-9">
            <label htmlFor="wl-notes" className="block text-xs font-medium text-[#344054]">
              Notes (optional)
            </label>
            <input
              id="wl-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Where you encountered this identifier"
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:bg-white focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>

          <div className="flex items-end md:col-span-3">
            <button
              type="submit"
              className="inline-flex h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#162B47] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Save Entry</span>
            </button>
          </div>

          {formError && (
            <p role="alert" className="text-xs font-medium text-[#B91C1C] md:col-span-12">
              {formError}
            </p>
          )}
        </form>
      </section>

      {/* Watchlist Table */}
      <section className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#E4E7EC] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]"
              aria-hidden="true"
            />
            <label htmlFor="wl-search" className="sr-only">
              Search watchlist
            </label>
            <input
              id="wl-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved entries…"
              className="w-full rounded-lg border border-[#D0D5DD] bg-white py-2 pl-9 pr-3 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-lg bg-[#F2F4F7] p-1"
            role="group"
            aria-label="Filter watchlist status"
          >
            {(['all', 'blocked', 'trusted'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                aria-pressed={statusFilter === st}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                {st === 'all' ? 'All' : st === 'blocked' ? 'Blocked' : 'Trusted'}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#101828]">No watchlist entries match</p>
            <p className="mt-1 text-sm text-[#667085]">
              Add a blocked or trusted identifier above, or clear the current filter.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E4E7EC]">
            {filtered.map((entry) => {
              const isBlocked = entry.status === 'blocked';
              return (
                <li
                  key={entry.id}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#F9FAFB] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isBlocked ? 'text-[#B91C1C]' : 'text-[#15803D]'
                        }`}
                      >
                        {isBlocked ? (
                          <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{isBlocked ? 'Blocked' : 'Trusted'}</span>
                      </span>
                      <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                      <span className="text-[#475467]">{entry.entityType.toUpperCase()}</span>
                      <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                      <span className="font-mono text-[#667085] tabular-nums">
                        {formatShortDate(entry.addedAt)}
                      </span>
                      {entry.isSample && (
                        <>
                          <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                          <span className="text-[#667085]">Sample</span>
                        </>
                      )}
                    </div>
                    <p className="mt-1 break-all font-mono text-sm font-medium text-[#101828]">
                      {entry.value}
                    </p>
                    <p className="mt-0.5 text-sm text-[#475467]">
                      {entry.label}
                      {entry.notes ? ` — ${entry.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => onCheckNow(entry)}
                      className="font-medium text-[#1E3A5F] underline decoration-[#1E3A5F]/30 underline-offset-4 hover:text-[#101828] whitespace-nowrap"
                    >
                      Test Check
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleStatus(entry.id)}
                      className="rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1.5 font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
                    >
                      {isBlocked ? 'Move to Trusted' : 'Move to Blocked'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(entry.id)}
                      aria-label={`Delete ${entry.value} from watchlist`}
                      className="rounded p-1.5 text-[#667085] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
