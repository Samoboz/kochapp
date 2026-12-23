import { createReadStream, existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createApi } from './server/api.js';
import { openAccounts } from './server/konten.js';
import { openRecipes } from './server/rezepte.js';

const ROOT = fileURLToPath(new URL('public', import.meta.url));
export const DATA = process.env.KOCHAPP_DATEN || fileURLToPath(new URL('daten/kochapp.db', import.meta.url));
const RECIPES = process.env.KOCHAPP_REZEPTE || fileURLToPath(new URL('daten/rezepte.db', import.meta.url));
const PICTURES = process.env.KOCHAPP_BILDER || fileURLToPath(new URL('daten/gerichtbilder', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.ort': 'application/octet-stream',
};
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-cache',
};

const refuse = (response, status, text) => {
  response.writeHead(status, { ...HEADERS, 'Content-Type': TYPES['.txt'] });
  response.end(text);
};

async function serve(request, response, pictures) {
  if (!['GET', 'HEAD'].includes(request.method)) return refuse(response, 405, 'Nicht erlaubt');
  try {
    const { pathname } = new URL(request.url, 'http://localhost');
    const picture = pathname.match(/^\/gerichtbilder\/([a-z0-9-]+\.webp)$/)?.[1];
    const file = picture ? join(pictures, picture) : resolve(join(ROOT, decodeURIComponent(pathname.endsWith('/') ? `${pathname}index.html` : pathname)));
    const type = TYPES[extname(file)];
    if (!type || (!picture && !file.startsWith(ROOT + sep))) throw new Error('not allowed');
    const info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
    const tag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
    if (request.headers['if-none-match'] === tag) {
      response.writeHead(304, { ...HEADERS, ETag: tag });
      return response.end();
    }
    response.writeHead(200, { ...HEADERS, 'Content-Type': type, 'Content-Length': info.size, ETag: tag });
    if (request.method === 'HEAD') return response.end();
    createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch {
    refuse(response, 404, 'Nicht gefunden');
  }
}

export function createApp(file = DATA, recipeFile = RECIPES, pictures = PICTURES) {
  const accounts = openAccounts(file);
  const recipes = openRecipes(recipeFile, pictures);
  const answer = createApi(accounts, recipes);
  const server = createServer((request, response) => (request.url.startsWith('/api/') ? answer(request, response, HEADERS) : serve(request, response, pictures)));
  server.requestTimeout = 30_000;
  return server.on('close', () => {
    accounts.close();
    recipes?.close();
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 4198;
  if (!existsSync(RECIPES)) console.log('Die Rezepte fehlen noch. Einmal "npm run rezepte" starten, das dauert etwa 20 Minuten.');
  createApp().listen(port, () => {
    console.log(`Kochapp läuft: http://localhost:${port}`);
    Object.values(networkInterfaces())
      .flat()
      .filter((net) => net?.family === 'IPv4' && !net.internal)
      .forEach((net) => console.log(`Am Handy im WLAN: http://${net.address}:${port}`));
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(0));
}
