import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeInput,
  detectInputType,
  normalizeEntityValue,
  parseUpiUri,
} from './analyzer';
import type { WatchlistEntry } from '../types/fraud';

test('detectInputType distinguishes UPI URIs, bare VPAs, URLs, phones, and messages', () => {
  assert.equal(detectInputType('upi://pay?pa=shop@okicici&pn=Shop&am=100'), 'upi');
  assert.equal(detectInputType('merchant@okaxis'), 'upi');
  assert.equal(detectInputType('+91 98765 43210'), 'call');
  assert.equal(detectInputType('1408823410'), 'call');
  assert.equal(detectInputType('https://sbi-kyc-update.xyz/login'), 'url');
  assert.equal(
    detectInputType('Your account will be blocked today. Share OTP immediately.'),
    'message'
  );
});

test('parseUpiUri extracts scheme action and query parameters cleanly', () => {
  const parsed = parseUpiUri(
    'upi://mandate?pa=test@ybl&pn=Test%20Merchant&am=2500&cu=INR&tn=Auto+Refund'
  );
  assert.equal(parsed._action, 'mandate');
  assert.equal(parsed.pa, 'test@ybl');
  assert.equal(parsed.pn, 'Test Merchant');
  assert.equal(parsed.am, '2500');
  assert.equal(parsed.tn, 'Auto Refund');
});

test('flags deceptive UPI cashback / fake bank handle as critical risk', () => {
  const result = analyzeInput(
    'upi://pay?pa=ramesh.helpdesk9821@oksbii&pn=SBI%20Cashback%20Refund&am=4999&cu=INR&tn=Verify%20KYC%20cashback%20receive',
    'auto',
    []
  );
  assert.equal(result.detectedType, 'upi');
  assert.ok(result.score >= 75, `expected critical score >= 75, got ${result.score}`);
  assert.equal(result.riskLevel, 'critical');
  assert.ok(result.signals.some((s) => s.category === 'Payment Deception'));
  assert.ok(result.signals.some((s) => s.category === 'PSP Handle'));
});

test('rates standard merchant UPI with valid handle and mc code as low risk', () => {
  const result = analyzeInput(
    'upi://pay?pa=freshmart.grocery@okicici&pn=FreshMart%20Grocery&am=640&cu=INR&mc=5411&tn=Order%204821',
    'auto',
    []
  );
  assert.equal(result.detectedType, 'upi');
  assert.equal(result.riskLevel, 'low');
  assert.ok(result.score < 20, `expected low risk score < 20, got ${result.score}`);
});

test('flags spoofed international authority call and repeating digits', () => {
  const result = analyzeInput('+92 300 0000012', 'call', [], 'police');
  assert.equal(result.detectedType, 'call');
  assert.ok(result.score >= 75, `expected critical score, got ${result.score}`);
  assert.ok(result.signals.some((s) => s.category === 'International Origin'));
  assert.ok(result.signals.some((s) => s.category === 'Caller-ID Spoofing'));
});

test('flags regulated 1600 number calmly with low risk when no claim mismatch', () => {
  const result = analyzeInput('1600319842', 'call', [], 'bank');
  assert.equal(result.detectedType, 'call');
  assert.equal(result.riskLevel, 'low');
  assert.ok(result.signals.some((s) => s.title.includes('1600')));
});

test('flags digital arrest message and extracts embedded UPI and URL', () => {
  const text =
    'CBI Narcotics found illegal parcel. Non-bailable arrest warrant. Stay on Skype video call, do not tell anyone in your family, transfer to cybercell.verify@ybl or open http://cbi-clearance.xyz/pay';
  const result = analyzeInput(text, 'message', []);
  assert.equal(result.riskLevel, 'critical');
  assert.ok(result.signals.some((s) => s.category.includes('Digital Arrest')));
  assert.ok(result.signals.some((s) => s.category.includes('Secrecy')));
  assert.ok(result.extractedEntities.some((e) => e.type === 'upi'));
  assert.ok(result.extractedEntities.some((e) => e.type === 'url'));
});

test('flags benign personal message as low risk', () => {
  const result = analyzeInput('Hey, I am reaching the cafe in 15 minutes. See you soon!', 'message', []);
  assert.equal(result.riskLevel, 'low');
  assert.equal(result.score, 0);
});

test('watchlist blocked entry escalates score immediately', () => {
  const wl: WatchlistEntry[] = [
    {
      id: 'wl-1',
      value: 'unknown.vendor@ybl',
      normalizedValue: normalizeEntityValue('unknown.vendor@ybl', 'upi'),
      entityType: 'upi',
      status: 'blocked',
      label: 'Scammer reported by friend',
      notes: '',
      addedAt: '2026-12-29T00:00:00.000Z',
    },
  ];
  const result = analyzeInput('unknown.vendor@ybl', 'upi', wl);
  assert.equal(result.riskLevel, 'critical');
  assert.ok(result.score >= 90);
  assert.equal(result.watchlistMatch?.status, 'blocked');
  assert.equal(result.verdictTitle, 'Blocked Watchlist Match');
});
