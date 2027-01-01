export type CheckMode = 'auto' | 'upi' | 'call' | 'message';
export type DetectedType = 'upi' | 'call' | 'message' | 'url';
export type RiskLevel = 'low' | 'caution' | 'high' | 'critical';
export type SignalSeverity = 'info' | 'warning' | 'high' | 'critical';
export type WatchlistStatus = 'blocked' | 'trusted';
export type CallerClaim =
  | 'unknown'
  | 'bank'
  | 'police'
  | 'courier'
  | 'utility'
  | 'tech_support'
  | 'relative';

export type NavView =
  | 'checker'
  | 'alert_feed'
  | 'upi_scanner'
  | 'caller_sms'
  | 'radar'
  | 'tools'
  | 'emergency'
  | 'recovery'
  | 'drill'
  | 'log'
  | 'watchlist'
  | 'family'
  | 'guide';

export interface TrustedContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  email: string;
}

export interface DisputeReportContext {
  identifier: string;
  entityType: string;
  riskLevel: RiskLevel;
  score: number;
  verdictTitle: string;
  summary: string;
  rawInput: string;
  signals: string[];
  timestamp?: string;
}

export interface RiskSignal {
  id: string;
  severity: SignalSeverity;
  category: string;
  title: string;
  explanation: string;
  evidence?: string;
  weight: number;
}

export interface DecodedField {
  label: string;
  value: string;
  note?: string;
  flagged?: boolean;
  mono?: boolean;
}

export interface ExtractedEntity {
  type: 'upi' | 'url' | 'phone';
  value: string;
  riskLevel: RiskLevel;
  summary: string;
}

export interface AnalysisResult {
  id: string;
  timestamp: string;
  rawInput: string;
  detectedType: DetectedType;
  primaryIdentifier: string;
  callerClaim?: CallerClaim;
  score: number;
  riskLevel: RiskLevel;
  verdictTitle: string;
  verdictAction: string;
  summary: string;
  signals: RiskSignal[];
  decodedFields: DecodedField[];
  extractedEntities: ExtractedEntity[];
  nextSteps: string[];
  watchlistMatch?: {
    id: string;
    status: WatchlistStatus;
    value: string;
    label: string;
  };
  databaseMatchCount?: number;
  isSample?: boolean;
}

export interface WatchlistEntry {
  id: string;
  value: string;
  normalizedValue: string;
  entityType: 'upi' | 'phone' | 'domain';
  status: WatchlistStatus;
  label: string;
  notes: string;
  addedAt: string;
  isSample?: boolean;
}

export interface QuickSample {
  id: string;
  label: string;
  mode: CheckMode;
  callerClaim?: CallerClaim;
  input: string;
  shortDesc: string;
}

export interface ScamPlaybook {
  id: string;
  title: string;
  channel: string;
  targetVector: string;
  summary: string;
  redFlags: string[];
  sampleQuote: string;
  neverDo: string;
  safeAction: string;
  testMode: CheckMode;
  testClaim?: CallerClaim;
  testInput: string;
}
