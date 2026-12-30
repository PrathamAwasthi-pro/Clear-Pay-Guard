import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeCallerSmsRealtime,
  analyzeSmsSender,
  scanUpiLinkRealtime,
} from './realtimeScanners';
import { findLookalikePspHandle } from '../data/fraudDatabase';

test('findLookalikePspHandle catches single-character typosquatted bank handles', () => {
  const hit = findLookalikePspHandle('oksbii');
  assert.ok(hit);
  assert.equal(hit.handle, 'oksbi');
  assert.equal(findLookalikePspHandle('oksbi'), null);
});

test('scanUpiLinkRealtime flags spoofed handle, fraud database match, and low safety score', () => {
  const res = scanUpiLinkRealtime(
    'upi://pay?pa=ramesh.helpdesk9821@oksbii&pn=SBI%20Cashback%20Refund&am=4999&cu=INR&tn=Verify%20KYC%20cashback'
  );
  assert.ok(res);
  assert.equal(res.riskLevel, 'critical');
  assert.ok(res.safetyScore <= 15);
  assert.ok(res.lookalikeHandle);
  assert.ok(res.fraudDbMatches.length > 0);
  assert.equal(res.destinationStatus, 'suspicious');
});

test('scanUpiLinkRealtime validates standard merchant UPI with issuer bank and MCC lookup', () => {
  const res = scanUpiLinkRealtime(
    'upi://pay?pa=freshmart.grocery@okicici&pn=FreshMart%20Grocery&am=640&cu=INR&mc=5411&tn=Order%204821'
  );
  assert.ok(res);
  assert.equal(res.riskLevel, 'low');
  assert.ok(res.safetyScore >= 85);
  assert.equal(res.pspInfo?.institution, 'ICICI Bank');
  assert.equal(res.mccLabel, 'Grocery Stores & Supermarkets');
  assert.equal(res.destinationStatus, 'verified_structure');
});

test('analyzeSmsSender distinguishes registered DLT headers from spoofed/personal senders', () => {
  const good = analyzeSmsSender('VM-HDFCBK', 'Your statement is ready.');
  assert.equal(good.classification, 'dlt_verified');
  assert.equal(good.mappedInstitution, 'HDFC Bank');
  assert.equal(good.flagged, false);

  const custom = analyzeSmsSender('SBI-KYC', 'Update PAN immediately');
  assert.equal(custom.classification, 'spoofed_custom');
  assert.equal(custom.flagged, true);

  const mobile = analyzeSmsSender('+91 9821000011', 'Your HDFC account KYC expired today');
  assert.equal(mobile.classification, 'mobile_number');
  assert.equal(mobile.flagged, true);
});

test('analyzeCallerSmsRealtime detects banking impersonation tactics and fraud DB matches', () => {
  const res = analyzeCallerSmsRealtime(
    '+91 9821000011',
    'SBI-KYC',
    'Your YONO account KYC expired today. Update PAN immediately at http://sbi-kyc-update-alert.xyz or share OTP to avoid suspension.',
    'bank'
  );
  assert.ok(res);
  assert.equal(res.warningLevel, 'critical');
  assert.ok(res.tacticsMatched.some((t) => t.id === 'tac-kyc-pan'));
  assert.ok(res.fraudDbMatches.length >= 2);
});

test('analyzeCallerSmsRealtime returns calm low-risk result for legitimate transactional SMS', () => {
  const res = analyzeCallerSmsRealtime(
    '',
    'AD-HDFCBK-S',
    'Rs 450.00 spent on your card ending 4219 at FreshMart on 29-Dec-26. Avl bal Rs 18,400.',
    'unknown'
  );
  assert.ok(res);
  assert.equal(res.warningLevel, 'low');
  assert.equal(res.senderAnalysis.mappedInstitution, 'HDFC Bank');
  assert.equal(res.tacticsMatched.length, 0);
});
