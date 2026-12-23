const mix = (id) => [...id].reduce((sum, letter) => Math.imul(sum ^ letter.codePointAt(0), 16777619), 2166136261) >>> 0;

export function bestOf(recipes, count, share = 40) {
  const sorted = [...recipes].sort((a, b) => b.own - a.own || b.score - a.score || mix(a.id) - mix(b.id));
  const lists = new Map();
  for (const recipe of sorted) {
    const course = recipe.courses[0];
    if (course) lists.set(course, [...(lists.get(course) ?? []), recipe]);
  }
  const chosen = new Set(sorted.filter(({ own }) => own));
  for (let place = 0; place < share; place++) for (const list of lists.values()) if (list[place]) chosen.add(list[place]);
  for (const recipe of sorted) if (recipe.courses.length) chosen.add(recipe);
  return [...chosen].slice(0, count);
}
