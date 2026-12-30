# ClearPay Guard

ClearPay Guard is a pre-transaction fraud and scam risk checker built for everyday digital payments, calls, SMS messages, and suspicious links. It helps users pause, inspect, and verify payment requests or urgent alerts before sending money, clicking links, or sharing OTPs.

## Key Features

- **Pre-Check Inspector** — Paste a UPI link (`upi://pay?...`), bare VPA, phone number, web URL, or SMS/WhatsApp message to get a rule-based risk index (`0–100`), decoded payment fields, triggered red flags, extracted entities, and actionable next steps.
- **Real-Time UPI & QR Scanner** — Live safety scoring (`0–100`) as you paste or scan, issuer PSP bank lookup, typosquatted/lookalike handle detection (e.g., `@oksbii` vs `@oksbi`), Merchant Category Code (MCC) lookup, shareable check links (`?upi=...`), and client-side QR code decoding via uploaded images or camera (`jsqr`).
- **Caller ID & SMS Shield** — Instant warning banners cross-referencing caller prefixes, Indian DLT SMS sender headers (e.g., registered `-S` bank alerts vs `-P` promotional or personal mobiles), banking impersonation tactics, and a bundled offline reference fraud database.
- **Screenshot Text Extraction (OCR)** — Client-side OCR (`tesseract.js`) extracts text from SMS or WhatsApp screenshots directly in the browser.
- **Community Threat Radar** — Interactive regional scam intensity heatmap (Indian states × scam categories), Recharts stacked bar and 12-day incident volume area charts, a pausable localized fraud incident ticker, and local incident logging persisted on-device. *(Displays an illustrative offline reference dataset merged with reports saved locally on your device.)*
- **Safety Tools**
  - **Short-Link & Redirect Unwrapper** — Server-side `/api/unwrap-url` endpoint traces up to 5 public redirects without downloading page content, blocking private/loopback/internal IP ranges and timing out after 4 seconds per hop.
  - **APK & Suspicious File Inspector** — Static browser-only inspection of file headers, double extensions (e.g., `.pdf.apk`), suspicious keywords, and dangerous Android permission strings (`BIND_ACCESSIBILITY_SERVICE`, `READ_SMS`, `RECEIVE_SMS`, etc.) without uploading or executing files.
  - **Live Call Triage** — Rapid 3-tap triage while on a suspicious call that produces an immediate verdict and a safe script to read aloud before hanging up.
  - **Desktop Quick-Check Bookmarklet** — Copyable bookmarklet snippet to send highlighted URLs, numbers, or UPI IDs straight into ClearPay Guard.
- **Emergency Freeze & Call Card** — Verified official bank fraud helpline directory, card-block instructions, searchable filter, one-tap `tel:` links, and official reporting portals (`1930`, `cybercrime.gov.in`, `sancharsaathi.gov.in`, `cms.rbi.org.in`).
- **Post-Fraud Recovery Tracker** — Persistent golden-hour recovery checklist with elapsed-time indicator, 12-digit UTR reference field, `cybercrime.gov.in` acknowledgement ID, and case notes.
- **One-Click Dispute & Report Packet** — Generates formatted complaint packets for `1930` / `cybercrime.gov.in` and bank dispute email drafts (copy, download `.txt`, or open in mail client).
- **Trusted Family Alerts** — Save trusted contacts locally and send a pre-filled scam check alert via Web Share, SMS, email, or clipboard.
- **Interactive Scam Drill** — Practice quiz with real-world scam and safe scenarios, instant forensic explanations, and locally saved best score.
- **Pause & Verify Cool-Off Modal** — 10-second cool-off checklist before proceeding with risky payments.
- **Check Log & Personal Watchlist** — Local check history with CSV export, plus a block/trust watchlist that actively adjusts Pre-Check scores and supports JSON backup Export/Import.
- **Multilingual UI & Read-Aloud Warnings** — Localized navigation, verdicts, warning banners, and checklists in English, Hindi, Marathi, Tamil, Telugu, and Bengali, paired with one-tap `SpeechSynthesis` voice warnings.
- **Installable PWA & Web Share Target** — Offline-capable Progressive Web App (`vite-plugin-pwa`) with manifest icons and `share_target` support (`?upi=`, `?text=`, `?title=`).

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Visualizations**: Recharts
- **Scanning & OCR**: `jsqr` (QR decoding), `tesseract.js` (client-side OCR)
- **PWA**: `vite-plugin-pwa` (Workbox service worker & manifest)
- **Backend**: Express (`server.ts`) serving Vite middleware in development and the safe `/api/unwrap-url` redirect tracer

## Getting Started

### Prerequisites

- Node.js 20+ (or Bun)

### Install & Run

```bash
npm install
npm run dev
```

The app runs on `http://localhost:3000`.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite development server on port 3000 (`tsx server.ts`) |
| `npm run build` | Build production assets to `dist/` |
| `npm run start` | Run the server entry point (`node server.ts`) |
| `npm run preview` | Preview the built static bundle |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run clean` | Remove build artifacts |

### Running Unit Tests

Deterministic analysis, scanner, reporting, and threat analytics helpers are tested using Node’s built-in test runner:

```bash
npx tsx --test src/utils/analyzer.test.ts src/utils/realtimeScanners.test.ts src/utils/disputeAndContacts.test.ts src/utils/threatAnalytics.test.ts
```

## Project Structure

```text
├── server.ts                          # Express entry point + SSRF-hardened /api/unwrap-url route
├── public/                            # PWA icons, favicon, and manifest assets
└── src/
    ├── App.tsx                        # App shell, navigation state, modals, share_target handling
    ├── index.css                      # Tailwind v4 theme tokens and base styles
    ├── types/fraud.ts                 # Shared TypeScript interfaces and view types
    ├── i18n/translations.ts           # 6-language translation packs (en, hi, mr, ta, te, bn)
    ├── hooks/usePWAInstall.ts         # Install prompt and online/offline status hooks
    ├── data/
    │   ├── fraudDatabase.ts           # PSP registry, MCC directory, DLT headers, offline fraud DB
    │   ├── samples.ts                 # Quick samples, seed history/watchlist, scam playbooks
    │   └── threatData.ts              # Regional reference dataset, bank helplines, recovery steps
    ├── utils/
    │   ├── analyzer.ts                # Core pre-transaction fraud risk analyzer
    │   ├── realtimeScanners.ts        # Live UPI link & Caller/SMS analysis engines
    │   ├── disputeAndContacts.ts      # 1930 packet, bank email, family alert & JSON import helpers
    │   ├── threatAnalytics.ts         # Heatmap matrix, chart aggregations, file inspector, triage
    │   ├── storage.ts                 # localStorage helpers and CSV export
    │   └── *.test.ts                  # Unit test suites
    └── components/                    # Views, modals, QR/OCR panels, audio warning, and UI primitives
```

## Privacy & Data Handling

- **Local-First Analysis**: Payment links, VPAs, phone numbers, SMS text, QR images, screenshots (OCR), and inspected files are processed directly inside your browser. Check logs, watchlists, trusted contacts, recovery progress, and local incident reports are stored in `localStorage`.
- **Redirect Tracing Safeguards**: Only the optional **Short-Link & Redirect Unwrapper** sends a URL to the app’s `/api/unwrap-url` server route. Every redirect hop is restricted to public `http`/`https` hosts, blocks loopback/private/internal IP ranges, caps at 5 hops, and does not download page bodies.
- **No Automated Bank Verification**: Risk scores are heuristic, rule-based estimates designed to help you pause and verify—not official bank clearance or a substitute for confirming the registered payee name inside your UPI/banking app.
- **Note on First-Time OCR**: `tesseract.js` fetches its English language model over the network on first screenshot scan; manual text paste and all fraud rules continue working offline.

## Emergency Reporting

If money has been debited or an OTP was shared:
- **Call `1930`** immediately (India National Cyber Crime Helpline)
- File online at **[cybercrime.gov.in](https://cybercrime.gov.in)**
- Report suspected fraud calls/SMS at **[sancharsaathi.gov.in](https://sancharsaathi.gov.in)** (Chakshu)

## License

Apache-2.0
