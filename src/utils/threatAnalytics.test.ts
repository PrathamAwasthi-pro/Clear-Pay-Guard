import test from 'node:test';
import assert from 'node:assert/strict';
import { REFERENCE_REGIONAL_INCIDENTS } from '../data/threatData';
import {
  computeDailyTrend,
  computeHeatmapMatrix,
  computeRegionTotals,
  evaluateLiveCallTriage,
  inspectSuspiciousFileBytes,
} from './threatAnalytics';

test('computeHeatmapMatrix aggregates region and category totals accurately', () => {
  const cells = computeHeatmapMatrix(REFERENCE_REGIONAL_INCIDENTS);
  assert.equal(cells.length, 60); // 10 regions x 6 categories
  const mhArrest = cells.find(
    (c) => c.region === 'Maharashtra' && c.category === 'digital_arrest'
  );
  assert.ok(mhArrest);
  assert.equal(mhArrest.count, 42);
  assert.ok(mhArrest.avgLossInr > 100000);
});

test('computeRegionTotals sorts highest reported regions first', () => {
  const totals = computeRegionTotals(REFERENCE_REGIONAL_INCIDENTS);
  assert.equal(totals.length, 10);
  assert.ok(totals[0].totalReports >= totals[1].totalReports);
  assert.ok(totals[0].totalReports > 0);
});

test('computeDailyTrend filters cleanly by region and category', () => {
  const trendAll = computeDailyTrend(REFERENCE_REGIONAL_INCIDENTS, 7);
  assert.equal(trendAll.length, 7);
  assert.equal(trendAll[6].dayLabel, 'Today');
  const trendDelhiKyc = computeDailyTrend(
    REFERENCE_REGIONAL_INCIDENTS,
    7,
    'Delhi NCR',
    'kyc_sms'
  );
  assert.equal(trendDelhiKyc[6].reports, 54);
});

test('inspectSuspiciousFileBytes flags double-extension APK and dangerous permissions', () => {
  const zipMagic = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
  const text = 'AndroidManifest.xml BIND_ACCESSIBILITY_SERVICE READ_SMS anydesk kyc';
  const report = inspectSuspiciousFileBytes('challan.pdf.apk', 482000, zipMagic, text);
  assert.equal(report.riskLevel, 'critical');
  assert.ok(report.permissionsFound.includes('BIND_ACCESSIBILITY_SERVICE'));
  assert.ok(report.permissionsFound.includes('READ_SMS'));
  assert.ok(report.findings.some((f) => f.title.includes('Double-extension')));
});

test('inspectSuspiciousFileBytes rates plain clean text note as low risk', () => {
  const header = new Uint8Array([0x48, 0x65, 0x6c, 0x6c]);
  const report = inspectSuspiciousFileBytes('groceries.txt', 120, header, 'Milk and bread list');
  assert.equal(report.riskLevel, 'low');
  assert.equal(report.permissionsFound.length, 0);
});

test('evaluateLiveCallTriage catches critical digital arrest and screen-share pressure', () => {
  const v1 = evaluateLiveCallTriage('police', 'money_upi', 'threatening');
  assert.equal(v1.level, 'critical');
  assert.ok(v1.hangUpScript.includes('official office'));

  const v2 = evaluateLiveCallTriage('utility', 'screen_share', 'urgent_deadline');
  assert.equal(v2.level, 'critical');

  const v3 = evaluateLiveCallTriage('bank', 'info_only', 'calm');
  assert.equal(v3.level, 'caution');
});
