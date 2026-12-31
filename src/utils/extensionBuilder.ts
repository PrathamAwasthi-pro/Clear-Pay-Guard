export interface ZipFileEntry {
  name: string;
  content: string;
}

const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Creates a standard uncompressed (STORE) ZIP archive in pure TypeScript
 * with zero external dependencies.
 */
export function buildZipBytes(files: ZipFileEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const checksum = crc32(dataBytes);

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const ldv = new DataView(localHeader.buffer);
    ldv.setUint32(0, 0x04034b50, true); // Local file header signature
    ldv.setUint16(4, 20, true); // Version needed to extract
    ldv.setUint16(6, 0, true); // General purpose bit flag
    ldv.setUint16(8, 0, true); // Compression method: 0 (STORE)
    ldv.setUint16(10, 0, true); // Mod time
    ldv.setUint16(12, 0x5621, true); // Mod date
    ldv.setUint32(14, checksum, true);
    ldv.setUint32(18, dataBytes.length, true);
    ldv.setUint32(22, dataBytes.length, true);
    ldv.setUint16(26, nameBytes.length, true);
    ldv.setUint16(28, 0, true); // Extra field length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(centralHeader.buffer);
    cdv.setUint32(0, 0x02014b50, true); // Central dir signature
    cdv.setUint16(4, 20, true); // Version made by
    cdv.setUint16(6, 20, true); // Version needed
    cdv.setUint16(8, 0, true);
    cdv.setUint16(10, 0, true); // STORE
    cdv.setUint16(12, 0, true);
    cdv.setUint16(14, 0x5621, true);
    cdv.setUint32(16, checksum, true);
    cdv.setUint32(20, dataBytes.length, true);
    cdv.setUint32(24, dataBytes.length, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true);
    cdv.setUint16(32, 0, true);
    cdv.setUint16(34, 0, true);
    cdv.setUint16(36, 0, true);
    cdv.setUint32(38, 0, true);
    cdv.setUint32(42, offset, true); // Relative offset of local header
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);

    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const endRecord = new Uint8Array(22);
  const edv = new DataView(endRecord.buffer);
  edv.setUint32(0, 0x06054b50, true); // End of central directory signature
  edv.setUint16(4, 0, true);
  edv.setUint16(6, 0, true);
  edv.setUint16(8, files.length, true);
  edv.setUint16(10, files.length, true);
  edv.setUint32(12, centralSize, true);
  edv.setUint32(16, offset, true);
  edv.setUint16(20, 0, true);

  const totalLength = offset + centralSize + endRecord.length;
  const out = new Uint8Array(totalLength);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(endRecord, cursor);
  return out;
}

export function buildExtensionFiles(appOrigin: string): ZipFileEntry[] {
  const cleanOrigin = appOrigin.replace(/\/+$/, '');

  const manifest = JSON.stringify(
    {
      manifest_version: 3,
      name: 'ClearPay Guard — Quick Scam Check',
      version: '1.0.0',
      description:
        'Right-click any suspicious link, UPI ID, phone number, or highlighted message to inspect it in ClearPay Guard.',
      permissions: ['contextMenus'],
      background: {
        service_worker: 'background.js',
      },
      action: {
        default_title: 'ClearPay Guard',
        default_popup: 'popup.html',
      },
    },
    null,
    2
  );

  const backgroundJs = `const APP_ORIGIN = ${JSON.stringify(cleanOrigin)};

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'clearpay-inspect',
    title: 'Inspect with ClearPay Guard',
    contexts: ['selection', 'link', 'page'],
  });
});

chrome.contextMenus.onClicked.addListener((info) => {
  const target = (info.selectionText || info.linkUrl || info.pageUrl || '').trim();
  if (!target) return;
  const isUpi = /^upi:\\/\\//i.test(target);
  const param = isUpi ? 'upi' : 'text';
  chrome.tabs.create({
    url: APP_ORIGIN + '/?' + param + '=' + encodeURIComponent(target),
  });
});
`;

  const popupHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>ClearPay Guard</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; width: 300px; margin: 0; padding: 14px; background: #F7F8FA; color: #101828; }
      h1 { font-size: 14px; margin: 0 0 6px; }
      p { font-size: 11px; color: #475467; margin: 0 0 10px; line-height: 1.4; }
      textarea { width: 100%; box-sizing: border-box; height: 74px; padding: 8px; border: 1px solid #D0D5DD; border-radius: 6px; font-family: ui-monospace, monospace; font-size: 11px; resize: vertical; }
      button { margin-top: 8px; width: 100%; padding: 8px 12px; border: 0; border-radius: 6px; background: #1E3A5F; color: #FFFFFF; font-weight: 600; font-size: 12px; cursor: pointer; }
      button:hover { background: #162B47; }
    </style>
  </head>
  <body>
    <h1>ClearPay Guard</h1>
    <p>Paste a UPI link, phone number, URL, or SMS to open a local pre-check.</p>
    <textarea id="input" placeholder="upi://pay?... or https://..."></textarea>
    <button id="checkBtn" type="button">Inspect in ClearPay Guard</button>
    <script src="popup.js"></script>
  </body>
</html>
`;

  const popupJs = `const APP_ORIGIN = ${JSON.stringify(cleanOrigin)};
document.getElementById('checkBtn').addEventListener('click', () => {
  const val = document.getElementById('input').value.trim();
  if (!val) return;
  const param = /^upi:\\/\\//i.test(val) ? 'upi' : 'text';
  chrome.tabs.create({ url: APP_ORIGIN + '/?' + param + '=' + encodeURIComponent(val) });
});
`;

  const readmeTxt = `ClearPay Guard — Manifest V3 Browser Extension
================================================

How to install in Chrome, Edge, or Brave:
1. Unzip this folder to a permanent location on your computer.
2. Open chrome://extensions (or edge://extensions).
3. Turn ON "Developer mode" in the top-right corner.
4. Click "Load unpacked" and select the unzipped folder.

How to use:
- Highlight any text, UPI ID, phone number, or link on a webpage.
- Right-click and choose "Inspect with ClearPay Guard".
- Or click the toolbar icon to paste and open a quick pre-check.

Target ClearPay Guard URL: ${cleanOrigin}
Note: This extension runs with minimal permissions ("contextMenus" only) and never reads pages in the background.
`;

  return [
    { name: 'clearpay-guard-extension/manifest.json', content: manifest },
    { name: 'clearpay-guard-extension/background.js', content: backgroundJs },
    { name: 'clearpay-guard-extension/popup.html', content: popupHtml },
    { name: 'clearpay-guard-extension/popup.js', content: popupJs },
    { name: 'clearpay-guard-extension/README.txt', content: readmeTxt },
  ];
}
