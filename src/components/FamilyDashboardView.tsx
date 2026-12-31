import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Download,
  LogOut,
  Plus,
  Share2,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type { AnalysisResult, TrustedContact, WatchlistEntry } from '../types/fraud';
import type {
  CloudHouseholdAlert,
  CloudHouseholdLink,
  CloudHouseholdMember,
  CloudHouseholdMeta,
} from '../services/cloudSync';
import {
  buildHouseholdSnapshot,
  parseHouseholdSnapshot,
} from '../utils/familySync';
import { RISK_META } from './RiskUI';

interface FamilyDashboardViewProps {
  householdName: string;
  onHouseholdNameChange: (name: string) => void;
  contacts: TrustedContact[];
  onAddContact: (contact: Omit<TrustedContact, 'id'>) => void;
  onDeleteContact: (id: string) => void;
  watchlist: WatchlistEntry[];
  history: AnalysisResult[];
  reviewedIds: string[];
  onToggleReviewed: (id: string) => void;
  onBlockIdentifier: (val: string, type: 'upi' | 'phone' | 'domain', label: string) => void;
  onImportHousehold: (payload: {
    householdName: string;
    contacts: TrustedContact[];
    watchlist: WatchlistEntry[];
  }) => { contactsAdded: number; watchlistAdded: number };
  onNotify: (msg: string) => void;
  cloudUserEmail?: string | null;
  cloudAuthBusy?: boolean;
  onCloudSignIn?: () => void;
  onCloudSignOut?: () => void;
  cloudHouseholdLinks?: CloudHouseholdLink[];
  activeHouseholdMeta?: CloudHouseholdMeta | null;
  cloudMembers?: CloudHouseholdMember[];
  cloudAlerts?: CloudHouseholdAlert[];
  cloudHouseholdBusy?: boolean;
  cloudHouseholdError?: string;
  onCreateCloudHousehold?: (name: string) => void;
  onJoinCloudHousehold?: (code: string) => void;
  onSwitchCloudHousehold?: (id: string) => void;
  onToggleCloudAlertReviewed?: (alertId: string, nextReviewed: boolean) => void;
  onCommitHouseholdName?: (name: string) => void;
}

export function FamilyDashboardView({
  householdName,
  onHouseholdNameChange,
  contacts,
  onAddContact,
  onDeleteContact,
  watchlist,
  history,
  reviewedIds,
  onToggleReviewed,
  onBlockIdentifier,
  onImportHousehold,
  onNotify,
  cloudUserEmail = null,
  cloudAuthBusy = false,
  onCloudSignIn,
  onCloudSignOut,
  cloudHouseholdLinks = [],
  activeHouseholdMeta = null,
  cloudMembers = [],
  cloudAlerts = [],
  cloudHouseholdBusy = false,
  cloudHouseholdError = '',
  onCreateCloudHousehold,
  onJoinCloudHousehold,
  onSwitchCloudHousehold,
  onToggleCloudAlertReviewed,
  onCommitHouseholdName,
}: FamilyDashboardViewProps) {
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Parent');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [importError, setImportError] = useState('');
  const [newHouseholdInput, setNewHouseholdInput] = useState(householdName || 'My Household');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const isCloudActive = Boolean(cloudUserEmail && activeHouseholdMeta);

  const displayAlerts = useMemo(() => {
    if (isCloudActive && cloudAlerts.length > 0) {
      return cloudAlerts.map((a) => ({
        id: a.id,
        timestamp: a.createdAtIso,
        primaryIdentifier: a.primaryIdentifier,
        detectedType: a.detectedType,
        riskLevel: a.riskLevel,
        score: a.score,
        verdictTitle: a.verdictTitle,
        reviewed: a.reviewed,
        fromCloud: true,
      }));
    }
    return history
      .filter((item) => item.riskLevel === 'high' || item.riskLevel === 'critical')
      .map((item) => ({
        id: item.id,
        timestamp: item.timestamp,
        primaryIdentifier: item.primaryIdentifier,
        detectedType: item.detectedType,
        riskLevel: item.riskLevel,
        score: item.score,
        verdictTitle: item.verdictTitle,
        reviewed: reviewedIds.includes(item.id),
        fromCloud: false,
      }));
  }, [isCloudActive, cloudAlerts, history, reviewedIds]);

  const blockedCount = useMemo(
    () => watchlist.filter((w) => w.status === 'blocked').length,
    [watchlist]
  );

  const reviewedCount = useMemo(
    () => displayAlerts.filter((c) => c.reviewed).length,
    [displayAlerts]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Enter a family member or caregiver name.');
      return;
    }
    if (!phone.trim() && !email.trim()) {
      setFormError('Add at least a phone number or email.');
      return;
    }
    setFormError('');
    onAddContact({
      name: name.trim(),
      relation: relation.trim() || 'Family',
      phone: phone.trim(),
      email: email.trim(),
    });
    setName('');
    setPhone('');
    setEmail('');
  };

  const handleExportSnapshot = () => {
    const snapshot = buildHouseholdSnapshot(householdName, contacts, watchlist, history);
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clearpay-family-pack-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('Exported household safety snapshot.');
  };

  const handleImportFile = async (file: File) => {
    setImportError('');
    try {
      const text = await file.text();
      const parsed = parseHouseholdSnapshot(text);
      if (parsed.error || !parsed.snapshot) {
        setImportError(parsed.error || 'Invalid snapshot file.');
        return;
      }
      const stats = onImportHousehold({
        householdName: parsed.snapshot.householdName,
        contacts: parsed.snapshot.contacts,
        watchlist: parsed.snapshot.watchlist,
      });
      onNotify(
        `Merged ${stats.contactsAdded} contact(s) and ${stats.watchlistAdded} watchlist item(s).`
      );
    } catch {
      setImportError('Failed to read the selected file.');
    }
  };

  const handleCopyShareAlert = async (item: {
    riskLevel: string;
    score: number;
    primaryIdentifier: string;
    verdictTitle: string;
  }) => {
    const summary = `ClearPay Guard Family Alert (${item.riskLevel.toUpperCase()}, ${item.score}/100)\nIdentifier: ${item.primaryIdentifier}\nVerdict: ${item.verdictTitle}\nDo not pay, click, or share OTP.`;
    try {
      await navigator.clipboard.writeText(summary);
      onNotify('Copied family alert summary to clipboard.');
    } catch {
      onNotify('Could not copy automatically.');
    }
  };

  const handleCopyInviteCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      onNotify(`Copied household invite code ${code}.`);
    } catch {
      onNotify('Could not copy invite code automatically.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828] sm:text-[28px]">
            Family Safety Dashboard
          </h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#475467]">
            Review high-risk alerts together, manage trusted caregivers, and share blocklists across household devices with one-click snapshot export/import.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import Pack</span>
          </button>
          <button
            type="button"
            onClick={handleExportSnapshot}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162B47] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Family Pack</span>
          </button>
        </div>
      </div>

      {importError && (
        <p role="alert" className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#B91C1C]">
          {importError}
        </p>
      )}

      {/* Live Cloud Sync Banner */}
      <section
        aria-label="Cloud household sync status"
        className="rounded-xl border border-[#E4E7EC] bg-[#F9FAFB] px-5 py-4 space-y-3"
      >
        {!cloudUserEmail ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" aria-hidden="true" />
              <div className="text-xs leading-relaxed text-[#344054]">
                <span className="font-semibold text-[#101828]">Local Household Mode</span> — changes save on this device and export as Family Pack JSON. Sign in with Google to sync caregivers, alerts, and blocklists live across family devices.
              </div>
            </div>
            {onCloudSignIn && (
              <button
                type="button"
                disabled={cloudAuthBusy}
                onClick={onCloudSignIn}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162B47] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{cloudAuthBusy ? 'Signing in...' : 'Sign in to Sync Live'}</span>
              </button>
            )}
          </div>
        ) : !activeHouseholdMeta ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[#344054]">
                <Cloud className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                <span>
                  Signed in as <strong className="text-[#101828]">{cloudUserEmail}</strong> — create a household or join with an 8-character invite code.
                </span>
              </div>
              {onCloudSignOut && (
                <button
                  type="button"
                  onClick={onCloudSignOut}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA]"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onCreateCloudHousehold?.(newHouseholdInput);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  aria-label="New household name"
                  value={newHouseholdInput}
                  onChange={(e) => setNewHouseholdInput(e.target.value)}
                  placeholder="Household name"
                  className="min-w-0 flex-1 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs text-[#101828]"
                />
                <button
                  type="submit"
                  disabled={cloudHouseholdBusy}
                  className="rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162B47] disabled:opacity-60 whitespace-nowrap"
                >
                  Create Household
                </button>
              </form>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onJoinCloudHousehold?.(joinCodeInput);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  aria-label="Household invite code"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="8-char invite code"
                  maxLength={12}
                  className="min-w-0 flex-1 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 font-mono text-xs uppercase text-[#101828]"
                />
                <button
                  type="submit"
                  disabled={cloudHouseholdBusy || !joinCodeInput.trim()}
                  className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E3A5F] hover:bg-[#F7F8FA] disabled:opacity-60 whitespace-nowrap"
                >
                  Join Code
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Cloud className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                <span className="font-semibold text-[#15803D]">Live Sync Active</span>
                <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                <span className="font-semibold text-[#101828]">{activeHouseholdMeta.name}</span>
                <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                <span className="text-[#475467]">
                  {cloudMembers.length || activeHouseholdMeta.memberCount} member(s)
                </span>
              </div>
              <p className="text-xs text-[#667085]">
                Signed in as {cloudUserEmail}. Invite family members with code{' '}
                <button
                  type="button"
                  onClick={() => void handleCopyInviteCode(activeHouseholdMeta.inviteCode)}
                  className="inline-flex items-center gap-1 rounded border border-[#D0D5DD] bg-white px-1.5 py-0.5 font-mono font-semibold text-[#101828] hover:bg-[#F7F8FA]"
                >
                  <span>{activeHouseholdMeta.inviteCode}</span>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                </button>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {cloudHouseholdLinks.length > 1 && onSwitchCloudHousehold && (
                <select
                  aria-label="Switch synced household"
                  value={activeHouseholdMeta.id}
                  onChange={(e) => onSwitchCloudHousehold(e.target.value)}
                  className="rounded-md border border-[#D0D5DD] bg-white px-2 py-1 text-xs text-[#344054]"
                >
                  {cloudHouseholdLinks.map((link) => (
                    <option key={link.householdId} value={link.householdId}>
                      {link.householdName}
                    </option>
                  ))}
                </select>
              )}
              <input
                id="household-name-input"
                type="text"
                aria-label="Household name"
                value={householdName}
                onChange={(e) => onHouseholdNameChange(e.target.value)}
                onBlur={() => {
                  const trimmed = householdName.trim();
                  if (trimmed && trimmed !== activeHouseholdMeta.name) {
                    onCommitHouseholdName?.(trimmed);
                  }
                }}
                placeholder="Household name"
                className="w-36 rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#101828] focus:border-[#1E3A5F] focus:outline-none"
              />
              {onCloudSignOut && (
                <button
                  type="button"
                  onClick={onCloudSignOut}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA]"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        )}
        {cloudHouseholdError && (
          <p role="alert" className="text-xs font-medium text-[#B91C1C]">
            {cloudHouseholdError}
          </p>
        )}
      </section>

      {/* Metrics Strip */}
      <section
        aria-label="Household safety metrics"
        className="grid grid-cols-1 divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Trusted Caregivers</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-[#101828] tabular-nums">
            {contacts.length}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            Included on alerts &amp; printable fridge card
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">High-Risk Alerts Reviewed</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-[#101828] tabular-nums">
            {reviewedCount}/{displayAlerts.length}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            {displayAlerts.length - reviewedCount} pending caregiver review
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Shared Blocklist Entries</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-[#B91C1C] tabular-nums">
            {blockedCount}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            {isCloudActive ? 'Synced live across household devices' : 'Synced inside exported Family Packs'}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Shared High-Risk Alert Log */}
        <section
          aria-label="Shared high-risk alert log"
          className="rounded-xl border border-[#E4E7EC] bg-white lg:col-span-7 overflow-hidden"
        >
          <div className="border-b border-[#E4E7EC] px-5 py-4">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
              <ShieldAlert className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
              <span>High-Risk Alert Log ({displayAlerts.length})</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Flagged checks appear here automatically so caregivers can review and block threats.
            </p>
          </div>

          {displayAlerts.length === 0 ? (
            <p className="p-6 text-sm text-[#667085]">
              No high-risk or critical checks logged yet. Flagged items from Pre-Check, UPI Scanner, or Caller &amp; SMS appear here automatically.
            </p>
          ) : (
            <ul className="divide-y divide-[#E4E7EC]">
              {displayAlerts.slice(0, 12).map((item) => {
                const isReviewed = item.reviewed;
                const meta = RISK_META[item.riskLevel];
                const entityType =
                  item.detectedType === 'call'
                    ? 'phone'
                    : item.detectedType === 'url'
                      ? 'domain'
                      : 'upi';

                return (
                  <li key={item.id} className="space-y-2.5 px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-x-2 text-xs">
                          <span className={`font-semibold ${meta.textClass}`}>
                            {meta.label} · {item.score}/100
                          </span>
                          <span className="text-[#667085]">
                            {new Date(item.timestamp).toLocaleDateString()}
                          </span>
                          {isReviewed && (
                            <span className="font-semibold text-[#15803D]">
                              · Reviewed
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 break-all font-mono text-xs font-semibold text-[#101828]">
                          {item.primaryIdentifier}
                        </p>
                        <p className="mt-0.5 text-xs text-[#475467]">
                          {item.verdictTitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (item.fromCloud && onToggleCloudAlertReviewed) {
                            onToggleCloudAlertReviewed(item.id, !isReviewed);
                          } else {
                            onToggleReviewed(item.id);
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                          isReviewed
                            ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                            : 'border-[#D0D5DD] bg-white text-[#344054] hover:bg-[#F7F8FA]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isReviewed ? 'Reviewed' : 'Mark Reviewed'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onBlockIdentifier(
                            item.primaryIdentifier,
                            entityType,
                            item.verdictTitle
                          )
                        }
                        className="rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] whitespace-nowrap"
                      >
                        Add to Blocklist
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyShareAlert(item)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1 text-xs font-medium text-[#1E3A5F] hover:bg-[#F7F8FA] whitespace-nowrap"
                      >
                        <Share2 className="h-3 w-3" aria-hidden="true" />
                        <span>Copy Alert</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Caregivers / Household Members */}
        <section
          aria-label="Trusted family caregivers"
          className="rounded-xl border border-[#E4E7EC] bg-white lg:col-span-5 p-5 space-y-4"
        >
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#101828]">
              <Users className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
              <span>Household Members</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Synced with Alert Family modal and the printable Emergency Fridge Card.
            </p>
          </div>

          <form onSubmit={handleAdd} className="space-y-3 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-3.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                aria-label="Member name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name (e.g. Asha)"
                className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs text-[#101828]"
              />
              <input
                type="text"
                aria-label="Relation"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                placeholder="Relation (e.g. Mother)"
                className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs text-[#101828]"
              />
              <input
                type="tel"
                aria-label="Phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone (+91...)"
                className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 font-mono text-xs text-[#101828]"
              />
              <input
                type="email"
                aria-label="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (optional)"
                className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs text-[#101828]"
              />
            </div>
            {formError && (
              <p role="alert" className="text-[11px] font-medium text-[#B91C1C]">
                {formError}
              </p>
            )}
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#162B47]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Family Member</span>
            </button>
          </form>

          {contacts.length === 0 ? (
            <p className="text-xs text-[#667085]">
              No family members added yet. Add a parent, spouse, or caregiver above.
            </p>
          ) : (
            <ul className="divide-y divide-[#E4E7EC]">
              {contacts.map((ct) => (
                <li key={ct.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#101828] truncate">
                      {ct.name}{' '}
                      <span className="text-xs font-normal text-[#667085]">
                        · {ct.relation}
                      </span>
                    </p>
                    <p className="font-mono text-xs text-[#475467] truncate">
                      {ct.phone || ct.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteContact(ct.id)}
                    aria-label={`Remove ${ct.name}`}
                    className="rounded-md p-1.5 text-[#667085] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
