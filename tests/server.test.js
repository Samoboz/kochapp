import assert from 'node:assert/strict';
import { request } from 'node:http';
import { after, describe, test } from 'node:test';
import { bendAt, findBend } from '../leser/gerade.js';
import { createApp } from '../server.js';

const server = createApp(':memory:');
await new Promise((done) => server.listen(0, '127.0.0.1', done));
after(() => (server.closeAllConnections(), server.close()));
const base = `http://127.0.0.1:${server.address().port}`;

describe('Server', () => {
  test('liefert alle Teile der Seite', async () => {
    const files = { '/': 'text/html', '/app.js': 'text/javascript', '/leser.js': 'text/javascript', '/style.css': 'text/css', '/beispiel.jpg': 'image/jpeg', '/bilder/apfel.webp': 'image/webp', '/fonts/gabarito.woff2': 'font/woff2', '/leser/worker.js': 'text/javascript', '/leser/ort-wasm-simd-threaded.wasm': 'application/wasm', '/leser/ort-wasm-simd-threaded.mjs': 'text/javascript', '/leser/pdf.min.mjs': 'text/javascript', '/leser/modelle/lesen.ort': 'application/octet-stream' };
    for (const [path, type] of Object.entries(files)) {
      const response = await fetch(base + path, { method: 'HEAD' });
      assert.equal(response.status, 200, path);
      assert.ok(response.headers.get('content-type').startsWith(type), path);
    }
  });

  test('schickt Unverändertes nicht noch einmal', async () => {
    const tag = (await fetch(`${base}/app.js`)).headers.get('etag');
    assert.equal((await fetch(`${base}/app.js`, { headers: { 'If-None-Match': tag } })).status, 304);
  });

  test('gibt nichts außerhalb des Ordners heraus und nimmt nichts an', async () => {
    const raw = (path) => new Promise((done, fail) => request(base, { path }, (response) => (response.resume(), done(response.statusCode))).on('error', fail).end());
    for (const path of ['/../package.json', '/..%2fserver.js', '/..%5cserver.js', '/%', '/leser', '/fehlt.js', '/../bons/bon.jpg', '/../daten/kochapp.db', '/daten/kochapp.db', '/server/konten.js']) assert.equal(await raw(path), 404, path);
    assert.equal((await fetch(base, { method: 'POST', body: 'x' })).status, 405);
  });
});

describe('Papier glattziehen', () => {
  const draw = (shape) => {
    const [width, height] = [500, 600];
    const data = new Uint8ClampedArray(width * height * 4).fill(235);
    for (let line = 0; line < 14; line++) {
      for (let x = 40; x < 460; x++) {
        if (x % 9 > 5 || (x > 250 && x < 380)) continue;
        const y = Math.round(80 + line * 32 + bendAt(shape, x / width - 0.5) * width);
        for (let row = y; row < y + 9; row++) data.fill(40, (row * width + x) * 4, (row * width + x) * 4 + 3);
      }
    }
    return { data, width, height };
  };

  test('findet Neigung und Wölbung', () => {
    for (const shape of [[0, 0, 0], [0.06, 0, 0], [-0.09, 0, 0], [0.03, 0.2, 0], [-0.05, 0.1, 0.4]]) {
      const found = findBend(draw(shape));
      for (const u of [-0.4, -0.2, 0.2, 0.4]) assert.ok(Math.abs(bendAt(found, u) - bendAt(shape, u)) * 500 < 4, `${shape} an ${u}: ${bendAt(found, u) * 500} statt ${bendAt(shape, u) * 500}`);
    }
  });

  test('ein leeres Bild bleibt, wie es ist', () => {
    assert.deepEqual(findBend({ data: new Uint8ClampedArray(100 * 100 * 4).fill(200), width: 100, height: 100 }), [0, 0, 0]);
  });
});
