const REACH = 0.2;

export function findInk({ data, width, height }) {
  const light = new Float32Array(width * height);
  for (let index = 0; index < light.length; index++) light[index] = data[index * 4] * 0.3 + data[index * 4 + 1] * 0.59 + data[index * 4 + 2] * 0.11;
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += light[y * width + x];
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row;
    }
  }
  const reach = Math.max(6, Math.round(width / 45));
  const xs = [];
  const ys = [];
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - reach);
    const bottom = Math.min(height, y + reach + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - reach);
      const right = Math.min(width, x + reach + 1);
      const total = sums[bottom * (width + 1) + right] - sums[top * (width + 1) + right] - sums[bottom * (width + 1) + left] + sums[top * (width + 1) + left];
      const mean = total / ((bottom - top) * (right - left));
      if (mean > 70 && light[y * width + x] < mean * 0.86 - 3) {
        xs.push(x / width - 0.5);
        ys.push(y);
      }
    }
  }
  return { xs, ys, width, height };
}

const shift = ([a, b, c], u) => u * (a + u * (b + u * c));

function rate(shape, { xs, ys, width, height }, step) {
  const margin = Math.ceil(width * 0.5);
  const rows = new Float64Array(height + margin * 2);
  for (let index = 0; index < xs.length; index += step) {
    const row = ys[index] - shift(shape, xs[index]) * width + margin;
    const low = Math.floor(row);
    if (low < 0 || low + 1 >= rows.length) continue;
    rows[low] += low + 1 - row;
    rows[low + 1] += row - low;
  }
  let score = 0;
  for (let index = 1; index < rows.length; index++) score += (rows[index] - rows[index - 1]) ** 2;
  return score;
}

export function findBend(image) {
  const ink = findInk(image);
  if (ink.xs.length < 300) return [0, 0, 0];
  const step = Math.max(1, Math.floor(ink.xs.length / 9000));
  const range = (count, size) => Array.from({ length: count * 2 + 1 }, (_, index) => (index - count) * size);
  const starts = range(20, REACH / 20)
    .flatMap((a) => range(3, 0.12).flatMap((b) => range(2, 0.35).map((c) => [a, b, c])))
    .map((shape) => ({ shape, score: rate(shape, ink, step) }))
    .sort((one, two) => two.score - one.score)
    .slice(0, 4);
  let best = { shape: [0, 0, 0], score: rate([0, 0, 0], ink, step) * 1.03 };
  for (const start of starts) {
    let current = start;
    for (const size of [1, 0.5, 0.25, 0.12]) {
      for (let round = 0; round < 3; round++) {
        const before = current.score;
        [0.008, 0.06, 0.18].forEach((unit, axis) => {
          for (const way of [-1, 1]) {
            const shape = current.shape.map((value, index) => (index === axis ? value + way * unit * size : value));
            const score = rate(shape, ink, step);
            if (score > current.score) current = { shape, score };
          }
        });
        if (current.score === before) break;
      }
    }
    if (current.score > best.score) best = current;
  }
  return best.shape;
}

export const bendAt = (shape, u) => shift(shape, u);
