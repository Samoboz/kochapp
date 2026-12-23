const AMOUNT = /^[-–]?\s?[\dOoIl]{1,4}\s?[.,]\s?[\dOoIl]{2}\s?-?\s?(?:€|EUR)?\s?[A-Z*0-9]{0,2}\s?[A-Z*]?$/;

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

function measure(boxes) {
  const left = Math.min(...boxes.map((box) => box.x));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const top = Math.min(...boxes.map((box) => box.y));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  const spots = boxes.map((box) => ({
    ...box,
    u: (box.x + box.width / 2 - left) / (right - left || 1) - 0.5,
    v: (box.y + box.height / 2 - top) / (bottom - top || 1),
    mid: box.y + box.height / 2,
  }));
  const names = spots.filter((spot) => spot.x - left < (right - left) * 0.25).sort((a, b) => a.mid - b.mid);
  const steps = names.slice(1).map((spot, index) => spot.mid - names[index].mid).filter((step) => step > 4);
  const pitch = median(steps.filter((step) => step < median(steps) * 1.6)) || median(boxes.map((box) => box.height));
  return { spots, names, pitch, prices: spots.filter((spot) => spot.u > 0.1 && AMOUNT.test(spot.text.trim())) };
}

const level = (spot, [upper, lower, bend]) => spot.mid - (upper + (lower - upper) * spot.v) * spot.u - bend * (spot.u * spot.u - 0.08);

function rate(shape, { names, prices, pitch }) {
  const rows = names.map((spot) => level(spot, shape));
  const taken = new Set();
  let score = 0;
  for (const price of prices) {
    const y = level(price, shape);
    let best = -1;
    let distance = Infinity;
    rows.forEach((row, index) => {
      const gap = Math.abs(row - y);
      if (gap < distance) [best, distance] = [index, gap];
    });
    const fit = 1 - (distance / (pitch * 0.5)) ** 2;
    if (fit <= 0) score -= 0.6;
    else if (taken.has(best)) score -= 1;
    else {
      taken.add(best);
      score += /^\s*[\d,.]+\s*(?:kg|stk?|x)\b/i.test(names[best].text) ? fit * 0.4 : fit;
    }
  }
  return score - (Math.abs(shape[0]) + Math.abs(shape[1]) + Math.abs(shape[2])) / (pitch * 12) - Math.abs(shape[0] - shape[1]) / (pitch * 8);
}

function findShape(page) {
  const { pitch, prices, names } = page;
  if (prices.length < 2 || names.length < 2) return [0, 0, 0];
  let best = { shape: [0, 0, 0], score: rate([0, 0, 0], page) };
  const attempt = (shape) => {
    const score = rate(shape, page);
    if (score > best.score) best = { shape, score };
  };
  const steps = Array.from({ length: 29 }, (_, index) => (index - 14) * 0.25 * pitch);
  for (const upper of steps) for (const lower of steps) if (Math.abs(upper - lower) <= pitch * 1.5) for (const bend of [-2, -1, 0, 1, 2]) attempt([upper, lower, bend * pitch]);
  for (const size of [0.12, 0.05]) {
    const [upper, lower, bend] = best.shape;
    for (const a of [-2, -1, 0, 1, 2]) for (const b of [-2, -1, 0, 1, 2]) for (const c of [-2, -1, 0, 1, 2]) attempt([upper + a * size * pitch, lower + b * size * pitch, bend + c * size * 2 * pitch]);
  }
  return best.shape;
}

export const countPrices = (boxes) => boxes.filter((box) => AMOUNT.test(box.text.trim())).length;

export function buildLines(boxes, { flat = false } = {}) {
  const filled = boxes.filter((box) => box.text.trim());
  if (!filled.length) return [];
  const page = measure(filled);
  const shape = flat ? [0, 0, 0] : findShape(page);
  const lines = [];
  for (const spot of page.spots.map((entry) => ({ ...entry, row: level(entry, shape) })).sort((a, b) => a.x - b.x)) {
    const line = lines
      .filter(({ row, end }) => Math.abs(row - spot.row) < page.pitch * 0.55 && spot.x > end - page.pitch * 1.3 && spot.x + spot.width / 2 > end - page.pitch * 0.3)
      .sort((a, b) => Math.abs(a.row - spot.row) - Math.abs(b.row - spot.row))[0];
    if (line) {
      line.parts.push(spot.text.trim());
      line.end = spot.x + spot.width;
    } else lines.push({ row: spot.row, end: spot.x + spot.width, parts: [spot.text.trim()] });
  }
  return lines.sort((a, b) => a.row - b.row).map((line) => line.parts.join('  '));
}
