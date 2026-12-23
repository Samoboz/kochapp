import * as ort from 'onnxruntime-web';
import { PaddleOcrService } from 'ppu-paddle-ocr/web';
import { readReceipt } from '../public/bon.js';
import { buildLines, countPrices } from '../public/zeilen.js';
import { bendAt, findBend } from './gerade.js';

const LONGEST = 2600;
const base = new URL('.', self.location.href);
ort.env.wasm.wasmPaths = base.href;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

async function load(name) {
  const response = await fetch(new URL(`modelle/${name}`, base));
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response.arrayBuffer();
}

async function start() {
  const [detection, recognition, charactersDictionary] = await Promise.all(['erkennen.ort', 'lesen.ort', 'zeichen.txt'].map(load));
  const service = new PaddleOcrService({
    model: { detection, recognition, charactersDictionary },
    session: { executionProviders: ['wasm'], graphOptimizationLevel: 'all' },
  });
  await service.initialize();
  return service;
}

let ready;
const getService = () => {
  ready ??= start().catch((error) => {
    ready = undefined;
    throw error;
  });
  return ready;
};

function turn(source, angle) {
  const [sin, cos] = [Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle))];
  const canvas = new OffscreenCanvas(Math.round(source.width * cos + source.height * sin), Math.round(source.width * sin + source.height * cos));
  const context = canvas.getContext('2d');
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(angle);
  context.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

function straighten(source) {
  const scale = Math.min(1, 640 / source.width);
  const small = new OffscreenCanvas(Math.round(source.width * scale), Math.round(source.height * scale));
  const pen = small.getContext('2d', { willReadFrequently: true });
  pen.drawImage(source, 0, 0, small.width, small.height);
  const shape = findBend(pen.getImageData(0, 0, small.width, small.height));
  const offsets = Array.from({ length: Math.ceil(source.width / 3) }, (_, index) => bendAt(shape, ((index + 0.5) * 3) / source.width - 0.5) * source.width);
  const top = Math.max(0, ...offsets);
  const bottom = Math.min(0, ...offsets);
  if (top - bottom < 6) return null;
  const canvas = new OffscreenCanvas(source.width, Math.ceil(source.height + top - bottom));
  const context = canvas.getContext('2d');
  offsets.forEach((offset, index) => context.drawImage(source, index * 3, 0, 4, source.height, index * 3, top - offset, 4, source.height));
  return canvas;
}

async function look(service, canvas) {
  const { results } = await service.recognize(canvas, { flatten: true, strategy: 'per-box', noCache: true });
  return results.map(({ text, box, confidence }) => ({ text, confidence, x: box.x, y: box.y, width: box.width, height: box.height }));
}

function attempt(boxes) {
  const lines = buildLines(boxes);
  const { complete, items } = readReceipt(lines);
  const trust = boxes.reduce((sum, box) => sum + box.confidence, 0) / (boxes.length || 1);
  return { lines, complete, rating: (complete ? 1000 : 0) + items.filter((item) => item.price !== null).length + trust };
}

async function read(blob, report) {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  let canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  report('laden');
  const service = await getService();
  report('lesen');
  let flat = straighten(canvas);
  let boxes = await look(service, flat ?? canvas);

  if (boxes.length > 3 && countPrices(boxes) < 2) {
    const upright = boxes.filter((box) => box.height > box.width * 1.3).length > boxes.length / 2;
    for (const angle of upright ? [Math.PI / 2, -Math.PI / 2] : [Math.PI]) {
      const turned = turn(canvas, angle);
      const even = straighten(turned);
      const found = await look(service, even ?? turned);
      if (countPrices(found) > countPrices(boxes)) [canvas, flat, boxes] = [turned, even, found];
      if (countPrices(boxes) >= 2) break;
    }
  }

  const first = attempt(boxes);
  if (first.complete || !flat) return first.lines;
  report('nachlesen');
  const second = attempt(await look(service, canvas));
  return second.rating > first.rating ? second.lines : first.lines;
}

self.addEventListener('message', async ({ data: { id, blob } }) => {
  try {
    const lines = await read(blob, (step) => self.postMessage({ id, step }));
    self.postMessage({ id, lines });
  } catch (error) {
    self.postMessage({ id, error: String(error?.message ?? error) });
  }
});
