const WORDS = { eine: 1, einer: 1, einem: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwölf: 12, fünfzehn: 15, zwanzig: 20, dreißig: 30 };
const SIGNS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const NUM = `\\d+(?:[.,]\\d+)?(?:\\s?[½¼¾⅓⅔])?|[½¼¾]|${Object.keys(WORDS).join('|')}`;
const UNIT = 'Sekunden?|Sek\\b\\.?|Minuten?|Min\\b\\.?|Stunden?|Std\\b\\.?';
const TIME = new RegExp(`(?<![\\p{L}\\d.,])(?:(?<half>(?:eine[rn]?\\s+)?halben?\\s+Stunde)|(?<quarter>(?:eine[r]?\\s+)?(?<three>drei)?viertelstunde)|(?<more>(?:anderthalb|eineinhalb)\\s+Stunden)|(?:(?<from>${NUM})\\s*(?:–|-|bis(?:\\s+zu)?|oder)\\s*)?(?<to>${NUM})\\s*[- ]?\\s*(?<unit>${UNIT})(?:\\s*(?:und\\s*)?(?<rest>\\d+)\\s*(?:Minuten?|Min\\b\\.?))?)(?!\\p{L})`, 'giu');
const LONGEST = 4 * 60 * 60;

const value = (text) => {
  const low = text.toLowerCase().trim();
  if (low in WORDS) return WORDS[low];
  const sign = low.at(-1);
  if (sign in SIGNS) return (Number(low.slice(0, -1).trim()) || 0) + SIGNS[sign];
  return Number(low.replace(',', '.'));
};

export function timesIn(text) {
  const found = [];
  for (const match of text.matchAll(TIME)) {
    const { half, quarter, three, more, from, to, unit, rest } = match.groups;
    if (/\balle\s+(?:ca\.\s*|etwa\s*)?$/i.test(text.slice(0, match.index))) continue;
    const size = !unit ? 60 : /^sek/i.test(unit) ? 1 : /^min/i.test(unit) ? 60 : 3600;
    const last = half ? 30 : quarter ? (three ? 45 : 15) : more ? 90 : value(to);
    const seconds = Math.round((from ? Math.min(value(from), last) : last) * size + (Number(rest) || 0) * 60);
    if (seconds < 5 || seconds > LONGEST) continue;
    found.push({ at: match.index, text: match[0], seconds, until: from ? Math.round(last * size) : null });
  }
  return found;
}

const MODE = /Umluft|Heißluft|Ober-?\s*(?:\/|und)?\s*-?\s*Unterhitze|O\/U-Hitze|Oberhitze|Unterhitze|\bGrill(?:funktion|stufe)?\b/gi;
const DEGREES = /(\d{2,3})(?:\s*(?:°\s*C?)?\s*(?:–|-|bis)\s*(\d{2,3}))?\s*(?:°\s*C?|Grad)/g;
const kindOf = (word) => (/umluft|heißluft/i.test(word) ? 'Umluft' : /unterhitze|o\/u/i.test(word) && /ober|o\/u/i.test(word) ? 'Ober-/Unterhitze' : /grill/i.test(word) ? 'Grill' : /oberhitze/i.test(word) ? 'Oberhitze' : 'Unterhitze');
const tens = (degrees) => Math.round(degrees / 5) * 5;

export function ovenIn(text) {
  if (!/ofen|backrohr|rohr\b|umluft|unterhitze|oberhitze|heißluft|back(?:en|zeit)|überbacken|gratinieren/i.test(text)) return null;
  const temperatures = [...text.matchAll(DEGREES)]
    .map((match) => ({ from: match.index, end: match.index + match[0].length, degrees: Number(match[1]), to: match[2] ? Number(match[2]) : null, mode: null }))
    .filter(({ from, end, degrees }) => degrees >= 50 && degrees <= 300 && !/(?:kern\p{L}*|fett|öl|wasser|friteuse|fritteuse|innentemperatur|zucker\p{L}*)[^.]{0,28}$/iu.test(text.slice(0, from)) && !/^\s*(?:Kerntemperatur|heiße[sm]? (?:Öl|Fett|Wasser))/i.test(text.slice(end)));
  if (!temperatures.length) return null;
  for (const match of text.matchAll(MODE)) {
    const end = match.index + match[0].length;
    const next = temperatures.find(({ from }) => from >= end && from - end < 12 && !/[.;]/.test(text.slice(end, from)));
    const last = temperatures.findLast((entry) => entry.end <= match.index && match.index - entry.end < 14);
    const chosen = next && !(last && !last.mode && !/[(,]/.test(text.slice(last.end, match.index))) ? next : last;
    if (chosen && !chosen.mode) chosen.mode = kindOf(match[0]);
  }
  const pick = ({ degrees, to, mode }) => ({ degrees, to: to && to > degrees ? to : null, mode });
  const fan = temperatures.find(({ mode }) => mode === 'Umluft');
  const both = temperatures.find(({ mode }) => mode === 'Ober-/Unterhitze') ?? (fan && temperatures.find(({ mode, degrees }) => !mode && degrees > fan.degrees && degrees - fan.degrees <= 40));
  if (fan && both) return { main: { ...pick(both), mode: 'Ober-/Unterhitze' }, other: pick(fan), rule: false };
  const main = pick(both ?? fan ?? temperatures[0]);
  if (!both && !fan) return { main, other: null, rule: false };
  const shift = fan ? 20 : -20;
  return { main, other: { degrees: tens(main.degrees + shift), to: main.to && tens(main.to + shift), mode: fan ? 'Ober-/Unterhitze' : 'Umluft' }, rule: true };
}

const HEAT = [
  [/klein|schwach|gering|niedrig|mild|sanft|leicht|mäßig/, 1],
  [/mittel|mittler/, 2],
  [/stark|hoh|groß|höchst|voll|kräftig/, 3],
];
const LEVELS = [null, ['Schwache Hitze', '2 bis 3'], ['Schwache bis mittlere Hitze', '3 bis 4'], ['Mittlere Hitze', '5 bis 6'], ['Mittlere bis starke Hitze', '6 bis 7'], ['Starke Hitze', '8 bis 9']];
const ADJECTIVE = '(?:klein|schwach|gering|niedrig|mild|sanft|leicht|mäßig|mittel|mittler|mittelstark|stark|hoh|groß|höchst|kräftig)\\p{L}*';

export function heatIn(text) {
  const found = [...text.matchAll(new RegExp(`(?<!\\p{L})(?<!nicht (?:zu |allzu )?)(?:(${ADJECTIVE})\\s*(?:bis|–|-)\\s*)?(${ADJECTIVE})\\s+(?:Hitze|Flamme|Temperatur|Stufe)(?!\\p{L})`, 'giu'))].filter(({ index }) => !/mikrowelle|mixer|rührgerät|handmix|küchenmaschine|knet/i.test(text.slice(Math.max(0, index - 60), index + 40)));
  return found.map(([, first, second]) => {
    const levels = [first, second].filter(Boolean).map((word) => HEAT.find(([pattern]) => pattern.test(word.toLowerCase()))?.[1] ?? 2);
    const [name, stage] = LEVELS[Math.round((levels.reduce((a, b) => a + b) / levels.length - 1) * 2) + 1];
    return { name, stage };
  });
}

const ONE_MANY = 'Zwiebel Zwiebeln, Frühlingszwiebel Frühlingszwiebeln, Schalotte Schalotten, Ei Eier, Kartoffel Kartoffeln, Möhre Möhren, Karotte Karotten, Tomate Tomaten, Paprikaschote Paprikaschoten, Knoblauchzehe Knoblauchzehen, Apfel Äpfel, Zitrone Zitronen, Limette Limetten, Orange Orangen, Gurke Gurken, Chilischote Chilischoten, Lorbeerblatt Lorbeerblätter, Aubergine Auberginen, Banane Bananen, Avocado Avocados, Gewürznelke Gewürznelken, Birne Birnen, Hähnchenbrust Hähnchenbrüste, Schnitzel Schnitzel, Dose Dosen, Zehe Zehen, Packung Packungen, Scheibe Scheiben, Tasse Tassen, Stange Stangen, Prise Prisen, Zweig Zweige, Kopf Köpfe, Knolle Knollen, Kugel Kugeln, Tafel Tafeln, Stiel Stiele, Glas Gläser, Tube Tuben, Rolle Rollen';
const FORMS = new Map(ONE_MANY.split(', ').map((pair) => pair.split(' ')).flatMap(([one, many]) => [[one, [one, many]], [many, [one, many]]]));
const agree = (text, single) => text.replace(/^((?:\p{Ll}\S*\s+)*)(\p{Lu}\p{L}+)/u, (all, before, noun) => (FORMS.has(noun) ? before + FORMS.get(noun)[single ? 0 : 1] : all));

const PARTS = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']];
export function showNumber(number, base) {
  if (['g', 'ml'].includes(base)) return String(number >= 50 ? Math.round(number / 5) * 5 : number >= 5 ? Math.round(number) : Math.round(number * 2) / 2).replace('.', ',');
  if (['kg', 'l', 'cm', 'dl', 'cl'].includes(base)) return (Math.round(number * 100) / 100).toLocaleString('de-DE');
  if (number >= 10) return String(Math.round(number));
  const whole = Math.floor(number + 0.08);
  const rest = number - whole;
  if (rest < 0.09) return String(Math.max(whole, rest > 0 && whole === 0 ? 0 : whole)) === '0' ? '¼' : String(whole);
  const [, sign] = PARTS.reduce((a, b) => (Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a));
  return `${whole || ''}${sign}`;
}

const OTHER_AMOUNT = /(?<!\p{L})(oder) (\d+(?:[.,]\d+)?)(?!\s*(?:[-–\/\d]|bis|cm|%|Min|Std))(\s?(?:kg|g|ml|cl|l)(?!\p{L}))?/gu;
export function scaled({ count, unit = '', base, text, about }, factor = 1) {
  if (!count) return { amount: '', text };
  const now = count.map((number) => number * factor);
  if (factor !== 1) text = text.replace(OTHER_AMOUNT, (_, word, number, unit = '') => `${word} ${showNumber(Number(number.replace(',', '.')) * factor, unit.trim())}${unit}`);
  const single = now.at(-1) <= 1;
  const amount = `${about ? 'ca. ' : ''}${now.map((number) => showNumber(number, base)).join('–')}${unit ? ` ${factor === 1 ? unit : agree(unit, single)}` : ''}`;
  return { amount, text: unit || factor === 1 ? text : agree(text, single) };
}

const NOISE = new Set(['Salz', 'Pfeffer', 'Wasser', 'Prise', 'Stück', 'Scheiben', 'Würfel', 'Geschmack', 'Bedarf', 'Belieben', 'Bund', 'Blatt', 'Blätter', 'Größe', 'Klasse']);
const nouns = (text) => [...text.matchAll(/(?<![\p{L}])\p{Lu}\p{Ll}{1,}(?:-\p{L}+)*/gu)].map(([word]) => word).filter((word) => !NOISE.has(word));
const root = (word) => {
  const low = word.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u');
  return low.length > 4 ? low.replace(/(?:en|er|n|e|s)$/, '') : low;
};
const alike = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a) || a.endsWith(b) || b.endsWith(a)));

const KINDS = [
  [/\bFleisch\p{L}*/u, /fleisch|gulasch|hähnchen|ente|schnitzel/i],
  [/\bFisch\p{L}*/u, /fisch|lachs|hering/i],
  [/\b(?:Nudeln|Pasta)\b/, /nudeln/i],
];

const PACKS = /^(?:Dosen?|Packung(?:en)?|Päckchen|Zehen?|Scheiben?|Tassen?|Stangen?|Zweige?|Kopf|Köpfe|Knollen?|Kugeln?|Tafeln?|Stiele?|Stängel|Glas|Gläser|Tuben?|Rollen?|Becher|Beutel|Spritzer|Schuss|Tropfen|Messerspitzen?|Handvoll|Liter|Gramm|Kilo|Esslöffel|Teelöffel)$/;
const PAIRS = /(?<!\p{L})(?:Garam Masala|Grana Padano|Sambal \p{L}+|(?:Kecap|Ketjap) \p{L}+|Pul Biber|Noilly Prat|Grand Marnier|Ras el Hanout|Crème \p{L}+|Lollo \p{L}+|Graved Lachs|(?:Rote|Gelbe) (?:Bete|Rüben?)|(?:Süße|Saure) Sahne)(?!\p{L})/iu;
export const mainNoun = (text) => {
  const plain = text.replace(/\(.*?\)/g, '');
  return plain.match(PAIRS)?.[0].replace(/^./, (first) => first.toUpperCase()) ?? nouns(plain).find((word) => !PACKS.test(word)) ?? null;
};
export const nounKey = (text) => root(mainNoun(text) ?? text);
export const wordKeys = (text) => (text.replace(/\(.*?\)/g, '').match(/\p{L}+/gu) ?? []).map((word) => (/^eier$/i.test(word) ? 'ei' : root(word)));
export const countNoun = (noun, count) => agree(noun, count <= 1);

const HANDWORK = /^(?:(?:sehr |ganz )?(?:fein|grob|frisch|klein|dünn|dick|leicht|gut)(?:e[rsnm]?)?,? )?(?:gewürfelt|gehackt|gepresst|geschält|geschnitten|geputzt|gewaschen|zerdrückt|zerlassen|geschmolzen|gehobelt|entkernt|entsteint|zerkleinert|gezupft|abgetropft|zimmerwarm|gestoßen|gemörsert|geviertelt|halbiert)e[rsnm]?,? /;
const AFTERWARDS = / (?:(?:fein|grob|frisch|klein) )?(?:gepresst|gehackt|gewürfelt|geschält|geschnitten|zerdrückt|gehobelt|zerlassen|geschmolzen)$/;
export function shopText(text, name) {
  if (/Pfeffer(?: aus der (?:Pfeffer)?mühle)?(?: nach .*)?$/i.test(text) && /gemahlen|mühle/i.test(text) && !/Salz/.test(text)) return 'Pfeffer';
  if (/Olivenöl\b/.test(text) && !/Butter|oder/.test(text)) return 'Olivenöl';
  const short = text
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/,? (?:oder|bzw\.) (?:ein |auch )?(?:gutes |entsprechendes )?Fertigprodukt.*$/i, '')
    .replace(/^(.*?\p{Lu}\p{Ll}+[^,-]*), (?=\p{Ll}).*$/u, '$1')
    .replace(/ (?:zum|zur|für (?:die|den|das)|nach (?:Belieben|Geschmack|Bedarf)|in (?:feine[nr]?|dünne[nr]?|kleine[nr]?|grobe[nr]?|Scheiben|Würfel|Ringe|Streifen)) ?.*$/i, '')
    .replace(/\bund und\b/g, 'und')
    .trim();
  const bare = /^Gehackte Tomaten$|käse|hack/i.test(name ?? '') ? short : short.replace(/^((?:große|kleine|mittelgroße|frische|reife|rote|grüne|gelbe|weiße)[rsnm]? )?(.*)$/i, (_, size = '', rest) => size + rest.replace(HANDWORK, '').replace(AFTERWARDS, '')).replace(/^(?:große|mittelgroße) (?=Zwiebel|Karotte|Möhre|Ei\b|Eier)/, '');
  return /\p{Lu}\p{L}/u.test(bare) && !/(?:-|\bvom|\bvon)$/.test(bare) ? bare : text;
}

export function foodsIn(step, items) {
  const words = [...new Set(nouns(step).map(root))];
  const kinds = KINDS.filter(([said]) => said.test(step)).map(([, kind]) => kind);
  return items.filter((item) => (item.name && kinds.some((kind) => kind.test(item.name))) || nouns(item.text.replace(/\(.*?\)/g, '').split(',')[0]).map(root).some((noun) => (noun === 'ei' ? /\bEi(?:er)?\b/.test(step) : words.some((word) => alike(noun, word)))));
}

export const clock = (seconds) => {
  const rest = Math.max(0, Math.ceil(seconds));
  const parts = [Math.floor(rest / 3600), Math.floor(rest / 60) % 60, rest % 60];
  return (parts[0] ? parts : parts.slice(1)).map((part, index) => (index ? String(part).padStart(2, '0') : part)).join(':');
};

export const showMinutes = (minutes) => {
  if (!minutes) return '';
  if (minutes < 60) return `${minutes} Min.`;
  if (minutes >= 2880) return `${Math.round(minutes / 1440)} Tage`;
  const rest = minutes < 600 ? minutes % 60 : 0;
  return `${minutes < 600 ? Math.floor(minutes / 60) : Math.round(minutes / 60)} Std.${rest ? ` ${rest} Min.` : ''}`;
};
