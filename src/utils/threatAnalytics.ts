import {
  FRAUD_CATEGORIES,
  INDIAN_REGIONS,
  type FraudCategory,
  type RegionalIncident,
} from '../data/threatData';

const LOCAL_INCIDENTS_KEY = 'clearpay_guard_local_incidents_v1';
const RECOVERY_STATE_KEY = 'clearpay_guard_recovery_v1';

export interface HeatmapCell {
  region: string;
  category: FraudCategory;
  count: number;
  incidentCount: number;
  avgLossInr: number;
  topIncident: RegionalIncident | null;
}

export interface RegionChartRow {
  region: string;
  shortRegion: string;
  totalReports: number;
  upi_collect: number;
  kyc_sms: number;
  digital_arrest: number;
  apk_remote: number;
  job_task: number;
  utility_cutoff: number;
}

export interface TrendPoint {
  dayLabel: string;
  daysAgo: number;
  reports: number;
}

export function computeHeatmapMatrix(incidents: RegionalIncident[]): HeatmapCell[] {
  const cells: HeatmapCell[] = [];
  for (const region of INDIAN_REGIONS) {
    for (const cat of FRAUD_CATEGORIES) {
      const matched = incidents.filter(
        (item) => item.region === region && item.category === cat.id
      );
      const count = matched.reduce((acc, item) => acc + item.reportedCount, 0);
      const weightedLoss = matched.reduce(
        (acc, item) => acc + item.avgLossInr * item.reportedCount,
        0
      );
      const avgLossInr = count > 0 ? Math.round(weightedLoss / count) : 0;
      const topIncident =
        matched.length > 0
          ? matched.slice().sort((a, b) => b.reportedCount - a.reportedCount)[0]
          : null;
      cells.push({
        region,
        category: cat.id,
        count,
        incidentCount: matched.length,
        avgLossInr,
        topIncident,
      });
    }
  }
  return cells;
}

export function computeRegionTotals(incidents: RegionalIncident[]): RegionChartRow[] {
  return INDIAN_REGIONS.map((region) => {
    const row: RegionChartRow = {
      region,
      shortRegion: region === 'Uttar Pradesh' ? 'UP' : region === 'West Bengal' ? 'W. Bengal' : region === 'Tamil Nadu' ? 'TN' : region === 'Maharashtra' ? 'Maha.' : region,
      totalReports: 0,
      upi_collect: 0,
      kyc_sms: 0,
      digital_arrest: 0,
      apk_remote: 0,
      job_task: 0,
      utility_cutoff: 0,
    };
    for (const item of incidents) {
      if (item.region !== region) continue;
      row[item.category] += item.reportedCount;
      row.totalReports += item.reportedCount;
    }
    return row;
  }).sort((a, b) => b.totalReports - a.totalReports);
}

export function computeDailyTrend(
  incidents: RegionalIncident[],
  days = 12,
  regionFilter: string = 'all',
  categoryFilter: string = 'all'
): TrendPoint[] {
  const filtered = incidents.filter((item) => {
    if (regionFilter !== 'all' && item.region !== regionFilter) return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    return true;
  });

  const points: TrendPoint[] = [];
  for (let d = days - 1; d >= 0; d--) {
    const dayReports = filtered
      .filter((item) => item.daysAgo === d)
      .reduce((acc, item) => acc + item.reportedCount, 0);
    const label = d === 0 ? 'Today' : d === 1 ? '1d ago' : `${d}d ago`;
    points.push({ dayLabel: label, daysAgo: d, reports: dayReports });
  }
  return points;
}

export interface FileInspectionFinding {
  severity: 'info' | 'warning' | 'critical';
  title: string;
  detail: string;
}

export interface FileInspectionReport {
  fileName: string;
  sizeBytes: number;
  detectedKind: string;
  riskScore: number;
  riskLevel: 'low' | 'caution' | 'high' | 'critical';
  permissionsFound: string[];
  keywordsFound: string[];
  findings: FileInspectionFinding[];
}

const DANGEROUS_ANDROID_PERMS = [
  'BIND_ACCESSIBILITY_SERVICE',
  'READ_SMS',
  'RECEIVE_SMS',
  'SEND_SMS',
  'SYSTEM_ALERT_WINDOW',
  'REQUEST_INSTALL_PACKAGES',
  'READ_CALL_LOG',
  'PROCESS_OUTGOING_CALLS',
  'BIND_NOTIFICATION_LISTENER_SERVICE',
  'CALL_PHONE',
];

const SUSPICIOUS_FILE_KEYWORDS = [
  'anydesk',
  'quicksupport',
  'teamviewer',
  'rustdesk',
  'kyc',
  'challan',
  'aadhaar',
  'electricity',
  'bescom',
  'yono',
  'refund',
  'otp',
  'verify',
];

export function inspectSuspiciousFileBytes(
  fileName: string,
  sizeBytes: number,
  headerBytes: Uint8Array,
  textSample: string
): FileInspectionReport {
  const lowerName = fileName.toLowerCase();
  const findings: FileInspectionFinding[] = [];
  let riskScore = 0;

  const isZipMagic =
    headerBytes.length >= 4 &&
    headerBytes[0] === 0x50 &&
    headerBytes[1] === 0x4b &&
    (headerBytes[2] === 0x03 || headerBytes[2] === 0x05);
  const isPdfMagic =
    headerBytes.length >= 4 &&
    headerBytes[0] === 0x25 &&
    headerBytes[1] === 0x50 &&
    headerBytes[2] === 0x44 &&
    headerBytes[3] === 0x46;

  let detectedKind = 'Document / Unknown';
  if (lowerName.endsWith('.apk') || (isZipMagic && textSample.includes('AndroidManifest'))) {
    detectedKind = 'Android Installer Package (APK)';
    riskScore += 35;
    findings.push({
      severity: 'warning',
      title: 'Sideloaded Android APK file detected',
      detail: 'Banks, utilities, and traffic police never send official app installers as .apk files on WhatsApp or SMS.',
    });
  } else if (isPdfMagic) {
    detectedKind = 'PDF Document';
  } else if (isZipMagic) {
    detectedKind = 'ZIP Archive';
  } else if (lowerName.endsWith('.txt') || lowerName.endsWith('.eml') || lowerName.endsWith('.msg')) {
    detectedKind = 'Text / Email Message';
  }

  // Detect double extension trick (e.g. invoice.pdf.apk)
  if (/\.(pdf|jpg|jpeg|png|docx?)\.(apk|exe|bat|scr|msi|js)$/i.test(lowerName)) {
    riskScore += 45;
    findings.push({
      severity: 'critical',
      title: 'Double-extension disguise detected',
      detail: 'The filename pretends to be a harmless document or photo while hiding an executable installer extension.',
    });
  }

  // Disguised APK renamed to .pdf/.jpg
  if ((lowerName.endsWith('.pdf') || lowerName.endsWith('.jpg') || lowerName.endsWith('.png')) && isZipMagic && textSample.includes('AndroidManifest')) {
    riskScore += 45;
    findings.push({
      severity: 'critical',
      title: 'File header mismatch — disguised APK',
      detail: 'The extension looks like a document or image, but its binary contents appear to be an Android APK installer.',
    });
  }

  const upperSample = textSample.toUpperCase();
  const permissionsFound = DANGEROUS_ANDROID_PERMS.filter((perm) =>
    upperSample.includes(perm)
  );
  if (permissionsFound.length > 0) {
    const add = Math.min(45, permissionsFound.length * 14);
    riskScore += add;
    findings.push({
      severity: permissionsFound.some((p) => p === 'BIND_ACCESSIBILITY_SERVICE' || p === 'READ_SMS' || p === 'RECEIVE_SMS')
        ? 'critical'
        : 'warning',
      title: `Sensitive Android permissions referenced (${permissionsFound.length})`,
      detail: 'Strings matching SMS reading, accessibility control, or overlay permissions are commonly abused to steal banking OTPs.',
    });
  }

  const lowerText = `${lowerName} ${textSample.toLowerCase()}`;
  const keywordsFound = SUSPICIOUS_FILE_KEYWORDS.filter((kw) =>
    lowerText.includes(kw)
  );
  if (keywordsFound.length > 0) {
    riskScore += Math.min(25, keywordsFound.length * 6);
    findings.push({
      severity: keywordsFound.length >= 2 ? 'warning' : 'info',
      title: `High-risk scam keywords found (${keywordsFound.length})`,
      detail: `Matched references commonly seen in impersonation lures: ${keywordsFound.slice(0, 6).join(', ')}.`,
    });
  }

  if (findings.length === 0) {
    findings.push({
      severity: 'info',
      title: 'No obvious installer or SMS-theft signatures found',
      detail: 'Static inspection only reads file headers and text strings. Never open unexpected attachments from strangers.',
    });
  }

  const clamped = Math.min(100, riskScore);
  const riskLevel: 'low' | 'caution' | 'high' | 'critical' =
    clamped >= 75 ? 'critical' : clamped >= 45 ? 'high' : clamped >= 20 ? 'caution' : 'low';

  return {
    fileName,
    sizeBytes,
    detectedKind,
    riskScore: clamped,
    riskLevel,
    permissionsFound,
    keywordsFound,
    findings,
  };
}

export type TriageWho = 'bank' | 'police' | 'utility' | 'courier' | 'unknown';
export type TriageDemand = 'money_upi' | 'otp_pin' | 'screen_share' | 'stay_secret' | 'info_only';
export type TriagePressure = 'threatening' | 'urgent_deadline' | 'calm';

export interface CallTriageVerdict {
  level: 'critical' | 'high' | 'caution';
  headline: string;
  hangUpScript: string;
  nextStep: string;
}

export function evaluateLiveCallTriage(
  who: TriageWho,
  demand: TriageDemand,
  pressure: TriagePressure
): CallTriageVerdict {
  if (
    demand === 'otp_pin' ||
    demand === 'screen_share' ||
    demand === 'stay_secret' ||
    (who === 'police' && (demand === 'money_upi' || pressure === 'threatening'))
  ) {
    return {
      level: 'critical',
      headline: 'Active Scam Call — Hang Up Immediately',
      hangUpScript:
        '“I do not verify accounts, install apps, or transfer money over an incoming call. I will check directly through the official office or dial 1930.”',
      nextStep:
        'End the call right now, turn off speaker/video, do not share any code, and tell a trusted family member immediately.',
    };
  }

  if (demand === 'money_upi' || pressure === 'threatening' || pressure === 'urgent_deadline') {
    return {
      level: 'high',
      headline: 'High-Pressure Request — Pause & Disconnect',
      hangUpScript:
        '“I am hanging up and calling back on the verified number printed on my official bill, card, or bank app.”',
      nextStep:
        'Verify the claim independently inside the official app or visit our Emergency Card for verified bank helplines.',
    };
  }

  return {
    level: 'caution',
    headline: 'Keep Personal Details Private Until Verified',
    hangUpScript:
      '“Please send a written notice inside my official app or email. I do not confirm personal details over unsolicited calls.”',
    nextStep:
      'If the caller later asks for an OTP, PIN, payment, or screen-share app, hang up immediately.',
  };
}

export interface RecoveryState {
  completedIds: string[];
  incidentDate: string;
  amountInr: string;
  utrNumber: string;
  portalAckId: string;
  notes: string;
}

export const EMPTY_RECOVERY_STATE: RecoveryState = {
  completedIds: [],
  incidentDate: '',
  amountInr: '',
  utrNumber: '',
  portalAckId: '',
  notes: '',
};

export function loadLocalIncidents(): RegionalIncident[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_INCIDENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RegionalIncident[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalIncidents(items: RegionalIncident[]): void {
  try {
    window.localStorage.setItem(LOCAL_INCIDENTS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRecoveryState(): RecoveryState {
  try {
    const raw = window.localStorage.getItem(RECOVERY_STATE_KEY);
    if (!raw) return EMPTY_RECOVERY_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...EMPTY_RECOVERY_STATE,
      ...parsed,
      completedIds: Array.isArray(parsed?.completedIds) ? parsed.completedIds : [],
    };
  } catch {
    return EMPTY_RECOVERY_STATE;
  }
}

export function saveRecoveryState(state: RecoveryState): void {
  try {
    window.localStorage.setItem(RECOVERY_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatInrCompact(amount: number): string {
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(1)}L`;
  }
  if (amount >= 1000) {
    return `₹${Math.round(amount / 1000)}k`;
  }
  return `₹${amount}`;
}
