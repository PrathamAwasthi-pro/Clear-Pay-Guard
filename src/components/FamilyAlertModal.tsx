import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Mail,
  MessageSquare,
  Plus,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { DisputeReportContext, TrustedContact } from '../types/fraud';
import { buildFamilyAlertText } from '../utils/disputeAndContacts';
import { RISK_META } from './RiskUI';

interface FamilyAlertModalProps {
  context: DisputeReportContext | null;
  contacts: TrustedContact[];
  onAddContact: (contact: Omit<TrustedContact, 'id'>) => void;
  onDeleteContact: (id: string) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function FamilyAlertModal({
  context,
  contacts,
  onAddContact,
  onDeleteContact,
  onClose,
  onNotify,
}: FamilyAlertModalProps) {
  const [selectedContactId, setSelectedContactId] = useState<string>('');
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Family member');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (context) {
      setSelectedContactId(contacts[0]?.id || '');
      setFormError('');
      setCopied(false);
    }
  }, [context, contacts.length]);

  const activeContact = useMemo(
    () => contacts.find((c) => c.id === selectedContactId) || null,
    [contacts, selectedContactId]
  );

  const message = useMemo(
    () => (context ? buildFamilyAlertText(context, activeContact?.name) : ''),
    [context, activeContact]
  );

  if (!context) return null;

  const riskMeta = RISK_META[context.riskLevel];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim();
    if (!cleanName) {
      setFormError('Enter a name for your trusted contact.');
      return;
    }
    if (!cleanPhone && !cleanEmail) {
      setFormError('Provide at least a phone number or email address.');
      return;
    }
    onAddContact({
      name: cleanName,
      relation: relation.trim() || 'Trusted contact',
      phone: cleanPhone,
      email: cleanEmail,
    });
    setName('');
    setPhone('');
    setEmail('');
    setFormError('');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      onNotify('Family alert message copied.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Could not copy automatically.');
    }
  };

  const handleWebShare = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `ClearPay Guard Alert — ${context.verdictTitle}`,
          text: message,
        });
        return;
      } catch {
        // Fallback to clipboard if canceled or unsupported
      }
    }
    await handleCopy();
  };

  const smsHref = activeContact?.phone
    ? `sms:${encodeURIComponent(activeContact.phone)}?body=${encodeURIComponent(message)}`
    : `sms:?body=${encodeURIComponent(message)}`;

  const mailHref = activeContact?.email
    ? `mailto:${encodeURIComponent(activeContact.email)}?subject=${encodeURIComponent(
        `Scam check help: ${context.identifier}`
      )}&body=${encodeURIComponent(message)}`
    : `mailto:?subject=${encodeURIComponent(
        `Scam check help: ${context.identifier}`
      )}&body=${encodeURIComponent(message)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="family-alert-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-xl border border-[#E4E7EC] bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-[#E4E7EC] px-6 py-4">
          <div className="min-w-0">
            <h2
              id="family-alert-title"
              className="flex items-center gap-2 font-display text-lg font-semibold text-[#101828]"
            >
              <Users className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
              <span>Alert a Trusted Contact</span>
            </h2>
            <p className="mt-1 text-xs text-[#475467]">
              Send a quick second-opinion warning to a family member before sending money or sharing an OTP. Contacts stay saved only on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close family alert dialog"
            className="rounded-md p-1.5 text-[#667085] hover:bg-[#F2F4F7] hover:text-[#101828]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs ${riskMeta.bgClass} ${riskMeta.borderClass}`}
          >
            <span className={`inline-flex items-center gap-1.5 font-semibold ${riskMeta.textClass}`}>
              <riskMeta.Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{riskMeta.label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono break-all text-[#101828]">{context.identifier}</span>
            </span>
          </div>

          {/* Saved Contacts Selector */}
          <div>
            <h3 className="text-xs font-semibold text-[#101828]">
              Choose Recipient
            </h3>
            {contacts.length === 0 ? (
              <p className="mt-1.5 text-xs text-[#667085]">
                No saved trusted contacts yet. You can still share the generic alert below or add a contact now.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[#E4E7EC] rounded-lg border border-[#E4E7EC]">
                {contacts.map((c) => {
                  const selected = c.id === selectedContactId;
                  return (
                    <li
                      key={c.id}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${
                        selected ? 'bg-[#F2F4F7]' : 'bg-white hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="radio"
                          name="trusted-contact"
                          checked={selected}
                          onChange={() => setSelectedContactId(c.id)}
                          className="h-4 w-4 text-[#1E3A5F] focus:ring-[#1E3A5F]"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#101828]">
                            {c.name}{' '}
                            <span className="text-xs font-normal text-[#667085]">
                              · {c.relation}
                            </span>
                          </p>
                          <p className="truncate font-mono text-xs text-[#475467]">
                            {[c.phone, c.email].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() => onDeleteContact(c.id)}
                        aria-label={`Remove ${c.name}`}
                        className="rounded p-1.5 text-[#667085] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Message Preview */}
          <div>
            <label htmlFor="family-alert-msg" className="block text-xs font-semibold text-[#101828]">
              Alert Message Preview
            </label>
            <textarea
              id="family-alert-msg"
              readOnly
              rows={3}
              value={message}
              className="mt-1.5 w-full resize-none rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-3 text-xs leading-relaxed text-[#101828]"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleWebShare}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162B47] whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Share Alert</span>
              </button>
              <a
                href={smsHref}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Send SMS</span>
              </a>
              <a
                href={mailHref}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Email</span>
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] hover:bg-[#F7F8FA] whitespace-nowrap"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Add Trusted Contact */}
          <form onSubmit={handleAdd} className="border-t border-[#E4E7EC] pt-4 space-y-3">
            <h3 className="text-xs font-semibold text-[#101828]">
              Add Trusted Contact
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Name (e.g. Rohan)"
                aria-label="Trusted contact name"
                className="rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-xs text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
              <input
                type="text"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                placeholder="Relation (e.g. Spouse, Parent)"
                aria-label="Trusted contact relation"
                className="rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-xs text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Phone (+91 98...)"
                aria-label="Trusted contact phone"
                className="rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#101828] placeholder:font-sans focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Email (optional)"
                aria-label="Trusted contact email"
                className="rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-xs text-[#101828] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            {formError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {formError}
              </p>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#101828] hover:bg-[#F7F8FA] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save Contact Locally</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
