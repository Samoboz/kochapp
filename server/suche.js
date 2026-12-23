export const fold = (text) =>
  text
    .toLowerCase()
    .replace(/[äöü]/g, (letter) => ({ ä: 'ae', ö: 'oe', ü: 'ue' })[letter])
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const WHOLE = /^(?:butter|zucker|hummer|burger|pfeffer|braten|wiener|ingwer|schwein|leckerl)$/;
export const stem = (word) => (word.length > 5 && !WHOLE.test(word) ? word.replace(/(?:en|er|n|e|s)$/, '') : word);

const FILLER = new Set(['mit', 'und', 'oder', 'in', 'im', 'auf', 'aus', 'an', 'am', 'zu', 'zum', 'zur', 'vom', 'von', 'fuer', 'der', 'die', 'das', 'den', 'dem', 'ein', 'eine', 'einem', 'einer', 'nach', 'art', 'la', 'a', 'rezept', 'rezepte']);

const SAME = [
  'ei eier eigelb eiweiss eidotter eiklar',
  'kartoffelpuffer reibekuchen reiberdatschi',
  'moehre karotte mohrruebe',
  'lauch porree',
  'hackfleisch faschiert gehackt hack',
  'sahne rahm obers',
  'quark topfen',
  'pfannkuchen palatschinken eierkuchen',
  'broetchen semmel',
  'frikadelle bulette fleischpflanzerl fleischlaberl fleischkuechle',
  'kartoffel erdaepfel erdapfel',
  'tomate paradeiser',
  'aubergine melanzani',
  'blumenkohl karfiol',
  'huhn haehnchen huehner hendl poularde',
  'pilz champignon schwammerl',
  'aprikose marille',
  'pflaume zwetschge zwetschke',
  'rotkohl rotkraut blaukraut',
  'weisskohl weisskraut',
  'hefe germ',
  'knoedel kloss kloesse',
  'feldsalat vogerlsalat',
  'nudel pasta',
  'brokkoli broccoli',
  'garnele shrimp scampi',
  'truthahn pute',
  'schaschlik schaschlyk',
].map((line) => line.split(' '));
const OTHERS = new Map();
for (const words of SAME) for (const word of words) OTHERS.set(stem(word), words.map(stem));

const FALSE = {
  lauch: /(?:kn?ob|schnitt|baer)lauch/,
  wein: /schwein|wein(?:essig|stein|brand|beer|berg|traub|raut|blaet|baend)/,
  eis: /(?:^|[^e])reis$|(?:p|k)reis|weiss?e?$|speise|eisen$|paradeis|pasteis|^eis(?:berg|bein|en|wuerfel|wasser|zapf|kalt|wein|gekuehl)/,
  reis: /preis|kreis/,
  mais: /mais(?:keim|staerke|choll)/,
  mett: /limett/,
  ente: /[mlrn]ente$/,
  hase: /hasel|phase/,
  rind: /rinden?$|tamarind/,
  kirsch: /kirsch(?:tomat|paprika)/,
  butter: /butternu/,
  braten: /(?:an|aus|ge)braten/,
  rettich: /meerr?ettich/,
  nuss: /(?:muskat|kokos|kalbs|schweine|reh|butter)nuss/,
  apfel: /(?:granat|erd)apfel/,
  aepfel: /(?:granat|erd)aepfel/,
  beere: /(?:lor|pfeffer|wach?holder|kapern)beer/,
  beer: /(?:lor|pfeffer|wach?holder|kapern)beer/,
  bohne: /(?:kaffee|mokka)bohn|bohnenkraut/,
  bohn: /(?:kaffee|mokka)bohn|bohnenkraut/,
  linse: /plinse|schokol/,
  lins: /plinse|schokol/,
  zucker: /zucker(?:schot|erbs)/,
  kohl: /kohle|kohlens/,
  hack: /hackt|^hack(?!f|b|s|$)/,
  gehackt: /./,
  tee: /puree|gelee|satee|^teel/,
  rum: /garum|krume|^rum(?:p|aen)/,
};

const EXACT = 4;
const START = 3;
const END = 2;
const INSIDE = 1;
const ENDINGS = /^(?:e|n|en|er|s|es)?$/;

export function strength(word, token) {
  if (token === word) return EXACT;
  if (FALSE[word]?.test(token)) return 0;
  if (word.length < 3) return 0;
  if (token.startsWith(word)) return ENDINGS.test(token.slice(word.length)) ? EXACT : START;
  if (token.endsWith(word) || stem(token).endsWith(word)) return END;
  return word.length > 4 && token.includes(word) ? INSIDE : 0;
}

function distance(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before = [];
  let last = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > most) return most + 1;
    before = last;
    last = row;
  }
  return last[b.length];
}

export function openSearch(entries, names = []) {
  const tokens = new Map();
  const spelled = new Map();
  const place = (entry, field, text) => {
    for (const token of new Set(text.split(' ').filter(Boolean))) {
      if (!tokens.has(token)) tokens.set(token, { title: [], words: [] });
      tokens.get(token)[field].push(entry);
    }
  };
  const spell = (text) => {
    for (const word of text.match(/[\p{L}\p{M}]+/gu) ?? []) {
      const token = fold(word);
      if (token.length < 4) continue;
      const seen = spelled.get(token);
      if (seen) seen.count++;
      else spelled.set(token, { word, count: 1 });
    }
  };
  for (const entry of entries) {
    place(entry, 'title', entry.title);
    place(entry, 'words', entry.words);
    spell(entry.card.title);
  }
  names.forEach(spell);

  function hits(word) {
    const found = new Map();
    const wanted = OTHERS.get(word) ?? [word];
    const add = (entry, value) => value > (found.get(entry) ?? 0) && found.set(entry, value);
    for (const [token, { title, words }] of tokens) {
      const best = Math.max(...wanted.map((other) => strength(other, token) - (other === word ? 0 : 0.5)));
      if (best <= 0) continue;
      title.forEach((entry) => add(entry, 9 + best));
      words.forEach((entry) => add(entry, best));
    }
    if (!found.size && word.length < 3) for (const [token, { title, words }] of tokens) if (token.startsWith(word)) [title, words].forEach((list, index) => list.forEach((entry) => add(entry, index ? 1 : 10)));
    return found;
  }

  function nearest(word) {
    if (word.length < 4) return null;
    const most = word.length > 6 ? 2 : 1;
    let best = null;
    for (const [token, { word: shown, count }] of spelled) {
      const steps = distance(word, token, most);
      if (steps > most) continue;
      const value = steps + (token[0] === word[0] ? 0 : 0.8) - Math.min(count, 200) / 400;
      if (!best || value < best.value) best = { value, shown };
    }
    return best?.shown ?? null;
  }

  return function search(text) {
    const all = text.split(/\s+/).filter((word) => fold(word));
    const chosen = all.filter((word) => !FILLER.has(fold(word)));
    const asked = (chosen.length ? chosen : all).slice(0, 8);
    let corrected = false;
    const written = [...asked];
    const lists = asked.map((word, index) => {
      const parts = fold(word).split(' ').map(stem);
      const found = parts.map(hits);
      if (found.every(({ size }) => size) || parts.length > 1) return found;
      const near = nearest(fold(word));
      if (!near) return found;
      written[index] = near;
      corrected = true;
      return [hits(stem(fold(near)))];
    }).flat();
    if (!lists.length) return { found: null, instead: null };
    const phrase = ` ${fold(written.join(' '))}`;
    const [first, ...others] = [...lists].sort((a, b) => a.size - b.size);
    const ranked = [];
    for (const [entry, value] of first) {
      if (!others.every((list) => list.has(entry))) continue;
      ranked.push({ entry, rank: others.reduce((sum, list) => sum + list.get(entry), value) + (` ${entry.title}`.includes(phrase) ? 12 : 0) + entry.card.score / 2 });
    }
    ranked.sort((a, b) => b.rank - a.rank);
    return { found: ranked.map(({ entry }) => entry), instead: corrected && ranked.length ? written.join(' ') : null };
  };
}
