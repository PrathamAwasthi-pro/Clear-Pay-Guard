import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBankDisputeEmail,
  buildCybercrimePacket,
  buildFamilyAlertText,
  parseImportedWatchlist,
} from './disputeAndContacts';

const sampleCtx = {
  identifier: 'ramesh.helpdesk9821@oksbii',
  entityType: 'upi',
  riskLevel: 'critical' as const,
  score: 100,
  verdictTitle: 'Unsafe — Do Not Authorize This Payment',
  summary: 'Lookalike bank handle and refund deception.',
  rawInput: 'upi://pay?pa=ramesh.helpdesk9821@oksbii&am=4999',
  signals: ['Lookalike handle @oksbii', 'Cashback refund deception'],
  timestamp: '2026-12-30T10:00:00.000Z',
};

test('buildCybercrimePacket formats 1930 complaint packet cleanly', () => {
  const txt = buildCybercrimePacket(sampleCtx, '4999');
  assert.ok(txt.includes('1930'));
  assert.ok(txt.includes('cybercrime.gov.in'));
  assert.ok(txt.includes('ramesh.helpdesk9821@oksbii'));
  assert.ok(txt.includes('INR 4999'));
  assert.ok(txt.includes('1. Lookalike handle @oksbii'));
});

test('buildBankDisputeEmail produces clear subject and structured dispute body', () => {
  const email = buildBankDisputeEmail(sampleCtx, '4999');
  assert.ok(email.subject.includes('ramesh.helpdesk9821@oksbii'));
  assert.ok(email.body.includes('INR 4999'));
  assert.ok(email.body.includes('UTR / Reference Number'));
});

test('buildFamilyAlertText includes contact name and warning summary', () => {
  const text = buildFamilyAlertText(sampleCtx, 'Anita');
  assert.ok(text.includes('Hi Anita'));
  assert.ok(text.includes('CRITICAL'));
  assert.ok(text.includes('100/100'));
});

test('parseImportedWatchlist validates JSON payloads and normalizes values', () => {
  const ok = parseImportedWatchlist(
    JSON.stringify([
      {
        value: 'Scammer@YBL',
        entityType: 'upi',
        status: 'blocked',
        label: 'Fake KYC',
      },
    ])
  );
  assert.equal(ok.error, undefined);
  assert.equal(ok.entries.length, 1);
  assert.equal(ok.entries[0].normalizedValue, 'scammer@ybl');

  const bad = parseImportedWatchlist('not-json');
  assert.ok(bad.error);
  assert.equal(bad.entries.length, 0);
});
