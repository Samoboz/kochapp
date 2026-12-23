import { build } from 'esbuild';
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { V6_TINY_MODEL } from '../node_modules/ppu-paddle-ocr/model-catalogue.js';

const path = (file) => fileURLToPath(new URL(`../${file}`, import.meta.url));
await mkdir(path('public/leser/modelle'), { recursive: true });

await build({
  entryPoints: [path('leser/worker.js')],
  outfile: path('public/leser/worker.js'),
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  legalComments: 'none',
  alias: { 'onnxruntime-web': 'onnxruntime-web/wasm' },
  logLevel: 'warning',
});

const copies = {
  'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm': 'ort-wasm-simd-threaded.wasm',
  'onnxruntime-web/dist/ort-wasm-simd-threaded.mjs': 'ort-wasm-simd-threaded.mjs',
  'pdfjs-dist/legacy/build/pdf.min.mjs': 'pdf.min.mjs',
  'pdfjs-dist/legacy/build/pdf.worker.min.mjs': 'pdf.worker.min.mjs',
};
for (const [from, to] of Object.entries(copies)) await copyFile(path(`node_modules/${from}`), path(`public/leser/${to}`));

const models = { 'erkennen.ort': V6_TINY_MODEL.detection, 'lesen.ort': V6_TINY_MODEL.recognition, 'zeichen.txt': V6_TINY_MODEL.charactersDictionary };
for (const [name, url] of Object.entries(models)) {
  const file = path(`public/leser/modelle/${name}`);
  if ((await stat(file).catch(() => null))?.size) continue;
  console.log(`Lade ${name}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  await writeFile(file, Buffer.from(await response.arrayBuffer()));
}
console.log('Leser fertig: public/leser');
