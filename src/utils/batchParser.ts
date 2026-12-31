import type { AnalysisResult, RiskLevel, WatchlistEntry } from '../types/fraud';
import { analyzeInput } from './analyzer';

export interface BulkScanItem {
  id: string;
  input: string;
  result: AnalysisResult;
}

export interface BulkScanSummary {
  total: number;
  critical: number;
  high: number;
  caution: number;
  low: number;
  flagged: number;
}

export interface ParsedMessageBlock {
  id: string;
  index: number;
  timestamp: string;
  sender: string;
  body: string;
  amounts: string[];
  links: string[];
  result: AnalysisResult;
}

const MAX_BULK_ITEMS = 100;

const HEADER_WORDS = new Set([
  'url',
  'urls',
  'link',
  'links',
  'input',
  'value',
  'phone',
  'number',
  'message',
  'text',
  'sms',
  'upi',
  'vpa',
  'content',
  'identifier',
  'entry',
]);

function stripCsvQuotes(cell: string): string {
  const trimmed = cell.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/""/g, '"').trim();
  }
  return trimmed;
}

function splitCsvLine(line: string): string[] {
  const cols: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cols.push(current);
  return cols;
}

export function parseBulkInput(raw: string): string[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const seen = new Set<string>();
  const items: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Handle CSV row only when it contains a comma and is not a single natural sentence
    let candidate = line;
    if (line.includes(',') && !/^upi:\/\//i.test(line)) {
      const cols = splitCsvLine(line).map(stripCsvQuotes).filter(Boolean);
      if (cols.length > 0) {
        // Skip header row on first line if all columns look like column labels
        if (i === 0 && cols.every((c) => HEADER_WORDS.has(c.toLowerCase()))) {
          continue;
        }
        // Pick the column that looks like a link/UPI/phone or the longest cell
        const preferred =
          cols.find((c) => /^(https?:\/\/|upi:\/\/)/i.test(c) || c.includes('@')) ||
          cols.find((c) => /\+?\d[\d\s-]{8,}/.test(c)) ||
          cols[0];
        candidate = preferred;
      }
    } else {
      candidate = stripCsvQuotes(line);
      if (i === 0 && HEADER_WORDS.has(candidate.toLowerCase())) {
        continue;
      }
    }

    if (candidate.length < 4) continue;
    const dedupeKey = candidate.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    items.push(candidate);
    if (items.length >= MAX_BULK_ITEMS) break;
  }

  return items;
}

export function runBulkScan(
  items: string[],
  watchlist: WatchlistEntry[]
): BulkScanItem[] {
  return items.map((input, idx) => ({
    id: `bulk-${idx + 1}`,
    input,
    result: analyzeInput(input, 'auto', watchlist, 'unknown'),
  }));
}

export function summarizeBulkScan(items: BulkScanItem[]): BulkScanSummary {
  const summary: BulkScanSummary = {
    total: items.length,
    critical: 0,
    high: 0,
    caution: 0,
    low: 0,
    flagged: 0,
  };
  for (const item of items) {
    const level: RiskLevel = item.result.riskLevel;
    summary[level]++;
    if (level === 'critical' || level === 'high') summary.flagged++;
  }
  return summary;
}

function csvCell(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildBulkCsv(items: BulkScanItem[]): string {
  const header = [
    'Input',
    'Detected Type',
    'Primary Identifier',
    'Risk Level',
    'Score (0-100)',
    'Verdict',
    'Primary Signal',
  ].join(',');

  const rows = items.map((item) => {
    const topSignal = item.result.signals[0]?.title || 'No high-risk signals';
    return [
      csvCell(item.input),
      csvCell(item.result.detectedType),
      csvCell(item.result.primaryIdentifier),
      csvCell(item.result.riskLevel),
      csvCell(item.result.score),
      csvCell(item.result.verdictTitle),
      csvCell(topSignal),
    ].join(',');
  });

  return [header, ...rows].join('\r\n');
}

const WHATSAPP_LINE_RE =
  /^\[?(\d{1,2}[/-]\d{1,2}[/-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?)\]?\s*[-:]?\s*([^:\n]{1,36}):\s*(.+)$/;
const SENDER_HEADER_RE = /^(?:from|sender|header)\s*:\s*([^\s,;|]{2,28})/i;
const DLT_PREFIX_RE = /^([A-Z]{2}-[A-Z0-9]{4,9}(?:-[SPGT])?)\s*[-:|]\s*(.+)$/;
const AMOUNT_RE = /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/gi;
const LINK_OR_UPI_RE = /(?:upi:\/\/[^\s,;)"']+|https?:\/\/[^\s,;)"']+|\b[a-z0-9._-]{2,}@[a-z]{2,}\b)/gi;

export function parseSmsThread(
  raw: string,
  watchlist: WatchlistEntry[] = []
): ParsedMessageBlock[] {
  const cleaned = raw.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  // Split by blank lines first, or by WhatsApp timestamp lines / From: lines
  const lines = cleaned.split('\n');
  const rawBlocks: string[] = [];
  let buffer: string[] = [];

  const flush = () => {
    const joined = buffer.join('\n').trim();
    if (joined.length >= 8) rawBlocks.push(joined);
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      continue;
    }
    if (
      buffer.length > 0 &&
      (WHATSAPP_LINE_RE.test(trimmed) ||
        SENDER_HEADER_RE.test(trimmed) ||
        DLT_PREFIX_RE.test(trimmed) ||
        /^[-=]{3,}$/.test(trimmed))
    ) {
      flush();
    }
    if (/^[-=]{3,}$/.test(trimmed)) continue;
    buffer.push(trimmed);
  }
  flush();

  // If everything landed in 1 block with multiple lines that each look like standalone alerts, split per line
  const blocksToParse =
    rawBlocks.length === 1 && lines.filter((l) => l.trim().length >= 12).length >= 2
      ? lines.map((l) => l.trim()).filter((l) => l.length >= 12)
      : rawBlocks;

  return blocksToParse.slice(0, 80).map((block, idx) => {
    let sender = '';
    let timestamp = '';
    let body = block;

    const waMatch = block.match(WHATSAPP_LINE_RE);
    if (waMatch) {
      timestamp = waMatch[1].trim();
      sender = waMatch[2].trim();
      body = block.replace(WHATSAPP_LINE_RE, '$3').trim();
    } else {
      const fromMatch = block.match(SENDER_HEADER_RE);
      if (fromMatch) {
        sender = fromMatch[1].trim();
        body = block.replace(SENDER_HEADER_RE, '').trim();
      } else {
        const dltMatch = block.match(DLT_PREFIX_RE);
        if (dltMatch) {
          sender = dltMatch[1].trim();
          body = block.slice(dltMatch[1].length).replace(/^[\s\-:|]+/, '').trim();
        }
      }
    }

    const amounts: string[] = [];
    for (const m of body.matchAll(AMOUNT_RE)) {
      amounts.push(`₹${m[1]}`);
    }
    const links: string[] = [];
    for (const m of body.matchAll(LINK_OR_UPI_RE)) {
      links.push(m[0]);
    }

    const analysisInput = sender ? `${sender}: ${body}` : body;
    const result = analyzeInput(analysisInput, 'message', watchlist, 'unknown');

    return {
      id: `msg-${idx + 1}`,
      index: idx + 1,
      timestamp,
      sender,
      body,
      amounts: Array.from(new Set(amounts)).slice(0, 5),
      links: Array.from(new Set(links)).slice(0, 5),
      result,
    };
  });
}
