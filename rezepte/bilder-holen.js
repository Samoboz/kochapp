import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const TARGET = new URL('../daten/rezeptbilder/', import.meta.url);
const PART = new URL('roh/bilder/', import.meta.url);
mkdirSync(TARGET, { recursive: true });
mkdirSync(PART, { recursive: true });

const list = Object.entries(JSON.parse(readFileSync(new URL('roh/laden.json', import.meta.url), 'utf8'))).filter(([file]) => !existsSync(new URL(file, TARGET)));
let done = 0;
let failed = 0;

const shrink = (from, to) =>
  new Promise((resolve, reject) => {
    const work = spawn('ffmpeg', ['-v', 'error', '-y', '-i', fileURLToPath(from), '-frames:v', '1', '-vf', "scale='min(640,iw)':-2", '-c:v', 'libwebp', '-q:v', '74', '-f', 'webp', fileURLToPath(to)]);
    work.on('error', reject).on('close', (code) => (code ? reject(new Error(`ffmpeg ${code}`)) : resolve()));
  });

async function take([file, url]) {
  const raw = new URL(`${file}.teil`, PART);
  const small = new URL(`${file}.neu`, PART);
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'kochapp (privat)' }, signal: AbortSignal.timeout(30_000) });
      if (!response.ok || !/^image\//.test(response.headers.get('content-type') ?? '')) throw new Error(`Status ${response.status}`);
      writeFileSync(raw, Buffer.from(await response.arrayBuffer()));
      await shrink(raw, small);
      renameSync(small, new URL(file, TARGET));
      break;
    } catch (error) {
      if (attempt === 3) {
        failed++;
        console.log(`${url}: ${error.message}`);
        break;
      }
      await wait(2000 * attempt);
    }
  }
  rmSync(raw, { force: true });
  if (++done % 200 === 0) console.log(`${done} von ${list.length}`);
  await wait(120);
}

await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (list.length > 0) await take(list.shift());
  }),
);
console.log(`Fertig: ${done - failed} Bilder geladen, ${failed} nicht erreichbar.`);
