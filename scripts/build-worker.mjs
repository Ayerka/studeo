import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadEnv } from 'vite';

const root = path.resolve(import.meta.dirname, '..');
const clientDir = path.join(root, 'dist/client');
const serverDir = path.join(root, 'dist/server');

const env = loadEnv(process.env.NODE_ENV || 'production', root, 'VITE_');
const supabaseUrl = env.VITE_SUPABASE_URL || '';
const supabaseKey = env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

if (!supabaseUrl || !supabaseKey) {
  console.error('Brak VITE_SUPABASE_URL lub VITE_SUPABASE_PUBLISHABLE_KEY. Skopiuj .env.example do .env.local i uzupełnij wartości.');
  process.exit(1);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

const assets = {};
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full);
      continue;
    }
    const name = '/' + path.relative(clientDir, full).split(path.sep).join('/');
    if (name === '/_headers') continue;
    assets[name] = {
      body: (await readFile(full)).toString('base64'),
      type: MIME_TYPES[path.extname(entry.name).toLowerCase()] || 'application/octet-stream',
    };
  }
}

await walk(clientDir);
await mkdir(serverDir, { recursive: true });
await mkdir(path.join(root, 'dist/.openai'), { recursive: true });

const source = [
  await readFile(path.join(root, 'worker/headers.js'), 'utf8'),
  await readFile(path.join(root, 'worker/proxy.js'), 'utf8'),
].join('\n');

const runtime = `
const SUPABASE_CONFIG=${JSON.stringify({ url: supabaseUrl, publishableKey: supabaseKey })};
const WORKER_SECURITY_HEADERS=createSecurityHeaders(SUPABASE_CONFIG.url);
const ASSETS=${JSON.stringify(assets)};
function assetResponse(request, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const asset = ASSETS[url.pathname] || (url.pathname === '/' ? ASSETS['/index.html'] : null);
  if (asset) {
    return new Response(request.method === 'HEAD' ? null : Uint8Array.from(atob(asset.body), (c) => c.charCodeAt(0)), {
      headers: {
        'Content-Type': asset.type,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': url.pathname.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache',
      },
    });
  }
  // SPA fallback: trasy React (np. /student, /course/lesson/x) muszą działać po odświeżeniu.
  const navigation = (request.method === 'GET' || request.method === 'HEAD') && !/\\.[a-z0-9]+$/i.test(url.pathname);
  const html = ASSETS['/index.html'];
  if (navigation && html) {
    return new Response(request.method === 'HEAD' ? null : Uint8Array.from(atob(html.body), (c) => c.charCodeAt(0)), {
      headers: {
        'Content-Type': html.type,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': 'no-cache',
      },
    });
  }
  return new Response('Not found', { status: 404 });
}
async function route(request) {
  const url = new URL(request.url);
  if (url.pathname === '/api/task-help') return proxyAI(request, 'task-help', SUPABASE_CONFIG);
  if (url.pathname === '/api/ocr') return proxyAI(request, 'ocr', SUPABASE_CONFIG);
  if (url.pathname === '/api/study') return proxyAI(request, 'study', SUPABASE_CONFIG);
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
  return assetResponse(request, url);
}
export default {
  async fetch(request) {
    const res = await route(request);
    const out = new Response(res.body, res);
    for (const [key, value] of Object.entries(WORKER_SECURITY_HEADERS)) out.headers.set(key, value);
    return out;
  },
};
`;

await writeFile(path.join(serverDir, 'index.js'), source + runtime);
await writeFile(path.join(root, 'dist/.openai/hosting.json'), await readFile(path.join(root, '.openai/hosting.json')));
console.log(`Zbudowano Workera: dist/server/index.js (${Object.keys(assets).length} zasobów).`);
