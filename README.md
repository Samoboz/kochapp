# Kochapp

Rezept finden, Zutaten auf die Einkaufsliste setzen, im Laden abhaken und Schritt für Schritt kochen. Dazu ein Bon-Leser, der aus einem Foto vom Kassenbon eine Zutatenliste macht. Mit einem Konto zeigen Handy und PC dasselbe, und der Vorrat meldet sich, bevor etwas schlecht wird.

```bash
npm start
```

Dann http://localhost:4198 öffnen. Fürs Handy zeigt der Server beim Start die Adresse im WLAN an. Zum Benutzen braucht es nur Node.js ab Version 22.13, keine Installation.

```bash
npm test
```

## Rezepte laden

Die Rezepte liegen in `daten/` und gehören nicht zum Quelltext. Fehlen sie, lädt dieser Befehl sie einmal herunter. Das dauert etwa 20 Minuten, weil er den Server vom Koch-Wiki schont:

```bash
npm run rezepte
```

Danach läuft alles ohne Internet. Eigene Rezepte stehen in `rezepte/eigene.txt`. Nach einer Änderung dort reicht `node rezepte/bauen.js` und ein Neustart der App.

## Bilder der Gerichte

Die Bilder erzeugt eine KI auf dem eigenen PC, ohne Internet und ohne Kosten. Beim Rezept steht „KI-Bild“. Rezepte ohne Bild zeigen ihre Zutaten als Zeichnung.

Die meisten Bilder malt Z-Image-Turbo. Nudeln und Teig gelingen FLUX 3 Image Klein besser. Welche Gerichte es malt, steht in `rezepte/flux.txt`. Mit `Titel @kw-1232 = …` nimmt es das Bild dieses Rezepts als Vorlage, dort dürfen nur Fotos aus `public/fotos.js` stehen. Unter dem Rezept steht dann, nach wessen Foto das Bild gemalt ist (`DRAWN_AFTER` in `public/fotos.js`).

Reine Spätzle und Lahmacun gelingen keinem der beiden Modelle. 13 Spätzle-Gerichte und beide Lahmacun-Rezepte haben deshalb echte Fotos von Pixabay, einzeln ausgesucht. Beim Rezept steht „Foto“ und unten, von wem es ist. Welches Foto zu welchem Rezept gehört, steht in `public/fotos.js`. Pixabay erlaubt kein automatisches Herunterladen in großer Zahl.

```bash
npm run bilder -- "Rindergulasch" "Baozi"
```

`npm run bilder -- --beste 1000` malt die 1.000 vollständigsten Rezepte: zuerst die eigenen, dann aus jeder Kategorie mindestens 40. Ohne Angabe malt der Befehl alle fehlenden Bilder. Er lässt sich jederzeit abbrechen und macht beim nächsten Start dort weiter. Mit `--bis 6:30` hört er zu dieser Uhrzeit von selbst auf. Neue Bilder erscheinen ohne Neustart der App, Rezepte mit Bild stehen in den Listen vorn. Wer neue Bilder erst ansehen will, legt mit `KOCHAPP_BILDER` einen anderen Ordner fest, zum Beispiel `daten/bilder-neu`, und verschiebt die guten danach nach `daten/gerichtbilder`. Um ein Bild neu zu malen, die Datei in `daten/gerichtbilder` löschen und den Befehl mit dem Namen des Rezepts starten. Die Beschreibung für jedes Bild entsteht in `rezepte/bildtext.js` aus Titel, Zutaten und Zubereitung, die englischen Wörter dafür stehen in `rezepte/englisch.txt`. Tisch, Geschirr, Licht und Blickwinkel wechseln von Rezept zu Rezept und passen zu Gericht und Küche.

Viele deutsche und ausländische Gerichte kennt das Bildmodell nicht beim Namen. Wie sie aussehen, steht deshalb auf Englisch in `rezepte/aussehen.txt`, abgeglichen mit echten Rezeptfotos. Vier Arten von Zeilen sind möglich:

| Zeile | Bedeutung |
| --- | --- |
| `Germknödel mit Mohn = …` | gilt nur für genau diesen Titel |
| `~germknödel = …` | gilt für jeden Titel mit diesem Wort |
| `+quiche = …` | wie oben, die sichtbaren Zutaten des Rezepts kommen dazu |
| `!spätzle` | bekommt kein Bild, weil das Modell es nicht richtig malt |

Nur beschreiben, was zu sehen ist. Verneinungen wie „no egg“ malt das Modell mit.

Nötig sind eine NVIDIA-Grafikkarte mit 8 GB und der Ordner `bildmodell` neben der App (rund 17 GB, FLUX 3 liegt in `modelle/flux3`).

## Rezepte, Liste, Kochen

- **Suche:** Was, woher, wann und worauf man achtet lassen sich frei verbinden. Hinter jedem Filter steht, wie viele Rezepte übrig bleiben. Ein Suchwort trifft am Anfang oder Ende eines Wortes, „Lauch“ findet also kein Knoblauch. Tippfehler werden berichtigt, und Karotten finden auch Möhren (`server/suche.js`).
- **Passt zu deinem Vorrat:** vergleicht die Rezepte mit dem, was da ist. Grundzutaten wie Salz und Öl zählen nicht mit. Ähnliche Sorten wie Hähnchen und Hähnchenbrust gelten als gleich, Sammelbegriffe wie „Gewürze“ nicht (`public/gleich.js`).
- **Einkaufsliste:** funktioniert auch ohne Konto. Haken ohne Verbindung bleiben auf dem Gerät und werden abgeglichen, sobald der PC erreichbar ist. Bei zwei Änderungen gewinnt die neuere.
- **Kochmodus:** ein Schritt je Seite, Zeiten im Text werden zu Timern. Fehlt im Rezept der Wert für Umluft oder für Ober-/Unterhitze, rechnet die App mit 20 °C Unterschied und schreibt „Faustregel“ dazu.

## Vorrat und Erinnerung

In den Vorrat kommt etwas auf drei Wegen: ein Kassenbon wird übernommen, man tippt es ein, oder man räumt Abgehaktes von der Einkaufsliste hinein. Dafür braucht es ein Konto.

- **Läuft bald ab:** alles, was heute oder in den nächsten 3 Tagen abläuft. Es steht auf der Startseite mit Gerichten, die genau diese Zutaten verbrauchen. Die Zahl am Vorrat und im Titel des Tabs zeigt, wie viele Zutaten warten.
- **Haltbarkeit:** Auf dem Bon steht kein Datum. Die App schätzt es ab dem Kauf und schreibt „etwa“ dazu. Die Tage stehen in `public/haltbar.js`. Tippt man auf eine Zutat, lässt sich das Datum von der Packung eintragen.
- **Fleisch und Fisch:** Hier schätzt die App nie, sondern fragt nach dem Datum. Ist es vorbei, zählt die Zutat nicht mehr für Rezepte.
- **Gefrierfach:** Gefrorenes löst keine Erinnerung aus. Beim Auftauen setzt die App das Datum auf morgen.
- **Aufgebraucht:** antippen, oder am Ende vom Kochmodus. Ein neuer Bon ersetzt ältere Einträge derselben Zutat, wenn deren geschätztes Datum vorbei ist. Zwei Wochen nach dem Datum verschwindet ein Eintrag von allein.

### So arbeiten die Filter

| Filter | Regel je Portion |
| --- | --- |
| Proteinreich | mindestens 25 g Eiweiß und 20 % der Kalorien |
| Low Carb | höchstens 25 g Kohlenhydrate |
| Keto | höchstens 10 g Kohlenhydrate, überwiegend Fett |
| Kalorienarm | höchstens 500 kcal |

Die Nährwerte sind aus Zutaten und Mengen geschätzt. Fehlt eine wichtige Menge, zeigt die App nichts an.

„Ohne Gluten“, „ohne Laktose“, „ohne Nüsse“ und „ohne Schweinefleisch“ gelten nur, wenn jede Zutat bekannt und unbedenklich ist. Im Zweifel fehlt das Rezept im Filter. Spuren und Fertigprodukte kann die App nicht beurteilen. **Bei einer Allergie oder Zöliakie immer die Packung prüfen.**

## So funktioniert es

1. **Glattziehen:** `leser/gerade.js` sucht Neigung und Wölbung des Papiers und biegt das Foto gerade.
2. **Lesen:** PaddleOCR läuft im Browser. Bei einem PDF, zum Beispiel dem eBon von REWE, steht der Text schon drin.
3. **Zeilen bilden:** `public/zeilen.js` ordnet jedem Artikel seinen Preis zu, auch bei schiefem Papier.
4. **Zerlegen:** `public/bon.js` erkennt Artikel, Menge, Gewicht, Pfand, Rabatt und Summe. Ergeben die Preise die Summe, ist der Bon vollständig gelesen.
5. **Übersetzen:** `public/zutaten.js` macht aus „HAEHN.BRUSTFILET“ Hähnchenbrust. Was nicht stimmt, tippt man an. Die App merkt sich jede Korrektur.

Haushaltswaren, Snacks und Getränke sind zuerst abgewählt.

## Konten

Ein Konto besteht aus Name und Passwort, eine E-Mail-Adresse ist nicht nötig. Jeder sieht nur die eigenen Einkäufe. Wer die Adresse der App im WLAN kennt, kann sich ein Konto anlegen.

Passwort vergessen? Auf dem PC im Ordner `kochapp`:

```bash
npm run passwort -- Name
```

Das gibt ein neues Passwort aus und meldet alle Geräte ab.

**So sind die Konten geschützt:** Passwörter liegen nur als scrypt-Hash in der Datenbank, Anmeldungen nur als SHA-256-Hash. Das Anmelde-Cookie ist für Skripte unsichtbar (`HttpOnly`, `SameSite=Strict`). Anfragen von anderen Webseiten lehnt der Server ab. Nach 10 falschen Passwörtern je Name oder 20 je Gerät ist 15 Minuten Pause.

**Wichtig:** Im WLAN läuft die Verbindung über `http`, also unverschlüsselt. Für zu Hause reicht das mit einem Passwort, das man sonst nirgends benutzt. Bevor die App ins Internet kommt, braucht sie HTTPS, und das Cookie muss dann zusätzlich `Secure` sein.

## Datenschutz

Das Foto bleibt auf dem Gerät, auf dem der Bon gelesen wird. Einkäufe, Vorrat, Korrekturen, gemerkte Rezepte und die Einkaufsliste speichert der Server in `daten/kochapp.db` auf dem PC. Für eine Sicherung die App beenden und diese Datei kopieren. Der Ordner wird nicht ausgeliefert und steht in `.gitignore`.

Eigene Bons zum Testen gehören in `bons/`. Der Ordner wird nicht ausgeliefert und steht in `.gitignore`.

## Texterkennung neu packen

Nur nötig, wenn sich etwas in `leser/` ändert oder in `public/bon.js` und `public/zeilen.js`, denn diese beiden stecken auch im gepackten Leser:

```bash
npm install
npm run leser
```

## Grenzen

- Die App läuft auf dem PC und ist nur im WLAN erreichbar. Im Laden bleibt die Liste nur benutzbar, solange die Seite im Handy offen ist.
- Die Erinnerung sieht man, wenn man die App öffnet. Eine Nachricht aufs gesperrte Handy kann der Browser nur schicken, wenn die App über HTTPS im Internet läuft.
- Geschätzte Haltbarkeit ist eine Faustregel. Es gilt immer die Packung und der eigene Eindruck.
- Timer klingeln nur, solange die Seite offen und der Bildschirm an ist. Den Bildschirm wach halten kann der Browser nur über HTTPS oder auf dem PC selbst.
- Die 34 eigenen Rezepte sind nicht probegekocht. Das steht auch beim Rezept.
- Die Bilder der Gerichte sind keine Fotos. Seltene oder regionale Gerichte können anders aussehen als in echt.
- Nährwerte gibt es für 3.974 Rezepte.
- Geprüft mit nachgestellten Fotos, noch nicht mit echten zerknitterten Bons.
- Von 490 Artikelnamen echter deutscher Bons wurden 435 erkannt, davon etwa 25 falsch.
- Verblasster Druck und starke Knicke führen zu Lesefehlern.

## Quellen der Rezepte

- Rezepte: [Koch-Wiki](https://www.kochwiki.org/), Text unter [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.de). Unter jedem Rezept stehen Link, Autoren und Lizenz.
- Nährwerte: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0, unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de). Daraus sind die Werte je Portion berechnet.

## Verwendete Pakete

Bilder der Gerichte: [Z-Image-Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) (Apache 2.0) und [FLUX 3 Image Klein](https://huggingface.co/black-forest-labs/flux-3-image-klein) (FLUX Kommunity License, für Privatpersonen und kleine Firmen kostenlos) mit [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) (MIT).

Fotos der Spätzle-Gerichte und vom Lahmacun: [Pixabay](https://pixabay.com/) unter der [Pixabay-Inhaltslizenz](https://pixabay.com/de/service/license-summary/).

Zutatenbilder: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) von Microsoft (MIT), einige umgefärbt. Schriften: Geist, Gabarito und Kalam (OFL 1.1). Die Lizenztexte liegen in `public/bilder/` und `public/fonts/`.

[ppu-paddle-ocr](https://github.com/PT-Perkasa-Pilar-Utama/ppu-paddle-ocr) (MIT) mit den Modellen von [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) (Apache 2.0), [ONNX Runtime Web](https://onnxruntime.ai/) (MIT), [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0). Die Artikelnamen zum Messen stammen aus [Open Prices](https://prices.openfoodfacts.org/) und liegen nicht im Projekt.
