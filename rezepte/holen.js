import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';

const API = 'https://www.kochwiki.org/w/api.php';
const ROOT = new URL('roh/', import.meta.url);
mkdirSync(ROOT, { recursive: true });

async function ask(query, tries = 4) {
  const url = `${API}?${new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...query })}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'kochapp (privat)' }, signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const answer = await response.json();
      if (answer.error) throw new Error(answer.error.info);
      return answer;
    } catch (error) {
      if (attempt === tries) throw error;
      await wait(3000 * attempt);
    }
  }
}

async function everyPage(namespace, file) {
  const path = new URL(file, ROOT);
  if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8'));
  const pages = [];
  let next = {};
  while (next) {
    const answer = await ask({ action: 'query', generator: 'allpages', gapnamespace: namespace, gapfilterredir: 'nonredirects', gaplimit: '50', prop: 'revisions', rvprop: 'content|ids|timestamp', rvslots: 'main', ...next });
    for (const page of answer.query?.pages ?? []) {
      const revision = page.revisions?.[0];
      if (revision) pages.push({ id: page.pageid, title: page.title, revision: revision.revid, date: revision.timestamp.slice(0, 10), text: revision.slots.main.content });
    }
    next = answer.continue;
    if (pages.length % 1000 < 50) console.log(`${file}: ${pages.length}`);
    await wait(250);
  }
  writeFileSync(path, JSON.stringify(pages));
  return pages;
}

async function pictures(pages) {
  const path = new URL('bilder.json', ROOT);
  if (existsSync(path)) return;
  const names = [...new Set(pages.map(({ text }) => text.match(/\|\s*Bild\s*=\s*([^\n|}]+\.(?:jpe?g|png))/i)?.[1].trim()).filter(Boolean))];
  const found = {};
  for (let start = 0; start < names.length; start += 50) {
    const answer = await ask({ action: 'query', titles: names.slice(start, start + 50).map((name) => `Datei:${name}`).join('|'), prop: 'imageinfo|revisions', iiprop: 'url|size|user|mime', iiurlwidth: '640', rvprop: 'content', rvslots: 'main' });
    const original = new Map((answer.query.normalized ?? []).map(({ from, to }) => [to, from]));
    for (const page of answer.query.pages ?? []) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      found[(original.get(page.title) ?? page.title).replace(/^Datei:/, '')] = { thumb: info.thumburl ?? info.url, page: info.descriptionurl, width: info.width, height: info.height, user: info.user, text: page.revisions?.[0]?.slots.main.content ?? '' };
    }
    if (start % 1000 === 0) console.log(`bilder.json: ${start} von ${names.length}`);
    await wait(250);
  }
  writeFileSync(path, JSON.stringify(found));
}

const pages = await everyPage('0', 'seiten.json');
await everyPage('14', 'kategorien.json');
await pictures(pages);
console.log('Fertig.');
