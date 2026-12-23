import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createApp } from '../server.js';

const PASSWORD = 'suppe-kocht-7';
const folder = mkdtempSync(join(tmpdir(), 'kochapp-'));
const file = join(folder, 'probe.db');
after(() => rmSync(folder, { recursive: true, force: true }));

async function start(database = ':memory:') {
  const server = createApp(database);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`;
  const stop = () => new Promise((done) => (server.close(done), server.closeAllConnections()));
  const client = () => {
    let cookie = '';
    const send = async (method, path, body, headers = {}) => {
      const response = await fetch(`${base}/api/${path}`, { method, headers: { Origin: base, 'Content-Type': 'application/json', Cookie: cookie, ...headers }, body: typeof body === 'string' ? body : body && JSON.stringify(body) });
      const set = response.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) : null, set };
    };
    return { send, get cookie() { return cookie; }, set cookie(value) { cookie = value; } };
  };
  return { base, stop, client };
}

const purchase = (id, extra = {}) => ({ id, shop: 'REWE', date: '2026-12-21', total: 298, items: [{ label: 'H-MILCH', name: 'Milch', group: 'Milch und Eier', count: 2, size: { value: 1000, unit: 'ml' }, price: 298 }], ...extra });
const signUp = async (app, name) => {
  const person = app.client();
  assert.equal((await person.send('POST', 'konto', { name, password: PASSWORD })).status, 201);
  return person;
};

describe('Konto', () => {
  let app;
  before(async () => (app = await start()));
  after(() => app.stop());

  test('erstellen, abmelden und wieder anmelden', async () => {
    const mia = app.client();
    const made = await mia.send('POST', 'konto', { name: '  Mia   Koch ', password: PASSWORD });
    assert.equal(made.status, 201);
    assert.equal(made.body.user.name, 'Mia Koch');
    assert.match(made.set, /^kochapp=[\w-]{43}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=7776000$/);
    const old = mia.cookie;
    assert.equal((await mia.send('POST', 'abmelden')).status, 204);
    mia.cookie = old;
    assert.equal((await mia.send('GET', 'ich')).body.user, null);
    assert.equal((await mia.send('POST', 'anmelden', { name: 'mia koch', password: PASSWORD })).body.user.name, 'Mia Koch');
    assert.equal((await mia.send('GET', 'ich')).body.user.name, 'Mia Koch');
  });

  test('gleicher Name geht nur einmal, auch bei gleichzeitigen Anfragen', async () => {
    const answers = await Promise.all(['Doppelt', 'DOPPELT', 'doppelt'].map((name) => app.client().send('POST', 'konto', { name, password: PASSWORD })));
    assert.deepEqual(answers.map(({ status }) => status).sort(), [201, 409, 409]);
  });

  test('schlechte Namen und Passwörter', async () => {
    for (const name of ['', 'x', '<b>Mia</b>', '-mia', 'a'.repeat(31), 5, null, 'Mia\u0000']) assert.equal((await app.client().send('POST', 'konto', { name, password: PASSWORD })).status, 400, String(name));
    for (const password of ['', 'kurz', 'passwort', 'aaaaaaaaaa', 'Neuer Koch', 'x1'.repeat(101), 12345678, undefined]) assert.equal((await app.client().send('POST', 'konto', { name: 'Neuer Koch', password })).status, 400, String(password));
  });

  test('falsches Passwort und unbekannter Name klingen gleich', async () => {
    await signUp(app, 'Emil');
    const wrong = await app.client().send('POST', 'anmelden', { name: 'Emil', password: 'falsch-falsch' });
    const nobody = await app.client().send('POST', 'anmelden', { name: 'Niemand', password: 'falsch-falsch' });
    assert.deepEqual([wrong.status, wrong.body], [nobody.status, nobody.body]);
    assert.equal(wrong.status, 403);
  });
});

describe('Einkäufe', () => {
  let app;
  before(async () => (app = await start()));
  after(() => app.stop());

  test('zwei Geräte sehen dieselben Einkäufe und Korrekturen', async () => {
    const phone = await signUp(app, 'Lena');
    const pc = app.client();
    await pc.send('POST', 'anmelden', { name: 'Lena', password: PASSWORD });
    assert.equal((await phone.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-1')], learned: { zaubertopf: 'Linsen', geschenkband: null } })).status, 201);
    const seen = (await pc.send('GET', 'ich')).body;
    assert.deepEqual(seen.purchases, [purchase('einkauf-1')]);
    assert.deepEqual(seen.learned, { zaubertopf: 'Linsen', geschenkband: null });
    assert.equal(seen.user.others, 1);
    await phone.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-1')], learned: { zaubertopf: 'Reis' } });
    const again = (await pc.send('GET', 'ich')).body;
    assert.equal(again.purchases.length, 1);
    assert.equal(again.learned.zaubertopf, 'Reis');
  });

  test('niemand kommt an fremde Einkäufe', async () => {
    const [anna, ben] = [await signUp(app, 'Anna'), await signUp(app, 'Ben')];
    await anna.send('POST', 'einkaeufe', { purchases: [purchase('von-anna')] });
    assert.deepEqual((await ben.send('GET', 'ich')).body.purchases, []);
    await ben.send('DELETE', 'einkaeufe/von-anna');
    assert.equal((await anna.send('GET', 'ich')).body.purchases.length, 1);
    await ben.send('POST', 'einkaeufe', { purchases: [purchase('von-anna', { shop: 'Fremd' })] });
    assert.equal((await anna.send('GET', 'ich')).body.purchases[0].shop, 'REWE');
    assert.equal((await anna.send('DELETE', 'einkaeufe/von-anna')).body.purchases.length, 0);
    const stranger = app.client();
    for (const [method, path] of [['POST', 'einkaeufe'], ['DELETE', 'einkaeufe/von-anna'], ['PUT', 'passwort'], ['DELETE', 'konto'], ['POST', 'andere-abmelden']]) assert.equal((await stranger.send(method, path, {})).status, 401, path);
  });

  test('unvollständige Einkäufe werden abgelehnt', async () => {
    const tom = await signUp(app, 'Tom');
    const item = purchase('x').items[0];
    const bad = [
      {}, { purchases: 'x' }, { purchases: [null] }, { purchases: [purchase('kurz')] }, { purchases: [purchase('einkauf-2', { date: '2026-02-31' })] }, { purchases: [purchase('einkauf-2', { items: [] })] },
      { purchases: [purchase('einkauf-2', { total: 1.5 })] }, { purchases: [purchase('einkauf-2', { items: [{ ...item, count: 0 }] })] }, { purchases: [purchase('einkauf-2', { items: [{ ...item, size: { value: 1, unit: 'Fass' } }] })] },
      { purchases: [purchase('einkauf-2'), purchase('einkauf-3', { shop: 7 })] }, { learned: { a: 5 } }, { learned: [] },
    ];
    for (const body of bad) assert.equal((await tom.send('POST', 'einkaeufe', body)).status, 400, JSON.stringify(body).slice(0, 90));
    assert.deepEqual((await tom.send('GET', 'ich')).body.purchases, []);
    assert.equal((await tom.send('POST', 'einkaeufe', { learned: JSON.parse('{"__proto__":"Milch"}') })).status, 201);
    assert.equal({}.Milch, undefined);
  });
});

describe('Vorrat', () => {
  let app;
  before(async () => (app = await start()));
  after(() => app.stop());
  const day = (ahead) => new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10);
  const item = (name, group, count = 1) => ({ label: name.toUpperCase(), name, group, count, size: null, price: 100 });
  const own = (id, values) => ({ id, name: 'Sahne', group: 'Milch und Eier', count: 1, until: day(2), sure: true, frozen: false, bought: day(0), purchase: null, ...values });
  const stockOf = async (person) => (await person.send('GET', 'ich')).body.stock;

  test('ein Bon füllt den Vorrat, Gleiches wird zusammengezählt', async () => {
    const mia = await signUp(app, 'Mia');
    const items = [item('Milch', 'Milch und Eier'), item('Hackfleisch', 'Fleisch'), item('Milch', 'Milch und Eier', 2), item('Nudeln', 'Vorrat'), item('Haushalt', 'Kein Lebensmittel')];
    const { body } = await mia.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-1', { date: day(0), items })] });
    assert.deepEqual(body.stock.map(({ name, count, until, sure }) => [name, count, until, sure]), [['Milch', 3, day(7), false], ['Hackfleisch', 1, null, false], ['Nudeln', 1, null, false]]);
    await mia.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-1', { date: day(0), items })] });
    assert.equal((await stockOf(mia)).length, 3);
  });

  test('alte Bons füllen nichts nach, neue ersetzen Überholtes', async () => {
    const tom = await signUp(app, 'Tom');
    const items = [item('Milch', 'Milch und Eier')];
    await tom.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-alt', { date: day(-60), items })] });
    assert.deepEqual(await stockOf(tom), []);
    await tom.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-vor', { date: day(-10), items })] });
    assert.equal((await stockOf(tom)).length, 1);
    await tom.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-neu', { date: day(0), items })] });
    assert.deepEqual((await stockOf(tom)).map((entry) => entry.purchase), ['einkauf-neu']);
  });

  test('eintragen, ändern und aufbrauchen', async () => {
    const lena = await signUp(app, 'Lena');
    const ben = await signUp(app, 'Ben');
    assert.equal((await lena.send('POST', 'vorrat', { entries: [own('selbst-eins'), own('selbst-zwei', { name: 'Brot', group: 'Brot' })] })).body.stock.length, 2);
    assert.equal((await lena.send('POST', 'vorrat', { entries: [own('selbst-eins', { until: day(5) })] })).body.stock[0].until, day(5));
    await ben.send('DELETE', 'vorrat/selbst-eins');
    assert.equal((await stockOf(lena)).length, 2);
    assert.deepEqual((await lena.send('DELETE', 'vorrat/selbst-eins')).body.stock.map(({ name }) => name), ['Brot']);
    assert.deepEqual(await stockOf(ben), []);
    const stranger = app.client();
    assert.equal((await stranger.send('POST', 'vorrat', { entries: [own('selbst-drei')] })).status, 401);
    assert.equal((await stranger.send('DELETE', 'vorrat/selbst-zwei')).status, 401);
  });

  test('mit dem Einkauf verschwindet nur, was niemand angefasst hat', async () => {
    const eva = await signUp(app, 'Eva');
    const { body } = await eva.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-1', { date: day(0), items: [item('Milch', 'Milch und Eier'), item('Lachs', 'Fisch')] })] });
    await eva.send('POST', 'vorrat', { entries: [{ ...body.stock[1], frozen: true }] });
    assert.deepEqual((await eva.send('DELETE', 'einkaeufe/einkauf-1')).body.stock.map(({ name }) => name), ['Lachs']);
  });

  test('lange Vergessenes räumt sich weg', async () => {
    const ida = await signUp(app, 'Ida');
    await ida.send('POST', 'vorrat', { entries: [own('lange-her', { until: day(-20), sure: false }), own('noch-da-1')] });
    assert.deepEqual((await stockOf(ida)).map(({ id }) => id), ['noch-da-1']);
  });

  test('ein Datum mit falschem Jahr wird abgelehnt statt still gelöscht', async () => {
    const noah = await signUp(app, 'Noah');
    const { status, body } = await noah.send('POST', 'vorrat', { entries: [own('selbst-eins', { until: day(-360), sure: true })] });
    assert.deepEqual([status, body.error], [400, 'Das Datum liegt zu weit zurück. Stimmt das Jahr?']);
    assert.equal((await noah.send('POST', 'vorrat', { entries: [own('selbst-eins', { until: day(-3), sure: true })] })).status, 200);
  });

  test('unvollständige Einträge werden abgelehnt', async () => {
    const jan = await signUp(app, 'Jan');
    const bad = [{}, { entries: [] }, { entries: [null] }, ...[{ id: 'x' }, { id: '../../etwas' }, { name: '' }, { count: 0 }, { count: 1.5 }, { until: 'morgen' }, { until: '2026-02-31' }, { bought: null }, { sure: 1 }, { frozen: 'ja' }, { purchase: 5 }].map((values) => ({ entries: [own('selbst-eins', values)] }))];
    for (const body of bad) assert.equal((await jan.send('POST', 'vorrat', body)).status, 400, JSON.stringify(body).slice(0, 120));
    assert.deepEqual(await stockOf(jan), []);
  });
});

describe('Schutz', () => {
  let app;
  before(async () => (app = await start()));
  after(() => app.stop());

  test('Anfragen von fremden Seiten kommen nicht durch', async () => {
    const mia = await signUp(app, 'Mia');
    for (const Origin of ['http://boese.example', 'null', `${app.base}0`]) assert.equal((await mia.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-1')] }, { Origin })).status, 403, Origin);
    assert.equal((await fetch(`${app.base}/api/abmelden`, { method: 'POST', headers: { Cookie: mia.cookie } })).status, 403);
    assert.equal((await mia.send('POST', 'einkaeufe', '{}', { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await mia.send('POST', 'einkaeufe', '{kaputt')).status, 400);
    assert.equal((await mia.send('POST', 'einkaeufe', JSON.stringify({ x: 'x'.repeat(1_100_000) }))).status, 413);
    assert.equal((await mia.send('GET', 'gibtsnicht')).status, 404);
    assert.equal((await mia.send('GET', 'ich')).body.user.name, 'Mia');
  });

  test('neues Passwort meldet andere Geräte ab', async () => {
    const [here, there] = [await signUp(app, 'Paul'), app.client()];
    await there.send('POST', 'anmelden', { name: 'Paul', password: PASSWORD });
    assert.equal((await here.send('PUT', 'passwort', { password: 'falsch-falsch', next: 'neue-suppe-8' })).status, 403);
    assert.equal((await here.send('PUT', 'passwort', { password: PASSWORD, next: 'kurz' })).status, 400);
    assert.equal((await here.send('PUT', 'passwort', { password: PASSWORD, next: 'neue-suppe-8' })).status, 200);
    assert.equal((await here.send('GET', 'ich')).body.user.name, 'Paul');
    assert.equal((await there.send('GET', 'ich')).body.user, null);
    assert.equal((await there.send('POST', 'anmelden', { name: 'Paul', password: PASSWORD })).status, 403);
    assert.equal((await there.send('POST', 'anmelden', { name: 'Paul', password: 'neue-suppe-8' })).status, 200);
    assert.equal((await here.send('POST', 'andere-abmelden')).body.user.others, 0);
    assert.equal((await there.send('GET', 'ich')).body.user, null);
  });

  test('gelöschtes Konto hinterlässt nichts', async () => {
    const eva = await signUp(app, 'Eva');
    await eva.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-1')] });
    assert.equal((await eva.send('DELETE', 'konto', { password: 'falsch-falsch' })).status, 403);
    assert.equal((await eva.send('DELETE', 'konto', { password: PASSWORD })).status, 204);
    const next = await signUp(app, 'Eva');
    assert.deepEqual((await next.send('GET', 'ich')).body.purchases, []);
  });

  test('nach zehn falschen Passwörtern ist Pause', async () => {
    await signUp(app, 'Ida');
    const tries = await Promise.all(Array.from({ length: 12 }, () => app.client().send('POST', 'anmelden', { name: 'Ida', password: 'falsch-falsch' })));
    assert.deepEqual([403, 429].map((status) => tries.filter((entry) => entry.status === status).length), [10, 2]);
    assert.equal((await app.client().send('POST', 'anmelden', { name: 'ida', password: PASSWORD })).status, 429);
  });
});

describe('Datei', () => {
  test('hält einen Neustart aus, ohne Passwort und Anmeldung im Klartext', async () => {
    const first = await start(file);
    const mia = await signUp(first, 'Mia');
    await mia.send('POST', 'einkaeufe', { purchases: [purchase('einkauf-1')] });
    await first.stop();
    const stored = readdirSync(folder).map((name) => readFileSync(join(folder, name), 'latin1')).join('');
    assert.ok(stored.includes('einkauf-1'));
    assert.ok(!stored.includes(PASSWORD) && !stored.includes(mia.cookie.split('=')[1]));

    const second = await start(file);
    const again = second.client();
    again.cookie = mia.cookie;
    assert.equal((await again.send('GET', 'ich')).body.purchases.length, 1);
    await second.stop();

    const run = (...args) => promisify(execFile)(process.execPath, [fileURLToPath(new URL('../server/passwort.js', import.meta.url)), ...args], { env: { ...process.env, KOCHAPP_DATEN: file } });
    const { stdout } = await run('mia');
    const password = stdout.match(/: (\S+)/)[1];
    await assert.rejects(run('niemand'), /./);
    const third = await start(file);
    const back = third.client();
    back.cookie = mia.cookie;
    assert.equal((await back.send('GET', 'ich')).body.user, null);
    assert.equal((await back.send('POST', 'anmelden', { name: 'Mia', password })).status, 200);
    await third.stop();
  });
});
