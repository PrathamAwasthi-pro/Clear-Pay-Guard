import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBulkCsv,
  parseBulkInput,
  parseSmsThread,
  runBulkScan,
  summarizeBulkScan,
} from '../src/utils/batchParser.ts';
import {
  buildExtensionFiles,
  buildZipBytes,
  crc32,
} from '../src/utils/extensionBuilder.ts';
import {
  buildHouseholdSnapshot,
  parseHouseholdSnapshot,
} from '../src/utils/familySync.ts';
import {
  DRILL_SCENARIO_TRANSLATIONS,
  DRILL_UI,
  GUIDE_UI,
  PLAYBOOK_TRANSLATIONS,
} from '../src/i18n/guideTranslations.ts';

test('parseBulkInput handles CSV headers, quotes, dedupe, and newline items', () => {
  const raw = [
    'url,note',
    '"https://bit.ly/fake-kyc","urgent sms"',
    'https://bit.ly/fake-kyc',
    'upi://pay?pa=freshmart@okicici&pn=FreshMart&mc=5411',
    '+92 300 0000012',
    'x',
  ].join('\n');

  const items = parseBulkInput(raw);
  assert.equal(items.length, 3);
  assert.equal(items[0], 'https://bit.ly/fake-kyc');
  assert.equal(items[1], 'upi://pay?pa=freshmart@okicici&pn=FreshMart&mc=5411');
  assert.equal(items[2], '+92 300 0000012');
});

test('runBulkScan and buildBulkCsv score items and escape CSV rows cleanly', () => {
  const items = [
    'upi://pay?pa=ramesh.helpdesk@oksbii&pn=SBI%20Cashback%20Refund&am=4999&tn=refund',
    'upi://pay?pa=freshmart.grocery@okicici&pn=FreshMart&am=500&mc=5411',
  ];
  const results = runBulkScan(items, []);
  const summary = summarizeBulkScan(results);
  assert.equal(summary.total, 2);
  assert.ok(summary.flagged >= 1);
  assert.equal(results[1].result.riskLevel, 'low');

  const csv = buildBulkCsv(results);
  assert.ok(csv.startsWith('Input,Detected Type,Primary Identifier,Risk Level,Score (0-100),Verdict,Primary Signal'));
  assert.ok(csv.includes('ramesh.helpdesk@oksbii'));
});

test('parseSmsThread splits WhatsApp timestamps and extracts senders, amounts, and links', () => {
  const thread = `[29/12/26, 10:12 AM] AD-HDFCBK-S: Rs 640.00 spent at FreshMart. Not you? Check official app.

[29/12/26, 11:45 AM] VK-KYCALT: Your SBI KYC expires in 2 hours! Pay Rs 1,200 at http://sbi-kyc-update.xyz/login`;

  const blocks = parseSmsThread(thread, []);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].sender, 'AD-HDFCBK-S');
  assert.deepEqual(blocks[0].amounts, ['₹640.00']);
  assert.equal(blocks[1].sender, 'VK-KYCALT');
  assert.deepEqual(blocks[1].amounts, ['₹1,200']);
  assert.deepEqual(blocks[1].links, ['http://sbi-kyc-update.xyz/login']);
  assert.ok(blocks[1].result.score > blocks[0].result.score);
});

test('buildZipBytes creates a valid uncompressed ZIP archive containing Manifest V3 extension', () => {
  const files = buildExtensionFiles('https://clearpay.example');
  assert.equal(files.length, 5);
  const manifestFile = files.find((f) => f.name.endsWith('manifest.json'));
  assert.ok(manifestFile);
  const manifest = JSON.parse(manifestFile.content);
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['contextMenus']);

  const zip = buildZipBytes(files);
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // Local file header signature PK\x03\x04
  assert.equal(dv.getUint32(0, true), 0x04034b50);
  // End of central directory signature PK\x05\x06 at tail - 22
  assert.equal(dv.getUint32(zip.length - 22, true), 0x06054b50);
  // Entry count matches
  assert.equal(dv.getUint16(zip.length - 12, true), 5);
  // Check CRC32 sanity
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('household snapshot export and import round-trips and rejects malformed JSON', () => {
  const snap = buildHouseholdSnapshot(
    'Sharma Family',
    [{ id: 'c1', name: 'Asha', relation: 'Mother', phone: '+91 9811112222', email: '' }],
    [
      {
        id: 'w1',
        value: 'scam@oksbii',
        normalizedValue: 'scam@oksbii',
        entityType: 'upi',
        status: 'blocked',
        label: 'Fake refund',
        notes: '',
        addedAt: '2026-12-30T00:00:00.000Z',
      },
    ],
    []
  );

  const parsed = parseHouseholdSnapshot(JSON.stringify(snap));
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.snapshot?.householdName, 'Sharma Family');
  assert.equal(parsed.snapshot?.contacts.length, 1);
  assert.equal(parsed.snapshot?.watchlist.length, 1);

  const bad = parseHouseholdSnapshot('{"version":99}');
  assert.ok(bad.error);
});

test('all 6 languages cover all 6 playbooks and all 7 drill scenarios', () => {
  const nonEn = ['hi', 'mr', 'ta', 'te', 'bn'] as const;
  const playbookIds = [
    'play-upi-refund',
    'play-digital-arrest',
    'play-electricity-kyc',
    'play-remote-access',
    'play-courier-customs',
    'play-task-job',
  ];
  const drillIds = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'];

  assert.ok(GUIDE_UI.en.heading);
  assert.ok(DRILL_UI.en.heading);

  for (const lang of nonEn) {
    assert.ok(GUIDE_UI[lang].heading, `Missing GUIDE_UI heading for ${lang}`);
    assert.ok(DRILL_UI[lang].heading, `Missing DRILL_UI heading for ${lang}`);
    for (const id of playbookIds) {
      assert.ok(PLAYBOOK_TRANSLATIONS[lang][id]?.title, `Missing playbook ${id} in ${lang}`);
      assert.equal(PLAYBOOK_TRANSLATIONS[lang][id]?.redFlags.length, 3, `Expected 3 red flags for ${id} in ${lang}`);
    }
    for (const id of drillIds) {
      assert.ok(DRILL_SCENARIO_TRANSLATIONS[lang][id]?.headline, `Missing drill ${id} in ${lang}`);
      assert.ok(DRILL_SCENARIO_TRANSLATIONS[lang][id]?.takeaway, `Missing drill takeaway ${id} in ${lang}`);
    }
  }
});
