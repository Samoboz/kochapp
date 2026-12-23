import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { createApp } from '../server.js';
import { openRecipes, writeRecipes } from '../server/rezepte.js';
import { fold, strength } from '../server/suche.js';

const folder = mkdtempSync(join(tmpdir(), 'kochapp-'));
const file = join(folder, 'rezepte.db');
const recipe = (id, title, { score = 5, courses = ['hauptgericht'], country = null, tags = [], months = [], names = [], others = [], image = null } = {}) => ({
  id,
  title,
  score,
  data: { id, title, own: id.startsWith('eigen-'), courses, country, tags, months, minutes: 30, level: 'leicht', values: null, image, icons: [], groups: [{ title: '', items: [...names.map((name) => ({ text: name, name })), ...others.map((text) => ({ text }))] }], steps: [{ title: '', steps: ['Kochen.'] }] },
});
writeRecipes(file, [
  recipe('kw-1', 'Kartoffelsuppe', { courses: ['suppe'], country: 'deutsch', tags: ['vegetarisch', 'winter'], months: [12, 1], names: ['Kartoffeln', 'Möhren', 'Lauch', 'Salz'] }),
  recipe('kw-2', 'Hähnchen mit Reis', { tags: ['proteinreich', 'schnell'], names: ['Hähnchen', 'Reis', 'Paprika', 'Zwiebeln', 'Öl'], score: 8 }),
  recipe('kw-3', 'Gemüsecurry', { country: 'indisch', tags: ['vegan', 'vegetarisch', 'schnell'], names: ['Kokosmilch', 'Paprika', 'Reis', 'Kartoffeln'] }),
  recipe('kw-4', 'Zitronengrassuppe', { score: 1, names: ['Kokosmilch', 'Paprika', 'Reis'], others: ['Zitronengras', 'kaltes Wasser'] }),
  recipe('eigen-bowl', 'Bowl mit Käse', { tags: ['vegetarisch'], names: ['Gouda', 'Reis', 'Paprika'] }),
]);
const book = openRecipes(file, folder, () => new Date('2026-12-22T12:00:00Z'));
const find = (wanted) => book.find({ fuer: [], ...wanted });
const ids = (wanted) => find(wanted).recipes.map(({ id }) => id);

const server = createApp(':memory:', file, folder);
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;
after(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  book.close();
  rmSync(folder, { recursive: true, force: true });
});

describe('Suche', () => {
  test('ohne Angaben kommen alle, die besten zuerst', () => {
    assert.equal(find({}).count, 5);
    assert.equal(ids({})[0], 'kw-2');
  });
  test('Titel und Zutaten, auch gebeugt und klein geschrieben', () => {
    assert.deepEqual(ids({ suche: 'kartoffeln' }), ['kw-1', 'kw-3']);
    assert.deepEqual(ids({ suche: 'hähnchen paprika' }), ['kw-2']);
    assert.deepEqual(ids({ suche: 'Pizza' }), []);
  });
  test('Treffer am Wortanfang und am Wortende, nicht mitten in fremden Wörtern', () => {
    const cases = [['lauch', 'lauchstange', true], ['lauch', 'knoblauch', false], ['ei', 'weisser', false], ['eis', 'vanilleeis', true], ['eis', 'basmatireis', false], ['wein', 'rotwein', true], ['wein', 'schweinefilet', false], ['kaese', 'schafskaese', true], ['nudel', 'bandnudeln', true], ['mett', 'limetten', false], ['ente', 'entenbrust', true]];
    for (const [word, token, fits] of cases) assert.equal(strength(word, token) > 0, fits, `${word} in ${token}`);
  });
  test('andere Wörter für dasselbe und Tippfehler', () => {
    assert.deepEqual(ids({ suche: 'Karotten' }), ['kw-1']);
    assert.equal(find({ suche: 'Karotten' }).instead, null);
    assert.deepEqual([ids({ suche: 'Hänchen' }), find({ suche: 'Hänchen' }).instead], [['kw-2'], 'Hähnchen']);
    assert.deepEqual([find({ suche: 'xyzabc' }).count, find({ suche: 'xyzabc' }).instead], [0, null]);
    assert.deepEqual(ids({ suche: 'Hähnchen mit Paprika' }), ['kw-2']);
  });
  test('alles da nur, wenn auch unbekannte Zutaten zählen', () => {
    const names = new Set(['Kokosmilch', 'Paprika', 'Reis', 'Kartoffeln']);
    assert.deepEqual(find({ names }).recipes.filter(({ id }) => id === 'kw-3').map(({ here, need }) => [here, need]), [[4, 4]]);
    assert.deepEqual(find({ names }).recipes.filter(({ id }) => id === 'kw-4').map(({ here, need }) => [here, need]), [[3, 4]]);
  });
  test('Umlaute', () => assert.equal(fold('Köfte à la Straße'), 'koefte a la strasse'));
  test('Filter lassen sich verbinden', () => {
    assert.deepEqual(ids({ fuer: ['vegetarisch', 'schnell'] }), ['kw-3']);
    assert.deepEqual(ids({ was: 'suppe', wann: 'jetzt' }), ['kw-1']);
    assert.deepEqual(ids({ woher: 'indisch' }), ['kw-3']);
  });
  test('die Zahlen an den Filtern stimmen mit dem Ergebnis überein', () => {
    const { counts } = find({ fuer: ['vegetarisch'] });
    for (const [wish, count] of Object.entries(counts.fuer)) assert.equal(find({ fuer: ['vegetarisch', wish] }).count, count, wish);
    for (const [was, count] of Object.entries(counts.was)) assert.equal(find({ fuer: ['vegetarisch'], was }).count, count, was);
  });
  test('passt zum Vorrat: Grundzutaten zählen nicht, ähnliche Sorten schon', () => {
    const { recipes } = find({ names: new Set(['Hähnchenbrust', 'Reis', 'Paprika', 'Zwiebeln', 'Emmentaler']) });
    assert.deepEqual(recipes.map(({ id, here, need }) => [id, here, need]), [['kw-2', 4, 4], ['eigen-bowl', 3, 3]]);
  });
  test('was bald abläuft, kommt zuerst dran', () => {
    const wanted = (soon, names = []) => find({ names: new Set(names), soon: new Map(soon) }).recipes.map(({ id, saves }) => [id, saves]);
    assert.deepEqual(wanted([['Lauch', 1]], ['Kartoffeln']), [['kw-1', ['Lauch']]]);
    assert.deepEqual(wanted([['Paprika', 2], ['Hähnchenbrust', 0]], ['Reis'])[0], ['kw-2', ['Hähnchenbrust', 'Paprika']]);
    assert.deepEqual(wanted([['Lachs', 0]], ['Reis', 'Paprika']), []);
    assert.deepEqual(book.start({ names: new Set(['Kartoffeln']), soon: new Map([['Lauch', 1]]) }).bald.map(({ id }) => id), ['kw-1']);
    assert.deepEqual(book.start().bald, []);
  });
});

const headers = { 'Content-Type': 'application/json', Origin: base };
const signUp = async (name) => {
  const response = await fetch(`${base}/api/konto`, { method: 'POST', headers, body: JSON.stringify({ name, password: 'ein gutes Testwort' }) });
  const cookie = response.headers.get('set-cookie').split(';')[0];
  return (method, path, body) => fetch(`${base}/api/${path}`, { method, headers: { ...headers, Cookie: cookie }, body: body && JSON.stringify(body) });
};
const line = (id, values) => ({ id, text: 'Milch', name: 'Milch', count: null, unit: null, recipe: null, heading: null, portions: null, place: 1, done: false, gone: false, at: 1000, ...values });

describe('Rezepte über den Server', () => {
  test('ohne Anmeldung lesen', async () => {
    assert.equal((await (await fetch(`${base}/api/rezepte?was=suppe`)).json()).count, 1);
    assert.equal((await (await fetch(`${base}/api/rezepte/kw-2`)).json()).title, 'Hähnchen mit Reis');
    assert.equal((await fetch(`${base}/api/rezepte/kw-99`)).status, 404);
    assert.equal((await fetch(`${base}/api/rezepte/start`)).status, 200);
    assert.equal((await fetch(`${base}/api/rezepte?mein=gemerkt`)).status, 401);
    assert.equal((await fetch(`${base}/rezeptbilder/..%2frezepte.db`)).status, 404);
  });
  test('ein neues Gerichtbild erscheint ohne Neustart', async () => {
    const read = async () => (await (await fetch(`${base}/api/rezepte/kw-3`)).json()).picture;
    assert.equal(await read(), false);
    writeFileSync(join(folder, 'kw-3.webp'), 'bild');
    assert.equal(await read(), true);
    const { recipes } = await (await fetch(`${base}/api/rezepte`)).json();
    assert.deepEqual(recipes.map(({ picture }) => picture), [true, false, false, false, false]);
    assert.equal(recipes[0].id, 'kw-3');
    assert.equal((await fetch(`${base}/gerichtbilder/kw-3.webp`)).headers.get('content-type'), 'image/webp');
    for (const path of ['kw-1.webp', '..%2frezepte.db', 'rezepte.db']) assert.equal((await fetch(`${base}/gerichtbilder/${path}`)).status, 404, path);
  });
  test('merken, nur für das eigene Konto', async () => {
    const [ada, ben] = [await signUp('Ada'), await signUp('Ben')];
    assert.deepEqual((await (await ada('PUT', 'gemerkt/kw-1')).json()).saved, ['kw-1']);
    assert.equal((await ada('PUT', 'gemerkt/kw-99')).status, 404);
    assert.equal((await (await ada('GET', 'rezepte?mein=gemerkt')).json()).count, 1);
    assert.equal((await (await ben('GET', 'rezepte?mein=gemerkt')).json()).count, 0);
    assert.deepEqual((await (await ada('DELETE', 'gemerkt/kw-1')).json()).saved, []);
  });
  test('Vorschläge kommen aus dem Vorrat und beachten das Datum', async () => {
    const cem = await signUp('Cem');
    const items = ['Hähnchen', 'Reis', 'Paprika', 'Zwiebeln'].map((name) => ({ label: name, name, group: 'Gemüse', count: 1, size: null, price: 100 }));
    const day = (back) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
    await cem('POST', 'einkaeufe', { purchases: [{ id: 'alter-einkauf', shop: null, date: day(60), total: null, items }], learned: {} });
    assert.equal((await (await cem('GET', 'rezepte?mein=vorrat')).json()).count, 0);
    await cem('POST', 'einkaeufe', { purchases: [{ id: 'neuer-einkauf', shop: null, date: day(1), total: null, items }], learned: {} });
    assert.equal((await (await cem('GET', 'rezepte?mein=vorrat')).json()).recipes[0].id, 'kw-2');
    assert.equal((await (await cem('GET', 'rezepte?mein=bald')).json()).count, 0);
    const { stock } = await (await cem('GET', 'ich')).json();
    const paprika = stock.find(({ name }) => name === 'Paprika');
    await cem('POST', 'vorrat', { entries: [{ ...paprika, until: day(-1), sure: true }] });
    const { recipes } = await (await cem('GET', 'rezepte?mein=bald')).json();
    assert.deepEqual([recipes[0].id, recipes[0].saves, recipes[0].here], ['kw-2', ['Paprika'], 4]);
    assert.equal((await (await cem('GET', 'rezepte/start')).json()).bald[0].id, 'kw-2');
    assert.equal((await fetch(`${base}/api/rezepte?mein=bald`)).status, 401);
  });
});

describe('Einkaufsliste im Konto', () => {
  test('der neuere Haken gewinnt', async () => {
    const dana = await signUp('Dana');
    await dana('POST', 'liste', { lines: [line('zeile-eins', { at: 1000 })] });
    await dana('POST', 'liste', { lines: [line('zeile-eins', { at: 3000, done: true })] });
    const { list } = await (await dana('POST', 'liste', { lines: [line('zeile-eins', { at: 2000 })] })).json();
    assert.equal(list.length, 1);
    assert.equal(list[0].done, true);
  });
  test('Gelöschtes kommt nicht zurück', async () => {
    const elif = await signUp('Elif');
    await elif('POST', 'liste', { lines: [line('zeile-eins', { at: 2000, gone: true })] });
    assert.deepEqual((await (await elif('POST', 'liste', { lines: [line('zeile-eins', { at: 1000 })] })).json()).list, []);
  });
  test('Listen sind getrennt und Unsinn wird abgelehnt', async () => {
    const [finn, gül] = [await signUp('Finn'), await signUp('Gül')];
    await finn('POST', 'liste', { lines: [line('zeile-eins')] });
    assert.deepEqual((await (await gül('GET', 'ich')).json()).list, []);
    for (const wrong of [{}, { lines: [{}] }, { lines: [line('x')] }, { lines: [line('zeile-zwei', { recipe: '<b>' })] }, { lines: [line('zeile-zwei', { text: 'x'.repeat(400) })] }]) assert.equal((await finn('POST', 'liste', wrong)).status, 400);
    assert.equal((await fetch(`${base}/api/liste`, { method: 'POST', headers, body: '{"lines":[]}' })).status, 401);
  });
  test('eine Zeit aus der Zukunft sperrt die Zeile nicht', async () => {
    const hale = await signUp('Hale');
    await hale('POST', 'liste', { lines: [line('zeile-eins', { at: Date.now() + 1e9 })] });
    await new Promise((done) => setTimeout(done, 5));
    const { list } = await (await hale('POST', 'liste', { lines: [line('zeile-eins', { at: Date.now(), done: true })] })).json();
    assert.equal(list[0].done, true);
  });
});
