export interface PspRegistryEntry {
  handle: string;
  institution: string;
  appName: string;
}

export interface FraudDbEntry {
  id: string;
  type: 'upi' | 'phone' | 'domain' | 'sender';
  value: string;
  category: string;
  tactic: string;
  severity: 'high' | 'critical';
  summary: string;
}

export interface ImpersonationTactic {
  id: string;
  name: string;
  targetBrand: string;
  pattern: RegExp;
  severity: 'warning' | 'high' | 'critical';
  explanation: string;
  officialRule: string;
}

export const PSP_REGISTRY: Record<string, PspRegistryEntry> = {
  okicici: { handle: 'okicici', institution: 'ICICI Bank', appName: 'Google Pay' },
  okhdfcbank: { handle: 'okhdfcbank', institution: 'HDFC Bank', appName: 'Google Pay' },
  okaxis: { handle: 'okaxis', institution: 'Axis Bank', appName: 'Google Pay' },
  oksbi: { handle: 'oksbi', institution: 'State Bank of India', appName: 'Google Pay' },
  ybl: { handle: 'ybl', institution: 'YES Bank', appName: 'PhonePe' },
  ibl: { handle: 'ibl', institution: 'ICICI Bank', appName: 'PhonePe' },
  axl: { handle: 'axl', institution: 'Axis Bank', appName: 'PhonePe' },
  paytm: { handle: 'paytm', institution: 'Paytm Payments Bank / Partner', appName: 'Paytm' },
  ptyes: { handle: 'ptyes', institution: 'YES Bank', appName: 'Paytm' },
  ptaxis: { handle: 'ptaxis', institution: 'Axis Bank', appName: 'Paytm' },
  pthdfc: { handle: 'pthdfc', institution: 'HDFC Bank', appName: 'Paytm' },
  ptsbi: { handle: 'ptsbi', institution: 'State Bank of India', appName: 'Paytm' },
  apl: { handle: 'apl', institution: 'Axis Bank', appName: 'Amazon Pay' },
  upi: { handle: 'upi', institution: 'NPCI BHIM', appName: 'BHIM' },
  sbi: { handle: 'sbi', institution: 'State Bank of India', appName: 'YONO SBI' },
  icici: { handle: 'icici', institution: 'ICICI Bank', appName: 'iMobile Pay' },
  hdfcbank: { handle: 'hdfcbank', institution: 'HDFC Bank', appName: 'PayZapp / HDFC' },
  kotak: { handle: 'kotak', institution: 'Kotak Mahindra Bank', appName: 'Kotak 811' },
  fbl: { handle: 'fbl', institution: 'Federal Bank', appName: 'FedMobile' },
  barodampay: { handle: 'barodampay', institution: 'Bank of Baroda', appName: 'bob World' },
  pnb: { handle: 'pnb', institution: 'Punjab National Bank', appName: 'PNB One' },
  indus: { handle: 'indus', institution: 'IndusInd Bank', appName: 'IndusMobile' },
  rbl: { handle: 'rbl', institution: 'RBL Bank', appName: 'RBL MoBank' },
  yesbank: { handle: 'yesbank', institution: 'YES Bank', appName: 'YES Pay' },
  idfcfirst: { handle: 'idfcfirst', institution: 'IDFC FIRST Bank', appName: 'IDFC FIRST' },
  jupiteraxis: { handle: 'jupiteraxis', institution: 'Axis Bank', appName: 'Jupiter' },
  naviaxis: { handle: 'naviaxis', institution: 'Axis Bank', appName: 'Navi' },
  freecharge: { handle: 'freecharge', institution: 'Axis Bank', appName: 'Freecharge' },
  mobikwik: { handle: 'mobikwik', institution: 'MobiKwik Partner Bank', appName: 'MobiKwik' },
  amazonpay: { handle: 'amazonpay', institution: 'Amazon Pay Partner', appName: 'Amazon Pay' },
  cred: { handle: 'cred', institution: 'CRED Partner Bank', appName: 'CRED' },
  slice: { handle: 'slice', institution: 'slice Small Finance Bank', appName: 'slice' },
  superyes: { handle: 'superyes', institution: 'YES Bank', appName: 'super.money' },
};

export const MCC_DIRECTORY: Record<string, string> = {
  '4111': 'Local & Suburban Commuter Transport',
  '4121': 'Taxicabs & Rideshare',
  '4814': 'Telecommunication Services',
  '4900': 'Utilities — Electric, Gas, Water',
  '5311': 'Department Stores',
  '5411': 'Grocery Stores & Supermarkets',
  '5499': 'Misc Food & Convenience Stores',
  '5541': 'Service Stations & Fuel',
  '5651': 'Family Clothing Stores',
  '5732': 'Electronics Stores',
  '5812': 'Restaurants & Dining',
  '5814': 'Fast Food & Cafes',
  '5912': 'Drug Stores & Pharmacies',
  '5942': 'Book Stores',
  '5999': 'General Retail / Specialty Merchant',
  '6012': 'Financial Institutions & Banking',
  '6300': 'Insurance Sales & Premiums',
  '7011': 'Hotels, Lodging & Resorts',
  '7399': 'Business Services',
  '8011': 'Doctors & Clinics',
  '8062': 'Hospitals',
  '8299': 'Education & Training',
  '8999': 'Professional Services',
  '9311': 'Tax Payments (Government)',
  '9399': 'Government Services',
};

export const KNOWN_BANK_DLT_HEADERS: Record<string, string> = {
  SBIINB: 'State Bank of India',
  SBIPSG: 'State Bank of India',
  SBMSMS: 'State Bank of India',
  CBSSBI: 'State Bank of India',
  HDFCBK: 'HDFC Bank',
  HDFCCC: 'HDFC Bank Cards',
  ICICIB: 'ICICI Bank',
  ICICIT: 'ICICI Bank',
  AXISBK: 'Axis Bank',
  KOTAKB: 'Kotak Mahindra Bank',
  PNBSMS: 'Punjab National Bank',
  BOIIND: 'Bank of India',
  BOBTXN: 'Bank of Baroda',
  CANBNK: 'Canara Bank',
  YESBNK: 'YES Bank',
  IDFCFB: 'IDFC FIRST Bank',
  INDBNK: 'IndusInd Bank',
  RBISAY: 'Reserve Bank of India',
  NPCIUP: 'NPCI',
  PYTM: 'Paytm',
  PHNPE: 'PhonePe',
  AIRTEL: 'Airtel',
  JIOINF: 'Jio',
  BESCOM: 'BESCOM Electricity',
  INCPAY: 'Income Tax Department',
};

export const REFERENCE_FRAUD_DB: FraudDbEntry[] = [
  {
    id: 'fdb-1',
    type: 'upi',
    value: 'ramesh.helpdesk9821@oksbii',
    category: 'UPI Refund Trap',
    tactic: 'Fake SBI cashback/refund link with lookalike @oksbii handle',
    severity: 'critical',
    summary: 'Flagged in reference scam pattern database for fake cashback debit requests.',
  },
  {
    id: 'fdb-2',
    type: 'upi',
    value: 'cybercell.verify@ybl',
    category: 'Digital Arrest Extortion',
    tactic: 'Impersonates cyber cell verification desk demanding deposit',
    severity: 'critical',
    summary: 'Known specimen pattern used inside fake police/CBI video call scripts.',
  },
  {
    id: 'fdb-3',
    type: 'upi',
    value: 'olxbuyer.army9912@paytmrefund',
    category: 'Marketplace Advance Scam',
    tactic: 'Poses as armed forces buyer sending collect/refund link',
    severity: 'critical',
    summary: 'Documented OLX/Quikr advance-payment fraud pattern.',
  },
  {
    id: 'fdb-4',
    type: 'upi',
    value: 'rbi.safeaccount@ybl',
    category: 'Safe Account Scam',
    tactic: 'Claims victim must move savings to a fake RBI verification account',
    severity: 'critical',
    summary: 'Government agencies and RBI never hold personal funds in verification accounts.',
  },
  {
    id: 'fdb-5',
    type: 'upi',
    value: 'quickcash.prize@yblbank',
    category: 'Mandate / Prize Trap',
    tactic: 'Recurring autopay mandate disguised as prize claim',
    severity: 'critical',
    summary: 'Spoofed handle combined with upi://mandate recurring debit link.',
  },
  {
    id: 'fdb-6',
    type: 'phone',
    value: '+923000000012',
    category: 'Authority Spoofing',
    tactic: 'International spoofed number posing as customs or police',
    severity: 'critical',
    summary: 'Synthetic repeating digits with foreign country code claiming domestic authority.',
  },
  {
    id: 'fdb-7',
    type: 'phone',
    value: '+442012345678',
    category: 'Customs IVR Scam',
    tactic: 'Sequential spoofed UK prefix running FedEx/DHL seizure robocall',
    severity: 'critical',
    summary: 'Matches documented automated parcel-seizure impersonation calls.',
  },
  {
    id: 'fdb-8',
    type: 'phone',
    value: '+919821000011',
    category: 'Utility Cut-Off Scam',
    tactic: 'Personal mobile posing as electricity board officer',
    severity: 'high',
    summary: 'Referenced in late-night power disconnection SMS phishing campaigns.',
  },
  {
    id: 'fdb-9',
    type: 'phone',
    value: '1408823410',
    category: 'Bulk Robocall Spoof',
    tactic: 'Promotional 140 prefix impersonating urgent bank security call',
    severity: 'high',
    summary: '140 series is reserved strictly for commercial telemarketing.',
  },
  {
    id: 'fdb-10',
    type: 'domain',
    value: 'sbi-kyc-update-alert.xyz',
    category: 'Banking Phishing',
    tactic: 'Lookalike SBI KYC portal harvesting netbanking credentials and OTPs',
    severity: 'critical',
    summary: 'High-abuse .xyz domain impersonating State Bank of India.',
  },
  {
    id: 'fdb-11',
    type: 'domain',
    value: 'hdfc-kyc-update.xyz',
    category: 'Banking Phishing',
    tactic: 'Fake HDFC PAN/KYC suspension login page',
    severity: 'critical',
    summary: 'Lookalike domain mimicking HDFC Bank account verification.',
  },
  {
    id: 'fdb-12',
    type: 'domain',
    value: 'bescom-bill-update.xyz',
    category: 'Malware / Utility Phishing',
    tactic: 'Distributes Android .apk trojan under fake bill receipt link',
    severity: 'critical',
    summary: 'Known specimen utility-bill malware distribution domain.',
  },
  {
    id: 'fdb-13',
    type: 'domain',
    value: 'cbi-clearance-verify.xyz',
    category: 'Authority Phishing',
    tactic: 'Fake clearance payment portal linked from digital arrest scripts',
    severity: 'critical',
    summary: 'Non-government domain imitating CBI.',
  },
  {
    id: 'fdb-14',
    type: 'sender',
    value: 'SBI-KYC',
    category: 'Spoofed SMS Header',
    tactic: 'Non-DLT custom header mimicking SBI KYC alert',
    severity: 'critical',
    summary: 'Official Indian transactional bank headers follow the XX-XXXXXX format.',
  },
  {
    id: 'fdb-15',
    type: 'sender',
    value: 'HDFC-ALERT',
    category: 'Spoofed SMS Header',
    tactic: 'Malformed banking sender label without registered operator prefix',
    severity: 'high',
    summary: 'Legitimate HDFC Bank alerts use registered headers such as HDFCBK.',
  },
];

export const BANKING_IMPERSONATION_TACTICS: ImpersonationTactic[] = [
  {
    id: 'tac-kyc-pan',
    name: 'KYC / PAN Suspension Phishing',
    targetBrand: 'Major Retail Banks',
    pattern: /\b(pan\s*card|yono|netbanking|debit\s*card|account)\b[\s\S]{0,45}\b(suspend|block|deactivat|expir|update\s+kyc|kyc\s+(?:pending|expir|suspend))\b|\bkyc\s+(?:pending|expired|update|suspended)\b/i,
    severity: 'critical',
    explanation: 'Banks threaten sudden suspension only in phishing lures to push victims onto lookalike login pages.',
    officialRule: 'Update KYC only inside your bank’s official app or at a physical branch.',
  },
  {
    id: 'tac-reward-points',
    name: 'Expiring Reward Points / Cashback Lure',
    targetBrand: 'Credit Cards & Wallets',
    pattern: /\b(reward\s*points?|credit\s*card\s*points?|bonus\s*points?)\b[\s\S]{0,40}\b(expir|redeem|claim|convert|cash|rs\.?|₹)\b/i,
    severity: 'high',
    explanation: 'Fake expiry texts collect card numbers and OTPs via phishing portals pretending to redeem points.',
    officialRule: 'Redeem card points exclusively inside your card issuer’s verified app.',
  },
  {
    id: 'tac-digital-arrest',
    name: 'Digital Arrest / Safe-Account Transfer',
    targetBrand: 'RBI / CBI / Police / Customs',
    pattern: /\b(digital\s*arrest|safe\s*account|rbi\s*vault|money\s*laundering|illegal\s*parcel|arrest\s*warrant|narcotics?|stay\s+on\s+(?:skype|video|call))\b/i,
    severity: 'critical',
    explanation: 'Extortion script posing as enforcement officers who demand transfers into a fake "RBI verification" account.',
    officialRule: 'There is no digital arrest in India; disconnect immediately and dial 1930.',
  },
  {
    id: 'tac-fastag-toll',
    name: 'FASTag / Toll / Challan Impersonation',
    targetBrand: 'NHAI / Traffic Police',
    pattern: /\b(fastag|e[- ]?challan|traffic\s*challan|toll\s*(?:tax|unpaid|blocked))\b[\s\S]{0,45}\b(block|blacklist|pending|pay|fine|court|apk)\b/i,
    severity: 'high',
    explanation: 'Fake challan and FASTag blacklist messages commonly link to phishing checkouts or malware .apk files.',
    officialRule: 'Check challans only on echallan.parivahan.gov.in and FASTag inside your issuer app.',
  },
  {
    id: 'tac-otp-hijack',
    name: 'Live OTP / UPI PIN Interception',
    targetBrand: 'All Banks & UPI Apps',
    pattern: /\b(share|tell|read|forward|send)\s+(?:me\s+|us\s+)?(?:your\s+|the\s+)?(otp|mpin|upi\s*pin|cvv|code|password)\b|\benter\s+(?:your\s+)?(?:upi\s*)?pin\s+to\s+(?:receive|get|accept|claim)\b/i,
    severity: 'critical',
    explanation: 'Scammers read out fake cancellation flows to trick victims into handing over real debit OTPs or PINs.',
    officialRule: 'No bank officer or buyer ever asks for an OTP, CVV, or UPI PIN.',
  },
  {
    id: 'tac-utility-disconnect',
    name: 'Same-Night Electricity / Gas Disconnection',
    targetBrand: 'Utility Boards',
    pattern: /\b(electricity|power|gas\s*connection|meter)\b[\s\S]{0,50}\b(disconnect|cut\s*(?:off|tonight)|tonight|9:?30|update\s+bill|unpaid)\b/i,
    severity: 'critical',
    explanation: 'Urgent utility cut-off warnings push victims to call a fake officer mobile number or install remote-access apps.',
    officialRule: 'Verify billing status directly in your utility provider’s official portal or printed bill.',
  },
  {
    id: 'tac-remote-app',
    name: 'Remote-Access Support Hijack',
    targetBrand: 'Customer Care / Refunds',
    pattern: /\b(anydesk|any\s*desk|teamviewer|quicksupport|quick\s*support|rustdesk|screen\s*share|\.apk)\b/i,
    severity: 'critical',
    explanation: 'Remote control apps and sideloaded .apk files let fraudsters watch your screen and steal incoming SMS OTPs.',
    officialRule: 'Never install screen-sharing software at a caller’s request.',
  },
];

export function levenshteinDistance(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  if (s === t) return 0;
  if (s.length === 0) return t.length;
  if (t.length === 0) return s.length;

  const prev = Array.from({ length: t.length + 1 }, (_, i) => i);
  const curr = new Array<number>(t.length + 1);

  for (let i = 0; i < s.length; i++) {
    curr[0] = i + 1;
    for (let j = 0; j < t.length; j++) {
      const cost = s[i] === t[j] ? 0 : 1;
      curr[j + 1] = Math.min(curr[j] + 1, prev[j + 1] + 1, prev[j] + cost);
    }
    for (let j = 0; j <= t.length; j++) {
      prev[j] = curr[j];
    }
  }
  return prev[t.length];
}

export function findLookalikePspHandle(handle: string): PspRegistryEntry | null {
  const normalized = handle.toLowerCase().trim();
  if (!normalized || PSP_REGISTRY[normalized]) return null;
  let best: { entry: PspRegistryEntry; dist: number } | null = null;
  for (const entry of Object.values(PSP_REGISTRY)) {
    const dist = levenshteinDistance(normalized, entry.handle);
    if (dist === 1 || (entry.handle.length >= 6 && dist === 2)) {
      if (!best || dist < best.dist) {
        best = { entry, dist };
      }
    }
  }
  return best ? best.entry : null;
}
