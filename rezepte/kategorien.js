import { categories } from './lesen.js';

const parents = new Map();
const key = (name) => name.charAt(0).toUpperCase() + name.slice(1);

export function openCategories(pages) {
  for (const { title, text } of pages) parents.set(key(title.replace(/^Kategorie:/, '')), categories(text).map(key));
}

function above(names, depth) {
  const seen = new Set(names.map(key));
  let edge = [...seen];
  for (let level = 0; level < depth && edge.length; level++) {
    edge = edge.flatMap((name) => parents.get(name) ?? []).filter((name) => !seen.has(name));
    edge.forEach((name) => seen.add(name));
  }
  return [...seen];
}

const FOOD_AFTER_DRINK = /^(?:Kaffee|Tee|Bier|Wein|Sekt|Säfte)$/;
const DRINK = /^(?:Getränke|Cocktails)$/;

export const isDrink = ({ categories: names, title }) =>
  names.some((name) => !FOOD_AFTER_DRINK.test(name) && above([name], 4).some((entry) => DRINK.test(entry)) && !/Suppe|Creme|Gelee|Eis/.test(name)) ||
  names.some((name) => /^(?:Menüs|Kochtechniken)$/.test(name)) ||
  /likör$|^Cocktail|punsch$|bowle$|glühwein$/i.test(title);

const NEAR = {
  suppe: /suppen?$|suppe\b|Suppen(?!einlage)|eintopf|eintöpfe|Schtschi|Consommé/i,
  salat: /salate?$|salat (?:mit|ohne|auf)/i,
  nudeln: /^(?:Nudeln|Pasta|Spaghetti|Tagliatelle|Risotto|Reis|Reisgerichte|Lasagne|Spätzle|Gnocchi|Penne|Asiatische Nudeln|Paella|Nudelaufläufe|Nudelgerichte|Primi piatti|Maccheroni|Ravioli|Tortellini|Reistafel|Nudelpfannen)$|^Nudeln mit|^Reis mit/i,
  auflauf: /aufl[aä]uf|Gratin|Quiche|^Pizza|Lasagne|^Tarte$|Herzhafte Kuchen|Moussaka/i,
  sosse: /saucen?$|soßen?$|^Dips|^Pesto|Chutney|Vinaigrette|Dressing|aufstrich|Sambal|butter$|Relish|Ketchup/i,
  backen: /Backwaren|kuchen|torte|Plätzchen|^Brot$|Brötchen|Gebäck|Muffins|Kekse|Lebkuchen|Stollen|Makronen|Gugelhupf|Waffeln|Fladenbrot|bäckerei|Strudel$|Zopf/i,
};
const DIRECT = {
  snack: /Fingerfood|Tapas|Antipasti|Snacks|Meze|Sandwich|^Toast|Sakuski|Brotzeit|Canapés|Häppchen/i,
  beilage: /beilage|püree|Knödel und Klöße|Kartoffelknödel|Bratkartoffeln|Pommes|Kroketten|Sauergemüse|Stamppot|Spätzle/i,
  fruehstueck: /^Frühstück|Müsli|Omelett|Rührei|Spiegelei|Porridge|Brotaufstrich|^Pfannkuchen|Konfitüren/i,
  dessert: /nachspeise|Dessert|Pudding|^Creme$|Mousse|Milcheis|Fruchteis|Eisparfait|Sorbet|Kompott|^Süße (?:Aufläufe|Knödel|Pfannkuchen)|Quarkspeisen|Mehlspeise|Tiramisu|Crêpes|Süßwaren|Grütze/i,
};
const STARTER = /vorspeise|Kaltes Buffet/i;
const MAIN = /^(?:Curry|Ragouts?|Gulasch|Burger|Frikadellen|Fleischpfannen|Wok-Küche|Schmorgerichte|Fleisch vom Grill|Fisch vom Grill|Grillspieße|Fastfood|Abendessen)$|steaks?$|schnitzel$|gulasch$|braten$|ragouts?$|filets?$|keule$|rücken$|roulade|koteletts?$|frikassee|geschnetzelt|Brathuhn|Schmorhuhn|Hühnerbrust|Hühnerschenkel|Entenbrust|Putenbrust|Fleischrezepte|Geflügelgerichte|Currygerichte|Kasseler|^Gebraten|Tajine|Fondue|Raclette/i;
const BASICS = /essig$|öl$|salz$|gewürz|marinade|füllung|fond$|brühe$|jus$|mischung|paste$|glasur|teig$|einlage|sud$|soße$|sauce$|panade/i;
const TITLES = [
  ['suppe', /suppe|eintopf/i],
  ['salat', /salat/i],
  ['nudeln', /^(?:Pasta|Spaghetti|Penne|Nudeln|Tagliatelle|Linguine|Risotto)|nudelpfanne|reispfanne/i],
  ['auflauf', /auflauf|gratin|überbacken/i],
  ['backen', /kuchen|torte|brot$|brötchen|plätzchen|muffins|kekse/i],
  ['dessert', /pudding|mousse|creme mit|grütze|grießbrei|milchreis|marinierte erdbeeren/i],
  ['beilage', /gemüse$|püree|rösti|knödel|bratkartoffeln/i],
];
const LIGHT = ['suppe', 'salat', 'snack', 'beilage', 'sosse', 'dessert', 'backen', 'fruehstueck'];

export function coursesOf({ title, categories: names }, read) {
  if (/teig(?: |$)/i.test(title) && names.some((name) => /teig/i.test(name))) return ['backen'];
  const near = above(names, 1);
  const found = Object.keys(NEAR).filter((course) => near.some((name) => NEAR[course].test(name)));
  found.push(...Object.keys(DIRECT).filter((course) => names.some((name) => DIRECT[course].test(name))));
  if (!found.length && !BASICS.test(title)) found.push(...TITLES.filter(([, pattern]) => pattern.test(title)).map(([course]) => course).slice(0, 1));
  const has = (...courses) => courses.some((course) => found.includes(course));
  const drop = (...courses) => courses.forEach((course) => has(course) && found.splice(found.indexOf(course), 1));
  if (names.some((name) => /Salatsauce|Dressing|Vinaigrette/.test(name))) drop('salat');
  if (has('salat')) drop('sosse', 'fruehstueck', 'nudeln');
  if (read.some(({ name }) => name === 'Knoblauch' || name === 'Zwiebeln')) drop('dessert');
  if (has('dessert', 'backen') && !names.some((name) => NEAR.nudeln.test(name))) drop('nudeln');
  const direct = names.some((name) => /Hauptspeise/.test(name));
  if (has('sosse') && !direct) return ['sosse'];
  const meat = read.reduce((sum, { food, grams }) => sum + (food && (food.flags.fleisch === 'ja' || food.flags.fisch === 'ja') ? grams : 0), 0);
  const heavy = meat >= 250 && (!BASICS.test(title) || / (?:in|mit|auf|an) /.test(title));
  if (direct || (!has(...LIGHT) && (near.some((name) => MAIN.test(name)) || heavy || has('nudeln', 'auflauf')))) found.unshift('hauptgericht');
  if (has('hauptgericht', 'auflauf', 'nudeln') && !names.some((name) => NEAR.backen.test(name))) drop('backen');
  if (names.some((name) => STARTER.test(name)) && !has('hauptgericht', 'suppe', 'salat', 'snack', 'beilage', 'dessert', 'backen')) found.push('snack');
  return found;
}

const COUNTRIES = [
  ['türkisch', 'Türkische Küche'],
  ['griechisch', 'Griechische Küche'],
  ['italienisch', 'Italienische Küche'],
  ['französisch', 'Französische Küche'],
  ['spanisch', 'Spanische Küche'],
  ['mexikanisch', 'Mexikanische Küche'],
  ['amerikanisch', 'US-amerikanische Küche'],
  ['arabisch', 'Arabische Küche'],
  ['arabisch', 'Marokkanische Küche'],
  ['arabisch', 'Nordafrikanische Küche'],
  ['indisch', 'Indische und Pakistanische Küche'],
  ['chinesisch', 'Chinesische Küche'],
  ['thailändisch', 'Thailändische Küche'],
  ['japanisch', 'Japanische Küche'],
  ['österreichisch', 'Österreichische Küche'],
  ['schweizerisch', 'Schweizer Küche'],
  ['niederländisch', 'Niederländische Küche'],
  ['belgisch', 'Belgische Küche'],
  ['britisch', 'Britische Küche'],
  ['indonesisch', 'Indonesische Küche'],
  ['russisch', 'Russische Küche'],
  ['ungarisch', 'Ungarische Küche'],
  ['vietnamesisch', 'Vietnamesische Küche'],
  ['koreanisch', 'Koreanische Küche'],
  ['persisch', 'Persische Küche'],
  ['polnisch', 'Polnische Küche'],
  ['portugiesisch', 'Portugiesische Küche'],
  ['skandinavisch', 'Skandinavische Küche'],
  ['vom Balkan', 'Balkanküche'],
  ['luxemburgisch', 'Luxemburger Küche'],
  ['südamerikanisch', 'Südamerikanische Küche'],
  ['afrikanisch', 'Afrikanische Küche'],
  ['deutsch', 'Deutsche Küche'],
];
const DISHES = /Küche|Tapas|Antipasti|Spaghetti|Tagliatelle|Risotto|Pizza|Gnocchi|Lasagne|Tiramisu|Pesto|küche/;

const LANDS = { türkisch: 'der Türkei', griechisch: 'Griechenland', italienisch: 'Italien', französisch: 'Frankreich', spanisch: 'Spanien', mexikanisch: 'Mexiko', indisch: 'Indien', chinesisch: 'China', thailändisch: 'Thailand', japanisch: 'Japan', österreichisch: 'Österreich', ungarisch: 'Ungarn', vietnamesisch: 'Vietnam', koreanisch: 'Korea', persisch: 'Persien', polnisch: 'Polen', portugiesisch: 'Portugal', russisch: 'Russland', indonesisch: 'Indonesien' };
const DISH = '(?:\\p{L}+-?)?(?:[Kk]üche|[Gg]ericht|[Ss]pezialität|[Kk]lassiker|[Rr]ezept|[Ss]peise|[Dd]essert|[Ss]uppe|[Ss]alat|[Ee]intopf|[Cc]urry|[Kk]uchen|[Gg]ebäck|[Vv]orspeise|[Bb]rot|[Ss]auce|[Bb]eilage)';
const SAID = Object.entries(LANDS).map(([land, name]) => {
  const word = `(?<![\\p{L}-])(?:${land}|${land[0].toUpperCase()}${land.slice(1)})`;
  return [land, new RegExp(`${word}e[rsnm]? (?:\\p{Ll}+ )?${DISH}|(?:stammt|kommt|ursprünglich|[Kk]lassiker|[Ss]pezialität|[Gg]ericht|[Rr]ezept)(?: \\p{Ll}+){0,2} aus ${name}(?!\\p{L})`, 'u'), new RegExp(`^${word}e[rsnm]? |(?:nach|auf) ${land}er? Art`, 'u')];
});
const landIn = ({ title, intro }) => SAID.find(([, , named]) => named.test(title))?.[0] ?? SAID.map(([land, said]) => [land, intro?.search(said) ?? -1]).filter(([, at]) => at >= 0).sort((a, b) => a[1] - b[1])[0]?.[0] ?? null;

export function countryOf({ categories: names, title = '', intro = '' }) {
  const direct = names.filter((name) => /küche/i.test(name) && name !== 'Jüdische Küche');
  for (const list of [direct, names.filter((name) => DISHES.test(name))]) {
    const all = above(list, 6);
    const found = COUNTRIES.find(([, name]) => all.includes(name));
    if (found) return found[0];
  }
  return landIn({ title, intro });
}

const EVENTS = {
  grillen: /vom Grill|Grillspieße|^Grillen|Grillsaucen|Barbecue/i,
  ostern: /Oster/,
  weihnachten: /Weihnacht|Nikolaus|Advent|Lebkuchen|Stollen/,
  party: /Partyrezepte|Fingerfood|Silvester|Kaltes Buffet/,
  kinder: /Kinder/,
};

export const eventsOf = ({ categories: names }) => {
  const near = above(names, 1);
  return Object.keys(EVENTS).filter((event) => (event === 'party' ? names : near).some((name) => EVENTS[event].test(name)));
};
