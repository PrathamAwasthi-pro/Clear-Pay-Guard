import type {
  DisputeReportContext,
  TrustedContact,
  WatchlistEntry,
} from '../types/fraud';
import { normalizeEntityValue } from './analyzer';

const CONTACTS_KEY = 'clearpay_guard_contacts_v1';
const DRILL_BEST_KEY = 'clearpay_guard_drill_best_v1';
const LANG_KEY = 'clearpay_guard_lang_v1';

export function buildCybercrimePacket(ctx: DisputeReportContext, amountLost = ''): string {
  const dt = ctx.timestamp ? new Date(ctx.timestamp).toLocaleString('en-IN') : new Date().toLocaleString('en-IN');
  const lines = [
    '========================================',
    'CYBER FRAUD REPORT PACKET (1930 / cybercrime.gov.in)',
    '========================================',
    `Date Prepared: ${dt}`,
    `Incident Category: ${ctx.entityType.toUpperCase()} — ${ctx.verdictTitle}`,
    `Suspect Identifier (UPI / Phone / Domain): ${ctx.identifier}`,
    `Pre-Check Risk Score: ${ctx.score}/100 (${ctx.riskLevel.toUpperCase()})`,
    amountLost.trim() ? `Reported Amount / Exposure: INR ${amountLost.trim()}` : 'Reported Amount / Exposure: [Fill if money was debited]',
    '',
    'Summary of Attempt:',
    ctx.summary,
    '',
    'Original Link / Number / Message Excerpt:',
    ctx.rawInput.trim(),
    '',
  ];

  if (ctx.signals.length > 0) {
    lines.push('Observed Red Flags:');
    ctx.signals.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
    lines.push('');
  }

  lines.push(
    'Checklist to Attach When Filing:',
    '- Bank / UPI UTR transaction reference number (if debited)',
    '- Screenshot of payment link, QR code, or SMS/WhatsApp message',
    '- Call log screenshot showing date, time, and caller ID',
    '- Last 4 digits of affected bank account (never share OTP or PIN)',
    '',
    'Official Channels:',
    '- National Cyber Crime Helpline: Dial 1930 immediately',
    '- Online Portal: https://cybercrime.gov.in'
  );
  return lines.join('\n');
}

export function buildBankDisputeEmail(ctx: DisputeReportContext, amountLost = ''): {
  subject: string;
  body: string;
} {
  const subject = `Urgent Fraud Alert / Dispute Request — ${ctx.identifier}`;
  const body = [
    'Dear Fraud & Dispute Team,',
    '',
    'I am reporting a suspected fraud/impersonation attempt involving the following details:',
    '',
    `Suspect UPI / Phone / Link: ${ctx.identifier}`,
    `Category: ${ctx.verdictTitle} (${ctx.entityType.toUpperCase()})`,
    amountLost.trim() ? `Amount in Dispute: INR ${amountLost.trim()}` : 'Amount in Dispute: [Enter amount or write "No debit — preventive alert"]',
    'Transaction Date & Time: [Enter exact date/time]',
    'UTR / Reference Number: [Enter 12-digit UTR if applicable]',
    '',
    'Key Warning Indicators:',
    ...ctx.signals.slice(0, 6).map((s) => `- ${s}`),
    '',
    'Please block/flag this beneficiary, log a preventive fraud alert, and share the ticket number for my records.',
    '',
    'Regards,',
    '[Your Full Name]',
    '[Registered Mobile Number]',
  ].join('\n');

  return { subject, body };
}

export function buildFamilyAlertText(
  ctx: DisputeReportContext,
  contactName?: string
): string {
  const greeting = contactName ? `Hi ${contactName}, ` : '';
  return `${greeting}I just checked a suspicious ${ctx.entityType.toUpperCase()} (${ctx.identifier}) on ClearPay Guard. It was flagged as ${ctx.riskLevel.toUpperCase()} (${ctx.score}/100): "${ctx.verdictTitle}". Please help me verify this before anyone pays or shares an OTP.`;
}

export function loadTrustedContacts(): TrustedContact[] {
  try {
    const raw = window.localStorage.getItem(CONTACTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TrustedContact[]) : [];
  } catch {
    return [];
  }
}

export function saveTrustedContacts(contacts: TrustedContact[]): void {
  try {
    window.localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDrillBest(): { score: number; total: number } | null {
  try {
    const raw = window.localStorage.getItem(DRILL_BEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.score === 'number' && typeof parsed?.total === 'number') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDrillBest(score: number, total: number): void {
  try {
    window.localStorage.setItem(DRILL_BEST_KEY, JSON.stringify({ score, total }));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLanguage(): string {
  try {
    return window.localStorage.getItem(LANG_KEY) || 'en';
  } catch {
    return 'en';
  }
}

export function saveLanguage(code: string): void {
  try {
    window.localStorage.setItem(LANG_KEY, code);
  } catch {
    // Ignore storage quota errors
  }
}

export function parseImportedWatchlist(jsonText: string): {
  entries: WatchlistEntry[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonText);
    const list = Array.isArray(parsed) ? parsed : parsed?.entries;
    if (!Array.isArray(list)) {
      return { entries: [], error: 'File must contain a JSON array of watchlist entries.' };
    }
    const valid: WatchlistEntry[] = [];
    for (const item of list) {
      if (!item || typeof item.value !== 'string' || !item.value.trim()) continue;
      const entityType: 'upi' | 'phone' | 'domain' =
        item.entityType === 'phone' || item.entityType === 'domain' ? item.entityType : 'upi';
      const status: 'blocked' | 'trusted' =
        item.status === 'trusted' ? 'trusted' : 'blocked';
      const cleanVal = item.value.trim();
      valid.push({
        id:
          typeof item.id === 'string' && item.id
            ? item.id
            : `wl-imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        value: cleanVal,
        normalizedValue: normalizeEntityValue(cleanVal, entityType),
        entityType,
        status,
        label:
          typeof item.label === 'string' && item.label.trim()
            ? item.label.trim()
            : 'Imported entry',
        notes: typeof item.notes === 'string' ? item.notes.trim() : '',
        addedAt:
          typeof item.addedAt === 'string' && item.addedAt
            ? item.addedAt
            : new Date().toISOString(),
      });
    }
    if (valid.length === 0) {
      return { entries: [], error: 'No valid watchlist entries found in file.' };
    }
    return { entries: valid };
  } catch {
    return { entries: [], error: 'Invalid JSON format. Export a watchlist backup from ClearPay Guard first.' };
  }
}
