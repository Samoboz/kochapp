import { readFileSync } from 'node:fs';
import { mainNoun } from '../public/kochen.js';

export const WORDS = readFileSync(new URL('englisch.txt', import.meta.url), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const [pattern, english = ''] = line.split(/\s*=\s*/);
    return [new RegExp(pattern.replace(/\\b(?=[a-zäöü])/g, '(?<![a-zäöüß])').replaceAll('\\b', '(?![a-zäöüß])'), 'i'), english.trim()];
  });
const LOOK_FILE = readFileSync(new URL('aussehen.txt', import.meta.url), 'utf8').split(/\r?\n/);
const UNPAINTABLE = LOOK_FILE.filter((line) => line.startsWith('!')).map((line) => new RegExp(line.slice(1), 'i'));
const LOOK_LINES = LOOK_FILE
  .map((line) => line.match(/^([~+]?)(.+?) = (.+)$/))
  .filter(Boolean)
  .map(([, kind, name, look]) => ({ kind, name, look }));
const KNOWN = new Map(LOOK_LINES.filter(({ kind }) => !kind).map(({ name, look }) => [name.toLowerCase(), { look, open: false }]));
const KINDS = LOOK_LINES.filter(({ kind }) => kind).map(({ kind, name, look }) => ({ pattern: new RegExp(name, 'i'), look, open: kind === '+' }));
const OWN_VESSEL = /\b(?:pan|pot|board|glass|glasses|jar|basket|clay|baking dish|baking tray|tajine|tagine|steamer|sauce boat|saucepan|banana leaf|cooling rack|paper cups|wooden)\b/;
const FLUX = new Map(
  readFileSync(new URL('flux.txt', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .map((line) => line.match(/^(.+?)(?: @([\w-]+))? = (.+)$/))
    .filter(Boolean)
    .map(([, name, template = null, look]) => [name.toLowerCase(), { look, template }]),
);
export const fluxOf = (title) => FLUX.get(title.toLowerCase()) ?? null;
export const paintable = (title) => Boolean(fluxOf(title)) || !UNPAINTABLE.some((pattern) => pattern.test(title));
export const lookOf = (title) => KNOWN.get(title.toLowerCase()) ?? KINDS.find(({ pattern }) => pattern.test(title)) ?? null;

const CUTS = [
  [/würfel/i, 'diced'],
  [/gehackt|gewiegt/i, 'chopped'],
  [/gerieben|geraspelt|geraffelt/i, 'grated'],
  [/streifen/i, 'strips of'],
  [/scheiben|scheibchen/i, 'sliced'],
];

const SERVED = [
  ['suppe', 'served in a deep round stoneware bowl, small fresh garnish'],
  ['salat', 'tossed and served in a wide shallow stoneware bowl'],
  ['auflauf', 'golden brown, freshly baked in an oval ceramic baking dish with one portion scooped out'],
  ['nudeln', 'one generous portion on a shallow stoneware plate'],
  ['fruehstueck', 'one breakfast portion on a ceramic plate'],
  ['dessert', 'one elegant dessert portion on a small ceramic plate or in a clear glass'],
  ['backen', 'freshly baked, neatly arranged on a ceramic plate, showing crust and crumb'],
  ['sosse', 'in a small stoneware bowl with a spoon'],
  ['snack', 'several pieces neatly arranged on a small stoneware plate'],
  ['beilage', 'neatly arranged on a stoneware plate'],
  ['hauptgericht', 'one generous portion neatly plated on a shallow stoneware plate'],
];
const LANDS = {
  amerikanisch: 'American', japanisch: 'Japanese', mexikanisch: 'Mexican', italienisch: 'Italian', chinesisch: 'Chinese', griechisch: 'Greek', arabisch: 'Middle Eastern', indisch: 'Indian',
  deutsch: 'German', spanisch: 'Spanish', französisch: 'French', belgisch: 'Belgian', britisch: 'British', niederländisch: 'Dutch', indonesisch: 'Indonesian', 'vom Balkan': 'Balkan',
  türkisch: 'Turkish', afrikanisch: 'African', österreichisch: 'Austrian', südamerikanisch: 'South American', russisch: 'Russian', schweizerisch: 'Swiss', ungarisch: 'Hungarian',
  portugiesisch: 'Portuguese', luxemburgisch: 'Luxembourgish', polnisch: 'Polish', skandinavisch: 'Scandinavian', koreanisch: 'Korean', thailändisch: 'Thai', vietnamesisch: 'Vietnamese', persisch: 'Persian',
};
const LOOK = 'Professional editorial food photography, natural daylight, dish large in the frame, shallow depth of field, natural colors, realistic textures, fresh and appetizing. Uncluttered scene, no people. A pure photograph without any lettering, captions, logos or watermarks.';
const BRIGHT = [
  ['a light oak wooden table', 'matte white ceramic', 'bright airy morning light'],
  ['a natural beige linen tablecloth', 'cream speckled ceramic', 'soft bright window light'],
  ['a white marble countertop', 'pale blue glazed ceramic', 'clean bright daylight'],
  ['a whitewashed wooden table', 'blue-rimmed white enamel', 'fresh morning sunlight with soft shadows'],
  ['sage green ceramic tiles', 'plain white porcelain', 'bright diffuse daylight'],
];
const WARM = [
  ['a dark walnut wooden table', 'rustic brown earthenware', 'warm low side light, moody dark background'],
  ['a black slate surface', 'light grey stoneware', 'directional side light with deep shadows'],
  ['a weathered farmhouse wooden table', 'cream colored ceramic', 'warm late afternoon light'],
  ['a dark green linen tablecloth', 'white porcelain', 'warm soft side light'],
  ['deep blue glazed tiles', 'sand colored stoneware', 'soft directional daylight'],
];
const ASIAN = [
  ['a dark bamboo mat', 'dark blue glazed Asian ceramic', 'soft directional daylight'],
  ['a black lacquered wooden table', 'celadon green Asian ceramic', 'moody side light'],
  ['a light bamboo wooden table', 'white and blue painted Asian porcelain', 'bright diffuse daylight'],
];
const EASTERN = new Set(['japanisch', 'chinesisch', 'koreanisch', 'thailändisch', 'vietnamesisch', 'indonesisch']);
const ANGLES = {
  above: 'Photographed straight from above, flat lay',
  side: 'Photographed from a low side angle at table height, softly blurred plain wall behind',
  close: 'Close-up photographed at a 35 degree angle, the food filling most of the frame',
  classic: 'Photographed at a 45 degree angle',
};
const FROM_ABOVE = /pizza|flammkuchen|tarte|quiche|bowl|carpaccio|graved|paella|shakshuka/i;
const FROM_SIDE = /burger|sandwich|torte(?!ll)|tiramisu|pancake|pfannkuchen|muffin|cupcake|törtchen|smoothie|shake|parfait|mousse|gugelhupf|brot$/i;
const PLAIN = /^(?:Salz|Pfeffer|Gewürze|Zucker|Wasser|Öl|Olivenöl|Butter|Margarine|Mehl|Brühe|Backpulver|Hefe|Speisestärke|Essig|Senf|Backzutaten|Wein|Spirituosen|Knoblauch|Milch|Tomatenmark|Paniermehl)$/;

const FORMS = [
  [/teig$/i, 'a smooth ball of fresh raw dough on a lightly floured board'],
  [/(?:krümel|tarte|torten|biskuit|keks)boden\b/i, 'only an empty baked crust pressed into a round tart tin, without any filling'],
  [/gewürz(?:e|mischung|pulver)?$|garam masala|currypulver|würzmischung|ras el/i, 'a small bowl filled with a dry ground spice mix'],
  [/marmelade|konfitüre|gelee\b|chutney|relish|kompott|eingelegt/i, 'in an open glass jar with a spoon'],
  [/smoothie|shake|limonade|punsch$|sirup$|bowle$|\blassi|eistee|kakao$/i, 'served in a tall clear glass'],
  [/(?:^|[^r]|beer)eis(?:creme)?$|sorbet|eisparfait|halbgefrorenes|gelato/i, 'two round scoops of frozen ice cream in a small ceramic bowl'],
  [/granit[aàáeé]/i, 'coarse icy crystals of scraped frozen granita piled in a clear glass'],
  [/(?:knödel|klöße|kloß|nocken|nockerl)$/i, 'several smooth round cooked dumplings on a ceramic plate'],
  [/^mais(?:brot|bread)|cornbread/i, 'a bright yellow crumbly cornbread cut into thick squares'],
  [/törtchen|tartelett/i, 'several small round tartlets on a ceramic plate'],
  [/osterlämm/i, 'a small sponge cake baked in the shape of a lying lamb, dusted with powdered sugar'],
  [/muffin(?!form|blech)|cupcake/i, 'several muffins in paper cups on a ceramic plate'],
  [/waffel/i, 'golden waffles on a ceramic plate'],
  [/pfannkuchen|crêpe|crepe|palatschinke|eierkuchen|pancake/i, 'a stack of golden pancakes on a ceramic plate'],
  [/plätzchen|kekse|cookies|makronen|kipferl|spekulatius|printen/i, 'a pile of small baked cookies on a ceramic plate'],
  [/quiche|flammkuchen|zwiebelkuchen/i, 'a whole freshly baked savory tart with one slice cut out'],
  [/pizza(?!teig|brötchen|suppe|sauce|soße)/i, 'one whole round pizza on a wooden board'],
  [/torte(?!llin|lett|lloni)|käsekuchen|cheesecake/i, 'a whole round cake on a cake plate with one slice cut out'],
  [/tarte/i, 'a whole round tart with one slice cut out'],
  [/kuchen(?!.*(?:suppe|glasur))|stollen|zopf|gugelhupf/i, 'a freshly baked cake with some slices cut, on a cake plate'],
  [/brötchen|semmeln|wecken|bagel/i, 'several freshly baked bread rolls'],
  [/sandwich|toast hawaii/i, 'a stacked sandwich cut in half, the filling clearly visible between two slices of bread'],
  [/^burger|^hamburger(?: spezial)?$|(?:^|[a-zäöü]|-)(?<!lim|neuen|bran|luxem|ham|strass|straß|salz|würz|regens|magde|nürn|augs|frei)burger$/i, 'one tall burger in a bun, layers clearly visible'],
  [/wrap|burrito(?!-bowl)|enchilada/i, 'a rolled filled flatbread cut in half, showing the filling'],
  [/brot\b(?!.*(?:suppe|salat|auflauf))/i, 'one whole loaf of bread with two slices cut off'],
  [/lasagne/i, 'one square portion of layered lasagna on a plate'],
  [/(?:rinder|schweine|kalbs|sauer|lamm|wild|reh|hirsch|krusten|roll|schmor)braten$/i, 'thick slices of roast meat covered with glossy brown gravy, neatly plated on a shallow stoneware plate'],
  [/(?:spieß|schaschlik|satay|saté|souvlaki)(?!.*(?:sauce|soße))/i, 'grilled skewers on a plate'],
  [/pesto|dip\b|aufstrich|vinaigrette|dressing|mayonnaise|aioli|butter\b(?!.*mit)|sauce\b(?!.*(?:mit|in|an) )|soße\b/i, null],
];
const head = (title) => title.split(/ (?:mit|in|im|auf|an|am|aus|vom|von|zu|zum|und|nach|à|alla|unter|für|ohne) |[,(:]/i)[0].trim();
const ROAST = /braten\b/i;
const SPICY = new Set(['Gewürze', 'Salz', 'Pfeffer', 'Chili', 'Koriander', 'Ingwer', 'Zucker', 'Kräuter', 'Thymian', 'Senf']);

const SAUCY = /gulasch|ragout|ragù|eintopf|curry|chili con|geschnetzelt|frikassee|stroganoff|schmortopf|tajine|stew|coq au|bourguignon|pfeffer(?:potthast|topf)|sauerbraten|rouladen/i;
const CLEAR = /consomm|kraftbrühe|klare|bouillon/i;
const LOOKS = [
  [(title) => CLEAR.test(title), ({ courses }) => courses.includes('suppe'), 'a thin perfectly clear transparent broth, the bottom of the bowl visible through it'],
  [(title, steps, intro) => /graved|gebeizt|carpaccio|sashimi|sushi|tatar|ceviche/i.test(title) || /beizen/i.test(intro), () => true, 'raw and uncooked, cut into very thin slices, elegantly fanned out'],
  [(title, steps) => SAUCY.test(title) || (/schmoren/i.test(steps) && /ablöschen|sauce|soße|fond|brühe/i.test(steps)), ({ courses }) => courses.some((course) => ['hauptgericht', 'nudeln'].includes(course)) && !courses.some((course) => ['suppe', 'salat', 'auflauf'].includes(course)), 'tender pieces braised and generously covered in plenty of thick glossy sauce'],
  [(title, steps) => !CLEAR.test(title) && (/pürier|mixstab|stabmixer|zauberstab|mixen|passieren|suppe stampfen/i.test(steps) || /creme?suppe/i.test(title)), ({ courses }) => courses.includes('suppe'), 'smooth velvety puréed soup'],
  [(title, steps) => /überback|gratin/i.test(title) || /(?:käse|emmentaler|gouda|parmesan)[^.]*(?:bestreuen|überbacken)[^]*(?:backen|ofen)|überbacken/i.test(steps), ({ courses }) => !courses.includes('dessert'), 'topped with a melted golden-brown cheese crust'],
  [(title, steps) => /panier|schnitzel/i.test(title) || /panieren|in paniermehl|in semmelbröseln? wenden/i.test(steps), () => true, 'with a crisp golden breadcrumb coating'],
  [(title, steps) => /chips|knusprig/i.test(title) || /frittieren|ausbacken|schwimmend/i.test(steps), () => true, 'fried until crisp and golden brown'],
  [(title, steps) => /dämpf|gedämpft/i.test(title + steps), () => true, 'steamed, soft and tender'],
];
const MEAT = /beef|pork|lamb|veal|chicken|turkey|duck|goose|rabbit|venison|salmon|trout|cod|fish|tuna|eel|carp|shrimp|mussel|squid|seafood|meat|tofu|liver/;
const EGGS = /\bei(?:er)?\b[^.]{0,30}(?:pellen|vierteln|achteln|halbieren|hart kochen)|hart ?gekocht|hartkochen|pochier|spiegelei|rührei|omelett|frittata|shakshuka|eiersalat|eiermuffins|^eier? /i;

const defines = ({ title, intro }) => {
  const [first = ''] = (intro ?? '').split(/(?<=[a-zäöüß)]{3}[.!])\s/);
  const known = title.split(/[ -]/)[0].slice(0, 6);
  return first.includes(known) && /\b(?:ist|sind|bezeichnet|besteh\w+)\b/.test(first) ? first.replace(/\s*\([^)]*\)/g, '').slice(0, 180) : '';
};

const pick = (list, id, salt) => {
  let sum = 2166136261;
  for (const letter of `${salt}${id}`) sum = Math.imul(sum ^ letter.codePointAt(0), 16777619);
  sum = Math.imul(sum ^ (sum >>> 15), 2246822507);
  return list[((sum ^ (sum >>> 13)) >>> 0) % list.length];
};

export function sceneOf({ id = '', title, courses, country }) {
  const has = (...names) => names.some((name) => courses.includes(name));
  const hearty = SAUCY.test(title) || ROAST.test(head(title));
  const scenes = EASTERN.has(country) ? ASIAN : hearty ? WARM : has('fruehstueck', 'backen', 'dessert', 'salat') ? [...BRIGHT, WARM[2]] : [...BRIGHT, ...WARM];
  const [table, dishes, light] = pick(scenes, id, 'tisch');
  const angles = FROM_ABOVE.test(title) ? ['above'] : FROM_SIDE.test(head(title)) ? ['side'] : has('suppe', 'salat') ? ['above', 'above', 'classic', 'close'] : has('backen', 'dessert') ? ['side', 'classic', 'close', 'above'] : ['classic', 'close', 'close', 'above'];
  return { table, dishes, light, angle: ANGLES[pick(angles, id, 'blick')] };
}

const FLESH = /\b(?:beef|pork|lamb|veal|chicken|turkey|duck|goose|rabbit|venison|boar|meat|goulash|steaks?|ribs|liver|guinea fowl|quail)\b/i;
const SEAFOOD = /\b(?:fish|salmon|trout|cod|tuna|plaice|sole|monkfish|pike-?perch|sea bass|shrimps?|prawns?|scampi)\b/i;
const GROUND = /\bground (?:meat|beef|pork|lamb)\b|\bminced?\b|\bmeatballs?\b|\bpatt(?:y|ies)\b|\bmeatloaf\b|\bburger\b/i;
const CRUSTED = /\bbread(?:ed|crumbs?)\b|\bcrumbs?\b|\bschnitzels?\b/i;
const BROTH = /\b(?:beef|chicken|meat|veal|lamb|turkey|fish) (?:broth|stock)\b/gi;
const GRAINY = /\b(?:rice|risotto|couscous|bulgur|millet|quinoa|lentils?|paella|semolina)\b/i;
const COATED = /\b(?:sauce|gravy|goulash|stew|curry|ragout|braised)\b/i;
const RAW = /\b(?:raw|carpaccio|tartare?|tatar|sashimi|sushi|ceviche|graved)\b/i;
const BROWNED = /\b(?:roast(?:ed)?|grilled|fried|seared|braised|browned|stew|goulash|brown|baked)\b/i;
const PALE = /\b(?:white|creamy|clear|boiled|poached|steamed)\b/i;
const careOf = (prompt) => {
  const text = prompt.replace(BROTH, 'broth');
  if (!FLESH.test(text) || GROUND.test(text) || CRUSTED.test(text) || RAW.test(text)) return '';
  const state = /\bpink\b/i.test(text) ? 'juicy and tender' : BROWNED.test(text) && !PALE.test(text) ? 'fully cooked, nicely browned and tender' : 'fully cooked and tender';
  return `The meat is ${state} with a clean surface${COATED.test(text) ? ', evenly coated in silky sauce' : ''}.`;
};
export const avoidIn = (prompt) => {
  const text = prompt.replace(BROTH, 'broth');
  if (![FLESH, SEAFOOD, GROUND].some((pattern) => pattern.test(text))) return '';
  const seeds = /\bsesame\b/i.test(text) ? [] : ['sesame seeds', 'seeds'];
  const crumbs = CRUSTED.test(text) || GROUND.test(text) ? [] : ['crumbs', 'breadcrumbs', 'granules'];
  const grains = GRAINY.test(text) || GROUND.test(text) ? [] : ['grains'];
  return [...seeds, ...crumbs, ...grains, 'coarse spices', 'white dots', 'specks', ...(RAW.test(text) ? [] : ['raw meat', 'raw skin']), 'plastic'].join(', ');
};
const complete = (parts, place) => {
  const what = parts.filter(Boolean).join(' ');
  const care = careOf(what);
  return [what, care, place, care ? LOOK.replace('realistic textures', 'natural textures') : LOOK].filter(Boolean).join(' ');
};

export const formOf = (title) => FORMS.find(([pattern]) => pattern.test(head(title)))?.[1] ?? null;

export function fluxText(recipe) {
  const { look, template } = fluxOf(recipe.title);
  const scene = sceneOf(recipe);
  return [
    template && 'Keep the food from the reference photo: the same short, thin, uneven, crinkled hand-scraped scraps of soft dough in many different lengths, the same size and thickness. Show it in a completely new photo: a single serving standing alone on an empty table.',
    `A photo of ${look}.`,
    !OWN_VESSEL.test(look) && `The tableware is ${scene.dishes}.`,
    `${scene.angle}, on ${scene.table}, ${scene.light}.`,
    LOOK,
  ].filter(Boolean).join(' ');
}

export function pictureText(recipe) {
  const steps = recipe.steps.flatMap((part) => part.steps).join(' ');
  const foods = new Map();
  for (const { items } of recipe.groups) {
    for (const { text, name } of items) {
      if (name === 'Brühe') continue;
      const parts = text.replace(/\s*\([^)]*\)?/g, '').replace(/ (?:im eigenen saft|in eigenem saft|in öl|in olivenöl|in wasser)\b.*/i, '').split(/ oder | bzw\. | alternativ| ersatzweise/)[0].split(', ');
      const known = parts.map((part) => WORDS.find(([pattern]) => pattern.test(part))).find(Boolean) ?? WORDS.find(([pattern]) => name && !PLAIN.test(name) && pattern.test(name));
      const short = parts.join(' ').trim();
      if (!known && PLAIN.test(name ?? 'Wasser')) continue;
      const found = known ? known[1] : mainNoun(short);
      const word = found && ROAST.test(recipe.title) ? found.replace('tender beef chunks', 'sliced beef roast').replace('tender pork pieces', 'sliced pork roast') : found;
      if (!word || foods.has(word) || (word === 'eggs' && !EGGS.test(`${recipe.title} ${text} ${steps}`))) continue;
      const cut = CUTS.find(([pattern]) => pattern.test(short))?.[1];
      foods.set(word, cut && !/slice|cube|diced|grated|floret|fillet|leaves/.test(word) ? `${cut} ${word}` : word);
    }
  }
  const titled = recipe.courses.some((course) => ['backen', 'dessert'].includes(course)) || /falsch|vegan|vegetarisch/i.test(recipe.title) ? null : head(recipe.title).replace(/gulasch/gi, '').split(/[ -]/).filter(Boolean).map((part) => WORDS.find(([pattern]) => pattern.test(part))?.[1]).find((word) => MEAT.test(word ?? ''));
  const animal = titled?.match(MEAT)[0];
  const named = titled && ([...foods.keys()].find((word) => word.includes(animal)) ?? titled);
  const main = named ?? [...foods.keys()].find((word) => MEAT.test(word));
  const mixed = recipe.courses.some((course) => ['backen', 'auflauf', 'sosse', 'suppe'].includes(course));
  const shown = [...new Set([...(named && !foods.has(named) ? [named] : []), ...foods.values()])].filter((word) => !(mixed && /sour cream|^cream$/.test(word))).slice(0, 8);
  const vessel = SERVED.find(([course]) => recipe.courses.includes(course) && !(course === 'suppe' && /pfanne|spieß|steak|braten|gulasch/i.test(recipe.title)))?.[1] ?? 'neatly plated on a stoneware plate';
  const items = recipe.groups.flatMap((group) => group.items);
  const onlySpices = items.length > 2 && items.every(({ name }) => SPICY.has(name));
  const form = onlySpices ? 'a small bowl filled with a dry ground spice mix' : formOf(recipe.title);
  const served = form && !(recipe.courses.includes('suppe') || recipe.courses.includes('salat')) ? form : vessel;
  const scene = sceneOf(recipe);
  const place = `${scene.angle}, on ${scene.table}${EASTERN.has(recipe.country) ? ', a pair of chopsticks beside it' : ''}, ${scene.light}.`;
  const known = lookOf(recipe.title);
  if (known) {
    const seen = known.open ? shown.filter((word) => !/sour cream|^cream$/.test(word) && !(/\begg/.test(known.look) && /\beggs?\b/.test(word))) : [];
    return complete([`A photo of ${known.look}.`, seen.length ? `Visible ingredients: ${seen.join(', ')}.` : '', OWN_VESSEL.test(known.look) ? '' : `The tableware is ${scene.dishes}.`], place);
  }
  const title = recipe.title.replace(/\s*\([^)]*\)/g, '').replaceAll('"', '');
  const looks = LOOKS.filter(([test, fits]) => !form && test(recipe.title, steps, recipe.intro ?? '') && fits(recipe)).slice(0, 2).map(([, , words]) => `, ${words}`).join('');
  return complete([`A photo of the finished dish ${title}${recipe.country ? `, ${LANDS[recipe.country]} cuisine` : ''}${looks}, ${served.replace(/\b(?:stoneware|ceramic)\b/, scene.dishes)}.`, defines(recipe), shown.length && !onlySpices ? `${main ? `The main element is ${main}. ` : ''}Visible ingredients: ${shown.join(', ')}.` : ''], place);
}
