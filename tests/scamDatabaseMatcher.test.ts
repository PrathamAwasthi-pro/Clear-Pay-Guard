import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeInput } from '../src/utils/analyzer.ts';
import {
  extractComparableTokens,
  filterAlertFeed,
  getVerificationTier,
  inferAlertVector,
  matchScamDatabases,
} from '../src/utils/scamDatabaseMatcher.ts';
import type { RegionalIncident } from '../src/data/threatData.ts';
import type { WatchlistEntry } from '../src/types/fraud.ts';

function makeIncident(overrides: Partial<RegionalIncident>): RegionalIncident {
  return {
    id: overrides.id ?? 'inc-1',
    region: overrides.region ?? 'Maharashtra',
    city: overrides.city ?? 'Mumbai',
    category: overrides.category ?? 'upi_collect',
    severity: overrides.severity ?? 'critical',
    headline: overrides.headline ?? 'Fake refund link circulating',
    summary: overrides.summary ?? 'Scammers send collect requests disguised as cashback.',
    samplePattern: overrides.samplePattern ?? 'fake.refund99@ybl',
    reportedCount: overrides.reportedCount ?? 1,
    avgLossInr: overrides.avgLossInr ?? 8500,
    daysAgo: overrides.daysAgo ?? 1,
    source: overrides.source ?? 'community',
  };
}

test('extractComparableTokens parses UPI pa=, excludes webmail, normalizes phones and domains', () => {
  const tokens = extractComparableTokens(
    'Contact support@gmail.com or pay upi://pay?pa=help.desk%40oksbii&am=500 via https://www.sbi-kyc-update-alert.xyz/login or call +91 98210-00011'
  );
  assert.deepEqual(tokens.upis, ['help.desk@oksbii']);
  assert.ok(tokens.phoneTails.includes('9821000011'));
  assert.ok(tokens.domains.includes('sbi-kyc-update-alert.xyz'));
});

test('matchScamDatabases matches reference UPI, phone, domain, and sender indicators', () => {
  assert.equal(matchScamDatabases('ab').length, 0);

  const upiMatches = matchScamDatabases('upi://pay?pa=ramesh.helpdesk9821@oksbii&am=4999');
  assert.ok(upiMatches.some((m) => m.source === 'reference_db' && m.entityType === 'upi'));

  const phoneMatches = matchScamDatabases('+44 20 1234 5678');
  assert.ok(phoneMatches.some((m) => m.source === 'reference_db' && m.entityType === 'phone'));

  const domainMatches = matchScamDatabases('Urgent check http://login.sbi-kyc-update-alert.xyz/kyc');
  assert.ok(domainMatches.some((m) => m.source === 'reference_db' && m.entityType === 'domain'));

  const senderMatches = matchScamDatabases('SMS from SBI-KYC: update PAN immediately');
  assert.ok(senderMatches.some((m) => m.source === 'reference_db' && m.entityType === 'sender'));

  const cleanMatches = matchScamDatabases('upi://pay?pa=freshmart.grocery@okicici&pn=FreshMart&am=420&mc=5411');
  assert.equal(cleanMatches.length, 0);
});

test('matchScamDatabases distinguishes verified vs single community reports', () => {
  const reports: RegionalIncident[] = [
    makeIncident({
      id: 'comm-verified',
      samplePattern: 'spoof.desk@okaxis',
      reportedCount: 3,
      source: 'community',
    }),
    makeIncident({
      id: 'comm-single',
      samplePattern: '+91 99887 76655',
      reportedCount: 1,
      source: 'local',
      category: 'digital_arrest',
    }),
    makeIncident({
      id: 'ref-ignored',
      samplePattern: 'reference.only@ybl',
      reportedCount: 99,
      source: 'reference',
    }),
  ];

  const vMatch = matchScamDatabases('pay spoof.desk@okaxis', reports);
  assert.equal(vMatch.length, 1);
  assert.equal(vMatch[0].source, 'community_verified');
  assert.equal(vMatch[0].reportCount, 3);

  const sMatch = matchScamDatabases('Call back on 9988776655', reports);
  assert.equal(sMatch.length, 1);
  assert.equal(sMatch[0].source, 'community_reported');

  const rMatch = matchScamDatabases('reference.only@ybl', reports);
  assert.equal(rMatch.length, 0);
});

test('analyzeInput elevates score on known DB and community matches even if trusted on watchlist', () => {
  const trustedEntry: WatchlistEntry = {
    id: 'w1',
    value: 'ramesh.helpdesk9821@oksbii',
    normalizedValue: 'ramesh.helpdesk9821@oksbii',
    entityType: 'upi',
    status: 'trusted',
    label: 'Accidental trust',
    notes: '',
    addedAt: '2026-12-30T00:00:00.000Z',
  };

  const refRes = analyzeInput('ramesh.helpdesk9821@oksbii', 'auto', [trustedEntry], undefined, []);
  assert.ok(refRes.score >= 88, `Expected score >= 88, got ${refRes.score}`);
  assert.ok((refRes.databaseMatchCount ?? 0) >= 1);
  assert.ok(refRes.riskLevel === 'critical' || refRes.riskLevel === 'high');

  const verifiedCommunity = [
    makeIncident({
      id: 'c1',
      samplePattern: 'urgent.verify@okhdfcbank',
      reportedCount: 4,
      source: 'community',
    }),
  ];
  const commRes = analyzeInput('urgent.verify@okhdfcbank', 'upi', [], undefined, verifiedCommunity);
  assert.ok(commRes.score >= 82, `Expected score >= 82, got ${commRes.score}`);
  assert.equal(commRes.databaseMatchCount, 1);
  assert.ok(commRes.signals.some((s) => s.title.includes('Community')));

  const singleCommunity = [
    makeIncident({
      id: 'c2',
      samplePattern: 'maybe.scam@okaxis',
      reportedCount: 1,
      source: 'community',
    }),
  ];
  const singleRes = analyzeInput('maybe.scam@okaxis', 'upi', [], undefined, singleCommunity);
  assert.ok(singleRes.score >= 52, `Expected score >= 52, got ${singleRes.score}`);
  assert.equal(singleRes.databaseMatchCount, 1);
});

test('getVerificationTier, inferAlertVector, and filterAlertFeed work accurately', () => {
  assert.equal(getVerificationTier({ source: 'reference', reportedCount: 10 }), 'reference');
  assert.equal(getVerificationTier({ source: 'community', reportedCount: 3 }), 'verified');
  assert.equal(getVerificationTier({ source: 'community', reportedCount: 2 }), 'corroborated');
  assert.equal(getVerificationTier({ source: 'local', reportedCount: 1 }), 'reported');

  assert.equal(inferAlertVector(makeIncident({ category: 'upi_collect' })), 'upi');
  assert.equal(inferAlertVector(makeIncident({ category: 'digital_arrest' })), 'spoofed_number');
  assert.equal(inferAlertVector(makeIncident({ category: 'apk_remote' })), 'phishing_link');
  assert.equal(
    inferAlertVector(makeIncident({ category: 'kyc_sms', samplePattern: 'Dear user update PAN immediately', headline: 'SMS scam' })),
    'impersonation_sms'
  );

  const items: RegionalIncident[] = [
    makeIncident({ id: 'ref-1', source: 'reference', reportedCount: 20, region: 'Delhi', daysAgo: 0, headline: 'Ref item' }),
    makeIncident({ id: 'loc-1', source: 'local', reportedCount: 1, region: 'Maharashtra', daysAgo: 0, headline: 'Local draft' }),
    makeIncident({ id: 'comm-2', source: 'community', reportedCount: 4, region: 'Maharashtra', daysAgo: 2, headline: 'Verified alert' }),
    makeIncident({ id: 'comm-1', source: 'community', reportedCount: 1, region: 'Karnataka', daysAgo: 1, headline: 'Fresh phone spoof', category: 'digital_arrest', samplePattern: '+91 90000 11111' }),
  ];

  const allSorted = filterAlertFeed(items, { search: '', vector: 'all', status: 'all', region: 'all' });
  assert.deepEqual(
    allSorted.map((i) => i.id),
    ['comm-1', 'comm-2', 'loc-1', 'ref-1']
  );

  const verifiedOnly = filterAlertFeed(items, { search: '', vector: 'all', status: 'verified', region: 'all' });
  assert.deepEqual(verifiedOnly.map((i) => i.id), ['comm-2']);

  const phoneSearch = filterAlertFeed(items, { search: '90000', vector: 'spoofed_number', status: 'community', region: 'Karnataka' });
  assert.deepEqual(phoneSearch.map((i) => i.id), ['comm-1']);
});
