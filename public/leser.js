import { buildLines } from './zeilen.js';

let worker;
let counter = 0;
const open = new Map();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('leser/worker.js', import.meta.url), { type: 'module' });
  worker.addEventListener('message', ({ data }) => {
    const job = open.get(data.id);
    if (!job) return;
    if (data.step) return job.report(data.step);
    open.delete(data.id);
    if (data.error) job.fail(new Error(data.error));
    else job.done(data.lines);
  });
  worker.addEventListener('error', () => {
    open.forEach((job) => job.fail(new Error('worker')));
    open.clear();
    worker = undefined;
  });
  return worker;
}

const readImage = (blob, report) =>
  new Promise((done, fail) => {
    const id = ++counter;
    open.set(id, { done, fail, report });
    getWorker().postMessage({ id, blob });
  });

async function readPdf(blob) {
  const pdfjs = await import('./leser/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('leser/pdf.worker.min.mjs', import.meta.url).href;
  const file = await pdfjs.getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false }).promise;
  const lines = [];
  for (let number = 1; number <= Math.min(file.numPages, 10); number++) {
    const page = await file.getPage(number);
    const { items } = await page.getTextContent();
    const boxes = items
      .filter((item) => item.str?.trim())
      .map((item) => {
        const height = Math.hypot(item.transform[2], item.transform[3]) || item.height;
        return { text: item.str, x: item.transform[4], y: -item.transform[5] - height, width: item.width, height };
      });
    lines.push(...buildLines(boxes, { flat: true }));
  }
  if (lines.length) return { lines, blob: null };
  const page = await file.getPage(1);
  const viewport = page.getViewport({ scale: 2.5 });
  const canvas = Object.assign(document.createElement('canvas'), { width: viewport.width, height: viewport.height });
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  return { lines, blob: await new Promise((done) => canvas.toBlob(done, 'image/png')) };
}

export async function readFile(blob, report = () => {}) {
  if (blob.type === 'application/pdf' || /\.pdf$/i.test(blob.name ?? '')) {
    report('lesen');
    const pdf = await readPdf(blob);
    if (!pdf.blob) return pdf.lines;
    blob = pdf.blob;
  }
  return readImage(blob, report);
}
