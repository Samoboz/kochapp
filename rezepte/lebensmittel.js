import { readFileSync } from 'node:fs';
import { guess } from '../public/zutaten.js';

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8').trim().split('\n').map((line) => line.split('|').map((part) => part.trim()));

const VALUES = new Map(read('naehrwerte.txt').map(([code, , kcal, protein, carbs, fat]) => [code, [kcal, protein, carbs, fat].map(Number)]));
const ALLERGENS = { g: 'gluten', l: 'laktose', n: 'nuesse', s: 'schwein', m: 'fleisch', f: 'fisch', e: 'ei', h: 'honig', a: 'alkohol' };

const readFlags = (text) => Object.fromEntries([...text.matchAll(/([a-z])(\??)/g)].map(([, flag, unsure]) => [ALLERGENS[flag], unsure ? 'vielleicht' : 'ja']));

const FOODS = new Map();
for (const [code, weights, spoon, flags, names] of read('lebensmittel.txt')) {
  const [piece, ...others] = weights.split(' ');
  const units = Object.fromEntries(others.map((part) => part.split('=')).map(([unit, grams]) => [unit, Number(grams)]));
  const food = { code, values: VALUES.get(code) ?? [0, 0, 0, 0], free: code === '-', piece: Number(piece), spoon: Number(spoon), units, flags: readFlags(flags) };
  for (const name of names.split(',').map((entry) => entry.trim()).filter(Boolean)) if (!FOODS.has(name.toLowerCase())) FOODS.set(name.toLowerCase(), { ...food, name });
}

export const lookup = (text) => FOODS.get(text.toLowerCase().trim()) ?? null;

const BUY = new Map(
  read('einkaufsnamen.txt').flatMap(([name, words]) => words.split(',').map((word) => [word.trim().toLowerCase(), name === '-' ? null : name])),
);

function byWords(text) {
  const words = text.replace(/\(.*?\)/g, ' ').split(/[\s,/]+/).filter(Boolean);
  for (let length = Math.min(5, words.length); length; length--) {
    for (let start = 0; start + length <= words.length; start++) {
      const found = lookup(words.slice(start, start + length).join(' '));
      if (found) return found;
    }
  }
  return null;
}

const lastWord = (text) => text.split(/[\s-]+/).at(-1) ?? '';

export function foodsOf({ text, links }) {
  const listed = links.map(({ target, shown }) => ({ food: lookup(shown) ?? (lookup(lastWord(shown)) && !lookup(target) ? lookup(lastWord(shown)) : null) ?? lookup(target), target, shown: shown || target }));
  if (!listed.length) {
    const food = byWords(text);
    return { main: food, all: food ? [food] : [], known: Boolean(food) };
  }
  const all = listed.map(({ food }) => food).filter(Boolean);
  return { main: listed[0].food ?? byWords(text) ?? all[0] ?? null, all, known: listed.every(({ food }) => food) };
}

const CLEAR = [
  [/-(?:,| oder| und) .*(?:brühe|fond)\b|\b(?:wild|kalbs|geflügel|fisch)fond\b/i, 'Brühe'],
  [/-(?:,| oder| und) [^(]*öl\b/i, 'Öl'],
  [/soja(?:sauce|soße)/i, 'Sojasoße'],
  [/butterflocken/i, 'Butter'],
  [/zwiebelflocken/i, 'Zwiebeln'],
  [/gelbe rüben?\b/i, 'Möhren'],
  [/tomatenpüree/i, 'Tomatenmark'],
  [/munster|romadur|romadour/i, 'Camembert'],
  [/bis[kq]uit(?:boden|rolle)/i, 'Kuchen'],
  [/gianduja/i, 'Schokolade'],
  [/\bfrüchte\b|^obst$/i, null],
  [/\bteller\b|\bbackblech\b(?!.*fett)/i, null],
];

export function buyName(line, food) {
  const clear = CLEAR.find(([pattern]) => pattern.test(line.text) && !/fett/i.test(line.text));
  if (clear) return clear[1];
  const [first] = line.links;
  const tries = [first?.shown, first && lastWord(first.shown), first?.target, food?.name, line.text].filter(Boolean);
  for (const text of tries) if (BUY.has(text.toLowerCase().trim())) return BUY.get(text.toLowerCase().trim());
  if (food?.free) return null;
  for (const text of tries) {
    const found = guess(text);
    if (found && found.score >= 3.5 && found.group !== 'Kein Lebensmittel') return found.name;
  }
  return null;
}

const DIRECT = { kg: 1000, g: 1, l: 1000, ml: 1, cl: 10, dl: 100 };
const FIXED = { Msp: 0.5, Prise: 0.4, Tropfen: 0.1, Spritzer: 3, Schuss: 15, Tasse: 150, Becher: 200, Handvoll: 30, Zweig: 1.5, Stiel: 2, Blatt: 1, cm: 6, Portion: 100 };
const PIECES = new Set(['Zehe', 'Stück', 'Kopf', 'Knolle', 'Stange', 'Kugel', 'Würfel', 'Rolle', 'Rippe', 'Tafel', 'Scheibe']);
const DEFAULTS = { Dose: 400, Glas: 200, Bund: 30, Scheibe: 25, Packung: null };

const LITTLE = /^(?:etwas|wenig|einige?|ein bisschen|evtl|eventuell)\b|\b(?:zum|zur|für (?:die|das|den)|nach (?:Belieben|Geschmack|Bedarf))\b/i;
const SPRINKLED = /mehl|brösel|stärke|zucker|honig|parmesan|senf|kakao/i;

export function weigh({ count, unit, shown, text }, food) {
  if (!food) return null;
  if (food.free) return 0;
  if (!count) return food.spoon && (LITTLE.test(text) || food.values[3] > 70 || food.values[0] < 120 || SPRINKLED.test(food.name)) ? food.spoon : null;
  const many = count.reduce((a, b) => a + b, 0) / count.length;
  if (unit in DIRECT) return many * DIRECT[unit];
  const each = text.match(/\(?(à|je)?\s*(?:ca\.\s*|etwa\s*)?(?:\d+\s*(?:–|-|bis)\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)\b/i);
  if (each && unit !== 'EL' && unit !== 'TL') return Number(each[2].replace(',', '.')) * DIRECT[each[3].toLowerCase()] * (each[1] ? many : 1);
  if (unit === 'EL') return many * (food.spoon || 12);
  if (unit === 'TL') return (many * (food.spoon || 12)) / 3;
  const size = /groß/i.test(`${shown} ${text}`) ? 1.3 : /klein/i.test(`${shown} ${text}`) ? 0.7 : 1;
  const special = unit && food.units[unit.toLowerCase().replace('ü', 'ue')];
  if (special !== undefined && special !== null && special !== '') return many * special * size;
  if (unit in FIXED) return many * FIXED[unit];
  if ((!unit || PIECES.has(unit)) && food.piece) return many * food.piece * size;
  return DEFAULTS[unit] ? many * DEFAULTS[unit] * size : null;
}

export const names = () => [...FOODS.values()];
