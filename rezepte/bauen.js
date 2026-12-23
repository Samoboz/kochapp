import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeRecipes } from '../server/rezepte.js';
import { describe } from './einordnen.js';
import { isDrink, openCategories } from './kategorien.js';
import { readOwn, readPage } from './lesen.js';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));

const LEFT_OUT = new Set(['Cornflakes']);

openCategories(read('roh/kategorien.json'));
const pictures = new Map(Object.entries(read('roh/bilder.json')).map(([name, info]) => [name.replace(/_/g, ' ').replace(/^./, (first) => first.toUpperCase()), info]));
const wiki = read('roh/seiten.json').map(readPage).filter((recipe) => recipe && !isDrink(recipe) && !LEFT_OUT.has(recipe.title));
const own = readOwn(readFileSync(new URL('eigene.txt', import.meta.url), 'utf8'));
const recipes = [...own, ...wiki].map((recipe) => describe(recipe, pictures));

mkdirSync(new URL('../daten/', import.meta.url), { recursive: true });
writeRecipes(process.env.KOCHAPP_REZEPTE ?? fileURLToPath(new URL('../daten/rezepte.db', import.meta.url)), recipes);
writeFileSync(new URL('roh/laden.json', import.meta.url), JSON.stringify(Object.fromEntries(recipes.filter(({ thumb }) => thumb).map(({ data, thumb }) => [data.image.file, thumb]))));
console.log(`${recipes.length} Rezepte, davon ${own.length} eigene und ${recipes.filter(({ data }) => data.image).length} mit Bild.`);
