const FRACTIONS = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/5': '⅕', '1/6': '⅙', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞' };
const VALUES = Object.fromEntries(Object.entries(FRACTIONS).map(([key, sign]) => [sign, key.split('/').reduce((a, b) => a / b)]));
const SIGNS = Object.keys(VALUES).join('');
const WORDS = { umluft: 'Umluft', oberunterhitze: 'Ober-/Unterhitze', oberhitze: 'Oberhitze', unterhitze: 'Unterhitze', grill: 'Grill', m: 'Min.', ø: 'Ø' };
const ENTITIES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', ndash: '–', mdash: '–', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', shy: '', thinsp: ' ', times: '×' };

export function plain(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/gi, '')
    .replace(/<(gallery|table|math)[\s\S]*?<\/\1>/gi, '')
    .replace(/\{\{\s*B\s*\|\s*(\d+)\s*\|\s*(\d+)[^}\]]*(?:\}\}|\]\])/gi, (_, top, bottom) => ` ${FRACTIONS[`${top}/${bottom}`] ?? `${top}/${bottom}`}`)
    .replace(/\{\{\s*(?:G|Grad)\s*\|([^}]*)\}\}/gi, (_, value) => `${value.trim()} °C`)
    .replace(/\{\{\s*([^{}|)]+)[^{})]*(?:\}\}|\)\))/g, (_, name) => WORDS[name.trim().toLowerCase()] ?? '')
    .replace(/\[\[\s*(?:Datei|Bild|File|Image|Kategorie)\s*:(?:[^[\]]|\[\[[^\]]*\]\])*\]\]/gi, '')
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[:?(?:[^\]:|]+:)*([^\]]*)\]\]/g, '$1')
    .replace(/\[(?:https?:)?\/\/\S+\s*([^\]]*)\]/g, '$1')
    .replace(/\[\[(?:[^\]|[]*\|)?|\]\]|\{\{|\}\}/g, '')
    .replace(/'{2,}/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&([a-z]+\d*);/gi, (all, name) => ENTITIES[name.toLowerCase()] ?? all)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, ' ')
    .replace(/(Umluft|Ober-\/Unterhitze|Oberhitze|Unterhitze|Grill) \1/g, '$1')
    .replace(/ ([,.;:!?)])/g, '$1')
    .replace(/\( /g, '(')
    .replace(/\(\)/g, '')
    .trim();
}

export const categories = (text) => [...text.matchAll(/\[\[\s*Kategorie\s*:\s*([^\]|]+)/gi)].map((match) => match[1].trim().replace(/_/g, ' '));

const field = (text, name) => text.match(new RegExp(`\\|\\s*${name}\\s*=[ \\t]*([^\\n]*)`, 'i'))?.[1].replace(/\|\s*$/, '').trim() ?? '';

const number = (text) => {
  const clean = text.trim();
  if (/^\d{1,3}\.\d{3}$/.test(clean)) return Number(clean.replace('.', ''));
  const sign = clean.at(-1);
  if (sign in VALUES) return (Number(clean.slice(0, -1).trim().replace(',', '.')) || 0) + VALUES[sign];
  if (clean.includes('/')) return clean.split('/').reduce((a, b) => a / b);
  return Number(clean.replace(',', '.'));
};

const NUMBER = `\\d+\\/\\d+|\\d+(?:[.,]\\d+)?(?:\\s*[${SIGNS}])?|[${SIGNS}]`;
const SPAN = `(${NUMBER})(?:\\s*(?:–|-|bis|oder)\\s*(${NUMBER}))?`;

const UNITS = {
  kg: 'kg|Kilo|Kilogramm',
  g: 'g|gr\\.?|Gramm',
  ml: 'ml|Milliliter',
  cl: 'cl',
  dl: 'dl',
  l: 'l|Liter|Ltr\\.?',
  EL: 'EL|Esslöffel|Eßlöffel|El',
  TL: 'TL|Teelöffel|KL|Kaffeelöffel|Tl',
  Msp: 'Msp\\.?|Messerspitzen?',
  Prise: 'Prisen?|Pr\\.',
  Tropfen: 'Tropfen',
  Spritzer: 'Spritzer',
  Schuss: 'Schuss|Schuß',
  Bund: 'Bund|Bündel|Bd\\.',
  Zehe: 'Zehen?',
  Dose: 'Dosen?',
  Packung: 'Packungen|Packung|Päckchen|Pck\\.?|Pkt\\.?|Pkg\\.?|Paket|Pakete|Pack|Beutel|Tüten?|Tütchen',
  Scheibe: 'Scheiben?|Scheibchen',
  Blatt: 'Blatt|Blätter|Blättchen',
  Stange: 'Stangen?',
  Tasse: 'Tassen?',
  Becher: 'Becher',
  Glas: 'Glas|Gläser|Gläschen',
  Würfel: 'Würfel',
  Kopf: 'Kopf|Köpfe',
  Knolle: 'Knollen?',
  Zweig: 'Zweige?|Zweiglein',
  Stiel: 'Stiele?|Stängel|Stengel',
  Handvoll: 'Handvoll|Hand voll',
  Kugel: 'Kugeln?',
  Tafel: 'Tafeln?',
  Rippe: 'Rippen?',
  Tube: 'Tuben?',
  Rolle: 'Rollen?',
  Stück: 'Stück|Stücke|Stk\\.?|St\\.',
  cm: 'cm',
};
const ADJECTIVES = '(?:(?:groß|klein|mittelgroß|mittler|gestrichen|gehäuft|leicht|schwach|stark|voll|halb|dick|dünn|fingerdick|frisch)\\p{L}*\\.?|gestr\\.|geh\\.|gr\\.|kl\\.|mittel)';
const UNIT = new RegExp(`^((?:${ADJECTIVES}\\s+)*)(?:${Object.entries(UNITS).map(([name, words]) => `(?<${name.replace('ü', 'ue')}>${words})`).join('|')})(?!\\p{L})\\s*(?<rest>.*)$`, 'u');
const LEAD = new RegExp(`^((?:(?:ca\\.?|circa|etwa|ungefähr|rund|gut|knapp|mindestens|evtl\\.|je|jeweils)\\s+)*)(?:(\\d+)\\s*[x×]\\s*)?${SPAN}\\s*(.*)$`, 'iu');

export function amountOf(line) {
  const lead = line.match(LEAD);
  if (!lead) return { text: line };
  const [, about, times, from, to, rest] = lead;
  const factor = Number(times) || 1;
  const count = [from, to].filter(Boolean).map((part) => number(part) * factor);
  if (!count.every((value) => Number.isFinite(value) && value > 0) || (count.length === 2 && count[1] <= count[0])) count.length = Math.min(count.length, 1);
  if (!count.length || !Number.isFinite(count[0]) || count[0] <= 0) return { text: line };
  if (/^(?:%|°|cm\s*[x×]|[.)]|er\b)/.test(rest)) return { text: line };
  const found = rest.match(UNIT);
  const { rest: after, ...units } = found?.groups ?? { rest };
  const name = Object.keys(units).find((key) => units[key])?.replace('ue', 'ü') ?? null;
  const text = after.replace(/^(?:von|an|vom)\s+(?=\p{Lu})/u, '').trim();
  if (!text) return { text: line };
  return { count, unit: name, shown: found ? rest.slice(0, rest.length - after.length).trim() : '', about: /\S/.test(about), text };
}

function sections(text) {
  const parts = text.split(/^(={2,6})[ \t]*(.+?)[ \t]*=+[ \t]*$/m);
  const found = [{ level: 0, title: '', text: parts[0] }];
  for (let at = 1; at < parts.length; at += 3) found.push({ level: parts[at].length, title: plain(parts[at + 1]).replace(/:$/, ''), text: parts[at + 2] });
  return found;
}

function under(all, name) {
  const start = all.findIndex(({ level, title }) => level === 2 && name.test(title));
  if (start < 0) return [];
  const rest = all.slice(start + 1);
  const end = rest.findIndex(({ level }) => level <= 2);
  return [{ ...all[start], title: '' }, ...(end < 0 ? rest : rest.slice(0, end))];
}

const linksOf = (line) =>
  [...line.matchAll(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g)]
    .filter(([, target]) => !/^\s*:?\s*(?:Zubereitung|Datei|Bild|Kategorie)\s*:/i.test(target) || /abrieb|vanillemark|paniermehl/i.test(target) || /^\s*:\s*Kategorie/i.test(target))
    .map(([, target, shown]) => ({
      target: target.replace(/^\s*:?\s*(?:[^:\]]+:)*/, '').replace(/#.*$/, '').replace(/_/g, ' ').trim(),
      shown: plain(shown ?? '').trim(),
    }));

function ingredientGroups(all) {
  const groups = [];
  let title = '';
  for (const part of under(all, /^Zutaten/i)) {
    title = part.title;
    const items = [];
    for (const raw of part.text.split('\n')) {
      const heading = raw.match(/^;\s*(.+)|^'''(.+?)'''\s*:?\s*$/);
      if (heading) {
        if (items.length) groups.push({ title, items: items.splice(0) });
        title = plain(heading[1] ?? heading[2]).replace(/:$/, '');
        continue;
      }
      const line = raw.match(/^[*#]+:?\s*(.+)/)?.[1];
      if (!line) continue;
      const text = plain(line);
      if (text.length > 1 && text.length < 260) items.push({ ...amountOf(text), links: linksOf(line) });
    }
    if (items.length) groups.push({ title, items });
  }
  return groups;
}

function stepGroups(all) {
  const groups = [];
  const wanted = [...under(all, /^Vorbereitung/i), ...under(all, /^Zubereitung/i)];
  for (const part of wanted) {
    const steps = [];
    for (const raw of part.text.split('\n')) {
      if (/^\s*(?:\{\||\||(?:Datei|Bild|File|Image)\s*:)/i.test(raw)) continue;
      const nested = /^[*#:]{2,}/.test(raw);
      const text = plain(raw.replace(/^[*#:;]+\s*/, ''));
      if (text.length < 4) continue;
      if (nested && steps.length && steps.at(-1).length + text.length < 420) steps[steps.length - 1] += ` ${text}`;
      else steps.push(text);
    }
    if (steps.length) groups.push({ title: part.title, steps });
  }
  return groups;
}

export function minutesOf(text) {
  const parts = text
    .replace(/\(.*?\)/g, '')
    .split(/\s*(?:\+|;|,(?!\d))\s*/)
    .map((part) => part.split(/\boder\b/)[0]);
  let sum = 0;
  for (const part of parts) {
    if (/über Nacht/i.test(part)) sum += 480;
    const each = [...part.matchAll(new RegExp(`${SPAN}\\s*(Minuten|Minute|Min|Std|Stunden?|h\\b|Tagen?|Tag|Wochen?)`, 'gi'))];
    for (const [, from, to, unit] of each) {
      const value = number(to ?? from);
      sum += value * (/^m/i.test(unit) ? 1 : /^(?:s|h)/i.test(unit) ? 60 : /^t/i.test(unit) ? 1440 : 10080);
    }
  }
  return Math.round(sum) || null;
}

export function servingsOf(text) {
  const main = text.match(/Haupt(?:speise|gericht|gang)\D{0,12}(\d+)/i);
  if (main) return { count: Number(main[1]), kind: 'Portion' };
  const people = text.match(new RegExp(`${SPAN}\\s*(?:kleine |große )?(?:Personen|Person|Pers|Portionen|Portion)`, 'i'));
  const pieces = people ?? text.match(new RegExp(`${SPAN}\\s*(?:kleine |große |mittelgroße )?(?:Stücke?|Stk|Muffins|Brötchen|Plätzchen|Knödel|Waffeln|Pfannkuchen|Crêpes|Burger|Kekse|Frikadellen)`, 'i'));
  if (!pieces) return { count: null, kind: null };
  const from = number(pieces[1]);
  const to = pieces[2] ? number(pieces[2]) : from;
  const count = Math.max(1, Math.round((from + to) / 2));
  return { count, kind: people ? 'Portion' : 'Stück' };
}

const intro = (text) => {
  const lines = text
    .replace(/\{\{\s*Rezept[\s\S]*?\n\s*\|?\s*\}\}/i, '')
    .split('\n')
    .map(plain)
    .filter((line) => line.length > 30 && !/^[|{*#]/.test(line));
  const sentences = lines.join(' ').match(/.+?[.!?](?=\s+\p{Lu}|$)/gsu) ?? [];
  let result = '';
  for (const sentence of sentences) {
    if (result.length + sentence.length > 260) break;
    result += sentence;
  }
  return result.trim();
};

const sidesOf = (all) =>
  (under(all, /^Beilagen?$/i)[0]?.text.split('\n') ?? [])
    .filter((line) => /^\*/.test(line))
    .map((line) => plain(line.replace(/^\*+\s*/, '')).replace(/[.;]$/, ''))
    .filter((line) => line.length > 2 && line.length < 90)
    .slice(0, 5);

export function readPage({ id, title, revision, date, text }) {
  if (/^https?:/i.test(title) || !/\{\{\s*Rezept\s*[|\n]/i.test(text) || /\{\{\s*(?:Löschen|unvollständig)/i.test(text)) return null;
  const all = sections(text.replace(/<gallery[\s\S]*?<\/gallery>/gi, ''));
  const groups = ingredientGroups(all);
  const steps = stepGroups(all);
  if (groups.flatMap(({ items }) => items).length < 2 || !steps.length) return null;
  const portions = plain(field(text, 'Menge'));
  const time = plain(field(text, 'Zeit'));
  const picture = field(text, 'Bild').replace(/_/g, ' ').trim();
  return {
    id: `kw-${id}`,
    title: title.replace(/_/g, ' '),
    revision,
    date,
    intro: intro(all[0].text),
    portions,
    servings: servingsOf(portions),
    time,
    minutes: minutesOf(time),
    level: ['leicht', 'mittel', 'schwer'].find((level) => field(text, 'Schwierigkeit').toLowerCase().startsWith(level)) ?? null,
    alcohol: /^nein/i.test(field(text, 'Alkohol')) ? false : /^ja/i.test(field(text, 'Alkohol')) ? true : null,
    picture: /\.(?:jpe?g|png)$/i.test(picture) && !/^kein[ _]/i.test(picture) ? picture : null,
    praised: /\{\{\s*(?:Exzellent|Rezept des Monats)/i.test(text),
    categories: categories(text),
    groups,
    steps,
    sides: sidesOf(all),
  };
}

export function readOwn(text) {
  return text
    .split(/^# /m)
    .filter((part) => part.trim())
    .map((part) => {
      const [title, facts, ...lines] = part.trim().split('\n').map((line) => line.trim());
      const [count, time, level, courses, country, pictures] = facts.replace(/^für:\s*/, '').split('|').map((value) => value.trim());
      const list = (value) => value.split(',').map((entry) => entry.trim()).filter(Boolean);
      return {
        id: `eigen-${title.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
        title,
        intro: '',
        portions: `${count} ${count === '1' ? 'Person' : 'Personen'}`,
        servings: { count: Number(count), kind: 'Portion' },
        time,
        minutes: minutesOf(time),
        level,
        alcohol: false,
        picture: null,
        icons: list(pictures),
        courses: list(courses),
        country: country || null,
        categories: [],
        groups: [{ title: '', items: lines.filter((line) => line.startsWith('- ')).map((line) => ({ ...amountOf(line.slice(2)), links: [] })) }],
        steps: [{ title: '', steps: lines.filter((line) => line.startsWith('> ')).map((line) => line.slice(2)) }],
        sides: [],
      };
    });
}
