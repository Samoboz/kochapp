import { createHash } from 'node:crypto';
import { pictureFile } from '../public/bilder.js';
import { INGREDIENTS } from '../public/zutaten.js';
import { countryOf, coursesOf, eventsOf } from './kategorien.js';
import { buyName, foodsOf, weigh } from './lebensmittel.js';
import { monthsOf, seasonsOf } from './saison.js';
import { textHints } from './woerter.js';

const GROUPS = new Map(INGREDIENTS.map(({ name, group }) => [name, group]));
const MEALS = new Set(['hauptgericht', 'suppe', 'salat', 'nudeln', 'auflauf', 'fruehstueck']);
const DULL = new Set(['Salz', 'Pfeffer', 'Gewürze', 'Öl', 'Olivenöl', 'Zucker', 'Essig', 'Brühe', 'Mehl', 'Butter', 'Backpulver', 'Speisestärke', 'Paniermehl', 'Kräuter', 'Backzutaten']);
const TINY = /salz|pfeffer|gewürz|kräuter|garnitur|garnieren|dekor|bestreuen|bestäuben|nach (?:belieben|geschmack|bedarf|wunsch)|eventuell|evtl/i;

function understand(recipe) {
  const lines = recipe.groups.flatMap(({ items }) => items);
  const text = [...lines.map((line) => line.text), ...recipe.steps.flatMap(({ steps }) => steps)].join(' ');
  const sum = [0, 0, 0, 0];
  const flags = {};
  const check = {};
  let known = true;
  let complete = true;
  const read = lines.map((line) => {
    const foods = foodsOf(line);
    const grams = weigh(line, foods.main);
    if (!foods.known) known = false;
    if (grams === null && (line.count || !TINY.test(line.text)) && !(foods.main && !line.count && foods.main.values[0] < 60)) complete = false;
    const either = foods.all.length > 1 && /\boder\b/.test(line.text);
    for (const food of foods.all) {
      for (const [name, state] of Object.entries(food.flags)) {
        if (state === 'ja') flags[name] = flags[name] === 'ja' || !either ? 'ja' : (flags[name] ?? 'wahlweise');
        else (check[name] ??= new Set()).add(food.name);
      }
    }
    return { line, food: foods.main, grams: grams ?? 0, name: buyName(line, foods.main) };
  });
  if (/fertigprodukt/i.test(text)) for (const name of ['gluten', 'laktose', 'nuesse']) (check[name] ??= new Set()).add('Fertigprodukte');
  const oil = read.filter(({ food }) => food && food.values[3] > 80 && food.spoon <= 12);
  if (/frittier|ausback|schwimmend|Fritteuse/i.test(text)) for (const entry of oil) if (entry.grams > 100) entry.grams *= 0.08;
  for (const { food, grams } of read) food?.values.forEach((value, index) => (sum[index] += (value * grams) / 100));
  return { read, text, sum, flags, check, known, complete };
}

function nutrition({ servings, courses }, { sum, complete, read }) {
  if (!complete || !servings.count || !courses.length || courses.includes('sosse') || !read.some(({ grams }) => grams > 0)) return null;
  const [kcal, protein, carbs, fat] = sum.map((value) => value / servings.count);
  const low = servings.kind === 'Stück' ? 15 : 40;
  if (kcal < low || kcal > (courses.includes('backen') ? 900 : 1500)) return null;
  return { kind: servings.kind, kcal: Math.round(kcal / 10) * 10, protein: Math.round(protein), carbs: Math.round(carbs), fat: Math.round(fat) };
}

function foodTags(recipe, facts) {
  const { flags, check, known, text } = facts;
  const hints = textHints(text);
  const tags = [];
  const says = (name) => recipe.categories.some((category) => name.test(category));
  const free = (name) => flags[name] !== 'ja' && flags[name] !== 'wahlweise' && !hints[name];
  const none = (name) => free(name) && !check[name];
  const noAnimal = flags.fleisch !== 'ja' && flags.fisch !== 'ja' && !check.fleisch && !hints.fleisch && !hints.fisch;
  const vegetarian = noAnimal && (says(/^Vegetarisch|^Vegan/) || (known && !flags.fleisch && !flags.fisch));
  const vegan = vegetarian && !flags.fleisch && !flags.fisch && none('laktose') && none('ei') && none('honig') && (says(/^Vegan/) || known);
  if (vegetarian) tags.push('vegetarisch');
  if (vegan) tags.push('vegan');
  if (vegetarian || (known && none('schwein'))) tags.push('ohne-schwein');
  if (recipe.alcohol === false && free('alkohol')) tags.push('ohne-alkohol');
  const careful = {};
  for (const [name, tag] of [['gluten', 'ohne-gluten'], ['laktose', 'ohne-laktose'], ['nuesse', 'ohne-nuesse']]) {
    if (!known || !free(name)) continue;
    tags.push(tag);
    if (check[name]) careful[tag] = [...check[name]];
  }
  return { tags, careful };
}

function mealTags({ courses }, values) {
  if (!values || values.kind !== 'Portion' || !courses.some((course) => MEALS.has(course)) || courses.includes('sosse')) return [];
  const { kcal, protein, carbs, fat } = values;
  if (kcal < 180) return [];
  return [
    protein >= 25 && protein * 4 >= kcal * 0.2 && 'proteinreich',
    carbs <= 25 && 'lowcarb',
    carbs <= 10 && fat * 9 >= kcal * 0.6 && 'keto',
    kcal <= 500 && 'kalorienarm',
  ].filter(Boolean);
}

function iconsOf(read) {
  const main = read
    .filter(({ name }) => name && !DULL.has(name))
    .sort((a, b) => b.grams - a.grams)
    .map(({ name }) => pictureFile(name, GROUPS.get(name)));
  return [...new Set(main)].filter((file) => file !== 'korb').slice(0, 3);
}

const LICENCE = [
  [/cc-by-sa/i, 'CC BY-SA 3.0'],
  [/Gemeinfrei/i, 'gemeinfrei'],
];

function pictureOf(name, pictures) {
  const found = name && pictures.get(name[0].toUpperCase() + name.slice(1));
  if (!found || found.width < 480) return null;
  const licence = LICENCE.find(([pattern]) => pattern.test(found.text))?.[1];
  const author = found.text
    .match(/\|\s*Author\s*=\s*([^\n]*)/i)?.[1]
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[(?:Benutzer:)?([^\]]*)\]\]/g, '$1')
    .replace(/\[\S+\s*([^\]]*)\]/g, '$1')
    .replace(/<[^>]*>|\{\{[^}]*\}\}|'{2,}/g, '')
    .split(',')[0]
    .replace(/\s+/g, ' ')
    .trim();
  if (!licence || !author || author.length > 60) return null;
  return { file: `${createHash('sha256').update(name).digest('hex').slice(0, 16)}.webp`, author, licence, page: found.page, thumb: found.thumb };
}

const compact = ({ count, unit, shown, about, text }, name) => ({
  text,
  ...(count ? { count: count.map((value) => Math.round(value * 1000) / 1000) } : {}),
  ...(shown ? { unit: shown } : {}),
  ...(unit ? { base: unit } : {}),
  ...(about ? { about: true } : {}),
  ...(name ? { name } : {}),
});

export function describe(recipe, pictures = new Map()) {
  const facts = understand(recipe);
  const courses = recipe.courses ?? coursesOf(recipe, facts.read);
  const country = recipe.country ?? countryOf(recipe);
  const own = recipe.id.startsWith('eigen-');
  const values = nutrition({ ...recipe, courses }, facts);
  const { tags, careful } = foodTags(recipe, facts);
  const months = monthsOf(recipe, facts.read);
  const names = new Map(facts.read.map(({ line, name }) => [line, name]));
  const image = pictureOf(recipe.picture, pictures);
  const count = names.size;
  const stepCount = recipe.steps.reduce((sum, { steps }) => sum + steps.length, 0);
  const timed = recipe.steps.some(({ steps }) => steps.some((step) => /\d\s*(?:Min|Std|Stunde)/.test(step)));
  tags.push(
    ...mealTags({ courses }, values),
    ...seasonsOf(months),
    ...eventsOf(recipe),
    ...(recipe.minutes && recipe.minutes <= 30 ? ['schnell'] : []),
    ...(recipe.level === 'leicht' && count <= 12 && stepCount <= 12 ? ['einfach'] : []),
  );
  const score = (image ? 6 : 0) + (own ? 5 : 0) + (recipe.praised ? 2 : 0) + (timed ? 1 : 0) + (values ? 1 : 0) + (stepCount >= 3 ? 1 : 0) + (recipe.intro ? 1 : 0) + (count >= 4 ? 1 : 0);
  return {
    id: recipe.id,
    title: recipe.title,
    score,
    data: {
      id: recipe.id,
      title: recipe.title,
      own,
      intro: recipe.intro,
      courses,
      country,
      tags,
      careful,
      months,
      portions: recipe.portions,
      servings: recipe.servings,
      time: recipe.time,
      minutes: recipe.minutes,
      level: recipe.level,
      values,
      image: image && { file: image.file, author: image.author, licence: image.licence, page: image.page },
      icons: recipe.icons ?? iconsOf(facts.read),
      groups: recipe.groups.map(({ title, items }) => ({ title, items: items.map((line) => compact(line, names.get(line))) })),
      steps: recipe.steps,
      sides: recipe.sides,
      revision: recipe.revision ?? null,
      date: recipe.date ?? null,
    },
    thumb: image?.thumb,
  };
}
