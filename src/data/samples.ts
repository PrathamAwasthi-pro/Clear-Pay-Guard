import type {
  AnalysisResult,
  QuickSample,
  ScamPlaybook,
  WatchlistEntry,
} from '../types/fraud';
import { analyzeInput, normalizeEntityValue } from '../utils/analyzer';

export const QUICK_SAMPLES: QuickSample[] = [
  {
    id: 'sample-upi-scam',
    label: 'Cashback UPI Trap',
    mode: 'upi',
    input:
      'upi://pay?pa=ramesh.helpdesk9821@oksbii&pn=SBI%20Cashback%20Refund&am=4999&cu=INR&tn=Verify%20KYC%20cashback%20receive',
    shortDesc: 'Fake refund link masking an outgoing payment',
  },
  {
    id: 'sample-call-spoof',
    label: 'Spoofed Authority Call',
    mode: 'call',
    callerClaim: 'police',
    input: '+92 300 0000012',
    shortDesc: 'International spoofed pattern claiming to be police',
  },
  {
    id: 'sample-digital-arrest',
    label: 'Digital Arrest Script',
    mode: 'message',
    input:
      'URGENT: FedEx Mumbai & CBI Narcotics Dept found an illegal parcel with your Aadhaar card. A non-bailable arrest warrant is active. Stay on Skype video call, do not tell anyone in your family, and transfer Rs 50,000 verification deposit to cybercell.verify@ybl within 2 hours or visit http://cbi-clearance-verify.xyz/pay',
    shortDesc: 'Coercive legal threat with secrecy & UPI request',
  },
  {
    id: 'sample-upi-safe',
    label: 'Standard Merchant UPI',
    mode: 'upi',
    input:
      'upi://pay?pa=freshmart.grocery@okicici&pn=FreshMart%20Grocery&am=640&cu=INR&mc=5411&tn=Order%204821',
    shortDesc: 'Clean baseline with verified handle & merchant code',
  },
];

export const SEED_WATCHLIST: WatchlistEntry[] = [
  {
    id: 'wl-seed-1',
    value: 'ramesh.helpdesk9821@oksbii',
    normalizedValue: normalizeEntityValue('ramesh.helpdesk9821@oksbii', 'upi'),
    entityType: 'upi',
    status: 'blocked',
    label: 'Fake SBI Refund Handle',
    notes: 'Sent via WhatsApp claiming Rs 4,999 cashback credit.',
    addedAt: '2026-12-28T11:20:00.000Z',
    isSample: true,
  },
  {
    id: 'wl-seed-2',
    value: '+92 300 0000012',
    normalizedValue: normalizeEntityValue('+92 300 0000012', 'phone'),
    entityType: 'phone',
    status: 'blocked',
    label: 'Impersonated Customs Officer',
    notes: 'Attempted parcel seizure scare call asking for Aadhaar.',
    addedAt: '2026-12-27T16:45:00.000Z',
    isSample: true,
  },
  {
    id: 'wl-seed-3',
    value: 'sbi-kyc-update-alert.xyz',
    normalizedValue: normalizeEntityValue('sbi-kyc-update-alert.xyz', 'domain'),
    entityType: 'domain',
    status: 'blocked',
    label: 'Phishing KYC Portal',
    notes: 'Lookalike banking link circulated via SMS.',
    addedAt: '2026-12-25T09:12:00.000Z',
    isSample: true,
  },
  {
    id: 'wl-seed-4',
    value: 'freshmart.grocery@okicici',
    normalizedValue: normalizeEntityValue('freshmart.grocery@okicici', 'upi'),
    entityType: 'upi',
    status: 'trusted',
    label: 'FreshMart Neighborhood Store',
    notes: 'Verified local grocery merchant used regularly.',
    addedAt: '2026-12-20T18:30:00.000Z',
    isSample: true,
  },
];

export function buildSeedHistory(): AnalysisResult[] {
  const entries: Array<{
    input: string;
    mode: 'auto' | 'upi' | 'call' | 'message';
    callerClaim?: 'police' | 'bank' | 'utility';
    timestamp: string;
  }> = [
    {
      input:
        'Dear customer, your electricity power will be disconnected tonight at 9:30 PM because your previous month bill was not updated. Immediately call officer +91 9821000011 or download http://bescom-bill-update.xyz/bill.apk',
      mode: 'message',
      timestamp: '2026-12-29T18:14:00.000Z',
    },
    {
      input:
        'upi://mandate?pa=quickcash.prize@yblbank&pn=Reward%20Autopay%20Claim&am=14999&cu=INR&tn=Claim%20lottery%20prize',
      mode: 'upi',
      timestamp: '2026-12-29T12:05:00.000Z',
    },
    {
      input: '1408823410',
      mode: 'call',
      callerClaim: 'bank',
      timestamp: '2026-12-28T15:40:00.000Z',
    },
    {
      input:
        'upi://pay?pa=freshmart.grocery@okicici&pn=FreshMart%20Grocery&am=640&cu=INR&mc=5411&tn=Order%204821',
      mode: 'upi',
      timestamp: '2026-12-27T19:22:00.000Z',
    },
  ];

  return entries.map((item, idx) => {
    const res = analyzeInput(item.input, item.mode, [], item.callerClaim || 'unknown');
    return {
      ...res,
      id: `seed-chk-${idx + 1}`,
      timestamp: item.timestamp,
      isSample: true,
    };
  });
}

export const SCAM_PLAYBOOKS: ScamPlaybook[] = [
  {
    id: 'play-upi-refund',
    title: 'UPI Collect & Cashback Refund Trap',
    channel: 'WhatsApp · Marketplace · QR Code',
    targetVector: 'UPI Deep Links & Collect Requests',
    summary:
      'Fraudsters posing as online buyers or bank support send a payment link or QR code claiming you must approve it with your UPI PIN to receive money or a refund.',
    redFlags: [
      'Uses upi://collect or upi://mandate links for supposedly incoming funds.',
      'Notes contain words like "cashback", "refund", "verify KYC", or "OLX token".',
      'Display name shows a bank or army officer while the handle belongs to a personal account.',
    ],
    sampleQuote:
      '“I have sent Rs 5,000 advance. Open this link and enter your UPI PIN once to credit the refund to your bank.”',
    neverDo: 'Never enter your UPI PIN or scan a QR code to receive money.',
    safeAction:
      'Decline the request immediately. Genuine refunds credit automatically without any PIN entry.',
    testMode: 'upi',
    testInput:
      'upi://collect?pa=olxbuyer.army9912@paytmrefund&pn=Indian%20Army%20Buyer&am=12000&cu=INR&tn=Scan%20QR%20receive%20advance%20refund',
  },
  {
    id: 'play-digital-arrest',
    title: 'Digital Arrest & Fake Police Video Call',
    channel: 'International Call · WhatsApp · Skype',
    targetVector: 'Voice & Video Impersonation',
    summary:
      'Callers pretending to be CBI, Narcotics, Customs, or Police claim an illegal parcel was linked to your Aadhaar and coerce you onto a continuous video call demanding a "verification transfer".',
    redFlags: [
      'Foreign or spoofed phone numbers claiming to be domestic law enforcement.',
      'Threats of non-bailable arrest warrants unless you keep the camera on.',
      'Strict instruction not to inform family, friends, or local police.',
    ],
    sampleQuote:
      '“You are under digital arrest for money laundering. Stay on video call, do not tell anyone, and move funds to an RBI safe account for verification.”',
    neverDo: 'Never transfer money to a "safe account" or stay isolated on a video call.',
    safeAction:
      'Hang up immediately. Real police do not conduct digital arrests or demand deposits online. Verify directly at your nearest station or dial 1930.',
    testMode: 'message',
    testInput:
      'CBI Cyber Cell notice: Your Aadhaar is linked to a seized narcotics parcel. You are placed under digital arrest. Do not tell anyone in your family and stay on video call until you transfer Rs 75,000 refundable deposit to rbi.safeaccount@ybl.',
  },
  {
    id: 'play-electricity-kyc',
    title: 'Utility Cut-Off & Bank KYC SMS Phishing',
    channel: 'SMS · WhatsApp · RCS',
    targetVector: 'Lookalike Domains & Malicious APKs',
    summary:
      'Urgent texts warn that your electricity connection will be cut tonight or your bank KYC expires within hours, funneling you to a fake payment page or malware .apk.',
    redFlags: [
      'Extreme same-day deadline ("tonight at 9:30 PM", "within 2 hours").',
      'Lookalike URLs ending in .xyz, .top, .online, or shortened bit.ly links.',
      'Personal 10-digit mobile number listed as the official utility officer.',
    ],
    sampleQuote:
      '“Dear consumer, power will be disconnected tonight at 9:30 PM due to unpaid bill. Update immediately via bit.ly/bill-verify.”',
    neverDo: 'Never click payment links in unexpected SMS alerts or install .apk files.',
    safeAction:
      'Open your official electricity provider app, bank app, or paper bill to check your true balance directly.',
    testMode: 'message',
    testInput:
      'URGENT ALERT: Your HDFC bank KYC is suspended today. Your account will be blocked within 2 hours. Update PAN immediately at http://hdfc-kyc-update.xyz/login or call officer +91 9811000012',
  },
  {
    id: 'play-remote-access',
    title: 'Screen-Share & Remote Support Hijack',
    channel: 'Phone Call · Fake Helpline Search',
    targetVector: 'Remote Access Apps',
    summary:
      'Fake customer care numbers planted in search results instruct callers to install AnyDesk, TeamViewer, or QuickSupport so agents can read incoming OTPs and drain accounts.',
    redFlags: [
      'Insists you install AnyDesk, QuickSupport, RustDesk, or TeamViewer for a refund.',
      'Asks you to make a small Re 1 or Rs 10 "card activation" transaction while sharing screen.',
      'Callback originates from a personal mobile or spoofed 1800 number.',
    ],
    sampleQuote:
      '“Download QuickSupport from the Play Store and read out the 9-digit session ID so our technical desk can process your refund.”',
    neverDo: 'Never grant screen-sharing access to anyone calling about refunds or banking.',
    safeAction:
      'Uninstall any remote-access app requested by a stranger and contact the company only from inside its official mobile app.',
    testMode: 'message',
    testInput:
      'Dear customer, to process your Amazon refund of Rs 8,400 please download AnyDesk and share your screen code with support desk. Also keep your debit card and OTP ready for verification.',
  },
  {
    id: 'play-courier-customs',
    title: 'Courier / Customs Seized Parcel Scam',
    channel: 'Automated IVR Call · Foreign CLI',
    targetVector: 'Spoofed Automated Calls',
    summary:
      'Robocalls claim a FedEx/DHL package in your name was seized at customs and transfer you to a fake officer who asks for personal IDs and clearance fees.',
    redFlags: [
      'Starts with an automated prompt ("Press 1 to speak with customs support").',
      'Shows an unusual country code or repeating spoofed digits.',
      'Requests urgent payment to release a package you never ordered.',
    ],
    sampleQuote:
      '“Your FedEx parcel from Mumbai to Taiwan has been held by customs. Press 1 immediately to speak with our clearance officer.”',
    neverDo: 'Never press dial-pad prompts on unexpected automated threat calls.',
    safeAction:
      'Disconnect and check tracking numbers directly on the official courier website only if you actually shipped something.',
    testMode: 'call',
    testClaim: 'courier',
    testInput: '+44 20 12345678',
  },
  {
    id: 'play-task-job',
    title: 'Part-Time Task & Prepaid Investment Bait',
    channel: 'Telegram · WhatsApp · SMS',
    targetVector: 'Advance-Fee Social Engineering',
    summary:
      'Recruiters promise daily income for liking videos or rating hotels, paying out tiny initial rewards to build trust before trapping victims in high-value prepaid "crypto/task" deposits.',
    redFlags: [
      'Unsolicited high daily income offers moved immediately to Telegram groups.',
      'Requires you to pay an upfront "merchant task" or "clearance fee" to unlock withdrawals.',
      'Promises guaranteed, zero-risk returns on deposits.',
    ],
    sampleQuote:
      '“Earn Rs 3,000–8,000 daily from home with simple Google review tasks. Join our Telegram group for your welcome bonus.”',
    neverDo: 'Never pay upfront deposits to unlock earnings or withdraw alleged profits.',
    safeAction:
      'Block and report the sender number inside WhatsApp/Telegram immediately.',
    testMode: 'message',
    testInput:
      'Work from home part-time job! Earn daily income of Rs 5000 with guaranteed returns. Complete prepaid task in our Telegram group and send refundable deposit to taskbonus.vip@axis.',
  },
];
