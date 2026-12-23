const LIST = `
Obst 5: Äpfel 21, Birnen 7, Orangen 14, Mandarinen 10, Zitronen 21, Limetten 21, Grapefruit 14, Erdbeeren 2, Himbeeren 2, Brombeeren 2, Heidelbeeren 5, Kirschen 4, Kiwi 10, Granatapfel 14, Avocado 4, Rosinen -, Datteln 90, Beerenmischung -
Gemüse 7: Möhren 21, Kartoffeln 30, Süßkartoffeln 21, Zwiebeln 30, Knoblauch 45, Ingwer 21, Lauch 10, Brokkoli 5, Weißkohl 21, Rotkohl 21, Grünkohl 5, Kohlrabi 10, Wirsing 14, Chinakohl 10, Spinat 3, Salat 4, Champignons 4, Sellerie 14, Kürbis 45, Rote Bete 21, Fenchel 10, Spargel 3, Chili 14, Bohnen, grün 4, Erbsen -, Mais -, Gemüsemischung -
Kräuter 5: Rosmarin 10, Thymian 10
Milch und Eier 14: Milch 7, Hafermilch 60, Eier 21, Butter 30, Margarine 45, Sahne 10, Quark 10, Buttermilch 10, Kefir 10
Käse 21: Mozzarella 10, Hüttenkäse 10, Frischkäse 14, Reibekäse 14, Camembert 14, Parmesan 60, Halloumi 45, Schmelzkäse 60
Fleisch ?:
Fisch ?: Thunfisch -, Fischstäbchen -
Wurst 7: Salami 14, Speck 14, Frikadellen 4, Leberkäse 4
Fleischersatz 14: Tofu 21, Falafel 10, Hummus 10
Brot 2: Brot 5, Toast 8, Burgerbrötchen 8, Wraps 20, Knäckebrot -, Pizzateig 10
Vorrat -: Gefüllte Nudeln 14, Gnocchi 21, Knödel 14, Feinkostsalat 5
Süßes und Snacks -: Kuchen 3
Getränke -: Milchgetränk 14
`;

const ASK = '?';
const value = (text) => (text === ASK ? ASK : text === '-' ? null : Number(text));
const GROUPS = new Map();
const NAMES = new Map();
for (const line of LIST.trim().split('\n')) {
  const [, group, days, names] = line.match(/^(.+?) (\d+|-|\?):(.*)$/);
  GROUPS.set(group, value(days));
  for (const [, name, own] of names.matchAll(/(?:^|, | )([A-ZÄÖÜ].*?) (\d+|-)(?=,|$)/g)) NAMES.set(name, value(own));
}

const DAY = 86_400_000;
export const SOON = 3;
export const FORGET = 14;
const LONG_MILK = /(?<![a-zäöüß])h[- ]?(?:voll|fett)?[- ]?milch|haltb|(?<![a-zäöüß])uht(?![a-zäöüß])/i;
const RISKY = new Set(['Fleisch', 'Fisch']);

export const today = () => new Intl.DateTimeFormat('sv-SE').format(new Date());
export const addDays = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

const keeps = (name, group) => (NAMES.has(name) ? NAMES.get(name) : (GROUPS.get(group) ?? null));
export const mustAsk = ({ name, group }) => keeps(name, group) === ASK;
export const isRisky = ({ group }) => RISKY.has(group);

export const isTooOld = (until, now = today()) => daysBetween(until, now) > FORGET;

export function estimate(name, group, bought, label = '') {
  const days = name === 'Milch' && LONG_MILK.test(label) ? 60 : keeps(name, group);
  return typeof days === 'number' ? addDays(bought, days) : null;
}

export function stateOf(entry, now = today()) {
  if (entry.frozen) return 'frost';
  if (!entry.until) return mustAsk(entry) ? 'offen' : 'lang';
  const left = daysBetween(now, entry.until);
  return left < 0 ? 'vorbei' : left <= SOON ? 'bald' : 'spaeter';
}

export function isUsable(entry, now = today()) {
  const state = stateOf(entry, now);
  if (state === 'offen') return daysBetween(entry.bought, now) <= 1;
  return state !== 'vorbei' || (!isRisky(entry) && !entry.sure);
}

export function isForgotten(entry, now = today()) {
  if (entry.frozen) return false;
  if (entry.until) return isTooOld(entry.until, now);
  return daysBetween(entry.bought, now) > (mustAsk(entry) ? FORGET : 365);
}

export function isReplaced(old, fresh, now = today()) {
  if (old.name !== fresh.name || old.frozen || old.bought > fresh.bought) return false;
  const state = stateOf(old, now);
  return state === 'lang' || (state === 'vorbei' && !old.sure) || (!old.purchase && !old.sure && daysBetween(old.bought, fresh.bought) <= 1);
}

export const spanText = (days) => (days >= 14 ? `${Math.round(days / 7)} Wochen` : `${days} Tage`);

export function leftText(until, now = today()) {
  const left = daysBetween(now, until);
  if (left === 0) return 'heute';
  if (left === 1) return 'morgen';
  if (left === -1) return 'seit gestern';
  if (left < 0) return `seit ${-left} Tagen`;
  return `noch ${spanText(left)}`;
}
