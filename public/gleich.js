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
export const family = (name) => FAMILY.get(name) ?? name;

const LOOSE = new Set(['Gewürze', 'Kräuter', 'Backzutaten', 'Soße', 'Spirituosen', 'Wein', 'Nüsse', 'Gemüsemischung', 'Marmelade', 'Saft']);
export const isLoose = (name) => LOOSE.has(name);

const WATER = /^(?:(?:etwas|reichlich|viel|wenig|kalt|warm|lauwarm|heiß|kochend|eiskalt|gesalzen|klar|frisch)\p{Ll}*\s+)*(?!kirsch|rosen|orangen|mineral|soda)\p{L}*(?:wasser|eiswürfel)(?!\p{L})/iu;
export const boughtIn = (groups) => {
  const titles = groups.map(({ title }) => title.toLowerCase()).join('|');
  return groups.flatMap(({ items }) => items).filter(({ text, name, count }) => name || !(WATER.test(text) || (!count && titles.includes(text.toLowerCase()))));
};
