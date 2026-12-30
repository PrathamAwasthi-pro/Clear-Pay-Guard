import type {
  CallerClaim,
  RiskLevel,
  RiskSignal,
  WatchlistEntry,
} from '../types/fraud';
import {
  BANKING_IMPERSONATION_TACTICS,
  findLookalikePspHandle,
  KNOWN_BANK_DLT_HEADERS,
  MCC_DIRECTORY,
  PSP_REGISTRY,
  REFERENCE_FRAUD_DB,
  type FraudDbEntry,
  type ImpersonationTactic,
  type PspRegistryEntry,
} from '../data/fraudDatabase';
import {
  analyzeInput,
  normalizeEntityValue,
  parseUpiUri,
} from './analyzer';

export type ValidityStatus = 'pass' | 'warn' | 'fail';

export interface DestinationCheckItem {
  id: string;
  label: string;
  status: ValidityStatus;
  detail: string;
}

export interface UpiScanResult {
  rawInput: string;
  isValidUpiFormat: boolean;
  action: 'pay' | 'collect' | 'mandate' | 'unknown';
  pa: string;
  pn: string;
  am: string;
  cu: string;
  tn: string;
  mc: string;
  tr: string;
  callbackUrl: string;
  pspInfo: PspRegistryEntry | null;
  lookalikeHandle: PspRegistryEntry | null;
  mccLabel: string | null;
  destinationStatus: 'verified_structure' | 'unverified' | 'suspicious' | 'invalid';
  destinationLabel: string;
  safetyScore: number; // 100 = safest, 0 = highest danger
  riskScore: number;   // 0 = safest, 100 = highest danger
  riskLevel: RiskLevel;
  verdictHeadline: string;
  verdictRecommendation: string;
  validityChecks: DestinationCheckItem[];
  signals: RiskSignal[];
  fraudDbMatches: FraudDbEntry[];
  watchlistStatus?: 'blocked' | 'trusted';
}

export interface SmsSenderAnalysis {
  rawSender: string;
  classification: 'dlt_verified' | 'dlt_unknown' | 'mobile_number' | 'international' | 'spoofed_custom' | 'unspecified';
  label: string;
  channelType?: string;
  mappedInstitution?: string;
  warning?: string;
  flagged: boolean;
}

export interface CallerSmsScanResult {
  phoneInput: string;
  senderInput: string;
  messageInput: string;
  callerClaim: CallerClaim;
  warningLevel: RiskLevel;
  bannerTitle: string;
  bannerAction: string;
  bannerSummary: string;
  riskScore: number;
  safetyScore: number;
  senderAnalysis: SmsSenderAnalysis;
  tacticsMatched: ImpersonationTactic[];
  fraudDbMatches: FraudDbEntry[];
  signals: RiskSignal[];
  extractedEntities: Array<{
    type: 'upi' | 'url' | 'phone';
    value: string;
    riskLevel: RiskLevel;
    summary: string;
  }>;
  watchlistMatch?: {
    status: 'blocked' | 'trusted';
    value: string;
    label: string;
  };
  nextSteps: string[];
}

export function matchFraudDb(
  candidates: Array<{ type: FraudDbEntry['type']; value: string }>
): FraudDbEntry[] {
  const hits = new Map<string, FraudDbEntry>();
  for (const cand of candidates) {
    const trimmed = cand.value.trim();
    if (!trimmed) continue;
    for (const entry of REFERENCE_FRAUD_DB) {
      if (entry.type !== cand.type) continue;
      if (entry.type === 'phone') {
        const a = trimmed.replace(/\D/g, '');
        const b = entry.value.replace(/\D/g, '');
        if (a && b && (a === b || (a.length >= 10 && b.length >= 10 && a.slice(-10) === b.slice(-10)))) {
          hits.set(entry.id, entry);
        }
      } else if (entry.type === 'domain') {
        const normA = normalizeEntityValue(trimmed, 'domain');
        const normB = normalizeEntityValue(entry.value, 'domain');
        if (normA && (normA === normB || normA.endsWith(`.${normB}`))) {
          hits.set(entry.id, entry);
        }
      } else if (entry.type === 'sender') {
        if (trimmed.toUpperCase() === entry.value.toUpperCase()) {
          hits.set(entry.id, entry);
        }
      } else {
        if (trimmed.toLowerCase() === entry.value.toLowerCase()) {
          hits.set(entry.id, entry);
        }
      }
    }
  }
  return Array.from(hits.values());
}

export function analyzeSmsSender(rawSender: string, messageText: string): SmsSenderAnalysis {
  const sender = rawSender.trim();
  if (!sender) {
    return {
      rawSender: '',
      classification: 'unspecified',
      label: 'No sender ID provided',
      flagged: false,
    };
  }

  const upper = sender.toUpperCase();
  const claimsBankInText = /\b(sbi|hdfc|icici|axis|kotak|pnb|rbi|npci|bank|kyc|yono|debit|credit\s*card|electricity|bescom)\b/i.test(
    messageText
  );

  // Standard Indian DLT Header: XX-XXXXXX or XX-XXXXXX-S / -T / -P / -G
  const dltMatch = upper.match(/^[A-Z]{2}-([A-Z0-9]{4,9})(?:-([STPG]))?$/);
  if (dltMatch) {
    const headerCore = dltMatch[1];
    const suffix = dltMatch[2];
    const suffixMap: Record<string, string> = {
      T: 'Transactional',
      S: 'Service',
      P: 'Promotional',
      G: 'Government',
    };
    const channelType = suffix ? suffixMap[suffix] : 'Registered DLT Header';
    const mappedInstitution = KNOWN_BANK_DLT_HEADERS[headerCore];

    if (suffix === 'P' && claimsBankInText && /\b(urgent|blocked|kyc|suspend|otp|verify)\b/i.test(messageText)) {
      return {
        rawSender: sender,
        classification: 'dlt_unknown',
        label: 'Promotional (-P) header carrying urgent security alert',
        channelType,
        mappedInstitution,
        warning: 'Official banks never send urgent KYC suspension or security alerts over promotional (-P) headers.',
        flagged: true,
      };
    }

    if (mappedInstitution) {
      return {
        rawSender: sender,
        classification: 'dlt_verified',
        label: `Matches registered ${mappedInstitution} header pattern`,
        channelType,
        mappedInstitution,
        flagged: false,
      };
    }

    return {
      rawSender: sender,
      classification: 'dlt_unknown',
      label: 'Follows DLT format, but issuer not in offline bank list',
      channelType,
      warning: claimsBankInText
        ? 'Sender header is not recognized as an official major bank header — double-check inside your bank app.'
        : undefined,
      flagged: claimsBankInText,
    };
  }

  // Phone number as SMS sender
  const digits = sender.replace(/\D/g, '');
  if (!/[a-zA-Z]/.test(sender) && digits.length >= 7) {
    if (sender.startsWith('+') && !digits.startsWith('91')) {
      return {
        rawSender: sender,
        classification: 'international',
        label: 'International phone number sender',
        warning: 'Domestic banks and government bodies do not send official KYC or bill alerts from foreign phone numbers.',
        flagged: true,
      };
    }
    return {
      rawSender: sender,
      classification: 'mobile_number',
      label: 'Personal 10-digit mobile number sender',
      warning: claimsBankInText
        ? 'Banks, utilities, and agencies send SMS from registered DLT headers (e.g., VM-HDFCBK), never personal mobile numbers.'
        : 'Verify unexpected requests from unknown personal mobile numbers.',
      flagged: claimsBankInText,
    };
  }

  // Custom malformed header (e.g., SBI-KYC, HDFC-ALERT)
  return {
    rawSender: sender,
    classification: 'spoofed_custom',
    label: 'Unregistered custom sender label',
    warning:
      'Does not match standard DLT sender formatting (e.g., AD-HDFCBK). Often used in SMS spoofing or WhatsApp business impersonation.',
    flagged: true,
  };
}

export function scanUpiLinkRealtime(
  rawInput: string,
  watchlist: WatchlistEntry[] = []
): UpiScanResult | null {
  const cleaned = rawInput.trim();
  if (!cleaned) return null;

  const isUri = /^upi:\/\//i.test(cleaned);
  const isBareVpa = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/.test(cleaned);
  const isValidUpiFormat = isUri || isBareVpa;

  const params = isUri ? parseUpiUri(cleaned) : isBareVpa ? { pa: cleaned } : {};
  const rawAction = (params._action || (isBareVpa ? 'pay' : 'unknown')).toLowerCase();
  const action: UpiScanResult['action'] =
    rawAction === 'pay' || rawAction === 'collect' || rawAction === 'mandate'
      ? rawAction
      : 'unknown';

  const pa = (params.pa || '').trim();
  const pn = (params.pn || '').trim();
  const am = (params.am || '').trim();
  const cu = (params.cu || (am ? 'INR' : '')).trim().toUpperCase();
  const tn = (params.tn || '').trim();
  const mc = (params.mc || '').trim();
  const tr = (params.tr || '').trim();
  const callbackUrl = (params.url || '').trim();

  const [, handle = ''] = pa.toLowerCase().split('@');
  const pspInfo = handle ? PSP_REGISTRY[handle] || null : null;
  const lookalikeHandle = handle && !pspInfo ? findLookalikePspHandle(handle) : null;
  const mccLabel = mc ? MCC_DIRECTORY[mc] || null : null;

  const baseResult = analyzeInput(cleaned, 'upi', watchlist);
  const fraudDbCandidates: Array<{ type: FraudDbEntry['type']; value: string }> = [];
  if (pa) fraudDbCandidates.push({ type: 'upi', value: pa });
  if (callbackUrl) fraudDbCandidates.push({ type: 'domain', value: callbackUrl });
  const fraudDbMatches = matchFraudDb(fraudDbCandidates);

  let extraRisk = 0;
  const signals = [...baseResult.signals];

  if (lookalikeHandle) {
    extraRisk += 28;
    signals.unshift({
      id: `lookalike-${handle}`,
      severity: 'critical',
      category: 'Handle Typosquat',
      title: `Lookalike Handle Mimicking @${lookalikeHandle.handle}`,
      explanation: `The handle @${handle} is nearly identical to the official @${lookalikeHandle.handle} (${lookalikeHandle.institution} / ${lookalikeHandle.appName}) handle. This is a common spoofing trick.`,
      evidence: `@${handle} vs @${lookalikeHandle.handle}`,
      weight: 28,
    });
  }

  for (const hit of fraudDbMatches) {
    extraRisk += 40;
    signals.unshift({
      id: `fdb-${hit.id}`,
      severity: 'critical',
      category: 'Fraud Database',
      title: `Matches Known ${hit.category}`,
      explanation: `${hit.tactic}. ${hit.summary}`,
      evidence: hit.value,
      weight: 40,
    });
  }

  const validityChecks: DestinationCheckItem[] = [];

  // 1. URI / Format check
  if (!isValidUpiFormat) {
    validityChecks.push({
      id: 'format',
      label: 'Link Syntax',
      status: 'fail',
      detail: 'Does not match a standard upi://pay link or name@bank UPI ID.',
    });
    extraRisk += 25;
  } else if (action === 'mandate') {
    validityChecks.push({
      id: 'format',
      label: 'Payment Intent',
      status: 'fail',
      detail: 'upi://mandate sets up recurring automatic debits — do not use for one-time payments or refunds.',
    });
  } else if (action === 'collect') {
    validityChecks.push({
      id: 'format',
      label: 'Payment Intent',
      status: 'fail',
      detail: 'upi://collect pulls money OUT of your account once you enter your UPI PIN.',
    });
  } else {
    validityChecks.push({
      id: 'format',
      label: 'Payment Intent',
      status: 'pass',
      detail: isUri ? 'Standard upi://pay intent structure.' : 'Valid bare UPI ID format.',
    });
  }

  // 2. Payee VPA format check
  const vpaSyntaxOk = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/.test(pa);
  validityChecks.push({
    id: 'vpa',
    label: 'Payee VPA Address',
    status: vpaSyntaxOk ? 'pass' : 'fail',
    detail: vpaSyntaxOk ? `${pa} uses valid VPA syntax.` : 'Missing or malformed payee VPA (pa parameter).',
  });

  // 3. PSP handle registry check
  if (pspInfo) {
    validityChecks.push({
      id: 'psp',
      label: 'Issuing Bank Handle',
      status: 'pass',
      detail: `@${handle} belongs to ${pspInfo.institution} (${pspInfo.appName}).`,
    });
  } else if (lookalikeHandle) {
    validityChecks.push({
      id: 'psp',
      label: 'Issuing Bank Handle',
      status: 'fail',
      detail: `@${handle} closely mimics official @${lookalikeHandle.handle} (${lookalikeHandle.institution}).`,
    });
  } else if (handle) {
    validityChecks.push({
      id: 'psp',
      label: 'Issuing Bank Handle',
      status: 'warn',
      detail: `@${handle} is not listed in the verified NPCI PSP registry.`,
    });
  } else {
    validityChecks.push({
      id: 'psp',
      label: 'Issuing Bank Handle',
      status: 'fail',
      detail: 'No issuing bank handle detected.',
    });
  }

  // 4. Merchant Category Code
  if (mc) {
    validityChecks.push({
      id: 'mcc',
      label: 'Merchant Category (mc)',
      status: mccLabel ? 'pass' : 'warn',
      detail: mccLabel ? `Code ${mc} — ${mccLabel}.` : `Code ${mc} provided (unclassified in local MCC list).`,
    });
  } else if (isUri) {
    const claimsOfficial = signals.some((s) => s.category === 'Brand Impersonation');
    validityChecks.push({
      id: 'mcc',
      label: 'Merchant Category (mc)',
      status: claimsOfficial ? 'fail' : 'warn',
      detail: claimsOfficial
        ? 'Missing merchant code despite claiming a bank, agency, or major brand.'
        : 'No merchant code — likely a personal account rather than a registered business.',
    });
  }

  // 5. Amount & Currency validation
  if (am) {
    const num = Number(am);
    if (!Number.isFinite(num) || num <= 0) {
      validityChecks.push({
        id: 'amount',
        label: 'Amount & Currency',
        status: 'fail',
        detail: `Invalid pre-filled amount (${am}).`,
      });
    } else if (cu && cu !== 'INR') {
      validityChecks.push({
        id: 'amount',
        label: 'Amount & Currency',
        status: 'warn',
        detail: `Non-INR currency code (${cu}) specified for a UPI payment.`,
      });
    } else {
      validityChecks.push({
        id: 'amount',
        label: 'Amount & Currency',
        status: num >= 10000 ? 'warn' : 'pass',
        detail: `${cu || 'INR'} ${num.toLocaleString('en-IN')}${num >= 10000 ? ' — high pre-filled amount, double-check before approving.' : ' valid pre-filled amount.'}`,
      });
    }
  }

  // 6. Reputation / Watchlist check
  if (baseResult.watchlistMatch?.status === 'blocked' || fraudDbMatches.length > 0) {
    validityChecks.push({
      id: 'reputation',
      label: 'Fraud Database & Watchlist',
      status: 'fail',
      detail:
        baseResult.watchlistMatch?.status === 'blocked'
          ? `Blocked on your personal watchlist (${baseResult.watchlistMatch.label}).`
          : `Matches ${fraudDbMatches.length} known scam pattern record(s) in reference database.`,
    });
  } else if (baseResult.watchlistMatch?.status === 'trusted') {
    validityChecks.push({
      id: 'reputation',
      label: 'Fraud Database & Watchlist',
      status: 'pass',
      detail: `Saved as trusted on your watchlist (${baseResult.watchlistMatch.label}).`,
    });
  } else {
    validityChecks.push({
      id: 'reputation',
      label: 'Fraud Database & Watchlist',
      status: 'pass',
      detail: 'No match found in offline fraud database or your blocked watchlist.',
    });
  }

  let riskScore = Math.min(100, baseResult.score + extraRisk);
  if (baseResult.watchlistMatch?.status === 'blocked' || fraudDbMatches.length > 0) {
    riskScore = Math.max(riskScore, 92);
  }
  const safetyScore = Math.max(0, 100 - riskScore);

  const riskLevel: RiskLevel =
    riskScore >= 75 ? 'critical' : riskScore >= 45 ? 'high' : riskScore >= 20 ? 'caution' : 'low';

  let destinationStatus: UpiScanResult['destinationStatus'];
  let destinationLabel: string;
  if (!isValidUpiFormat || !vpaSyntaxOk) {
    destinationStatus = 'invalid';
    destinationLabel = 'Invalid Payment Destination';
  } else if (riskLevel === 'critical' || riskLevel === 'high') {
    destinationStatus = 'suspicious';
    destinationLabel = 'High-Risk Destination';
  } else if (pspInfo && mc && riskLevel === 'low') {
    destinationStatus = 'verified_structure';
    destinationLabel = 'Valid Merchant Structure';
  } else {
    destinationStatus = 'unverified';
    destinationLabel = 'Personal / Unverified Destination';
  }

  const verdictHeadline =
    riskLevel === 'critical'
      ? 'Unsafe — Do Not Authorize This Payment'
      : riskLevel === 'high'
        ? 'High Risk — Pause Before Paying'
        : riskLevel === 'caution'
          ? 'Unverified — Confirm Recipient Details'
          : 'Looks Valid — Confirm Name on PIN Screen';

  const verdictRecommendation =
    riskLevel === 'critical'
      ? 'Multiple fraud or spoofing indicators triggered. Never enter your UPI PIN to receive refunds, cashback, or rewards.'
      : riskLevel === 'high'
        ? 'Verify this merchant or person directly through an official app or saved phone number before proceeding.'
        : riskLevel === 'caution'
          ? 'No confirmed scam record matched, but key merchant details are missing or unfamiliar.'
          : 'The link syntax and issuing handle look normal. Still confirm the bank-registered payee name inside your UPI app before entering your PIN.';

  return {
    rawInput: cleaned,
    isValidUpiFormat,
    action,
    pa,
    pn,
    am,
    cu,
    tn,
    mc,
    tr,
    callbackUrl,
    pspInfo,
    lookalikeHandle,
    mccLabel,
    destinationStatus,
    destinationLabel,
    safetyScore,
    riskScore,
    riskLevel,
    verdictHeadline,
    verdictRecommendation,
    validityChecks,
    signals,
    fraudDbMatches,
    watchlistStatus: baseResult.watchlistMatch?.status,
  };
}

export function analyzeCallerSmsRealtime(
  phoneInput: string,
  senderInput: string,
  messageInput: string,
  callerClaim: CallerClaim = 'unknown',
  watchlist: WatchlistEntry[] = []
): CallerSmsScanResult | null {
  const phone = phoneInput.trim();
  const sender = senderInput.trim();
  const message = messageInput.trim();
  if (!phone && !sender && !message) return null;

  const signals: RiskSignal[] = [];
  const extractedEntities: CallerSmsScanResult['extractedEntities'] = [];
  const fraudDbCandidates: Array<{ type: FraudDbEntry['type']; value: string }> = [];
  let riskTotal = 0;

  let watchlistMatch: CallerSmsScanResult['watchlistMatch'];

  if (phone) {
    const phoneRes = analyzeInput(phone, 'call', watchlist, callerClaim);
    riskTotal += phoneRes.score;
    fraudDbCandidates.push({ type: 'phone', value: phoneRes.primaryIdentifier });
    if (phoneRes.watchlistMatch) {
      watchlistMatch = {
        status: phoneRes.watchlistMatch.status,
        value: phoneRes.watchlistMatch.value,
        label: phoneRes.watchlistMatch.label,
      };
    }
    for (const s of phoneRes.signals) {
      if (!signals.some((existing) => existing.title === s.title)) {
        signals.push(s);
      }
    }
  }

  const senderAnalysis = analyzeSmsSender(sender, message);
  if (sender) {
    fraudDbCandidates.push({ type: 'sender', value: sender });
    if (senderAnalysis.flagged) {
      const weight =
        senderAnalysis.classification === 'spoofed_custom' ||
        senderAnalysis.classification === 'international'
          ? 32
          : 24;
      riskTotal += weight;
      signals.push({
        id: `sender-${sender}`,
        severity: weight >= 32 ? 'high' : 'warning',
        category: 'SMS Sender ID',
        title: senderAnalysis.label,
        explanation: senderAnalysis.warning || 'Sender header failed bank verification rules.',
        evidence: sender,
        weight,
      });
    }
  }

  const tacticsMatched: ImpersonationTactic[] = [];
  if (message) {
    const msgRes = analyzeInput(message, 'message', watchlist);
    riskTotal += msgRes.score;
    if (!watchlistMatch && msgRes.watchlistMatch) {
      watchlistMatch = {
        status: msgRes.watchlistMatch.status,
        value: msgRes.watchlistMatch.value,
        label: msgRes.watchlistMatch.label,
      };
    }
    for (const e of msgRes.extractedEntities) {
      extractedEntities.push(e);
      fraudDbCandidates.push({
        type: e.type === 'phone' ? 'phone' : e.type === 'url' ? 'domain' : 'upi',
        value: e.value,
      });
    }
    for (const s of msgRes.signals) {
      if (s.severity === 'info' && signals.some((x) => x.severity !== 'info')) continue;
      if (!signals.some((existing) => existing.title === s.title)) {
        signals.push(s);
      }
    }

    for (const tactic of BANKING_IMPERSONATION_TACTICS) {
      if (tactic.pattern.test(message)) {
        tacticsMatched.push(tactic);
      }
    }
    if (tacticsMatched.length > 0) {
      riskTotal += Math.min(30, tacticsMatched.length * 14);
    }
  }

  // Cross-reference offline fraud database
  const fraudDbMatches = matchFraudDb(fraudDbCandidates);
  if (fraudDbMatches.length > 0) {
    riskTotal = Math.max(riskTotal + 35, 92);
    for (const hit of fraudDbMatches) {
      signals.unshift({
        id: `fdb-hit-${hit.id}`,
        severity: 'critical',
        category: 'Fraud Database',
        title: `Matched Known ${hit.category}`,
        explanation: `${hit.tactic}. ${hit.summary}`,
        evidence: hit.value,
        weight: 45,
      });
    }
  }

  if (watchlistMatch?.status === 'blocked') {
    riskTotal = Math.max(riskTotal, 94);
  } else if (watchlistMatch?.status === 'trusted' && fraudDbMatches.length === 0 && tacticsMatched.length === 0) {
    riskTotal = Math.max(0, riskTotal - 20);
  }

  const riskScore = Math.min(100, Math.round(riskTotal));
  const safetyScore = Math.max(0, 100 - riskScore);
  const warningLevel: RiskLevel =
    riskScore >= 75 ? 'critical' : riskScore >= 45 ? 'high' : riskScore >= 20 ? 'caution' : 'low';

  const order: Record<string, number> = { critical: 0, high: 1, warning: 2, info: 3 };
  signals.sort((a, b) => {
    const aPriority = a.category === 'Fraud Database' || a.category === 'Watchlist' ? -1 : 0;
    const bPriority = b.category === 'Fraud Database' || b.category === 'Watchlist' ? -1 : 0;
    if (aPriority !== bPriority) return aPriority - bPriority;
    return (order[a.severity] ?? 4) - (order[b.severity] ?? 4);
  });

  const bannerTitle =
    watchlistMatch?.status === 'blocked'
      ? `Warning — Blocked Match (${watchlistMatch.value})`
      : fraudDbMatches.length > 0
        ? `Fraud Alert — Matches ${fraudDbMatches[0].category}`
        : warningLevel === 'critical'
          ? 'Critical Warning — Likely Scam or Impersonation'
          : warningLevel === 'high'
            ? 'High Risk — Verify Through Official Bank App'
            : warningLevel === 'caution'
              ? 'Caution — Unusual Caller or Message Details'
              : 'No Known Scam Matches Found';

  const bannerAction =
    warningLevel === 'critical' || warningLevel === 'high'
      ? 'Do not click links, share OTPs, or call back the provided number.'
      : warningLevel === 'caution'
        ? 'Confirm the sender independently before acting on this message.'
        : 'Continue practicing standard verification before sharing personal info.';

  const bannerSummary =
    tacticsMatched.length > 0
      ? `Detected ${tacticsMatched.length} banking impersonation tactic${tacticsMatched.length > 1 ? 's' : ''}: ${tacticsMatched.map((t) => t.name).join(', ')}.`
      : fraudDbMatches.length > 0
        ? `${fraudDbMatches.length} identifier${fraudDbMatches.length > 1 ? 's' : ''} matched our offline fraud reference database.`
        : warningLevel === 'low'
          ? 'Checked against caller-ID spoofing rules, DLT SMS header formats, banking impersonation tactics, and the offline fraud database.'
          : 'Multiple risk heuristics triggered across caller metadata and message content.';

  const nextSteps =
    warningLevel === 'low'
      ? [
          'Only trust messages showing the official bank name and matching DLT header.',
          'Never share OTPs, UPI PINs, or CVVs even if the caller sounds polite.',
        ]
      : [
          'Hang up or ignore the message — do not tap embedded links or dial back numbers inside the SMS.',
          'Open your bank or utility’s official app directly to check if any real alert exists.',
          'Block this caller/sender on your watchlist and report fraud attempts via 1930 or cybercrime.gov.in.',
        ];

  return {
    phoneInput: phone,
    senderInput: sender,
    messageInput: message,
    callerClaim,
    warningLevel,
    bannerTitle,
    bannerAction,
    bannerSummary,
    riskScore,
    safetyScore,
    senderAnalysis,
    tacticsMatched,
    fraudDbMatches,
    signals,
    extractedEntities,
    watchlistMatch,
    nextSteps,
  };
}
