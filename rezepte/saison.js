const CALENDAR = `
Spargel | 4-6 | spargel
Rhabarber | 4-6 | rhabarber
Bärlauch | 3-5 | bärlauch
Erdbeere | 5-7 | erdbeer
Kirsche | 6-8 | kirsch(?!tomat|wasser)
Johannisbeere | 6-8 | johannisbeer
Himbeere | 6-8 | himbeer
Heidelbeere | 7-9 | heidelbeer|blaubeer
Brombeere | 7-9 | brombeer
Aprikose | 7-8 | aprikose|marille
Pfirsich | 7-9 | pfirsich|nektarine
Zucchini | 6-10 | zucchini
Tomate | 7-10 | tomate
Gurke | 6-9 | (?<!gewürz|essig|senf|salz)gurke
Aubergine | 7-10 | aubergine
Paprika | 7-10 | paprika(?!pulver|schote)
Grüne Bohnen | 6-10 | grüne bohnen|bohnensalat|stangenbohne
Mais | 8-10 | maiskolben|zuckermais
Melone | 7-9 | melone
Pflaume | 8-10 | pflaume|zwetschge
Pfifferling | 6-10 | pfifferling
Steinpilz | 8-10 | steinpilz
Kürbis | 9-12 | kürbis(?!kern)
Birne | 9-11 | birne
Apfel | 9-11 | (?<!gran|kart|erd)apfel(?!mus|saft|sine|essig)|äpfel
Weintraube | 9-10 | traube
Quitte | 10-11 | quitte
Marone | 10-12 | marone|kastanie
Wirsing | 10-2 | wirsing
Rotkohl | 10-2 | rotkohl|blaukraut
Rosenkohl | 11-2 | rosenkohl
Grünkohl | 11-2 | grünkohl
Steckrübe | 11-2 | steckrübe
Feldsalat | 11-2 | feldsalat
Chicorée | 11-2 | chicorée|chicoree
Schwarzwurzel | 11-2 | schwarzwurzel
Pastinake | 11-2 | pastinake
Sauerkraut | 11-2 | sauerkraut
Orange | 12-2 | orange
Mandarine | 12-2 | mandarine|clementine
Rote Bete | 10-2 | rote bete
Lauch | 10-2 | (?<!bär|schnitt|knob)lauch(?!zwiebel)
Weißkohl | 10-2 | weißkohl|kohlroulade
Bohnenkerne | 6-7 | dicke bohnen
Radieschen | 4-6 | radieschen
Spinat | 4-5 | spinat
Kohlrabi | 5-7 | kohlrabi
`;

const between = (text) => {
  const [from, to] = text.split('-').map(Number);
  const months = [];
  for (let month = from; ; month = (month % 12) + 1) {
    months.push(month);
    if (month === to) return months;
  }
};

const PRODUCE = CALENDAR.trim()
  .split('\n')
  .map((line) => line.split(' | '))
  .map(([name, months, ...pattern]) => ({ name, months: between(months), pattern: new RegExp(pattern.join('|'), 'i') }));

const SEASONS = { fruehling: [3, 4, 5], sommer: [6, 7, 8], herbst: [9, 10, 11], winter: [12, 1, 2] };

export function monthsOf({ title, categories }) {
  const found = PRODUCE.filter(({ pattern }) => pattern.test(title) || categories.some((category) => pattern.test(category) && category.length < 24));
  if (!found.length) return [];
  return found.map(({ months }) => months).reduce((a, b) => a.filter((month) => b.includes(month)));
}

export const seasonsOf = (months) => Object.keys(SEASONS).filter((name) => SEASONS[name].filter((month) => months.includes(month)).length >= Math.min(2, months.length || 13));
