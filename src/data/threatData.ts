export type FraudCategory =
  | 'upi_collect'
  | 'kyc_sms'
  | 'digital_arrest'
  | 'apk_remote'
  | 'job_task'
  | 'utility_cutoff';

export interface FraudCategoryMeta {
  id: FraudCategory;
  label: string;
  shortLabel: string;
  color: string;
}

export const FRAUD_CATEGORIES: FraudCategoryMeta[] = [
  { id: 'upi_collect', label: 'UPI Collect / Cashback', shortLabel: 'UPI Trap', color: '#1E3A5F' },
  { id: 'kyc_sms', label: 'KYC Phishing SMS', shortLabel: 'KYC SMS', color: '#B45309' },
  { id: 'digital_arrest', label: 'Digital Arrest Call', shortLabel: 'Digital Arrest', color: '#991B1B' },
  { id: 'apk_remote', label: 'APK / Screen-Share', shortLabel: 'APK/Remote', color: '#7C2D12' },
  { id: 'job_task', label: 'Part-Time Task Scam', shortLabel: 'Task Scam', color: '#475467' },
  { id: 'utility_cutoff', label: 'Utility Cut-Off Threat', shortLabel: 'Utility', color: '#0F766E' },
];

export const INDIAN_REGIONS: string[] = [
  'Maharashtra',
  'Delhi NCR',
  'Karnataka',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Gujarat',
  'West Bengal',
  'Rajasthan',
  'Kerala',
];

export interface RegionalIncident {
  id: string;
  region: string;
  city: string;
  category: FraudCategory;
  severity: 'high' | 'critical' | 'caution';
  headline: string;
  summary: string;
  samplePattern: string;
  reportedCount: number;
  avgLossInr: number;
  daysAgo: number;
  source: 'reference' | 'local' | 'community';
  createdAt?: string;
  authorUid?: string;
}

// Offline reference dataset representing common regional patterns in India.
// User-submitted local reports merge directly into this feed and charts.
export const REFERENCE_REGIONAL_INCIDENTS: RegionalIncident[] = [
  {
    id: 'inc-01',
    region: 'Maharashtra',
    city: 'Mumbai',
    category: 'digital_arrest',
    severity: 'critical',
    headline: 'Fake customs parcel video interrogation targeting professionals',
    summary: 'Callers impersonating CBI/FedEx demand staying on Skype and transferring verification deposits.',
    samplePattern: 'CBI notice: illegal parcel linked to Aadhaar. Stay on video call and transfer Rs 50,000 verification deposit to cybercell.verify@ybl.',
    reportedCount: 42,
    avgLossInr: 185000,
    daysAgo: 0,
    source: 'reference',
  },
  {
    id: 'inc-02',
    region: 'Maharashtra',
    city: 'Pune',
    category: 'upi_collect',
    severity: 'high',
    headline: 'OLX buyer army-officer collect link wave',
    summary: 'Sellers on classified sites sent upi://collect links disguised as advance token receipts.',
    samplePattern: 'upi://collect?pa=olxbuyer.army9912@paytmrefund&pn=Advance%20Token&am=12000&cu=INR&tn=Receive%20Money',
    reportedCount: 38,
    avgLossInr: 22400,
    daysAgo: 1,
    source: 'reference',
  },
  {
    id: 'inc-03',
    region: 'Maharashtra',
    city: 'Thane',
    category: 'utility_cutoff',
    severity: 'high',
    headline: 'Late-evening electricity disconnect SMS alerts',
    summary: 'Personal mobile senders threaten power cut at 9:30 PM unless an APK bill verifier is installed.',
    samplePattern: 'Electricity power will be disconnected tonight at 9:30 PM. Install http://mahadiscom-bill-fix.xyz/bill.apk',
    reportedCount: 29,
    avgLossInr: 41200,
    daysAgo: 2,
    source: 'reference',
  },
  {
    id: 'inc-04',
    region: 'Delhi NCR',
    city: 'Gurugram',
    category: 'kyc_sms',
    severity: 'critical',
    headline: 'Spoofed SBI-KYC header phishing domain campaign',
    summary: 'Urgent PAN suspension SMS points to lookalike .xyz pages asking for netbanking credentials and OTP.',
    samplePattern: 'Dear customer, SBI YONO KYC expires today. Update PAN at http://sbi-kyc-update-alert.xyz or share OTP.',
    reportedCount: 54,
    avgLossInr: 68500,
    daysAgo: 0,
    source: 'reference',
  },
  {
    id: 'inc-05',
    region: 'Delhi NCR',
    city: 'Noida',
    category: 'job_task',
    severity: 'high',
    headline: 'Telegram review-rating prepaid task losses',
    summary: 'Small initial payouts lure victims into high-value prepaid cryptocurrency or UPI task deposits.',
    samplePattern: 'Earn Rs 5,000 daily rating hotels on Maps. Join Telegram task group and prepay Rs 3,000 deposit to unlock commission.',
    reportedCount: 47,
    avgLossInr: 94000,
    daysAgo: 1,
    source: 'reference',
  },
  {
    id: 'inc-06',
    region: 'Delhi NCR',
    city: 'New Delhi',
    category: 'digital_arrest',
    severity: 'critical',
    headline: 'TRAI SIM disconnection & fake Delhi Police calls',
    summary: 'Automated IVR warns mobile number will deactivate in 2 hours before routing to impersonators.',
    samplePattern: '+44 20 8492 1034',
    reportedCount: 35,
    avgLossInr: 142000,
    daysAgo: 3,
    source: 'reference',
  },
  {
    id: 'inc-07',
    region: 'Karnataka',
    city: 'Bengaluru',
    category: 'apk_remote',
    severity: 'critical',
    headline: 'Wedding invite & traffic challan APK sideloads',
    summary: 'Malicious .apk files shared on WhatsApp abuse SMS-read and accessibility permissions to siphon OTPs.',
    samplePattern: 'Check pending traffic challan photo immediately by opening http://vahan-challan-pay.xyz/challan.apk',
    reportedCount: 44,
    avgLossInr: 79000,
    daysAgo: 0,
    source: 'reference',
  },
  {
    id: 'inc-08',
    region: 'Karnataka',
    city: 'Bengaluru',
    category: 'upi_collect',
    severity: 'high',
    headline: 'Lookalike @oksbii cashback refund VPAs',
    summary: 'Typo-squatted bank suffixes claim pending merchant cashback refunds.',
    samplePattern: 'upi://pay?pa=ramesh.helpdesk9821@oksbii&pn=SBI%20Cashback%20Refund&am=4999&cu=INR&tn=Verify%20cashback',
    reportedCount: 39,
    avgLossInr: 19800,
    daysAgo: 2,
    source: 'reference',
  },
  {
    id: 'inc-09',
    region: 'Karnataka',
    city: 'Mysuru',
    category: 'utility_cutoff',
    severity: 'caution',
    headline: 'Fake BESCOM helpline search ads & callbacks',
    summary: 'Support numbers posted on fake listings request AnyDesk screen-share to verify Rs 10 payments.',
    samplePattern: 'Install AnyDesk to verify unpaid Rs 10 BESCOM electricity bill receipt before disconnection.',
    reportedCount: 22,
    avgLossInr: 31500,
    daysAgo: 4,
    source: 'reference',
  },
  {
    id: 'inc-10',
    region: 'Tamil Nadu',
    city: 'Chennai',
    category: 'kyc_sms',
    severity: 'high',
    headline: 'Credit card reward points expiry SMS wave',
    summary: 'Promotional -P headers advertise Rs 8,940 expiring points linking to CVV harvesting forms.',
    samplePattern: 'HDFC reward points worth Rs 8,940 expire tonight! Redeem now at http://hdfc-kyc-update.xyz/claim',
    reportedCount: 33,
    avgLossInr: 47200,
    daysAgo: 1,
    source: 'reference',
  },
  {
    id: 'inc-11',
    region: 'Tamil Nadu',
    city: 'Coimbatore',
    category: 'digital_arrest',
    severity: 'critical',
    headline: 'Senior citizens targeted with money-laundering threats',
    summary: 'Callers instruct victims not to speak to family while keeping video call connected for hours.',
    samplePattern: 'Do not inform family members. Stay on video call with Cyber Crime desk until Aadhaar clearance transfer completes.',
    reportedCount: 26,
    avgLossInr: 210000,
    daysAgo: 5,
    source: 'reference',
  },
  {
    id: 'inc-12',
    region: 'Telangana',
    city: 'Hyderabad',
    category: 'job_task',
    severity: 'high',
    headline: 'YouTube like-and-subscribe prepaid deposit rings',
    summary: 'Unverified WhatsApp numbers from international prefixes pitch flexible remote side-income tasks.',
    samplePattern: 'Work from home liking YouTube videos. Pay Rs 1,000 activation fee to unlock Rs 18,000 weekly bonus.',
    reportedCount: 41,
    avgLossInr: 82000,
    daysAgo: 1,
    source: 'reference',
  },
  {
    id: 'inc-13',
    region: 'Telangana',
    city: 'Hyderabad',
    category: 'apk_remote',
    severity: 'high',
    headline: 'Bank support APK sent to update nominee details',
    summary: 'WhatsApp callers coach users to enable Install Unknown Apps for forged bank support APKs.',
    samplePattern: 'Download YONO-Support-Fix.apk from our agent link to finish nominee verification.',
    reportedCount: 27,
    avgLossInr: 61500,
    daysAgo: 6,
    source: 'reference',
  },
  {
    id: 'inc-14',
    region: 'Uttar Pradesh',
    city: 'Lucknow',
    category: 'upi_collect',
    severity: 'high',
    headline: 'Fake customer-care refund QR codes circulating',
    summary: 'Victims searching airline/ecommerce helplines are sent QR codes claiming instant refund credit.',
    samplePattern: 'upi://pay?pa=refund.desk1102@ybl&pn=Instant%20Refund&am=8500&cu=INR&tn=Scan%20to%20receive',
    reportedCount: 36,
    avgLossInr: 26900,
    daysAgo: 3,
    source: 'reference',
  },
  {
    id: 'inc-15',
    region: 'Uttar Pradesh',
    city: 'Varanasi',
    category: 'kyc_sms',
    severity: 'high',
    headline: 'PM-scheme & subsidy link credential phishing',
    summary: 'Shortened SMS links ask beneficiaries to enter bank account details and UPI PIN.',
    samplePattern: 'Congratulations! Claim Rs 6,000 subsidy immediately by entering UPI PIN at http://subsidy-verify.top',
    reportedCount: 28,
    avgLossInr: 18400,
    daysAgo: 7,
    source: 'reference',
  },
  {
    id: 'inc-16',
    region: 'Gujarat',
    city: 'Ahmedabad',
    category: 'job_task',
    severity: 'critical',
    headline: 'Stock-tip WhatsApp group IPO allocation scams',
    summary: 'Fake institutional trading apps display fabricated profits before blocking withdrawals.',
    samplePattern: 'VIP IPO guaranteed allotment group: deposit funds directly to personal UPI handle for institutional quota.',
    reportedCount: 37,
    avgLossInr: 165000,
    daysAgo: 2,
    source: 'reference',
  },
  {
    id: 'inc-17',
    region: 'Gujarat',
    city: 'Surat',
    category: 'apk_remote',
    severity: 'high',
    headline: 'Merchant courier receipt APK malware',
    summary: 'Textile and retail merchants targeted with fake dispatch PDF/APK receipts over WhatsApp.',
    samplePattern: 'Courier delivery failed. Open parcel-receipt-88.apk to reschedule pickup.',
    reportedCount: 24,
    avgLossInr: 54000,
    daysAgo: 8,
    source: 'reference',
  },
  {
    id: 'inc-18',
    region: 'West Bengal',
    city: 'Kolkata',
    category: 'utility_cutoff',
    severity: 'high',
    headline: 'Gas & electricity bill update call impersonation',
    summary: 'Callers cite real customer numbers from leaked data and rush QuickSupport screen sharing.',
    samplePattern: 'Your gas connection shuts off tonight. Pay Rs 12 confirmation via QuickSupport screen share.',
    reportedCount: 31,
    avgLossInr: 39800,
    daysAgo: 4,
    source: 'reference',
  },
  {
    id: 'inc-19',
    region: 'Rajasthan',
    city: 'Jaipur',
    category: 'upi_collect',
    severity: 'high',
    headline: 'Hotel & rental advance booking phishing VPAs',
    summary: 'Fake homestay listings collect deposits via unverified personal handles with no MCC.',
    samplePattern: 'upi://pay?pa=royalstay.booking99@okaxis&pn=Jaipur%20Heritage%20Stay&am=7500&cu=INR',
    reportedCount: 30,
    avgLossInr: 15600,
    daysAgo: 5,
    source: 'reference',
  },
  {
    id: 'inc-20',
    region: 'Kerala',
    city: 'Kochi',
    category: 'digital_arrest',
    severity: 'critical',
    headline: 'NRIs and families hit by fake Mumbai Police calls',
    summary: 'International VoIP callers spoof landline prefixes citing narcotics parcels at airports.',
    samplePattern: 'Mumbai Crime Branch notice: passport flagged for parcel inspection. Join video call immediately.',
    reportedCount: 25,
    avgLossInr: 198000,
    daysAgo: 3,
    source: 'reference',
  },
  {
    id: 'inc-21',
    region: 'West Bengal',
    city: 'Howrah',
    category: 'kyc_sms',
    severity: 'caution',
    headline: 'Fake debit-card block reactivation texts',
    summary: 'Lookalike links ask users to re-verify PIN and expiry date within 30 minutes.',
    samplePattern: 'Alert: Your ATM card is temporarily blocked. Reactivate at http://bank-card-kyc.xyz',
    reportedCount: 21,
    avgLossInr: 28900,
    daysAgo: 9,
    source: 'reference',
  },
  {
    id: 'inc-22',
    region: 'Rajasthan',
    city: 'Udaipur',
    category: 'apk_remote',
    severity: 'caution',
    headline: 'E-challan WhatsApp APK links on highway routes',
    summary: 'Drivers receive fake speeding fine notices bundling malicious Android installer files.',
    samplePattern: 'E-challan Rs 2,000 pending. Download eChallan-Pay.apk immediately.',
    reportedCount: 19,
    avgLossInr: 33200,
    daysAgo: 10,
    source: 'reference',
  },
  {
    id: 'inc-23',
    region: 'Kerala',
    city: 'Thiruvananthapuram',
    category: 'job_task',
    severity: 'caution',
    headline: 'Fake Gulf recruitment fee UPI links',
    summary: 'Fraudulent placement agents request visa processing advances to personal VPAs.',
    samplePattern: 'Urgent Gulf interview slot. Pay Rs 15,000 visa processing fee to visa.agent77@ybl.',
    reportedCount: 17,
    avgLossInr: 42500,
    daysAgo: 11,
    source: 'reference',
  },
  {
    id: 'inc-24',
    region: 'Uttar Pradesh',
    city: 'Kanpur',
    category: 'digital_arrest',
    severity: 'critical',
    headline: 'Fake Aadhaar-linked SIM fraud arrest threat',
    summary: 'Threatening calls pressure victims into transferring savings to "safe RBI escrow accounts".',
    samplePattern: 'Transfer funds to RBI safe verification account right now to prove innocence.',
    reportedCount: 23,
    avgLossInr: 155000,
    daysAgo: 6,
    source: 'reference',
  },
];

export interface BankHelpline {
  id: string;
  bankName: string;
  fraudPhone: string;
  altPhone?: string;
  cardBlockTip: string;
  officialDomain: string;
}

export const BANK_HELPLINES: BankHelpline[] = [
  {
    id: 'sbi',
    bankName: 'State Bank of India (SBI)',
    fraudPhone: '1800 1234',
    altPhone: '1800 11 1109',
    cardBlockTip: 'SMS BLOCK <last 4 digits> to 567676 from registered mobile or use YONO app.',
    officialDomain: 'sbi.co.in',
  },
  {
    id: 'hdfc',
    bankName: 'HDFC Bank',
    fraudPhone: '1800 1600',
    altPhone: '1800 2600',
    cardBlockTip: 'Block card immediately inside HDFC MobileBanking or NetBanking > Cards.',
    officialDomain: 'hdfcbank.com',
  },
  {
    id: 'icici',
    bankName: 'ICICI Bank',
    fraudPhone: '1800 1080',
    cardBlockTip: 'Use iMobile Pay > Cards > Temporary/Permanent Block immediately.',
    officialDomain: 'icicibank.com',
  },
  {
    id: 'axis',
    bankName: 'Axis Bank',
    fraudPhone: '1860 419 5555',
    altPhone: '1800 419 5959',
    cardBlockTip: 'Freeze debit/credit cards via Axis Mobile app or SMS BLOCKCARD.',
    officialDomain: 'axisbank.com',
  },
  {
    id: 'kotak',
    bankName: 'Kotak Mahindra Bank',
    fraudPhone: '1860 266 2666',
    cardBlockTip: 'Lock card controls directly inside Kotak811 / Mobile Banking app.',
    officialDomain: 'kotak.com',
  },
  {
    id: 'pnb',
    bankName: 'Punjab National Bank (PNB)',
    fraudPhone: '1800 180 2222',
    altPhone: '1800 103 2222',
    cardBlockTip: 'SMS HOT <16-digit card number> to 5607040 or use PNB One app.',
    officialDomain: 'pnbindia.in',
  },
  {
    id: 'bob',
    bankName: 'Bank of Baroda',
    fraudPhone: '1800 5700',
    altPhone: '1800 258 4455',
    cardBlockTip: 'Switch off card channels immediately inside bob World app.',
    officialDomain: 'bankofbaroda.in',
  },
  {
    id: 'canara',
    bankName: 'Canara Bank',
    fraudPhone: '1800 1030',
    cardBlockTip: 'Hotlist card via Canara ai1 app or toll-free fraud desk.',
    officialDomain: 'canarabank.com',
  },
  {
    id: 'union',
    bankName: 'Union Bank of India',
    fraudPhone: '1800 22 2244',
    altPhone: '1800 208 2244',
    cardBlockTip: 'Disable card transactions inside Vyom app or call fraud helpline.',
    officialDomain: 'unionbankofindia.co.in',
  },
  {
    id: 'npci',
    bankName: 'NPCI UPI Dispute Portal',
    fraudPhone: '1800 120 1740',
    cardBlockTip: 'Also raise a UPI dispute inside PhonePe, GPay, Paytm, or BHIM transaction history.',
    officialDomain: 'npci.org.in',
  },
];

export interface OfficialPortal {
  id: string;
  name: string;
  contact: string;
  description: string;
  url: string;
}

export const OFFICIAL_PORTALS: OfficialPortal[] = [
  {
    id: 'helpline-1930',
    name: 'National Cyber Crime Helpline',
    contact: 'Dial 1930',
    description: 'Call immediately within the first 24 hours so nodal bank officers can freeze debited funds.',
    url: 'tel:1930',
  },
  {
    id: 'ncrp',
    name: 'National Cyber Crime Reporting Portal',
    contact: 'cybercrime.gov.in',
    description: 'File your formal online financial fraud complaint and save the acknowledgement number.',
    url: 'https://cybercrime.gov.in',
  },
  {
    id: 'chakshu',
    name: 'Sanchar Saathi — Chakshu',
    contact: 'sancharsaathi.gov.in',
    description: 'Report suspected fraud calls, SMS, and WhatsApp messages before money is lost.',
    url: 'https://sancharsaathi.gov.in',
  },
  {
    id: 'rbi-cms',
    name: 'RBI Ombudsman (If Bank Delays)',
    contact: 'cms.rbi.org.in',
    description: 'Escalate unresolved bank fraud disputes if no resolution is received within 30 days.',
    url: 'https://cms.rbi.org.in',
  },
];

export interface RecoveryStepTemplate {
  id: string;
  phase: 'Golden Hour (0–2 hrs)' | 'Same Day (2–24 hrs)' | 'Follow-Up';
  title: string;
  detail: string;
}

export const DEFAULT_RECOVERY_STEPS: RecoveryStepTemplate[] = [
  {
    id: 'rec-1930',
    phase: 'Golden Hour (0–2 hrs)',
    title: 'Call 1930 immediately to trigger a bank lien/freeze',
    detail: 'Keep the 12-digit UTR/reference number, amount, date, and scammer UPI/account handy.',
  },
  {
    id: 'rec-bank-freeze',
    phase: 'Golden Hour (0–2 hrs)',
    title: 'Freeze affected card, UPI PIN, or netbanking channel',
    detail: 'Use your official bank app or the verified Emergency Card helpline—never search numbers on Google.',
  },
  {
    id: 'rec-evidence',
    phase: 'Golden Hour (0–2 hrs)',
    title: 'Save screenshots of SMS, QR codes, call logs, and chat threads',
    detail: 'Do not delete the WhatsApp chat or block/clear history until screenshots are archived.',
  },
  {
    id: 'rec-portal',
    phase: 'Same Day (2–24 hrs)',
    title: 'Submit formal complaint on cybercrime.gov.in',
    detail: 'Record the official acknowledgement number below for your bank and police station.',
  },
  {
    id: 'rec-upi-dispute',
    phase: 'Same Day (2–24 hrs)',
    title: 'Raise an unauthorized transaction dispute with your bank & UPI app',
    detail: 'Use ClearPay Guard’s Report Packet to email your bank’s fraud desk in writing.',
  },
  {
    id: 'rec-chakshu',
    phase: 'Same Day (2–24 hrs)',
    title: 'Report scammer number on Sanchar Saathi (Chakshu)',
    detail: 'Helps telecom operators disconnect the caller ID and protect others.',
  },
  {
    id: 'rec-device',
    phase: 'Follow-Up',
    title: 'Uninstall unknown APKs/screen-share apps & change passwords',
    detail: 'If you installed AnyDesk or an APK, turn off mobile data/Wi-Fi first, remove it, and reset email/banking passwords from a clean device.',
  },
];
