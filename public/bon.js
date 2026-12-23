const SHOPS = [
  ['REWE', /\brewe/i],
  ['EDEKA', /\bedek[ae]|\be[- ]?center\b/i],
  ['ALDI', /\ba[l1i]d[il1]\b/i],
  ['Lidl', /\b[l1i]id[l1i]\b/i],
  ['Kaufland', /\bkaufland\b/i],
  ['PENNY', /\bpenny\b/i],
  ['Netto', /\bnetto\b(?!\s*(?:eur|[\d€]|mwst|brutto))/i],
  ['NORMA', /\bnorma\b/i],
  ['HIT', /\bHIT\b/],
  ['Globus', /\bglobus\b/i],
  ['tegut', /\btegut\b/i],
  ['Denns', /\bdenn'?s\b/i],
  ['Alnatura', /\balnatura\s+(?:super|produktion)/i],
  ['dm', /\bdm[- ]drogerie/i],
  ['Rossmann', /\brossmann\b/i],
];

const PRICE = /(^|\s)([-–]?)\s?([\dOoIl|]{1,4})\s?[.,≠']\s?([\dOoIl|]{2})\s?(-?)(?!\s?(?:kg|gr?|m?l|cl)$)\s?(?:€|EUR)?((?:\s?[A-Za-z*×'0-9]{1,2}){0,2})$/i;
const TOTAL = /^\W*(?:summe|sunme|sumne|gesamt(?:betrag|summe)?|zu zahlen|total|betrag|endbetrag)(?:eur)?(?![a-zäöü])/i;
const SUBTOTAL = /zwischensumme|^\W*zw\.? ?summe/i;
const AFTER = /^\W*(?:geg(?:eben)?\b|bar\b|r(?:ü|ue|u)ckgeld|karten?zahlung|ec-?karte|girocard|visa|mastercard|mwst|steuer|netto\s+(?:eur|mwst))/i;
const DEPOSIT = /\bp[a-z]?and(?![a-z])|\bpfand|leergut|einwegpfand|mehrweg/i;
const DISCOUNT = /rabatt|coupon|gutschein|aktion(?:s|\b)|preisvorteil|nachlass|bonus|ersparnis|lidl plus/i;
const NOISE = /mwst|^(?:eur|€|posten|anzahl|artikel|uid|ust|steuer|tel|bon|kasse|bed|datum|uhrzeit|markt|filiale|\W*kopie)\b/i;
const COUNT = /^\W*(\d{1,3})\s?(?:stk?\.?|stück|st(?:ue|u)ck)?\s?[x×X*]\s*(?:(-?[\dOo]{1,3}[.,][\dOo]{2}))?/i;
const COUNT_BACK = /(?:^|\s)([\dOo]{1,3}[.,][\dOo]{2})\s?(?:€|EUR)?\s?[x×X*]\s?(\d{1,2})(?=\s|$)/;
const WEIGHT = /([\dOo]{1,3}[.,][\dOo]{3})\s?kg(?![a-wyz])(?:\s?[x×X*]?\s*([\dOo]{1,3}[.,][\dOo]{2}))?/i;
const SIZE = /(?:^|[^\d.,]|[a-z]\.)((?:\d{1,2}\s?[x×]\s?)?)(\d{1,4}(?:[.,]\d{1,3})?)\s?(kg|gr?|ml|cl|l|liter|er|stk?|stück|stueck)(?![a-zäöü])/i;

const digits = (text) => text.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1');
const number = (text) => Number(digits(text).replace(',', '.'));
const cents = (text) => Math.round(number(text) * 100);
const clean = (line) =>
  line
    .replace(/[^\p{Script=Latin}\d\s.,:;%&+*/()'!€=≠×–-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function splitPrice(line) {
  const match = line.match(PRICE);
  if (!match) return { text: line, price: null };
  const value = cents(`${match[3]},${match[4]}`);
  return { text: line.slice(0, match.index).trim(), price: match[2] || match[5] ? -value : value };
}

function readSize(name) {
  const match = name.replace(/(?<=\d[.,])o/gi, '0').match(SIZE);
  if (!match) return null;
  const times = Number.parseInt(match[1], 10) || 1;
  const value = Number(match[2].replace(',', '.')) * times;
  const unit = match[3].toLowerCase();
  if (unit === 'kg') return { value: Math.round(value * 1000), unit: 'g' };
  if (unit.startsWith('g')) return { value, unit: 'g' };
  if (unit === 'l' || unit === 'liter') return { value: Math.round(value * 1000), unit: 'ml' };
  if (unit === 'cl') return { value: value * 10, unit: 'ml' };
  if (unit === 'ml') return { value, unit: 'ml' };
  return { value, unit: 'Stück' };
}

const tidy = (text) =>
  text
    .replace(/^(?:[A-Z]\d{5,12}\s+|\d{4,13}\s*)(?=\S*[A-Za-zÄÖÜäöü])/, '')
    .replace(/^[^\p{L}\d]+|[\s*:;=-]+$/gu, '')
    .trim();

const letters = (text) => (text.match(/\p{L}/gu) ?? []).length;

function findDate(lines) {
  for (const line of lines) {
    const match = line.match(/(?<!\d)(\d{2})[.,/-](\d{2})[.,/-](20\d{2}|\d{2})(?!\d)/);
    if (!match) continue;
    const [, day, month, year] = match;
    const date = new Date(Date.UTC(Number(year.length === 2 ? `20${year}` : year), Number(month) - 1, Number(day)));
    if (date.getUTCDate() === Number(day) && date.getUTCMonth() === Number(month) - 1 && date.getUTCFullYear() > 2015) return date.toISOString().slice(0, 10);
  }
  return null;
}

export function readReceipt(rawLines) {
  const lines = rawLines.map(clean).filter(Boolean);
  const shop = SHOPS.map(([name, pattern]) => [name, lines.findIndex((line) => pattern.test(line))])
    .filter(([, index]) => index >= 0)
    .sort((a, b) => a[1] - b[1])[0]?.[0];
  const items = [];
  const others = [];
  let total = null;
  let waiting = null;

  const attach = (item, { count, unit, grams }) => {
    if (grams) item.size = { value: grams, unit: 'g' };
    if (count) item.count = count;
    if (unit !== undefined) item.each = unit;
  };
  const fits = (item, { count, unit, grams }) => {
    if (!item?.price || !unit) return false;
    const expected = grams ? (grams / 1000) * unit : count * unit;
    return Math.abs(expected - item.price) <= Math.max(2, item.price * 0.01);
  };

  for (const line of lines) {
    if (SUBTOTAL.test(line)) continue;
    const { text, price } = splitPrice(line);
    if (TOTAL.test(line)) {
      if (price !== null) total = price;
      else {
        const loose = line.match(/([\dOoIl|]{1,4})\s?[.,≠']\s?([\dOoIl|]{2})/);
        if (loose) total = cents(`${loose[1]},${loose[2]}`);
      }
      if (items.length) break;
      total = null;
      continue;
    }
    if (AFTER.test(line) && items.length) break;

    const weight = line.match(WEIGHT);
    const count = line.match(COUNT);
    const plain = tidy(text.replace(WEIGHT, ' ').replace(COUNT, ' ').replace(/€|EUR|\/|kg/gi, ' '));
    if ((weight || count) && letters(plain) < 3) {
      const extra = weight ? { grams: Math.round(number(weight[1]) * 1000), unit: weight[2] && cents(weight[2]) } : { count: Number(count[1]), unit: count[2] ? cents(count[2]) : price ?? undefined };
      const last = items.at(-1);
      if (last && (fits(last, extra) || (last.fresh && !extra.unit))) attach(last, extra);
      else waiting = extra;
      continue;
    }

    if (price === null) {
      if (items.length && letters(text) >= 4 && !NOISE.test(text)) others.push({ at: items.length, text });
      continue;
    }
    if (DEPOSIT.test(text)) {
      others.push({ price });
      continue;
    }
    if (price < 0 || DISCOUNT.test(text)) {
      others.push({ price: DISCOUNT.test(text) && price > 0 ? -price : price });
      continue;
    }
    if (letters(text) < 2 || NOISE.test(text)) continue;

    let name = text;
    const item = { name: '', price, count: 1, size: null, fresh: true };
    const back = name.match(COUNT_BACK);
    if (back && Math.abs(cents(back[1]) * Number(back[2]) - price) <= 2) {
      attach(item, { count: Number(back[2]), unit: cents(back[1]) });
      name = name.replace(COUNT_BACK, ' ');
    }
    item.name = tidy(name).replace(/\s+/g, ' ');
    item.size ??= readSize(item.name);
    if (waiting) {
      if (fits(item, waiting)) attach(item, waiting);
      else if (items.length) attach(items.at(-1), waiting);
      waiting = null;
    }
    if (items.length) items.at(-1).fresh = false;
    items.push(item);
  }
  if (waiting && items.length) attach(items.at(-1), waiting);

  const sum = [...items, ...others].reduce((all, entry) => all + (entry.price ?? 0), 0);
  const complete = total !== null && Math.abs(sum - total) <= 1;
  if (!complete) {
    others
      .filter((entry) => entry.text)
      .reverse()
      .forEach(({ at, text }) => items.splice(at, 0, { name: tidy(text), price: null, count: 1, size: readSize(text) }));
  }
  return {
    shop: shop ?? null,
    date: findDate(lines),
    total,
    complete,
    items: items.filter((item) => letters(item.name) >= 2).map(({ fresh, ...item }) => item),
  };
}
