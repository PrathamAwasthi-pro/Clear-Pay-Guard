import type {
  AnalysisResult,
  CallerClaim,
  CheckMode,
  DecodedField,
  DetectedType,
  ExtractedEntity,
  RiskLevel,
  RiskSignal,
  WatchlistEntry,
} from '../types/fraud';
import type { RegionalIncident } from '../data/threatData';
import { matchScamDatabases } from './scamDatabaseMatcher';

const KNOWN_UPI_HANDLES = new Set([
  'okaxis',
  'okhdfcbank',
  'okicici',
  'oksbi',
  'ybl',
  'ibl',
  'axl',
  'paytm',
  'ptyes',
  'ptaxis',
  'pthdfc',
  'ptsbi',
  'upi',
  'apl',
  'fbl',
  'jupiteraxis',
  'naviaxis',
  'kotak',
  'barodampay',
  'sbi',
  'icici',
  'hdfcbank',
  'indus',
  'rbl',
  'yesbank',
  'idfcfirst',
  'citi',
  'hsbc',
  'federal',
  'dbs',
  'pnb',
  'cnrb',
  'aubank',
  'equitas',
  'freecharge',
  'mobikwik',
  'amazonpay',
  'slice',
  'superyes',
  'cred',
]);

const BRAND_KEYWORDS = [
  'sbi',
  'hdfc',
  'icici',
  'axis',
  'kotak',
  'pnb',
  'bob',
  'canara',
  'rbi',
  'npci',
  'paytm',
  'phonepe',
  'gpay',
  'googlepay',
  'bhim',
  'amazon',
  'flipkart',
  'meesho',
  'swiggy',
  'zomato',
  'olx',
  'quikr',
  'fedex',
  'dhl',
  'bluedart',
  'indiapost',
  'delhivery',
  'police',
  'cybercell',
  'cbi',
  'edgov',
  'narcotics',
  'customs',
  'trai',
  'incometax',
  'uidai',
  'aadhaar',
  'epfo',
  'electricity',
  'bescom',
  'mahavitaran',
  'tatapower',
  'adani',
  'bses',
  'airtel',
  'jio',
  'vodafone',
];

const COLLECT_DECEPTION_TERMS = [
  'cashback',
  'refund',
  'lottery',
  'prize',
  'reward',
  'bonus',
  'claim',
  'receive',
  'credit',
  'verify',
  'kyc',
  'reactivate',
  'unblock',
  'army',
  'olx',
  'winner',
  'lucky',
  'subsidy',
  'fine',
  'penalty',
  'customs',
  'clearance',
  'bail',
  'arrest',
  'verification',
  'deposit',
  'fee',
  'token',
];

const SUSPICIOUS_TLDS = new Set([
  'xyz',
  'top',
  'click',
  'buzz',
  'vip',
  'icu',
  'monster',
  'gq',
  'tk',
  'ml',
  'cf',
  'ga',
  'work',
  'support',
  'online',
  'site',
  'live',
  'rest',
  'cyou',
  'zip',
  'mov',
  'shop',
  'club',
]);

const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  'cutt.ly',
  'rb.gy',
  'is.gd',
  't.co',
  'shorturl.at',
  'tiny.cc',
  'rebrand.ly',
  'ow.ly',
  's.id',
]);

const OFFICIAL_BANK_DOMAINS = [
  'onlinesbi.sbi',
  'sbi.co.in',
  'hdfcbank.com',
  'icicibank.com',
  'axisbank.com',
  'kotak.com',
  'pnbindia.in',
  'rbi.org.in',
  'npci.org.in',
  'incometax.gov.in',
  'cybercrime.gov.in',
  'uidai.gov.in',
  'epfindia.gov.in',
  'paytm.com',
  'phonepe.com',
  'amazon.in',
  'flipkart.com',
];

const UPI_REGEX = /[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}/g;
const URL_REGEX = /(?:https?:\/\/|www\.)[^\s<>()"']+|(?:[a-z0-9-]+\.)+(?:xyz|top|click|buzz|vip|icu|online|site|live|shop|apk|in|com|co\.in|org|net|info|gov\.in)(?:\/[^\s<>()"']*)?/gi;
const PHONE_IN_TEXT_REGEX = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d[\d\s.-]{6,14}\d/g;

export function normalizeEntityValue(
  raw: string,
  entityType: 'upi' | 'phone' | 'domain'
): string {
  const trimmed = raw.trim();
  if (entityType === 'upi') {
    if (trimmed.toLowerCase().startsWith('upi://')) {
      const parsed = parseUpiUri(trimmed);
      return (parsed.pa || trimmed).trim().toLowerCase();
    }
    return trimmed.toLowerCase();
  }
  if (entityType === 'phone') {
    const hasPlus = trimmed.startsWith('+');
    const digits = trimmed.replace(/\D/g, '');
    return hasPlus ? `+${digits}` : digits;
  }
  // domain
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(withProto);
    return u.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return trimmed.replace(/^www\./i, '').toLowerCase().split('/')[0];
  }
}

export function detectInputType(raw: string): DetectedType {
  const trimmed = raw.trim();
  if (/^upi:\/\//i.test(trimmed)) return 'upi';
  if (/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/.test(trimmed)) return 'upi';

  // Pure URL (no spaces, looks like link/domain)
  if (
    !/\s/.test(trimmed) &&
    (/^(?:https?:\/\/|www\.)/i.test(trimmed) ||
      /^[a-z0-9-]+(\.[a-z0-9-]+)+\b/i.test(trimmed))
  ) {
    return 'url';
  }

  // Pure phone number
  const cleanedPhone = trimmed.replace(/[\s().-]/g, '');
  if (/^\+?\d{5,15}$/.test(cleanedPhone) && !/[a-zA-Z]/.test(trimmed)) {
    return 'call';
  }

  return 'message';
}

export function parseUpiUri(input: string): Record<string, string> {
  const params: Record<string, string> = {};
  const trimmed = input.trim();
  const qIndex = trimmed.indexOf('?');
  const schemePart = qIndex === -1 ? trimmed : trimmed.slice(0, qIndex);
  const schemeMatch = schemePart.match(/^upi:\/\/([^/?#]+)/i);
  if (schemeMatch) {
    params._action = schemeMatch[1].toLowerCase();
  }
  if (qIndex === -1) return params;

  const query = trimmed.slice(qIndex + 1).split('#')[0];
  const pairs = query.split('&');
  for (const pair of pairs) {
    if (!pair) continue;
    const eqIdx = pair.indexOf('=');
    const key = eqIdx === -1 ? pair : pair.slice(0, eqIdx);
    const rawVal = eqIdx === -1 ? '' : pair.slice(eqIdx + 1);
    const decodedKey = safeDecode(key).toLowerCase();
    params[decodedKey] = safeDecode(rawVal.replace(/\+/g, ' '));
  }
  return params;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function classifyRiskLevel(score: number): RiskLevel {
  if (score >= 75) return 'critical';
  if (score >= 45) return 'high';
  if (score >= 20) return 'caution';
  return 'low';
}

function buildVerdictCopy(
  riskLevel: RiskLevel,
  detectedType: DetectedType,
  hasBlockedMatch: boolean
): { title: string; action: string; summary: string } {
  if (hasBlockedMatch) {
    return {
      title: 'Blocked Watchlist Match',
      action: 'Do not proceed',
      summary:
        'This identifier matches an entry you previously blocked on your watchlist. Disconnect or cancel immediately.',
    };
  }
  if (riskLevel === 'critical') {
    const noun =
      detectedType === 'upi'
        ? 'payment link'
        : detectedType === 'call'
          ? 'caller number'
          : detectedType === 'url'
            ? 'web link'
            : 'message';
    return {
      title: 'High-Confidence Scam Signal',
      action: 'Stop — Do not pay or reply',
      summary: `This ${noun} combines multiple active fraud patterns. Never enter your UPI PIN, share an OTP, or follow urgent payment instructions.`,
    };
  }
  if (riskLevel === 'high') {
    return {
      title: 'High Risk Warning',
      action: 'Pause & verify independently',
      summary:
        'Strong indicators of impersonation, spoofing, or deceptive payment wording were detected. Verify through an official app or published number first.',
    };
  }
  if (riskLevel === 'caution') {
    return {
      title: 'Caution Advised',
      action: 'Double-check recipient details',
      summary:
        'A few unusual details warrant verification before you authorize a transaction, return a call, or click any link.',
    };
  }
  return {
    title: 'No Obvious Scam Signals',
    action: 'Still confirm recipient before paying',
    summary:
      'No known heuristic red flags appeared in this input. Automated checks cannot verify real-world identity — confirm the payee name matches who you expect.',
  };
}

function createId(): string {
  return `chk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function addSignal(
  signals: RiskSignal[],
  signal: Omit<RiskSignal, 'id'>
): void {
  if (signals.some((s) => s.title === signal.title && s.evidence === signal.evidence)) {
    return;
  }
  signals.push({
    ...signal,
    id: `sig-${signals.length + 1}-${Math.random().toString(36).slice(2, 5)}`,
  });
}

function checkWatchlistMatch(
  watchlist: WatchlistEntry[],
  candidates: Array<{ value: string; type: 'upi' | 'phone' | 'domain' }>
): WatchlistEntry | undefined {
  for (const candidate of candidates) {
    const norm = normalizeEntityValue(candidate.value, candidate.type);
    if (!norm) continue;
    const digitsOnly = norm.replace(/\D/g, '');
    const found = watchlist.find((entry) => {
      if (entry.entityType !== candidate.type) return false;
      if (entry.normalizedValue === norm) return true;
      if (
        candidate.type === 'phone' &&
        digitsOnly.length >= 10 &&
        entry.normalizedValue.replace(/\D/g, '').endsWith(digitsOnly.slice(-10))
      ) {
        return true;
      }
      return false;
    });
    if (found) return found;
  }
  return undefined;
}

function analyzeUpi(
  raw: string,
  signals: RiskSignal[],
  decodedFields: DecodedField[]
): { primaryIdentifier: string; entityType: 'upi' } {
  const isUri = /^upi:\/\//i.test(raw.trim());
  const params = isUri ? parseUpiUri(raw) : { pa: raw.trim() };
  const action = params._action || 'pay';
  const pa = (params.pa || '').trim();
  const pn = (params.pn || '').trim();
  const am = (params.am || '').trim();
  const cu = (params.cu || '').trim();
  const tn = (params.tn || '').trim();
  const mc = (params.mc || '').trim();
  const tr = (params.tr || '').trim();
  const urlParam = (params.url || '').trim();
  const mode = (params.mode || '').trim();

  decodedFields.push({
    label: 'Request Type',
    value: isUri ? `upi://${action}` : 'Bare UPI ID (VPA)',
    flagged: action === 'collect' || action === 'mandate',
    mono: true,
    note:
      action === 'mandate'
        ? 'Autopay mandate — authorizes recurring debits'
        : action === 'collect'
          ? 'Collect request — debits your account when approved'
          : undefined,
  });

  if (pa) {
    decodedFields.push({
      label: 'Payee VPA (pa)',
      value: pa,
      mono: true,
    });
  } else if (isUri) {
    addSignal(signals, {
      severity: 'warning',
      category: 'UPI Format',
      title: 'Missing Payee Address',
      explanation: 'This UPI link omits the required payee VPA (pa) parameter.',
      weight: 22,
    });
  }

  if (pn) {
    decodedFields.push({ label: 'Display Name (pn)', value: pn });
  }
  if (am) {
    const amountNum = Number(am);
    decodedFields.push({
      label: 'Pre-filled Amount (am)',
      value: `${cu || 'INR'} ${am}`,
      mono: true,
      flagged: Number.isFinite(amountNum) && amountNum >= 5000,
      note:
        Number.isFinite(amountNum) && amountNum >= 5000
          ? 'Verify you intentionally owe this exact amount'
          : undefined,
    });
  }
  if (tn) {
    decodedFields.push({ label: 'Transaction Note (tn)', value: tn });
  }
  if (mc) {
    decodedFields.push({ label: 'Merchant Code (mc)', value: mc, mono: true });
  } else if (isUri) {
    decodedFields.push({
      label: 'Merchant Code (mc)',
      value: 'Not provided',
      note: 'Typical for personal accounts; unusual for official bank or utility billing',
    });
  }
  if (tr) {
    decodedFields.push({ label: 'Reference ID (tr)', value: tr, mono: true });
  }
  if (mode) {
    decodedFields.push({ label: 'Mode', value: mode, mono: true });
  }
  if (urlParam) {
    decodedFields.push({ label: 'Callback URL (url)', value: urlParam, mono: true });
  }

  // Action-type checks
  if (action === 'mandate') {
    addSignal(signals, {
      severity: 'critical',
      category: 'UPI Mandate Trap',
      title: 'Recurring Autopay Mandate Link',
      explanation:
        'Approving a upi://mandate link authorizes automatic future deductions from your bank account — never accept one to receive refunds or prizes.',
      evidence: `upi://${action}`,
      weight: 48,
    });
  } else if (action === 'collect') {
    addSignal(signals, {
      severity: 'high',
      category: 'UPI Collect Request',
      title: 'Debit Collect Link Detected',
      explanation:
        'A collect link pulls money OUT of your account when you approve it with your UPI PIN. You never enter a PIN to receive money.',
      evidence: `upi://${action}`,
      weight: 34,
    });
  }

  // Handle & VPA checks
  const [localPart = '', handle = ''] = pa.toLowerCase().split('@');
  if (!handle) {
    addSignal(signals, {
      severity: 'warning',
      category: 'UPI Format',
      title: 'Incomplete UPI Handle',
      explanation: 'A valid UPI ID follows the pattern name@bankhandle.',
      evidence: pa || raw,
      weight: 20,
    });
  } else {
    const isKnownHandle = KNOWN_UPI_HANDLES.has(handle);
    if (!isKnownHandle) {
      const suspiciousHandleWord = /(refund|help|care|kyc|pay|support|bank|verify|cashback|claim|win|govt|official)/.test(
        handle
      );
      addSignal(signals, {
        severity: suspiciousHandleWord ? 'high' : 'warning',
        category: 'PSP Handle',
        title: suspiciousHandleWord
          ? 'Suspicious Spoofed Bank Handle'
          : 'Unrecognized UPI Provider Handle',
        explanation: suspiciousHandleWord
          ? `The handle @${handle} embeds trust words not used in standard NPCI bank handles.`
          : `The handle @${handle} is not on the common verified NPCI PSP list. Double-check the spelling before sending.`,
        evidence: `@${handle}`,
        weight: suspiciousHandleWord ? 36 : 18,
      });
    }
  }

  // Deceptive wording in note, display name, or VPA local part
  const combinedText = `${localPart} ${pn} ${tn}`.toLowerCase();
  const matchedDeception = COLLECT_DECEPTION_TERMS.filter((term) =>
    new RegExp(`\\b${term}\\b|${term.length >= 5 ? term : '\\b' + term + '\\b'}`, 'i').test(
      combinedText
    )
  );
  if (matchedDeception.length > 0) {
    const hasHighDeception = matchedDeception.some((w) =>
      ['cashback', 'refund', 'lottery', 'prize', 'kyc', 'receive', 'army', 'olx', 'arrest', 'bail', 'customs', 'winner'].includes(w)
    );
    addSignal(signals, {
      severity: hasHighDeception ? 'critical' : 'high',
      category: 'Payment Deception',
      title: 'Refund, Cashback, or Urgency Bait',
      explanation:
        'Fraudsters disguise outgoing payment requests as refunds, KYC verification, cashback, or prize claims. You never need to scan a QR or enter your UPI PIN to receive money.',
      evidence: matchedDeception.slice(0, 4).join(', '),
      weight: hasHighDeception ? 44 : 28,
    });
  }

  // Brand impersonation in display name or personal-looking local handle
  const matchedBrands = BRAND_KEYWORDS.filter((b) =>
    combinedText.replace(/[\s._-]/g, '').includes(b)
  );
  if (matchedBrands.length > 0 && !mc) {
    const looksPersonal =
      /\d{4,}/.test(localPart) ||
      /^(ramesh|suresh|rahul|amit|raj|kumar|sharma|verma|singh|patel|khan|helpdesk|care|support|verify|refund|kyc|pay)/.test(
        localPart
      );
    addSignal(signals, {
      severity: looksPersonal ? 'critical' : 'high',
      category: 'Brand Impersonation',
      title: `Claims "${matchedBrands[0].toUpperCase()}" Without Merchant Verification`,
      explanation:
        'This UPI link references a bank, utility, or government agency, yet has no verified merchant category code (mc). Official institutions never collect fines or KYC fees via personal handles.',
      evidence: pn || pa,
      weight: looksPersonal ? 42 : 28,
    });
  }

  // Display name vs VPA mismatch
  if (pn && localPart) {
    const pnWords = pn
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 4 && !['bank', 'care', 'help', 'desk', 'team', 'ltd', 'pvt', 'india', 'official', 'store'].includes(w));
    const localNormalized = localPart.replace(/[^a-z]/g, '');
    const claimsInstitution = matchedBrands.length > 0;
    const anyWordMatches = pnWords.some((w) => localNormalized.includes(w.slice(0, 4)));
    if (pnWords.length > 0 && !anyWordMatches && claimsInstitution) {
      addSignal(signals, {
        severity: 'high',
        category: 'Identity Mismatch',
        title: 'Display Name Does Not Match Payee ID',
        explanation: `The link shows "${pn}" in the label, but money actually goes to ${pa}. Always trust the bank-verified recipient name shown on your PIN screen.`,
        evidence: `${pn} → ${pa}`,
        weight: 30,
      });
    }
  }

  // Numeric spoofing / random digits in local part
  if (/\d{6,}/.test(localPart) && matchedBrands.length > 0) {
    addSignal(signals, {
      severity: 'warning',
      category: 'Handle Pattern',
      title: 'Personal Phone-Style Handle With Brand Claim',
      explanation:
        'Official corporate payment accounts rarely use long trailing phone numbers inside a UPI handle.',
      evidence: pa,
      weight: 16,
    });
  }

  // Pre-filled high amount warning
  const amountVal = Number(am);
  if (am && Number.isFinite(amountVal) && amountVal >= 10000) {
    addSignal(signals, {
      severity: matchedDeception.length > 0 || matchedBrands.length > 0 ? 'high' : 'warning',
      category: 'High Pre-Filled Amount',
      title: `Large Locked Amount (${cu || 'INR'} ${amountVal.toLocaleString('en-IN')})`,
      explanation:
        'High pre-filled amounts combined with urgent notes are common in advance-fee and "mistaken transfer" traps.',
      evidence: `${cu || 'INR'} ${am}`,
      weight: matchedDeception.length > 0 || matchedBrands.length > 0 ? 22 : 12,
    });
  }

  // Callback URL check
  if (urlParam) {
    const urlSignals: RiskSignal[] = [];
    analyzeUrlString(urlParam, urlSignals, []);
    for (const s of urlSignals) {
      addSignal(signals, {
        ...s,
        category: `Callback URL · ${s.category}`,
        weight: Math.min(s.weight, 28),
      });
    }
  }

  // Safe merchant heuristic info
  if (signals.length === 0 && mc && KNOWN_UPI_HANDLES.has(handle)) {
    addSignal(signals, {
      severity: 'info',
      category: 'Structure Check',
      title: 'Standard Merchant UPI Structure',
      explanation:
        'Contains a recognized PSP handle and a merchant category code (mc). Still verify the payee name on your UPI app before entering your PIN.',
      evidence: `mc=${mc} · @${handle}`,
      weight: 0,
    });
  }

  return { primaryIdentifier: pa || raw.trim(), entityType: 'upi' };
}

function analyzePhone(
  raw: string,
  callerClaim: CallerClaim,
  signals: RiskSignal[],
  decodedFields: DecodedField[]
): { primaryIdentifier: string; entityType: 'phone' } {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  const formatted = hasPlus ? `+${digits}` : digits;

  let countryCode = 'Unknown / Domestic';
  let localNumber = digits;
  let lineCategory = 'Unclassified';

  if (digits.startsWith('140') && digits.length >= 9 && digits.length <= 10) {
    countryCode = 'India (+91) Domestic Service';
    lineCategory = 'Telemarketing / Promotional Series (140)';
  } else if (digits.startsWith('1600') && digits.length >= 9 && digits.length <= 11) {
    countryCode = 'India (+91) Domestic Service';
    lineCategory = 'Regulated BFSI / Government Series (1600)';
  } else if ((digits.startsWith('1800') || digits.startsWith('1860')) && digits.length >= 10 && digits.length <= 11) {
    countryCode = 'India (+91) Toll-Free';
    lineCategory = 'Inbound Toll-Free (Legitimate banks rarely call OUT from 1800)';
  } else if (hasPlus && digits.startsWith('91') && digits.length === 12) {
    countryCode = 'India (+91)';
    localNumber = digits.slice(2);
    lineCategory = /^[6-9]/.test(localNumber) ? 'Standard Mobile Range' : 'Invalid Indian Mobile Prefix';
  } else if (!hasPlus && digits.length === 10) {
    countryCode = 'Likely India (10-digit)';
    lineCategory = /^[6-9]/.test(digits) ? 'Standard Mobile Range' : 'Invalid Indian Mobile Prefix';
  } else if (hasPlus && !digits.startsWith('91')) {
    const cc = digits.slice(0, digits.length > 12 ? 3 : digits.length > 10 ? 2 : 1);
    const knownCC: Record<string, string> = {
      '1': 'North America (+1)',
      '44': 'United Kingdom (+44)',
      '62': 'Indonesia (+62)',
      '63': 'Philippines (+63)',
      '84': 'Vietnam (+84)',
      '855': 'Cambodia (+855)',
      '92': 'Pakistan (+92)',
      '971': 'UAE (+971)',
      '234': 'Nigeria (+234)',
      '27': 'South Africa (+27)',
    };
    countryCode =
      knownCC[digits.slice(0, 3)] ||
      knownCC[digits.slice(0, 2)] ||
      knownCC[digits.slice(0, 1)] ||
      `International (+${cc})`;
    lineCategory = 'International / Possible VoIP Caller';
  } else {
    lineCategory = 'Non-Standard Length';
  }

  decodedFields.push(
    { label: 'Normalized Number', value: formatted, mono: true },
    { label: 'Digit Count', value: `${digits.length} digits`, mono: true },
    { label: 'Region / Prefix', value: countryCode },
    { label: 'Line Classification', value: lineCategory }
  );

  if (callerClaim && callerClaim !== 'unknown') {
    const claimLabels: Record<CallerClaim, string> = {
      unknown: 'Unspecified',
      bank: 'Bank / Card / KYC Desk',
      police: 'Police / CBI / Customs / TRAI',
      courier: 'Courier / FedEx / DHL',
      utility: 'Electricity / Gas Utility',
      tech_support: 'Tech Support / App Refund',
      relative: 'Friend / Relative in Emergency',
    };
    decodedFields.push({ label: 'Caller Claim Context', value: claimLabels[callerClaim] });
  }

  // Length / invalid format spoofing
  if (digits.length < 7 || digits.length > 15) {
    addSignal(signals, {
      severity: 'high',
      category: 'Caller-ID Spoofing',
      title: 'Abnormal Number Length',
      explanation:
        'Caller IDs shorter than 7 digits or longer than 15 digits frequently indicate VoIP spoofing or masked gateway calls.',
      evidence: formatted,
      weight: 40,
    });
  }

  // Repeating / sequential spoof pattern
  const tail = digits.slice(-10);
  if (
    /^(\d)\1{5,}$/.test(tail) ||
    /00000|11111|99999|123456|654321|012345/.test(tail)
  ) {
    addSignal(signals, {
      severity: 'critical',
      category: 'Caller-ID Spoofing',
      title: 'Synthetic / Repeating Spoof Pattern',
      explanation:
        'Repeating or sequential digit blocks are strongly associated with forged VoIP caller IDs.',
      evidence: formatted,
      weight: 50,
    });
  }

  // Invalid Indian mobile starting digit (skip regulated 140/1600/1800/1860 service series)
  const isSpecialServicePrefix =
    digits.startsWith('140') ||
    digits.startsWith('1600') ||
    digits.startsWith('1800') ||
    digits.startsWith('1860');
  if (
    !isSpecialServicePrefix &&
    ((hasPlus && digits.startsWith('91') && digits.length === 12) ||
      (!hasPlus && digits.length === 10)) &&
    /^[0-5]/.test(localNumber)
  ) {
    addSignal(signals, {
      severity: 'high',
      category: 'Caller-ID Spoofing',
      title: 'Invalid Domestic Mobile Prefix',
      explanation:
        'Valid Indian mobile numbers begin with 6, 7, 8, or 9. A leading 0–5 indicates a malformed or spoofed CLI header.',
      evidence: localNumber,
      weight: 42,
    });
  }

  // 140 telemarketing series
  if (digits.startsWith('140')) {
    const claimSensitive =
      callerClaim === 'bank' ||
      callerClaim === 'police' ||
      callerClaim === 'courier' ||
      callerClaim === 'utility';
    addSignal(signals, {
      severity: claimSensitive ? 'high' : 'warning',
      category: 'Call Series',
      title: '140 Promotional / Robocall Prefix',
      explanation: claimSensitive
        ? 'The 140 series is strictly for promotional marketing calls. Official police, KYC, or urgent security alerts do not come from 140 numbers.'
        : 'The 140 prefix belongs to registered bulk telemarketers — treat urgent account or loan claims skeptically.',
      evidence: formatted,
      weight: claimSensitive ? 44 : 20,
    });
  }

  // 1800 spoofed outbound
  if (digits.startsWith('1800') || digits.startsWith('1860')) {
    addSignal(signals, {
      severity: 'warning',
      category: 'Caller-ID Spoofing',
      title: 'Incoming Call Using Toll-Free Number',
      explanation:
        'Toll-free numbers (1800/1860) are designed for customers to dial IN. Fraudsters spoof them on outgoing calls to look like bank helplines. Hang up and dial the number printed on your card yourself.',
      evidence: formatted,
      weight: 34,
    });
  }

  // International caller claiming domestic authority
  const isInternational = hasPlus && !digits.startsWith('91');
  if (isInternational) {
    const isHighRiskClaim =
      callerClaim === 'police' ||
      callerClaim === 'bank' ||
      callerClaim === 'courier' ||
      callerClaim === 'utility';
    const highRiskCountry = /^(92|234|855|62|84|63)/.test(digits);
    addSignal(signals, {
      severity: isHighRiskClaim ? 'critical' : highRiskCountry ? 'high' : 'warning',
      category: 'International Origin',
      title: isHighRiskClaim
        ? 'International Number Impersonating Local Authority'
        : `Unusual International Origin (${countryCode})`,
      explanation: isHighRiskClaim
        ? 'Domestic banks, police, TRAI, customs, and local utilities never place official enforcement or KYC calls from foreign numbers.'
        : 'Calls from unexpected foreign country codes are commonly used for missed-call scams, WhatsApp video extortion, or fake courier threats.',
      evidence: countryCode,
      weight: isHighRiskClaim ? 52 : highRiskCountry ? 38 : 24,
    });
  }

  // Standard 10-digit mobile claiming official institution
  const isPersonalMobile =
    ((hasPlus && digits.startsWith('91') && digits.length === 12) ||
      (!hasPlus && digits.length === 10)) &&
    /^[6-9]/.test(localNumber);
  if (
    isPersonalMobile &&
    (callerClaim === 'bank' ||
      callerClaim === 'police' ||
      callerClaim === 'utility' ||
      callerClaim === 'tech_support')
  ) {
    addSignal(signals, {
      severity: 'high',
      category: 'Authority Mismatch',
      title: 'Personal Mobile Claiming Official Institution',
      explanation:
        'Banks, police, cyber cells, electricity boards, and official support desks do not call from personal 10-digit mobile numbers demanding OTPs, urgent bill payments, or video verification.',
      evidence: `${formatted} (${callerClaim.replace('_', ' ')})`,
      weight: 42,
    });
  }

  if (isPersonalMobile && callerClaim === 'relative') {
    addSignal(signals, {
      severity: 'warning',
      category: 'Family Emergency Check',
      title: 'Verify Unrecognized Number Before Sending Money',
      explanation:
        'AI voice-cloning and "new number" emergency scams target relatives. Hang up and call your family member directly on their saved old number.',
      evidence: formatted,
      weight: 26,
    });
  }

  if (digits.startsWith('1600')) {
    addSignal(signals, {
      severity: 'info',
      category: 'Call Series',
      title: 'Regulated 1600 Service Series',
      explanation:
        'India reserves 1600-series numbers for regulated banking and financial service calls — still never share an OTP, PIN, or CVV even on an incoming call.',
      evidence: formatted,
      weight: 0,
    });
  }

  return { primaryIdentifier: formatted, entityType: 'phone' };
}

function analyzeUrlString(
  rawUrl: string,
  signals: RiskSignal[],
  decodedFields: DecodedField[]
): { domain: string; riskLevel: RiskLevel } {
  let normalizedUrl = rawUrl.trim();
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = `https://${normalizedUrl}`;
  }

  let hostname = '';
  let protocol = 'https:';
  let pathname = '/';
  try {
    const parsed = new URL(normalizedUrl);
    hostname = parsed.hostname.toLowerCase();
    protocol = parsed.protocol;
    pathname = parsed.pathname;
  } catch {
    hostname = rawUrl.toLowerCase().split('/')[0];
  }

  const domain = hostname.replace(/^www\./, '');
  const tld = domain.split('.').pop() || '';
  const startsHttp = /^http:\/\//i.test(rawUrl.trim());
  const localSignals: RiskSignal[] = [];

  if (decodedFields.length === 0) {
    decodedFields.push(
      { label: 'Domain Host', value: domain, mono: true },
      { label: 'Protocol', value: startsHttp ? 'HTTP (Unencrypted)' : protocol.replace(':', '').toUpperCase(), flagged: startsHttp },
      { label: 'Top-Level Domain', value: `.${tld}`, mono: true, flagged: SUSPICIOUS_TLDS.has(tld) },
      { label: 'Path', value: pathname || '/', mono: true }
    );
  }

  if (URL_SHORTENERS.has(domain)) {
    localSignals.push({
      id: '',
      severity: 'warning',
      category: 'Hidden Destination',
      title: 'Shortened Link Masks Real Website',
      explanation: `Shorteners like ${domain} conceal where the link leads. Legitimate banks and utilities rarely use public short links for payment notices.`,
      evidence: domain,
      weight: 28,
    });
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(domain)) {
    localSignals.push({
      id: '',
      severity: 'critical',
      category: 'Suspicious Hosting',
      title: 'Raw IP Address Payment Link',
      explanation: 'Real banking and e-commerce portals use verified domain names, never bare IP addresses.',
      evidence: domain,
      weight: 50,
    });
  }

  if (domain.includes('xn--')) {
    localSignals.push({
      id: '',
      severity: 'critical',
      category: 'Lookalike Domain',
      title: 'Punycode / Homoglyph Domain Detected',
      explanation:
        'This domain uses encoded international characters (xn--) that visually mimic trusted English brand names.',
      evidence: domain,
      weight: 52,
    });
  }

  if (SUSPICIOUS_TLDS.has(tld)) {
    localSignals.push({
      id: '',
      severity: 'high',
      category: 'Domain Risk',
      title: `High-Abuse Domain Extension (.${tld})`,
      explanation: `Disposable extensions like .${tld} are frequently registered for short-lived phishing pages.`,
      evidence: domain,
      weight: 28,
    });
  }

  if (startsHttp) {
    localSignals.push({
      id: '',
      severity: 'warning',
      category: 'Transport Security',
      title: 'Unencrypted HTTP Link',
      explanation: 'Never enter passwords, card numbers, or OTPs on an http:// link without HTTPS.',
      evidence: rawUrl.slice(0, 60),
      weight: 18,
    });
  }

  if (/\.apk(\?|$|#)/i.test(rawUrl)) {
    localSignals.push({
      id: '',
      severity: 'critical',
      category: 'Malware Trap',
      title: 'Direct Android App (.apk) Download',
      explanation:
        'Direct .apk links sent via SMS or WhatsApp commonly install SMS-stealing banking trojans. Only install apps from official app stores.',
      evidence: rawUrl.slice(0, 64),
      weight: 60,
    });
  }

  const isOfficial = OFFICIAL_BANK_DOMAINS.some(
    (d) => domain === d || domain.endsWith(`.${d}`)
  );
  if (!isOfficial) {
    const matchedBrand = BRAND_KEYWORDS.filter((b) =>
      domain.replace(/[^a-z0-9]/g, '').includes(b)
    );
    const hasLureWord = /(kyc|update|verify|pan|reward|refund|bill|suspend|unlock|claim|login|secure|support|pay)/.test(
      `${domain} ${pathname}`.toLowerCase()
    );
    if (matchedBrand.length > 0) {
      localSignals.push({
        id: '',
        severity: hasLureWord ? 'critical' : 'high',
        category: 'Lookalike Domain',
        title: `Possible "${matchedBrand[0].toUpperCase()}" Impersonation Domain`,
        explanation: `The domain ${domain} contains a known brand or agency name but does not match its verified official domain.`,
        evidence: domain,
        weight: hasLureWord ? 48 : 34,
      });
    } else if (hasLureWord && (domain.split('-').length >= 3 || domain.split('.').length >= 4)) {
      localSignals.push({
        id: '',
        severity: 'high',
        category: 'Phishing Structure',
        title: 'Multi-Hyphen or Subdomain Phishing Pattern',
        explanation: 'Phishing kits often stack hyphens and action words (`kyc`, `verify`, `update`) to look urgent.',
        evidence: domain,
        weight: 30,
      });
    }
  } else {
    localSignals.push({
      id: '',
      severity: 'info',
      category: 'Verified Domain',
      title: 'Matches Official Known Domain',
      explanation: `${domain} matches a recognized institutional domain. Still confirm the exact address bar spelling in your browser.`,
      evidence: domain,
      weight: 0,
    });
  }

  let total = 0;
  for (const s of localSignals) {
    addSignal(signals, {
      severity: s.severity,
      category: s.category,
      title: s.title,
      explanation: s.explanation,
      evidence: s.evidence,
      weight: s.weight,
    });
    total += s.weight;
  }

  return { domain, riskLevel: classifyRiskLevel(Math.min(100, total)) };
}

function analyzeMessage(
  raw: string,
  signals: RiskSignal[],
  decodedFields: DecodedField[],
  extractedEntities: ExtractedEntity[],
  watchlist: WatchlistEntry[]
): {
  primaryIdentifier: string;
  watchlistMatch?: WatchlistEntry;
} {
  const lower = raw.toLowerCase();

  const rules: Array<{
    category: string;
    title: string;
    severity: 'warning' | 'high' | 'critical';
    weight: number;
    explanation: string;
    patterns: RegExp[];
  }> = [
    {
      category: 'Authority Impersonation',
      title: 'Government, Police, or Bank Impersonation',
      severity: 'high',
      weight: 28,
      explanation:
        'Scammers pose as RBI, CBI, Police, Customs, TRAI, Electricity Boards, or major banks to trigger instant compliance.',
      patterns: [
        /\b(rbi|cbi|ed|narcotics|ncb|customs|cyber\s*cell|police|supreme\s*court|high\s*court|trai|income\s*tax|uidai|aadhaar|pan\s*card|sbi|hdfc|icici|axis\s*bank|fedex|dhl|electricity\s*(?:board|officer|department)|bescom|mahavitaran|bses|tata\s*power)\b/i,
      ],
    },
    {
      category: 'Digital Arrest / Threat',
      title: 'Coercive Legal Threat or "Digital Arrest" Script',
      severity: 'critical',
      weight: 44,
      explanation:
        'Indian law enforcement has NO concept of "digital arrest" or interrogations over WhatsApp/Skype video calls. Disconnect immediately.',
      patterns: [
        /\b(digital\s*arrest|arrest\s*warrant|non[- ]?bailable|fir\s*(?:filed|registered)|money\s*laundering|illegal\s*parcel|drugs?\s*found|mdma|passport\s*(?:seized|misused)|court\s*summons|narcotic)\b/i,
      ],
    },
    {
      category: 'Urgency Pressure',
      title: 'Artificial Deadline or Account Suspension Threat',
      severity: 'high',
      weight: 24,
      explanation:
        'Creating panic ("within 2 hours", "blocked tonight") stops victims from pausing to verify with their real bank or utility app.',
      patterns: [
        /\b(blocked\s+(?:today|tonight|within|in\s+\d+)|suspended\s+(?:today|tonight|immediately|within)|disconnected?\s+(?:tonight|today|at\s+\d+|in\s+\d+)|power\s+cut|last\s+warning|final\s+notice|urgent\s+action|immediate(?:ly)?|within\s+\d+\s*(?:min|mins|minute|minutes|hour|hours|hr|hrs)|sim\s+(?:will\s+be\s+)?(?:deactivated|blocked)|kyc\s+(?:expired|pending|suspended|update))\b/i,
      ],
    },
    {
      category: 'Credential Harvesting',
      title: 'Requests OTP, UPI PIN, Card, or ID Details',
      severity: 'critical',
      weight: 44,
      explanation:
        'Banks, support agents, and buyers NEVER ask for your OTP, UPI PIN, CVV, or netbanking password over call or chat.',
      patterns: [
        /\b(share\s+(?:your\s+|the\s+)?(?:otp|pin|cvv|password|code)|enter\s+(?:your\s+)?(?:upi\s*)?pin\s+to\s+receive|send\s+(?:your\s+)?(?:aadhaar|pan|cvv|otp)|tell\s+me\s+the\s+(?:otp|code)|scan\s+(?:this\s+|the\s+)?qr\s+(?:code\s+)?to\s+(?:receive|get|accept))\b/i,
      ],
    },
    {
      category: 'Remote Access Trap',
      title: 'Screen-Sharing or Remote-Control App Request',
      severity: 'critical',
      weight: 48,
      explanation:
        'Installing AnyDesk, TeamViewer, QuickSupport, or RustDesk gives scammers full live access to your banking apps and OTP notifications.',
      patterns: [
        /\b(anydesk|any\s*desk|teamviewer|team\s*viewer|quicksupport|quick\s*support|rustdesk|screen\s*share|share\s+(?:your\s+)?screen|download\s+[^\n]{0,20}\.apk|apk\s+file)\b/i,
      ],
    },
    {
      category: 'Secrecy & Isolation',
      title: 'Demands Secrecy or Continuous Video Surveillance',
      severity: 'critical',
      weight: 38,
      explanation:
        'Telling you not to inform family or to stay on a video call is a hallmark isolation tactic used to prevent outside intervention.',
      patterns: [
        /\b(do\s*n['’]?t\s+tell\s+anyone|don['’]?t\s+inform\s+(?:your\s+)?(?:family|anyone|friends|police)|stay\s+on\s+(?:the\s+)?(?:call|video|line|skype)|confidential\s+(?:investigation|case)|not\s+disconnect\s+(?:the\s+)?call|keep\s+camera\s+on)\b/i,
      ],
    },
    {
      category: 'Payment / Bait Lure',
      title: 'Guaranteed Returns, Task Job, or Cashback Bait',
      severity: 'high',
      weight: 30,
      explanation:
        'Unsolicited cashback links, Telegram "like/review" task jobs, and guaranteed-return investment schemes routinely escalate into large advance-fee losses.',
      patterns: [
        /\b(cashback|lottery|won\s+(?:rs\.?|inr|₹|\$)|lucky\s+winner|double\s+(?:your\s+)?money|guaranteed\s+returns?|part[- ]?time\s+job|daily\s+(?:income|earning)|telegram\s+(?:group|channel|task)|prepaid\s+task|clearance\s+fee|refundable\s+(?:deposit|fee|amount)|verification\s+(?:transfer|amount|payment)|safe\s+account|rbi\s+vault)\b/i,
      ],
    },
  ];

  for (const rule of rules) {
    let matchedSnippet: string | undefined;
    for (const pattern of rule.patterns) {
      const m = raw.match(pattern);
      if (m) {
        matchedSnippet = m[0];
        break;
      }
    }
    if (matchedSnippet) {
      addSignal(signals, {
        severity: rule.severity,
        category: rule.category,
        title: rule.title,
        explanation: rule.explanation,
        evidence: matchedSnippet,
        weight: rule.weight,
      });
    }
  }

  // Extract embedded UPI links / VPAs
  const upiMatches = Array.from(new Set(raw.match(UPI_REGEX) || []));
  const urlMatchesRaw = Array.from(new Set(raw.match(URL_REGEX) || []));
  const upiUriMatches = Array.from(new Set(raw.match(/upi:\/\/[^\s<>()"']+/gi) || []));
  const phoneMatches = Array.from(new Set(raw.match(PHONE_IN_TEXT_REGEX) || []))
    .map((p) => p.trim())
    .filter((p) => {
      const d = p.replace(/\D/g, '');
      return d.length >= 10 && d.length <= 13;
    });

  // Check watchlist across extracted entities
  const watchCandidates: Array<{ value: string; type: 'upi' | 'phone' | 'domain' }> = [];

  for (const uri of upiUriMatches) {
    const subSignals: RiskSignal[] = [];
    const { primaryIdentifier } = analyzeUpi(uri, subSignals, []);
    const subScore = Math.min(100, subSignals.reduce((acc, s) => acc + s.weight, 0));
    extractedEntities.push({
      type: 'upi',
      value: primaryIdentifier,
      riskLevel: classifyRiskLevel(subScore),
      summary: subSignals[0]?.title || 'Embedded UPI link',
    });
    watchCandidates.push({ value: primaryIdentifier, type: 'upi' });
    for (const s of subSignals) {
      addSignal(signals, {
        ...s,
        category: `Embedded UPI · ${s.category}`,
        weight: Math.min(s.weight, 30),
      });
    }
  }

  for (const vpa of upiMatches) {
    // Filter out obvious emails unless domain isn't standard webmail or looks like UPI handle
    const handle = vpa.split('@')[1]?.toLowerCase() || '';
    const isLikelyEmail =
      /\.(com|org|net|in|co|io|gov|edu)$/.test(handle) ||
      ['gmail', 'yahoo', 'outlook', 'hotmail', 'icloud', 'proton'].some((e) =>
        handle.includes(e)
      );
    if (isLikelyEmail) continue;
    if (extractedEntities.some((e) => e.value.toLowerCase() === vpa.toLowerCase())) {
      continue;
    }
    const subSignals: RiskSignal[] = [];
    analyzeUpi(vpa, subSignals, []);
    const subScore = Math.min(100, subSignals.reduce((acc, s) => acc + s.weight, 0));
    extractedEntities.push({
      type: 'upi',
      value: vpa,
      riskLevel: classifyRiskLevel(subScore),
      summary: subSignals[0]?.title || 'UPI handle found in text',
    });
    watchCandidates.push({ value: vpa, type: 'upi' });
    for (const s of subSignals) {
      if (s.weight > 0) {
        addSignal(signals, {
          ...s,
          category: `Embedded UPI · ${s.category}`,
          weight: Math.min(s.weight, 24),
        });
      }
    }
  }

  for (const url of urlMatchesRaw.slice(0, 4)) {
    // Skip fragments that are actually part of email addresses or UPI URIs
    if (/^upi:\/\//i.test(url)) continue;
    if (raw.includes(`@${url}`)) continue;
    const subSignals: RiskSignal[] = [];
    const { domain, riskLevel } = analyzeUrlString(url, subSignals, []);
    if (extractedEntities.some((e) => e.type === 'url' && e.value === domain)) continue;
    extractedEntities.push({
      type: 'url',
      value: domain,
      riskLevel,
      summary: subSignals[0]?.title || 'Web link found in text',
    });
    watchCandidates.push({ value: domain, type: 'domain' });
    for (const s of subSignals) {
      if (s.weight > 0) {
        addSignal(signals, {
          ...s,
          category: `Embedded Link · ${s.category}`,
          weight: Math.min(s.weight, 28),
        });
      }
    }
  }

  for (const phone of phoneMatches.slice(0, 3)) {
    const norm = normalizeEntityValue(phone, 'phone');
    if (extractedEntities.some((e) => e.type === 'phone' && normalizeEntityValue(e.value, 'phone') === norm)) {
      continue;
    }
    const subSignals: RiskSignal[] = [];
    analyzePhone(phone, 'unknown', subSignals, []);
    const subScore = Math.min(100, subSignals.reduce((acc, s) => acc + s.weight, 0));
    extractedEntities.push({
      type: 'phone',
      value: phone,
      riskLevel: classifyRiskLevel(subScore),
      summary: subSignals[0]?.title || 'Phone number referenced in text',
    });
    watchCandidates.push({ value: phone, type: 'phone' });
  }

  decodedFields.push(
    { label: 'Message Length', value: `${raw.trim().length} characters`, mono: true },
    {
      label: 'Embedded Entities',
      value:
        extractedEntities.length > 0
          ? `${extractedEntities.length} found (${extractedEntities.map((e) => e.type.toUpperCase()).join(', ')})`
          : 'None detected',
    },
    {
      label: 'Trigger Categories',
      value: signals.length > 0 ? `${new Set(signals.map((s) => s.category.split(' · ')[0])).size} risk categories` : '0',
      mono: true,
    }
  );

  // Check if message contains zero scam indicators
  if (lower.length > 0 && signals.length === 0) {
    addSignal(signals, {
      severity: 'info',
      category: 'Content Check',
      title: 'No Common Scam Phrases Matched',
      explanation:
        'This text did not match common impersonation, urgency, credential-theft, or suspicious-link patterns. Still verify unexpected money requests directly.',
      weight: 0,
    });
  }

  const snippet = raw.trim().replace(/\s+/g, ' ');
  const primaryIdentifier =
    extractedEntities[0]?.value ||
    (snippet.length > 52 ? `${snippet.slice(0, 52)}…` : snippet);

  const watchlistMatch = checkWatchlistMatch(watchlist, watchCandidates);
  return { primaryIdentifier, watchlistMatch };
}

function buildNextSteps(
  detectedType: DetectedType,
  riskLevel: RiskLevel
): string[] {
  if (riskLevel === 'low') {
    return [
      'Confirm the bank-registered recipient name inside your UPI app before entering your PIN.',
      'For large or first-time payments, send a small test transfer or confirm by calling a saved number.',
      'Never share OTPs or approve unexpected collect notifications.',
    ];
  }

  if (detectedType === 'upi') {
    return [
      'Do not enter your UPI PIN or approve any collect/mandate prompt — you never need a PIN to receive money.',
      'Close the payment link and verify the merchant directly inside their official app.',
      'Block this UPI ID on your watchlist and report fraud attempts via the 1930 helpline or cybercrime.gov.in.',
    ];
  }

  if (detectedType === 'call') {
    return [
      'Hang up immediately without arguing, confirming personal details, or pressing dial-pad keys.',
      'If the caller claimed to be your bank or utility, call back using the official number on the back of your card or paper bill.',
      'Do not join WhatsApp or Skype video calls with unknown callers claiming to be police or customs.',
    ];
  }

  if (detectedType === 'url') {
    return [
      'Do not open the link, log in, or install any `.apk` file offered on the page.',
      'Visit the institution directly by typing its official domain or opening its verified mobile app.',
      'If you already entered credentials, immediately change your password and alert your bank to freeze affected cards.',
    ];
  }

  return [
    'Stop replying and do not click embedded links, dial listed phone numbers, or transfer "verification" funds.',
    'If the message mentions a family member, electricity bill, or bank block, verify independently through a trusted saved number.',
    'Report financial cyber fraud immediately by dialing 1930 or filing at cybercrime.gov.in.',
  ];
}

export function analyzeInput(
  rawInput: string,
  mode: CheckMode = 'auto',
  watchlist: WatchlistEntry[] = [],
  callerClaim: CallerClaim = 'unknown',
  communityReports: RegionalIncident[] = []
): AnalysisResult {
  const cleaned = rawInput.trim();
  const detectedType: DetectedType =
    mode === 'auto' ? detectInputType(cleaned) : mode === 'upi' ? 'upi' : mode === 'call' ? 'call' : 'message';

  const signals: RiskSignal[] = [];
  const decodedFields: DecodedField[] = [];
  const extractedEntities: ExtractedEntity[] = [];
  let primaryIdentifier = cleaned;
  let watchlistMatch: WatchlistEntry | undefined;

  if (detectedType === 'upi') {
    const res = analyzeUpi(cleaned, signals, decodedFields);
    primaryIdentifier = res.primaryIdentifier;
    watchlistMatch = checkWatchlistMatch(watchlist, [
      { value: primaryIdentifier, type: 'upi' },
    ]);
  } else if (detectedType === 'call') {
    const res = analyzePhone(cleaned, callerClaim, signals, decodedFields);
    primaryIdentifier = res.primaryIdentifier;
    watchlistMatch = checkWatchlistMatch(watchlist, [
      { value: primaryIdentifier, type: 'phone' },
    ]);
  } else if (detectedType === 'url') {
    const res = analyzeUrlString(cleaned, signals, decodedFields);
    primaryIdentifier = res.domain;
    watchlistMatch = checkWatchlistMatch(watchlist, [
      { value: res.domain, type: 'domain' },
    ]);
  } else {
    const res = analyzeMessage(cleaned, signals, decodedFields, extractedEntities, watchlist);
    primaryIdentifier = res.primaryIdentifier;
    watchlistMatch = res.watchlistMatch;
  }

  // Cross-check against known scam database and live community alerts
  const dbMatches = matchScamDatabases(cleaned, communityReports);
  for (const match of dbMatches.slice(0, 4)) {
    const isVerified =
      match.source === 'reference_db' || match.source === 'community_verified';
    addSignal(signals, {
      severity: match.severity === 'critical' || isVerified ? 'critical' : 'high',
      category:
        match.source === 'reference_db'
          ? 'Known Scam DB'
          : match.source === 'community_verified'
            ? 'Community Verified'
            : 'Community Alert',
      title: match.title,
      explanation: match.summary,
      evidence: match.matchedValue,
      weight:
        match.source === 'reference_db'
          ? 75
          : match.source === 'community_verified'
            ? 68
            : 44,
    });
  }

  let rawScore = signals.reduce((sum, s) => sum + s.weight, 0);

  if (dbMatches.some((m) => m.source === 'reference_db')) {
    rawScore = Math.max(rawScore, 88);
  } else if (dbMatches.some((m) => m.source === 'community_verified')) {
    rawScore = Math.max(rawScore, 82);
  } else if (dbMatches.length > 0) {
    rawScore = Math.max(rawScore, 52);
  }

  if (watchlistMatch?.status === 'blocked') {
    addSignal(signals, {
      severity: 'critical',
      category: 'Watchlist',
      title: 'On Your Blocked Watchlist',
      explanation: `You previously blocked ${watchlistMatch.value} (${watchlistMatch.label}).`,
      evidence: watchlistMatch.value,
      weight: 85,
    });
    rawScore = Math.max(rawScore, 92);
  } else if (watchlistMatch?.status === 'trusted') {
    addSignal(signals, {
      severity: 'info',
      category: 'Watchlist',
      title: 'On Your Trusted List',
      explanation: `Matches trusted entry "${watchlistMatch.label}". Keep verifying if any unusual link or urgent demand appears.`,
      evidence: watchlistMatch.value,
      weight: 0,
    });
    if (rawScore < 45 && dbMatches.length === 0) {
      rawScore = Math.max(0, rawScore - 15);
    }
  }

  const score = Math.min(100, Math.round(rawScore));
  const riskLevel = classifyRiskLevel(score);
  const verdict = buildVerdictCopy(
    riskLevel,
    detectedType,
    watchlistMatch?.status === 'blocked'
  );

  // Sort signals: watchlist & database matches first, then critical -> high -> warning -> info
  const order: Record<string, number> = { critical: 0, high: 1, warning: 2, info: 3 };
  signals.sort((a, b) => {
    const priority = (s: RiskSignal) =>
      s.category === 'Watchlist' && s.severity === 'critical'
        ? -2
        : s.category === 'Known Scam DB' || s.category === 'Community Verified'
          ? -1
          : 0;
    const pa = priority(a);
    const pb = priority(b);
    if (pa !== pb) return pa - pb;
    return (order[a.severity] ?? 4) - (order[b.severity] ?? 4);
  });

  return {
    id: createId(),
    timestamp: new Date().toISOString(),
    rawInput: cleaned,
    detectedType,
    primaryIdentifier,
    callerClaim: detectedType === 'call' ? callerClaim : undefined,
    score,
    riskLevel,
    verdictTitle: verdict.title,
    verdictAction: verdict.action,
    summary: verdict.summary,
    signals,
    decodedFields,
    extractedEntities,
    nextSteps: buildNextSteps(detectedType, riskLevel),
    databaseMatchCount: dbMatches.length,
    watchlistMatch: watchlistMatch
      ? {
          id: watchlistMatch.id,
          status: watchlistMatch.status,
          value: watchlistMatch.value,
          label: watchlistMatch.label,
        }
      : undefined,
  };
}

export function formatReportText(result: AnalysisResult): string {
  const lines = [
    `ClearPay Guard — Pre-Transaction Risk Check`,
    `Type: ${result.detectedType.toUpperCase()}`,
    `Identifier: ${result.primaryIdentifier}`,
    `Risk Score: ${result.score}/100 (${result.riskLevel.toUpperCase()})`,
    `Verdict: ${result.verdictTitle} — ${result.verdictAction}`,
    ``,
    `Summary: ${result.summary}`,
  ];

  const activeSignals = result.signals.filter((s) => s.severity !== 'info');
  if (activeSignals.length > 0) {
    lines.push(``, `Flagged Signals:`);
    for (const s of activeSignals) {
      lines.push(
        `- [${s.severity.toUpperCase()}] ${s.title}${s.evidence ? ` ("${s.evidence}")` : ''}`
      );
    }
  }

  lines.push(``, `Recommended Next Steps:`);
  result.nextSteps.forEach((step, idx) => {
    lines.push(`${idx + 1}. ${step}`);
  });

  lines.push(
    ``,
    `Emergency Helpline: 1930 · National Cyber Crime Portal: https://cybercrime.gov.in`
  );
  return lines.join('\n');
}
