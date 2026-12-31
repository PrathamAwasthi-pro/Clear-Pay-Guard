import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80') || lower.startsWith('ff')) return true;
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice(7);
      return net.isIPv4(mapped) ? isPrivateIp(mapped) : true;
    }
    return false;
  }

  return true;
}

async function validatePublicHttpUrl(raw: string): Promise<URL> {
  const parsed = new URL(raw);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https links can be traced.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Internal or local addresses cannot be traced.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error('Private or loopback IP addresses are blocked.');
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (records.length === 0) {
    throw new Error('Could not resolve destination host.');
  }
  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      throw new Error('Destination resolves to a blocked private network address.');
    }
  }
  return parsed;
}

async function traceRedirects(initialRaw: string) {
  const MAX_HOPS = 5;
  const hops: Array<{ url: string; status: number }> = [];
  let currentUrl = await validatePublicHttpUrl(initialRaw);
  const originalUrl = currentUrl.toString();

  for (let i = 0; i < MAX_HOPS; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    let resp: Response;
    try {
      resp = await fetch(currentUrl.toString(), {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'ClearPayGuard-LinkChecker/1.0',
        },
      });
      if (resp.status === 405 || resp.status === 501) {
        resp = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': 'ClearPayGuard-LinkChecker/1.0',
          },
        });
        await resp.body?.cancel();
      }
    } finally {
      clearTimeout(timer);
    }

    hops.push({ url: currentUrl.toString(), status: resp.status });

    const location = resp.headers.get('location');
    if (resp.status >= 300 && resp.status < 400 && location) {
      const nextRaw = new URL(location, currentUrl).toString();
      currentUrl = await validatePublicHttpUrl(nextRaw);
      continue;
    }
    break;
  }

  return {
    originalUrl,
    finalUrl: currentUrl.toString(),
    hops,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/unwrap-url', async (req, res) => {
    try {
      const raw = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!raw || raw.length > 2048) {
        res.status(400).json({ error: 'Provide a valid http or https link under 2048 characters.' });
        return;
      }
      const data = await traceRedirects(raw);
      res.json(data);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? 'Link took too long to respond.'
          : err instanceof Error
            ? err.message
            : 'Unable to trace this link.';
      res.status(400).json({ error: msg });
    }
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    // Vite 8 injects /@vite/client even when hmr/ws are disabled in middlewareMode,
    // which attempts a WebSocket connection to port 24678 and logs a closed error.
    // Keep all genuine Vite client exports (updateStyle, removeStyle, etc.) and
    // stub only the WebSocket transport calls so the browser console stays clean.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace(/await\s+wsTransport\.connect\([^)]*\)/g, 'void 0')
          .replace(/await\s+wsTransport\.disconnect\(\)/g, 'void 0')
          .replace(/wsTransport\.send\([^)]*\)/g, 'void 0');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClearPay Guard server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
