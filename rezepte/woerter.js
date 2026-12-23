const HARMLESS = {
  gluten: /mais(?:mehl|grieß|stärke)|reis(?:mehl|nudel\w*|papier)|kartoffel(?:mehl|stärke)|speisestärke|mandelmehl|buchweizen\w*|kichererbsenmehl|johannisbrotkernmehl|glasnudel\w*|mehlig\w*|pfeilwurz\w*|teigschaber|teelöffel/g,
  laktose: /kokos(?:nuss)?milch|mandelmilch|sojamilch|hafermilch|reismilch|erdnussbutter|kakaobutter|butternut\w*|käsereibe|milchreis\w*|butterbrotpapier/g,
  nuesse: /muskatn[uü]ss?e?|kokosn[uü]ss?\w*|butternuss\w*|nussschinken|walnussgro\w*|haselnussgro\w*|nussgro\w*/g,
  fleisch: /fleischtomate\w*|fruchtfleisch\w*|tomatenfleisch\w*|kürbisfleisch\w*|paprikafleisch\w*|avocadofleisch|fleischwolf|fleischklopfer|fleischmesser|gurkenfleisch|wurstig|fleischersatz|butterschmalz|kokosfleisch|zitronenfleisch|melonenfleisch|auberginenfleisch|vegetarische\w* \w+|vegane\w* \w+/g,
};
const WORDS = {
  gluten: /mehl|weizen|dinkel|roggen|gerste|grieß|nudel|spaghetti|pasta\b|brot(?!aufstrich)|brötchen|semmel|brösel|toast|baguette|keks|biskuit|teig|waffel|croûton|crouton|malz|bier\b|couscous|bulgur|zwieback|haferflocken/,
  laktose: /butter|milch|sahne|käse|joghurt|rahm|quark|schmand|crème|mascarpone|mozzarella|parmesan|molke|topfen|obers|weiße\w* (?:schokolade|kuvertüre)/,
  nuesse: /nuss|nüsse|mandel|marzipan|nougat|pistazie|cashew|krokant|pinienkern|makrone|amaretti/,
  fleisch: /fleisch|speck|schinken|wurst|würst|salami|huhn\b|hühner|hähnchen|geflügel|\bpute|putenb|\bente\b|\bgans\b|lamm|kalb|\brind|schwein|schmalz|gelatine|bacon|hackepeter|mett\b/,
  fisch: /fisch|lachs|garnele|muschel|krabbe|sardelle|anchovis|thunfisch|hering|forelle|kabeljau|shrimp|scampi|hummer/,
  schwein: /schwein|speck|schinken|salami|bacon|gelatine|kasseler|wurst|würst|(?<!butter)schmalz|pancetta|chorizo|mett\b|spanferkel|hackfleisch/,
  ei: /\bei\b|\beier|\beigelb|\beiweiß|\beischnee|mayonnaise|omelett/,
  honig: /honig/,
  alkohol: /\bwein\b|weißwein|rotwein|\bbier\b|\brum\b|cognac|likör|sherry|portwein|\bsekt\b|schnaps|wodka|weinbrand|kirschwasser|marsala|calvados|whisky|champagner/,
};

export function textHints(text) {
  const low = text.toLowerCase();
  return Object.fromEntries(Object.entries(WORDS).map(([name, words]) => [name, words.test(HARMLESS[name] ? low.replace(HARMLESS[name], ' ') : low)]));
}
