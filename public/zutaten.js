const LIST = `
Obst
Äpfel: apfel, aepfel, boskoop, elstar, braeburn, pink lady, gala apfel, jonagold, red chief, granny smith
Birnen: birne, birnen
Bananen: banane, bananen, chiquita
Orangen: orange, orangen, apfelsine
Mandarinen: mandarine, mandarinen, clementine, clementinen, satsuma
Zitronen: zitrone, zitronen
Limetten: limette, limetten
Grapefruit: grapefruit, pampelmuse
Trauben: traube, trauben, weintrauben
Erdbeeren: erdbeere, erdbeeren
Himbeeren: himbeere, himbeeren
Heidelbeeren: heidelbeere, heidelbeeren, blaubeeren, kulturheidelbeeren
Brombeeren: brombeere, brombeeren
Johannisbeeren: johannisbeeren
Kirschen: kirsche, kirschen
Pfirsiche: pfirsich, pfirsiche, nektarine, nektarinen
Aprikosen: aprikose, aprikosen
Pflaumen: pflaume, pflaumen, zwetschge, zwetschgen
Melone: melone, wassermelone, honigmelone, galiamelone
Ananas: ananas
Mango: mango, mangos
Kiwi: kiwi, kiwis
Granatapfel: granatapfel, granataepfel, granatapfelkerne
Avocado: avocado, avocados
Papaya: papaya
Feigen: feige, feigen
Datteln: dattel, datteln
Rosinen: rosinen, sultaninen, cranberries
Beerenmischung: beerenmischung, beerenmix, tk beeren

Gemüse
Tomaten: tomate, tomaten, rispentomate, rispentomaten, cherrytomaten, cherryromatomate, datteltomaten, strauchtomaten, romatomaten, cocktailtomaten, flaschentomaten
Gurke: gurke, gurken, salatgurke, minigurken
Paprika: paprika, spitzpaprika, paprika mix
Möhren: moehre, moehren, karotte, karotten, bundmoehren
Kartoffeln: kartoffel, kartoffeln, speisekartoffeln, kart festk, kart vf, drillinge, speisefruehkartoffeln
Süßkartoffeln: suesskartoffel, suesskartoffeln
Zwiebeln: zwiebel, zwiebeln, speisezwiebeln, schalotte, schalotten, gemuesezwiebel
Frühlingszwiebeln: fruehlingszwiebeln, zwiebellauch, zwieb lauch, lauchzwiebeln, lauchzwiebel
Knoblauch: knoblauch
Ingwer: ingwer
Lauch: lauch, porree
Zucchini: zucchini
Aubergine: aubergine, auberginen
Brokkoli: brokkoli, broccoli, brokoli
Blumenkohl: blumenkohl
Weißkohl: weisskohl, weisskraut, spitzkohl
Rotkohl: rotkohl, apfelrotkohl, blaukraut
Rosenkohl: rosenkohl
Grünkohl: gruenkohl
Kohlrabi: kohlrabi
Wirsing: wirsing
Chinakohl: chinakohl, pak choi
Spinat: spinat, blattspinat, rahmspinat, babyspinat
Salat: salat, eisbergsalat, kopfsalat, feldsalat, rucola, romanasalat, salatherzen, eisberg, salatmix, wildkraeutersalat, lollo, rauke, endivie, eichblatt, batavia
Champignons: champignon, champignons, pilze, austernpilze, kraeuterseitlinge, shiitake, shii take, pfifferlinge, kraeuterseitl
Sellerie: sellerie, knollensellerie, staudensellerie, stangensellerie
Kürbis: kuerbis, hokkaido, butternut
Radieschen: radieschen, rettich
Rote Bete: rote bete, rote beete
Fenchel: fenchel
Spargel: spargel
Chili: chili, chilis, chilli, peperoni, jalapenos
Bohnen, grün: gruene bohnen, buschbohnen, prinzessbohnen, brechbohnen, edamame
Erbsen: erbse, erbsen, zuckerschoten
Mais: mais, zuckermais, gemuesemais, maiskolben
Gemüsemischung: kaisergemuese, gemuesepfanne, buttergemuese, suppengemuese, suppengruen, asiagemuese, gemuesemischung, wokgemuese, pfannengemuese

Kräuter
Petersilie: petersilie
Schnittlauch: schnittlauch
Basilikum: basilikum
Dill: dill
Minze: minze
Koriander: koriander
Rosmarin: rosmarin
Thymian: thymian
Kräuter: kraeuter, 8 kraeuter, ital kraeuter

Milch und Eier
Milch: milch, vollmilch, h milch, frischmilch, alpenmilch, weidemilch, bergbauernmilch, bergb milch, landmilch
Hafermilch: haferdrink, hafermilch, hafer drink, oatly, hafer dr, sojadrink, sojamilch, mandeldrink, alpro drink
Eier: =ei, =eier, wachteleier, freilandeier, bodenhaltung, eier freiland
Butter: butter, markenbutter, suessrahmbutter, weidebutter, kerrygold, fassbutter, meggle
Margarine: margarine, rama, lätta, laetta
Sahne: sahne, schlagsahne, kochsahne, kochcreme, cremefine, schlagrahm
Schmand: schmand
Saure Sahne: saure sahne, sauerrahm
Crème fraîche: creme fraiche, cremefraiche, cr fraiche
Joghurt: joghurt, jogh, jogurt, naturjoghurt, rahmjoghurt, sojagurt
Skyr: skyr
Quark: quark, magerquark, speisequark, sahnequark, quarkz mager
Buttermilch: buttermilch
Kefir: kefir, ayran
Pudding: pudding, pudd, milchreis, griessbrei, mousse, paula, grand dessert
Fruchtquark: fruchtquark, fruchtzwerge, quarkspeise, fruchtjoghurt

Käse
Käse: kaese, kaesespez, schnittkaese, hartkaese, bergkaese, raclette, gratinkaese, kaeseaufschnitt, kaeseaufschn, old amsterdam, leerdammer, almzeit
Gouda: gouda
Edamer: edamer
Emmentaler: emmentaler, emment
Butterkäse: butterkaese, bonbel
Maasdamer: maasdamer
Cheddar: cheddar
Tilsiter: tilsiter, havarti
Mozzarella: mozzarella, burrata
Feta: feta, hirtenkaese, schafskaese, balkankaese, salakis
Parmesan: parmesan, parmigiano, grana padano, pecorino, ital hartkaese
Reibekäse: reibekaese, pizzakaese, streukaese, ger kaese, gouda ger
Frischkäse: frischkaese, philadelphia, almette, buko, exquisa, frischk, bresso, mascarpone, ricotta
Hüttenkäse: huettenkaese, koerniger frischkaese, koern frischk, koerniger fk, cottage cheese, gervais huettenk
Camembert: camembert, brie, weichkaese, ziegenweichkaese, rotkaeppchen, limburger
Blauschimmelkäse: gorgonzola, blauschimmelkaese, roquefort, gorgonz
Halloumi: halloumi, grillkaese
Ziegenkäse: ziegenkaese
Harzer Käse: harzer, harzer roller
Schmelzkäse: schmelzkaese, toastkaese, schmelzscheiben

Fleisch
Hähnchenbrust: haehnchenbrust, haehnchenbrustfilet, haehn brustfilet, haehn brust, hae brustfilet, haehnchenbrustfil, haehnchenfilet, haehn innenfilet, haehnchen brust, hahn brustfilet
Hähnchen: haehnchen, haehn, hahn, haehnchenschenkel, chicken, broiler, poulet, haehnchenschnitte, huhn, suppenhuhn, gefluegel
Putenfleisch: pute, puten, putenbrust, putenschnitzel, putenbrustfilet
Hackfleisch: hackfleisch, hack, gehacktes, rinderhack, rinderhackfleisch, schweinehack, mett, tatar, thueringer mett
Rindfleisch: rindfleisch, rindergulasch, rindersteak, rumpsteak, roulade, rouladen, beinscheibe, rinder, entrecote, rinderbraten
Schweinefleisch: schweinefleisch, schweineschnitzel, schweinefilet, schweinelachs, kotelett, schweinegulasch, schweinebraten, schweine, nackensteak, kassler, kasseler
Gulasch: gulasch
Schnitzel: schnitzel, minutenschnitzel
Bratwurst: bratwurst, rostbratwurst, grillwurst, nuernberger, bratwuerste
Lammfleisch: lamm, lammfilet, lammkeule
Ente: ente, entenbrust, gans

Wurst
Schinken: schinken, kochschinken, kochhinterschinken, hinterschink, rohschinken, serrano, prosciutto, lachsschinken, kochhinterschink, schwarzwaelder
Speck: speck, bacon, fruehstuecksspeck, schinkenwuerfel, speckwuerfel, katenschinken
Salami: salami, chorizo, cabanossi, mini salami, pfefferbeisser
Würstchen: gefluegel wiener, wiener, wuerstchen, bockwurst, frankfurter, wuerstch, knacker, gefl wiener
Fleischwurst: fleischwurst, lyoner, mortadella, fleischw
Leberwurst: leberwurst, landleberwurst, teewurst, mettwurst, streichwurst, streichmettwurst
Aufschnitt: aufschnitt, putenbrustaufschnitt, bierschinken, jagdwurst, truthahn, haehnchenbrust aufschnitt, wurst, kaesewurst
Leberkäse: leberkaese, fleischkaese
Frikadellen: frikadelle, frikadellen, bulette, cevapcici

Fisch
Lachs: lachs, lachsfilet, wildlachs, raeucherlachs, lachsfil, stremellachs
Thunfisch: thunfisch, thunfischfilet, thunfi
Fischstäbchen: fischstaebchen, schlemmerfilet, backfisch, fischstaeb
Fischfilet: fischfilet, seelachs, kabeljau, forelle, forellenfilet, forellenfilets, forellenfi, pangasius, rotbarsch, scholle, dorade, zander
Garnelen: garnele, garnelen, shrimps, krabben, scampi, meeresfruechte
Hering: hering, heringsfilet, heringsfil, matjes, matjesfilets, rollmops, makrele, sardinen, bismarckhering

Fleischersatz
Tofu: tofu, tempeh, seitan
Vegane Alternative: vegan, veganes, vegane, vegetarisch, rueg muehle, ruegenw muehle, fleischfrei, sojahack, vega
Falafel: falafel
Hummus: hummus

Brot
Brot: brot, vollkornbrot, mischbrot, bauernbrot, eiweissbrot, pumpernickel, koernerbrot, schwarzbrot, dinkelbrot, roggenbrot, sonnenblumenbrot, vitalbrot, mehrkornschnitte, dinkelschnitte, krustenbrot, volles korn
Toast: toast, toastbrot, weizentoastbrot, buttertoast, sandwichtoast, vollkorntoast, sandwich
Brötchen: broetchen, sonntagsbroetchen, aufbackbroetchen, weizenbroetchen, laugenbroetchen, broetch, semmel, rusti, kaiserbroetchen
Baguette: baguette, ciabatta, fladenbrot, focaccia, baguettes
Burgerbrötchen: burger buns, hamburger broetchen, brioche buns, burgerbroetchen, hot dog broetchen
Wraps: wrap, wraps, tortilla, tortillas, piadina
Knäckebrot: knaeckebrot, knaecke, zwieback, reiswaffeln, maiswaffeln, grissini, finn crisp
Laugengebäck: laugenbrezel, laugenbrezeln, brezel, laugenstange, laugeneck, laugengebaeck
Croissants: croissant, croissants
Pizzateig: pizzateig, blaetterteig, flammkuchenteig, filoteig, hefeteig, muerbeteig, frischteig

Vorrat
Nudeln: nudeln, spaghetti, penne, fusilli, farfalle, tagliatelle, pasta, rigatoni, makkaroni, lasagneplatten, linguine, suppennudeln, spirelli, faden nester, bandnudeln, conchiglie, maccheroni, spagh
Gefüllte Nudeln: tortelloni, tortellini, ravioli, maultaschen
Gnocchi: gnocchi, spaetzle, schupfnudeln, spaetz
Asianudeln: mie nudeln, reisnudeln, ramen, udon, glasnudeln
Instantnudeln: magic asia, gebr ndl, yum yum, bowlasia
Reis: =reis, basmati, basmatireis, jasminreis, risotto, risottoreis, langkornreis, express reis, naturreis, wildreis, parboiled, milchreis roh, sushireis
Couscous: couscous, bulgur, quinoa, hirse, polenta
Linsen: linsen, berglinse, berglinsen, tellerlinsen, rote linsen, belugalinsen, huelsenfruechte
Kichererbsen: kichererbse, kichererbsen, ki erbsen
Kidneybohnen: kidneybohnen, kidney, kidneyb, weisse bohnen, schwarze bohnen, baked beans, riesenbohnen, bohnen
Mehl: mehl, weizenmehl, dinkelmehl, vollkornmehl, roggenmehl
Zucker: zucker, rohrzucker, puderzucker, vanillezucker, vanillinzucker, gelierzucker, feiner zucker
Speisestärke: speisestaerke, staerke, mondamin
Hefe: hefe, trockenhefe, hefewuerfel, backhefe
Backpulver: backpulver, natron
Paniermehl: paniermehl, semmelbroesel
Haferflocken: haferflocken, flocken, hafer flocken
Müsli: muesli, cornflakes, cerealien, muesl, granola, knusperflocken, crunchy, porridge, koernerharmonie
Passierte Tomaten: passierte tomaten, tomaten passiert, pass tomat, passata, tomaten pass, pass tomaten
Gehackte Tomaten: gehackte tomaten, tomaten geh, tomaten gehackt, tomatenstuecke, tomaten stueckig, tomaten gesch, geschaelte tomaten, pizzatomaten, dosentomaten
Tomatenmark: tomatenmark
Tomatensoße: tomatensauce, tomatensosse, arrabbiata, basilico, bolognese, nudelsauce, pastasauce, napoletana, bertolli
Pesto: pesto
Kapern: kapern, kapernaepfel
Oliven: olive, oliven, kalamata
Gewürzgurken: gewuerzgurken, cornichons, essiggurken, gurken glas, gurkentopf
Sauerkraut: sauerkraut
Getrocknete Tomaten: getrocknete tomaten, tomaten getro, tomaten getr
Kokosmilch: kokosmilch, kokosnussmilch
Kokosflocken: kokosraspel, kokosflocken
Nüsse: nuss, nuesse, nussmix, nussmischung, stud futter, nusskern, nusskerne, nusskernmischung, haselnuss, haselnuesse, haselnusskerne, haselnusskern, haseln gemahl, walnuss, walnuesse, walnusskerne, cashew, cashews, cashewkerne, mandel, mandeln, pistazien, erdnuss, erdnuesse, erdnusskerne, paranusskerne, pinienkerne, studentenfutter, erdnues
Kerne und Samen: sonnenblumenkerne, kuerbiskerne, chiasamen, leinsamen, sesam, hanfsamen, flohsamen, flohsamenschalen
Marmelade: marmelade, konfituere, fruchtaufstrich, orangenmarm, gelee, pflaumenmus, konf, preiselbeeren
Honig: honig, bluetenhonig, waldhonig, agavendicksaft, ahornsirup
Schokocreme: nutella, nusscreme, nussnougatcreme, schokocreme
Erdnussbutter: erdnussbutter, erdnussmus, peanut butter, mandelmus
Backzutaten: kuvertuere, backschokolade, marzipan, kakao, backkakao, vanilleschote, backmischung, nougat
Brühe: bruehe, gemuesebruehe, huehnerbruehe, rinderbruehe, bruehwuerfel, fond, bouillon
Suppe: suppe, eintopf, linsensuppe, tomatensuppe, huehnersuppe, erbseneintopf, backerbsen
Fertiggericht: fertiggericht, tk pizza, pizza, steinofenpizza, ristorante, flammkuchen, lasagne, lahmacun, nuggets, chicken chunks, fruehlingsrollen, burrito, nom nom, boerek, boerekstick, boerekstange, bistro, frikassee, huehnerfrikassee, frosta, iglo
Pommes: pommes, frites, pommes frites, kroketten, wedges, kartoffelpuffer, reibekuchen, roesti, kartoffeltaschen, reibek
Feinkostsalat: farmersalat, waldorfsalat, krautsalat, weisskrautsalat, fleischsalat, eiersalat, nudelsalat, kartoffelsalat, bulgursalat, krabbensalat, thunfischsalat, gefluegelsalat, heringssalat, eifreisalat, thunfi salat
Knödel: knoedel, kloesse, semmelknoedel, kloss, kloessteig, kloesst
Kartoffelpüree: kartoffelpueree, kartoffelbrei, pueree

Gewürze und Öle
Olivenöl: olivenoel, oliven oel, nat olivenoel
Öl: oel, sonnenblumenoel, rapsoel, sonnenbl, kuerbiskernoel, sesamoel, bratoel, speiseoel, pflanzenoel, kokosoel, leinoel
Essig: essig, balsamico, weinessig, branntweinessig, apfelessig, tafelessig, essigessenz
Salz: salz, speisesalz, meersalz, jodsalz, alpensalz, tafelsalz
Pfeffer: pfeffer
Gewürze: gewuerz, gewuerze, paprika edels, paprikapulver, kurkuma, kreuzkuemmel, curry, currypulver, zimt, muskat, oregano, gewuerzm, ostmann, fuchs, lorbeer, kuemmel, paprika adels
Senf: senf
Ketchup: ketchup, tomatenketchup
Mayonnaise: mayonnaise, mayo, miracel whip, remoulade, salatcreme, aioli
Sojasoße: sojasauce, sojasosse, teriyaki, kikkoman, austernsauce, fischsauce
Soße: sauce, sosse, sossen, bratensauce, dip, tzatziki, hollandaise, sriracha, currypaste, dressing, salatdressing, grillsauce, sambal, tabasco, zwiebelcre
Zitronensaft: zitronensaft, limettensaft, zitronens

Süßes und Snacks
Schokolade: schokolade, schoko, milka, ritter sport, rittersp, lindt, moser roth, schok, kitkat, kinder riegel, snickers, twix, mars, duplo, kinder schoko, kinder bueno, kinder country, choco, hanuta, toffifee, merci, ferrero, edelbitter, reese, peanut butt cup, vollmilch 100g, oreo, dubai
Süßigkeiten: haribo, gummi, fruchtgummi, katjes, lakritz, bonbon, goldbaeren, nimm2, kaugummi, marshmallow, schokokuesse, trolli, weingummi, mentos, kaubonbon, wrigley, hustenbonbon, riesen, daim, glueckswuermchen, mamba
Kekse: keks, kekse, cookie, cookies, waffeln, waffelschnitten, gebaeck, lebkuchen, oblatenlebkuchen, spekulatius, butterkeks, leibniz, stollen, prinzenrolle, dominosteine, printen, lebk, oblaten, manner
Chips: chips, chipsfrisch, erdnussflips, flips, linsenchips, cracker, salzstangen, tuc, popcorn, pringles, lays, funny frisch, tortillachips, nachos, maiskracher, tortilla chips, snack, doritos
Kuchen: kuchen, muffin, muffins, donut, berliner, baumkuchen, tarte, torte, brownie, quarkbaellchen, plunder, donut vollmilch, franzbroetchen, rosinenschnecke, puddingschnecke, zimtschnecke, donuts
Eis: =eis, eiscreme, speiseeis, stieleis, magnum, langnese, ben jerry, haselnusseis, vanilleeis, eis vanille
Riegel: riegel, muesliriegel, proteinriegel, corny, proteinr, seitenb riegel

Getränke
Wasser: mineralwasser, wasser, mineralw, gerolsteiner, volvic, vittel, rosbacher, sprudel, naturelle, still 1, tafelwasser, adelholzener
Saft: saft, apfelsaft, orangensaft, direktsaft, multivitaminsaft, traubensaft, muttersaft, hohes, nektar, schorle, apfelschorle, smoothie, granini, valensina, multivitamin
Limonade: cola, coca cola, pepsi, fanta, sprite, limo, limonade, mezzo mix, eistee, ice tea, spezi, mio mio, club mate, fritz, bionade, sirup, lemonade, vitamalz, malzbier, schweppes, 7up, lipton, lemonsoda, zero, durstl
Energydrink: energy, red bull, monster, rockstar, booster, energy drink, effect, energydrink, isosport, iso drink, sports nutrition
Bier: bier, pils, pilsener, weizenbier, radler, krombacher, becks, veltins, warsteiner, bitburger, koelsch, export, weissbier, krostitzer, helles, hefeweizen, koenig pil, astra, augustiner, paulaner
Wein: wein, rotwein, weisswein, riesling, merlot, chardonnay, burgunder, sekt, prosecco, grauburgunder, grauburg, dornfelder, rose, primitivo, gluehwein, sauv bl, spaetburgunder, chardonn, sangria, aperol, weissburgunder, veltliner
Spirituosen: wodka, vodka, whisky, whiskey, rum, gin, likoer, korn 32, jaegermeister, baileys, ouzo, raki, vermouth
Kaffee: kaffee, kaffeebohnen, espresso, caffe, crema, cappuccino, dallmayr, jacobs, cafe, tassimo, senseo, eduscho, tchibo, kaffeepads, kaffeekapseln, lavazza, melitta kaffee, cafet, latte
Tee: =tee, kraeutertee, gruentee, fruechtetee, teekanne, messmer, schwarztee, pfefferminztee, hagebutten tee, kamillentee, fencheltee
Proteindrink: high protein, high prot, protein drink, proteindrink, prot drink, huel, protein, eiweisspulver, high pro
Milchgetränk: muellermilch, milchgetraenk, joghurtdrink, eiskaffee, caffe latte, trinkjoghurt, actimel, kakaodrink, yakult

Kein Lebensmittel
Haushalt: spuelmittel, waschmittel, reiniger, toilettenpapier, toipa, klopapier, kuechenrolle, kuechentuecher, taschentuecher, muellbeutel, alufolie, frischhaltefolie, backpapier, schwamm, schwaemme, geschirrspueltabs, tabs, somat, spuelmaschinensalz, klarspueler, weichspueler, streichhoelzer, tragetasche, papiertragetasche, tuete, tragetuete, tasche, beutel, batterien, kerze, kerzen, teelichte, lichte, geschirrspuelpulver, servietten, zewa, tempo, feuerzeug, blumen, rosen, strauss, tulpen, chrysanthemen, einmalhandschuhe, handschuhe, pril, frosch, persil, ariel, domestos, wc, swiffer, putztuch, gefrierbeutel, muells, zeitung, zeitschrift, pflanze, orchidee, glueckwunschkarte, tut, bringmeister, einkaufstasche, lenkradbezug, volumentabak, tabak, zigaretten, marlboro, zig
Drogerie: shampoo, duschgel, dusch, duschdas, zahnpasta, zahnbuerste, zahncreme, deo, deospray, spray, seife, creme dose, handcreme, windeln, pampers, feuchttuecher, tampons, binden, rasierer, rasierklingen, rasier, bodylotion, lotion, sensodyne, sensod, dr best, zahnseide, wattepads, wattestaebchen, haargel, haarspray, sonnencreme, senso, hidrof, make up, mascara, nagellack, pflaster, listerine, nivea, axe, dove, elmex, colgate, mundspuelung, magnesium, vitamin, tabletten, kondome, conco, nagel, haarfarbe, duschseife
Tierfutter: katzenfutter, hundefutter, whiskas, felix, sheba, pedigree, katzenstreu, leckerli, cat, dog, gourmet gold, kitekat, frolic, katzenmilch, hundesnack, vogelfutter
`;

export const OTHER = 'Kein Lebensmittel';
const SMALL = ['Süßes und Snacks', 'Getränke'];

export const simplify = (text) =>
  text
    .toLowerCase()
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ß/g, 's')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u')
    .replace(/ss/g, 's')
    .replace(/(?<![a-z0-9])8(?=[a-z]{4})/g, 'b')
    .replace(/(?<=[a-z])[1|](?=[a-z])/g, 'l')
    .replace(/(?<=[a-z])0(?=[a-z])/g, 'o');

const split = (text) =>
  simplify(text)
    .replace(/([a-z])(?=\d)|(\d)(?=[a-z])/g, '$& ')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

function parse(list) {
  let group = '';
  return list
    .trim()
    .split('\n')
    .flatMap((line) => {
      if (!line.includes(':')) {
        if (line) group = line;
        return [];
      }
      const [name, words] = line.split(': ');
      return [{ name, group, phrases: words.split(',').map((phrase) => ({ exact: phrase.trim().startsWith('='), words: split(phrase) })) }];
    });
}

export const INGREDIENTS = parse(LIST);
const GROUP_OF = new Map(INGREDIENTS.map(({ name, group }) => [name, group]));

function near(a, b) {
  if (Math.abs(a.length - b.length) > 1 || (a[0] !== b[0] && a.length < 8)) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < Math.min(a.length, b.length) - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return Math.max(a.length, b.length) - start - end <= 1;
}

function compare(token, word, exact) {
  if (token === word) return word.length;
  if (exact) return 0;
  if (word.length >= 4 && token.length > word.length && token.endsWith(word)) return word.length * 0.95;
  if (token.length >= 4 && word.length > token.length && word.startsWith(token)) return token.length * (0.6 + (0.12 * token.length) / word.length);
  if (word.length >= 6 && token.length >= 6 && near(token, word)) return word.length * 0.75;
  if (word.length >= 5 && token.startsWith(word)) return word.length * 0.45;
  return 0;
}

const UNITS = new Set(['gr', 'kg', 'ml', 'cl', 'er', 'st', 'stk', 'stuck', 'bio', 'sort', 'mit', 'und', 'eur', 'euro', 'natur', 'classic', 'gourmet', 'spez', 'mild']);
const MEATLESS = /^(?:veg|vegan\w*|vega|vegetarisch\w*|fleischfrei\w*)$/;
const MEAT = new Set(['Fleisch', 'Wurst', 'Fisch']);

const WEIGHT = { Obst: 0.8, Gemüse: 0.85, Kräuter: 0.8, 'Gewürze und Öle': 0.95, 'Kein Lebensmittel': 1.05 };

export function guess(label) {
  const tokens = split(label).filter((token) => /[a-z]{2}/.test(token) && !UNITS.has(token));
  const meatless = tokens.some((token) => MEATLESS.test(token));
  let best = null;
  for (const entry of INGREDIENTS) {
    for (const { words, exact } of entry.phrases) {
      const used = new Set();
      let score = 0;
      for (const word of words) {
        let top = 0;
        let at = -1;
        tokens.forEach((token, index) => {
          if (used.has(index)) return;
          const short = words.length > 1 && token.length >= 2 && token.length < 4 && word.startsWith(token) ? token.length * 0.7 : 0;
          const value = Math.max(compare(token, word, exact), short);
          if (value > top) [top, at] = [value, index];
        });
        if (!top) {
          score = 0;
          break;
        }
        used.add(at);
        score += top;
      }
      if (!score) continue;
      score = score * (WEIGHT[entry.group] ?? 1) + (words.length - 1) * 1.5;
      if (!best || score > best.score) best = { name: entry.name, group: entry.group, score };
    }
  }
  if (meatless && (!best || best.score < 2 || MEAT.has(best.group))) return { name: 'Vegane Alternative', group: 'Fleischersatz', score: best ? 4 : 2 };
  return best && best.score >= 2 ? best : null;
}

export const learnKey = (label) => split(label).filter((token) => /[a-z]/.test(token)).join(' ');

export function translate(label, learned = {}) {
  const key = learnKey(label);
  const known = Object.hasOwn(learned, key) ? key : key.length >= 8 && Object.keys(learned).find((other) => near(key, other));
  if (known) {
    const name = learned[known];
    return name === null ? { name: null, group: OTHER, sure: true, learned: true } : { name, group: GROUP_OF.get(name) ?? 'Eigene', sure: true, learned: true };
  }
  const found = guess(label);
  if (!found) return { name: null, group: null, sure: false, learned: false };
  return { name: found.name, group: found.group, sure: found.score >= 3.5, learned: false };
}

export const isIngredient = (group) => Boolean(group) && group !== OTHER && !SMALL.includes(group);
