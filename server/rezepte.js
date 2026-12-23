import { existsSync, readdirSync, statSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { INGREDIENTS } from '../public/zutaten.js';

export const COURSES = ['hauptgericht', 'suppe', 'salat', 'nudeln', 'auflauf', 'snack', 'beilage', 'sosse', 'fruehstueck', 'dessert', 'backen'];
export const TIMES = ['jetzt', 'fruehling', 'sommer', 'herbst', 'winter', 'grillen', 'ostern', 'weihnachten', 'party'];
export const WISHES = ['schnell', 'einfach', 'kinder', 'vegetarisch', 'vegan', 'ohne-schwein', 'ohne-alkohol', 'proteinreich', 'lowcarb', 'keto', 'kalorienarm', 'ohne-gluten', 'ohne-laktose', 'ohne-nuesse'];
const STAPLES = new Set(['Salz', 'Pfeffer', 'Gewürze', 'Öl', 'Olivenöl', 'Zucker', 'Essig', 'Mehl', 'Wasser', 'Speisestärke', 'Backpulver', 'Senf', 'Brühe']);
const SAME = [
  ['Hähnchen', 'Hähnchenbrust'],
  ['Käse', 'Gouda', 'Edamer', 'Emmentaler', 'Butterkäse', 'Maasdamer', 'Cheddar', 'Tilsiter', 'Reibekäse'],
  ['Butter', 'Margarine'],
  ['Rindfleisch', 'Gulasch'],
  ['Tomaten', 'Gehackte Tomaten', 'Passierte Tomaten'],
  ['Schmand', 'Saure Sahne', 'Crème fraîche'],
  ['Schinken', 'Speck'],
];
const FAMILY = new Map(SAME.flatMap((names) => names.map((name) => [name, names[0]])));
const family = (name) => FAMILY.get(name) ?? name;
const MEALS = ['hauptgericht', 'suppe', 'salat', 'nudeln', 'auflauf'];
const FRUIT = new Set(INGREDIENTS.filter(({ group }) => group === 'Obst').map(({ name }) => name));
const PAGE = 24;
const ROW = 12;

export const fold = (text) =>
  text
    .toLowerCase()
    .replace(/[äöü]/g, (letter) => ({ ä: 'ae', ö: 'oe', ü: 'ue' })[letter])
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const stem = (word) => (word.length > 5 ? word.replace(/(?:en|er|n|e|s)$/, '') : word);

export function writeRecipes(file, recipes) {
  const db = new DatabaseSync(file);
  db.exec('BEGIN IMMEDIATE; DROP TABLE IF EXISTS recipes; CREATE TABLE recipes (id TEXT PRIMARY KEY, card TEXT NOT NULL, words TEXT NOT NULL, data TEXT NOT NULL)');
  const add = db.prepare('INSERT INTO recipes (id, card, words, data) VALUES (?, ?, ?, ?)');
  for (const { id, title, score, data } of recipes) {
    const items = data.groups.flatMap((group) => group.items);
    const foods = [...new Set(items.map(({ name }) => name).filter((name) => name && !STAPLES.has(name)))];
    const { minutes, level, values, image, icons, own, courses, country, tags, months } = data;
    const card = { id, title, score, minutes, level, values, image: image?.file ?? null, icons, own, courses, country, tags, months, foods };
    add.run(id, JSON.stringify(card), fold(items.map(({ text }) => text).join(' ')), JSON.stringify(data));
  }
  db.exec('COMMIT');
  db.close();
}

const shuffle = (id, seed) => {
  let value = seed;
  for (const letter of id) value = Math.imul(value ^ letter.charCodeAt(0), 16777619);
  value ^= value >>> 15;
  return (Math.imul(value, 2246822519) ^ (value >>> 13)) >>> 0;
};

function watchPictures(folder) {
  let changed = 0;
  let ids = new Set();
  return () => {
    const latest = (folder && statSync(folder, { throwIfNoEntry: false })?.mtimeMs) || 0;
    if (latest !== changed) {
      changed = latest;
      ids = new Set(latest ? readdirSync(folder).filter((name) => name.endsWith('.webp')).map((name) => name.slice(0, -5)) : []);
    }
    return ids;
  };
}

export function openRecipes(file, pictures = null, now = () => new Date()) {
  if (!existsSync(file)) return null;
  const drawn = watchPictures(pictures);
  const show = ({ card }, extra) => {
    const { id, title, minutes, level, values, icons, own } = card;
    return { id, title, minutes, level, values, picture: drawn().has(id), icons, own, ...extra };
  };
  const db = new DatabaseSync(file, { readOnly: true });
  const one = db.prepare('SELECT data FROM recipes WHERE id = ?');
  const all = db.prepare('SELECT card, words FROM recipes').all().map(({ card, words }) => {
    const read = JSON.parse(card);
    return { card: read, title: ` ${fold(read.title)}`, words: ` ${words}`, foods: read.foods.map(family) };
  });
  const byId = new Map(all.map((entry) => [entry.card.id, entry]));
  let day = '';
  let order = all;

  const ordered = () => {
    const today = `${now().toISOString().slice(0, 10)} ${drawn().size}`;
    if (day !== today) {
      const seed = Number(today.slice(0, 10).replaceAll('-', ''));
      const rank = new Map(all.map((entry) => [entry, shuffle(entry.card.id, seed)]));
      const ready = drawn();
      order = [...all].sort((a, b) => ready.has(b.card.id) - ready.has(a.card.id) || b.card.score - a.card.score || rank.get(a) - rank.get(b));
      day = today;
    }
    return order;
  };

  const isTime = (card, time) => (time === 'jetzt' ? card.months.includes(now().getMonth() + 1) : card.tags.includes(time));

  function filter(entries, { was, woher, wann, fuer }) {
    const counts = { was: {}, woher: {}, wann: {}, fuer: {} };
    const found = [];
    const add = (group, name) => (counts[group][name] = (counts[group][name] ?? 0) + 1);
    for (const entry of entries) {
      const { card } = entry;
      const missing = [was && !card.courses.includes(was) && 'was', woher && card.country !== woher && 'woher', wann && !isTime(card, wann) && 'wann', !fuer.every((wish) => card.tags.includes(wish)) && 'fuer'].filter(Boolean);
      if (missing.length > 1) continue;
      const open = (group) => !missing.length || missing[0] === group;
      if (open('was')) card.courses.forEach((course) => add('was', course));
      if (open('woher') && card.country) add('woher', card.country);
      if (open('wann')) TIMES.forEach((time) => isTime(card, time) && add('wann', time));
      if (missing.length) continue;
      WISHES.forEach((wish) => card.tags.includes(wish) && add('fuer', wish));
      found.push(entry);
    }
    return { found, counts };
  }

  function search(entries, text) {
    const words = fold(text).split(' ').filter(Boolean).map(stem).slice(0, 8);
    if (!words.length) return entries;
    const phrase = ` ${fold(text)}`;
    return entries
      .map((entry) => {
        const inTitle = words.filter((word) => entry.title.includes(word)).length;
        if (!words.every((word) => entry.title.includes(word) || entry.words.includes(word))) return null;
        const start = words.filter((word) => entry.title.includes(` ${word}`)).length;
        return { entry, rank: inTitle * 10 + start * 3 + (entry.title.includes(phrase) ? 12 : 0) + entry.card.score / 2 };
      })
      .filter(Boolean)
      .sort((a, b) => b.rank - a.rank)
      .map(({ entry }) => entry);
  }

  function matching(names) {
    const have = new Set([...names].map(family));
    return ordered()
      .filter(({ card }) => card.courses.length && !card.courses.includes('sosse'))
      .map((entry) => {
        const foods = [...new Set(entry.foods)];
        const here = foods.filter((name) => have.has(name)).length;
        return { entry, here, need: foods.length, share: here / foods.length };
      })
      .filter(({ here, share }) => here >= 3 && share >= 0.5)
      .sort((a, b) => b.share + b.here / 12 + b.entry.card.score / 40 - (a.share + a.here / 12 + a.entry.card.score / 40));
  }

  function fits({ card, title }, saves) {
    const meal = card.courses.some((course) => MEALS.includes(course));
    const sweet = !meal && card.courses.some((course) => ['dessert', 'backen'].includes(course));
    const named = saves.some(({ name }) => title.includes(stem(fold(name))));
    return (meal ? 0.9 : 0) - (sweet && !saves.some(({ name }) => FRUIT.has(name)) ? 1.2 : 0) + (named ? 0.5 : 0) + (drawn().has(card.id) ? 0.4 : 0) + Math.min(card.foods.length, 6) / 8;
  }

  function rescuing(soon, names) {
    const urgent = new Map();
    for (const [name, days] of [...soon].sort(([, a], [, b]) => b - a)) urgent.set(family(name), { name, days });
    const have = new Set([...names, ...soon.keys()].map(family));
    const matches = ordered()
      .filter(({ card }) => card.courses.length && !card.courses.includes('sosse'))
      .map((entry) => {
        const foods = [...new Set(entry.foods)];
        const saves = foods.filter((name) => urgent.has(name)).map((name) => urgent.get(name)).sort((a, b) => a.days - b.days);
        const here = foods.filter((name) => have.has(name)).length;
        const share = here / foods.length;
        return { entry, here, need: foods.length, share, saves: saves.map(({ name }) => name), value: saves.reduce((sum, { days }) => sum + 1.25 - days / 8, 0) + share * 2.4 + entry.card.score / 40 + fits(entry, saves) };
      })
      .filter(({ saves, need, share }) => saves.length && need > 1 && share >= 0.3)
      .sort((a, b) => b.value - a.value);
    const first = [];
    const seen = new Map();
    const worth = ({ value, saves }) => value - saves.reduce((sum, name) => sum + 0.6 * (seen.get(name) ?? 0), 0);
    const rest = matches.slice(0, 400);
    while (first.length < ROW && rest.length) {
      const best = rest.reduce((top, match) => (worth(match) > worth(top) ? match : top));
      rest.splice(rest.indexOf(best), 1);
      best.saves.forEach((name) => seen.set(name, (seen.get(name) ?? 0) + 1));
      first.push(best);
    }
    const picked = new Set(first);
    return [...first, ...matches.filter((match) => !picked.has(match))];
  }

  const asMatch = ({ entry, here, need, saves }) => show(entry, { here, need, saves });

  return {
    size: all.length,
    has: (id) => byId.has(id),
    read: (id) => {
      const row = one.get(id);
      return row ? { ...JSON.parse(row.data), picture: drawn().has(id) } : null;
    },
    find({ suche = '', ab = 0, only = null, names = null, soon = null, ...wanted }) {
      const matches = names && new Map((soon ? rescuing(soon, names) : matching(names)).map((match) => [match.entry, match]));
      const base = matches ? [...matches.keys()] : only ? only.map((id) => byId.get(id)).filter(Boolean) : ordered();
      const { found, counts } = filter(search(base, suche), wanted);
      return { count: found.length, counts, recipes: found.slice(ab, ab + PAGE).map((entry) => (matches ? asMatch(matches.get(entry)) : show(entry))) };
    },
    start({ names, soon } = {}) {
      const meals = ordered().filter(({ card }) => card.courses.some((course) => MEALS.includes(course)) && !card.courses.includes('sosse'));
      const used = new Set();
      const row = (test) => {
        const found = meals.filter((entry) => !used.has(entry) && test(entry.card)).slice(0, ROW);
        found.forEach((entry) => used.add(entry));
        return found.map((entry) => show(entry));
      };
      const isMeal = new Set(meals);
      const bald = soon?.size ? rescuing(soon, names).slice(0, ROW) : [];
      bald.forEach(({ entry }) => used.add(entry));
      const mine = names?.size ? matching(names).filter(({ entry }) => isMeal.has(entry) && !used.has(entry)).slice(0, ROW) : [];
      mine.forEach(({ entry }) => used.add(entry));
      return {
        size: all.length,
        bald: bald.map(asMatch),
        vorrat: mine.map(asMatch),
        saison: row((card) => card.image && card.months.includes(now().getMonth() + 1) && card.months.length < 6),
        schnell: row((card) => card.image && card.tags.includes('schnell')),
        proteinreich: row((card) => card.tags.includes('proteinreich') && (card.own || card.image)),
        vegetarisch: row((card) => card.image && card.tags.includes('vegetarisch')),
      };
    },
    close: () => db.close(),
  };
}
