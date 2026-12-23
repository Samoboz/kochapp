const LIST = `
apfel: Äpfel
birne: Birnen
banane: Bananen
orange: Orangen, Mandarinen, Grapefruit
zitrone: Zitronen, Zitronensaft
limette: Limetten
trauben: Trauben, Rosinen
erdbeere: Erdbeeren
himbeere: Himbeeren
beeren: Heidelbeeren, Beerenmischung
brombeere: Brombeeren
kirsche: Kirschen, Johannisbeeren
pfirsich: Pfirsiche, Aprikosen
pflaume: Pflaumen
melone: Melone
ananas: Ananas
mango: Mango, Papaya
kiwi: Kiwi
avocado: Avocado
tomate: Tomaten, Getrocknete Tomaten
gurke: Gurke, Zucchini, Gewürzgurken
paprika: Paprika
moehre: Möhren
kartoffel: Kartoffeln, Knödel, Kartoffelpüree
suesskartoffel: Süßkartoffeln
zwiebel: Zwiebeln
knoblauch: Knoblauch
ingwer: Ingwer
salatblatt: Frühlingszwiebeln, Lauch, Grünkohl, Kohlrabi, Wirsing, Spinat, Salat, Sellerie, Fenchel, Spargel
weisskohl: Weißkohl, Rosenkohl, Chinakohl, Sauerkraut
rotkohl: Rotkohl
aubergine: Aubergine
brokkoli: Brokkoli
blumenkohl: Blumenkohl
champignon: Champignons
kuerbis: Kürbis
radieschen: Radieschen
rotebete: Rote Bete
chili: Chili
erbsen: Bohnen, grün, Erbsen
mais: Mais
kraeuter: Petersilie, Schnittlauch, Basilikum, Dill, Minze, Koriander, Rosmarin, Thymian, Kräuter
milch: Milch, Buttermilch, Kefir, Sahne, Milchgetränk
hafermilch: Hafermilch
ei: Eier
butter: Butter, Margarine
joghurt: Schmand, Saure Sahne, Crème fraîche, Joghurt, Skyr, Quark, Fruchtquark, Frischkäse, Hüttenkäse
pudding: Pudding
kaese: Käse, Gouda, Edamer, Emmentaler, Butterkäse, Maasdamer, Cheddar, Tilsiter, Parmesan, Reibekäse, Harzer Käse, Schmelzkäse
weisskaese: Mozzarella, Feta, Camembert, Blauschimmelkäse, Halloumi, Ziegenkäse
haehnchen: Hähnchenbrust, Hähnchen, Putenfleisch, Ente
fleisch: Hackfleisch, Rindfleisch, Schweinefleisch, Gulasch, Schnitzel, Leberkäse, Frikadellen
haxe: Lammfleisch
wurst: Bratwurst, Würstchen, Fleischwurst, Leberwurst
speck: Schinken, Speck, Salami, Aufschnitt
lachs: Lachs
fisch: Thunfisch, Fischfilet, Hering
fischstaebchen: Fischstäbchen
garnele: Garnelen
tofu: Tofu
keimling: Vegane Alternative
falafel: Falafel, Hummus
brot: Brot, Toast, Knäckebrot, Paniermehl
baguette: Brötchen, Baguette
burger: Burgerbrötchen
wrap: Wraps
brezel: Laugengebäck
croissant: Croissants
fladen: Pizzateig
nudeln: Nudeln, Gnocchi
teigtasche: Gefüllte Nudeln
asianudeln: Asianudeln, Instantnudeln
reis: Reis, Couscous
bohnen: Linsen, Kichererbsen, Kidneybohnen
getreide: Mehl
zucker: Zucker
pulver: Speisestärke, Hefe, Backpulver
schale: Haferflocken, Müsli
dose: Passierte Tomaten, Gehackte Tomaten, Tomatenmark, Tomatensoße
pesto: Pesto
olive: Kapern, Oliven, Olivenöl
kokos: Kokosmilch, Kokosflocken
nuesse: Nüsse, Erdnussbutter
marone: Kerne und Samen
marmelade: Marmelade
honig: Honig
schokocreme: Schokocreme
muffin: Backzutaten
topf: Brühe, Suppe, Soße
pizza: Fertiggericht
pommes: Pommes
salat: Feinkostsalat, Gemüsemischung
sonnenblume: Öl
essig: Essig
salz: Salz, Pfeffer
gewuerz: Gewürze
senf: Senf
ketchup: Ketchup
mayo: Mayonnaise
sojasosse: Sojasoße
schokolade: Schokolade, Riegel
bonbon: Süßigkeiten
keks: Kekse
popcorn: Chips
kuchen: Kuchen
eis: Eis
wasser: Wasser
saft: Saft
becher: Limonade, Energydrink, Proteindrink
bier: Bier
wein: Wein
schnaps: Spirituosen
kaffee: Kaffee
tee: Tee
haushalt: Haushalt
drogerie: Drogerie
pfote: Tierfutter
`;

const PICTURES = new Map(
  LIST.trim()
    .split('\n')
    .flatMap((line) => {
      const [file, names] = line.split(': ');
      return names.split(/, (?=[A-ZÄÖÜ])/).map((name) => [name, file]);
    }),
);

export const pictureFile = (name, group) => PICTURES.get(name) ?? (group === 'Kein Lebensmittel' ? 'wagen' : 'korb');

const TINTS = {
  Obst: 'rose',
  Gemüse: 'leaf',
  Kräuter: 'leaf',
  'Milch und Eier': 'sky',
  Käse: 'corn',
  Fleisch: 'rose',
  Wurst: 'rose',
  Fisch: 'sky',
  Fleischersatz: 'leaf',
  Brot: 'corn',
  Vorrat: 'corn',
  'Gewürze und Öle': 'clay',
  'Süßes und Snacks': 'lilac',
  Getränke: 'sky',
};
const PALE = new Set(['weisskaese', 'zucker', 'tofu', 'pulver', 'mayo', 'hafermilch', 'salz']);
export const tintOf = (name, group) => (PALE.has(PICTURES.get(name)) ? 'sky' : (TINTS[group] ?? 'plain'));
