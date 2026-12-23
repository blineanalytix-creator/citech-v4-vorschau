/* CITECH AI · startseite.js
   Die Fahrt der Startseite: Beim Scrollen spult das Video vor und zurück, die Ebenen davor blenden ein und aus,
   am Ende erscheint der Abschnitt nach dem Video (Bild, Frage, helle Karte, vier Zeilen) aus dem Dunkel seines Bildschirms.

   Aufbau dieser Datei:
     1. Einstellungen   alles, was man verstellen kann (Aufnahme, Drehbuch mit allen Zeitpunkten)
     2. Elemente und Maße
     3. Video           welches Bild gehört zu welcher Scroll-Stelle, Spulen
     4. Zeichnen        je Bild der Anzeige: Scroll-Stelle lesen, weich nachführen, Ebenen setzen
     5. Start           dazu der Titel, der sich beim Laden schreibt, und die zwei Wege, das Video zu überspringen (Knopf im ersten Bildschirm, "Überspringen" während der Fahrt)
     6. Zum Ablesen für die Prüfhilfen

   Grundsätze (Regel A.10, gemessen): Beim Scrollen ändern sich nur Deckkraft und Verschiebung, nie Größe, Filter oder Masken.
   Elemente bleiben immer gezeichnet (Deckkraft nie genau 0 oder 1, sondern 0,002 bis 0,998). Maße werden einmal gemessen, nicht in jedem Bild.
   Die Bewegung gleitet dem Scrollen weich nach und hängt nie eins zu eins am Mausrad.

   Das Video gibt es in zwei Fassungen (FASSUNGEN): fürs Querformat (1920 x 1080, 72 Bilder pro Sekunde) und leicht fürs Hochformat, also vor allem
   fürs Handy (810 x 1080, 24 Bilder pro Sekunde). werkzeuge/spulvideo.py rechnet aus der Aufnahme das Scroll-Video und die Daten
   ein-take/<name>-daten.js, daraus rechnen werkzeuge/quervideo.py und werkzeuge/hochvideo.py die zwei Fassungen, die die Seite lädt.
   Messen, ob es flüssig läuft: python pruefung/fluessig_unsichtbar.py <leerer Ordner> startseite-ein-take.html (ohne Fenster). */
(function () {
  'use strict';
  var PRUEF = window.CITECH_PRUEF || {};   // Prüfhilfen aus js/pruefhilfen.js (?p=, ?standbild=); auf der fertigen Website gibt es sie nicht
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);                   // die Seite beginnt immer oben, auch nach dem Neuladen


  /* ===== 1. Einstellungen ===== */

  /* Die Aufnahme: Seedance (Entscheidung des Auftraggebers vom 30.11.2026). Der Name steht vorn in den Dateinamen in ein-take/ und in den Daten (window.FAHRTEN).
     Die zwei Vergleichsaufnahmen (Kling, Kling + Seedance) sind seit 06.12.2026 nicht mehr eingebunden; sie liegen im Archiv (ein-take/), ihre Grenzen in der Sicherung vom 06.12.2026.
     GRENZEN: die fünf Abschnitte der Aufnahme in Sekunden (Bild für Bild bestimmt):
              1 Papier · 2 aufstehen und durch die Tür · 3 Büro und Papierkorb · 4 zum Platz und hinsetzen · 5 Fahrt in den Bildschirm.
     Wo der Mann waagerecht im Bild ist (für den Ausschnitt im Hochformat), steht in werkzeuge/hochvideo.py (SCHWENK): Der Ausschnitt ist ins Video gerechnet. */
  var AUFNAHME = 'seedance';
  var GRENZEN = [0, 5.8, 9.8, 13.2, 17.6, 20.0];
  var BILDER_JE_SEKUNDE = 24;   // Originalbilder der Aufnahme

  /* Die zwei Fassungen des Videos. Beide zeigen dieselben Originalbilder, das Drehbuch unten gilt deshalb für beide.
     quer: fürs Querformat. 1920 x 1080, zu jedem Originalbild zwei errechnete Zwischenbilder (72 Bilder pro Sekunde), rund 16 MB.
           Der Browser lädt es selbst und zeigt nach rund einer Sekunde das erste Bild. Erst ganz laden wie im Hochformat hieße an einer
           langsamen Leitung 7,5 Sekunden Standbild (gemessen 03.12.2026, brainstorm-startseite.md, Session 5).
     hoch: fürs Hochformat, also vor allem fürs Handy. 810 x 1080, nur die Originalbilder, rund 5 MB. Der Ausschnitt folgt dem Mann schon im Video,
           im Browser wird nichts verschoben (bis 03.12.2026 verschob das Skript das große Video; auf dem Handy des Auftraggebers wanderte dann
           nur das Standbild hin und her, weil das Video dort nie spulte).
     zwischenbilder: Bilder im Video je Originalbild.
     ganzLaden: erst die ganze Datei holen, dann spulen (wie das Vorbild, siehe Regeln Abschnitt E). So wartet das Handy beim Spulen nie auf das Netz. */
  var FASSUNGEN = {
    quer: { video: '-quer-spulen.mp4', erstesBild: '-erstes-bild.webp',      zwischenbilder: 3, ganzLaden: false },
    hoch: { video: '-hoch-spulen.mp4', erstesBild: '-hoch-erstes-bild.webp', zwischenbilder: 1, ganzLaden: true }
  };
  var SPRUNG_VERLOREN_NACH = 1000;   // Millisekunden: Meldet das Video einen Sprung so lange nicht als fertig, gilt er als verloren (siehe spule)

  /* Drehbuch, Teil 1: Anteile am Weg des Videos (0 = Anfang, 1 = Ende des Videos).
     STATIONEN: Bis zur ersten Station hebt sich nur das Dunkel, zwischen den Stationen läuft je einer der fünf Abschnitte der Aufnahme, nach der letzten steht das Schlussbild.
     Innerhalb eines Abschnitts richtet sich das Tempo nach der gemessenen Bewegung im Bild (bahn in den Daten). */
  var STATIONEN = [0.05, 0.25, 0.43, 0.60, 0.78, 0.93];
  var WANN = {
    dunkelHebtSich: [0, 0.05],     // erster Scroll: Das Dunkel hebt sich, das Bild kommt aus dem fast Schwarzen
    hinterzimmer:   [0.05, 0.25],  // im Hinterzimmer wird es gleichmäßig noch etwas heller
    insHelle:       [0.26, 0.42],  // durch die Tür ins helle Büro: Dunkel und Schein oben gehen ganz
    titelGeht:      [0.28, 0.37],  // Titel, Text, Knopf und die ruhige Zone gehen, wenn er aufsteht
    hinweisGeht:    [0, 0.03],     // der Scroll-Hinweis
    ueberspringenKommt: [0.03, 0.05],   // "Überspringen" kommt gleich nach dem ersten Scrollen, sobald der Scroll-Hinweis gegangen ist (am Handy hochkant stehen beide an derselben Stelle).
                                        // Zuerst kam es erst bei 0.35, als Titel und Knopf weg waren; ihre Korrektur vom 23.12.2026: "Bisher kommt es erst nach dem 3. oder 4. mal"
    endeKommt:      [0.91, 0.985]  // das Dunkel seines Bildschirms deckt das Video zu, KI-Hinweis und Linie gehen mit der Szene
  };
  /* Wie dunkel das Bild ist (Deckkraft der Ebene .dunkel). Der Anfangswert steht im CSS (.dunkel in css/startseite.css, 87 %) und wird von dort gelesen. */
  var DUNKEL = { nachErstemScroll: 0.45, endeHinterzimmer: 0.35 };   // im hellen Büro: 0
  var TITEL_HEBT_SICH = 3;        // beim Gehen wandert der Titel so viele Prozent der Kartenhöhe nach oben

  /* Drehbuch, Teil 2: Auftritt des Abschnitts nach dem Video, im Code "die Wege" (0 = Video zu Ende, 1 = alles steht). */
  var WEGE_WANN = {
    lichtGeht:    [0, 0.2],       // das Licht in der Bildmitte geht, bevor das Bild erscheint
    bild:         [0.12, 0.5],    // das große Bild mit seinen Aussparungen und der Frage
    karte:        [0.4, 0.7],     // die helle Karte unten rechts
    ersteKachel:  [0.5, 0.8],     // die erste der vier Zeilen ...
    versatz:      0.05,           // ... jede weitere so viel später
    bedienbarAb:  0.7,            // ab hier lässt sich der Abschnitt anklicken
    abwaerts:     [0.88, 1]       // zuletzt das Zeichen zum Weiterscrollen unter dem Abschnitt
  };
  var KACHEL_KOMMT_VON = 2.4;     // helle Karte und Zeilen kommen so viele Prozent der Kartenhöhe von unten (wird in messe() auf ganze Bildpunkte gerundet)

  var WEGE_NACH_KLICK = 900;      // Millisekunden: So lange dauert der Auftritt der vier Wege nach dem Klick auf den Knopf im ersten Bildschirm
  var VORHANG = 280;              // Millisekunden: Wird mitten in der Fahrt übersprungen, fällt so lange das Dunkel des Endes über die Szene, dann erst springt die Seite
  var NACHLAUF = 160;             // Millisekunden: So weich gleitet die Bewegung dem Scrollen nach
  var LICHT_VORWAERMEN = 1500;    // Millisekunden nach dem Laden, in denen die Lichtfläche wirklich gezeichnet wird (siehe zeichneEnde)
  var TIPPEN_JE_ZEICHEN = 48;     // Millisekunden: So schnell schreibt sich der Titel beim Laden (43 Zeichen brauchen rund 2 Sekunden)
  var MARKE_BLEIBT = 1300;        // Millisekunden: So lange blinkt die Schreibmarke nach dem letzten Buchstaben noch
  var SCHRIFT_ABWARTEN = 800;     // Millisekunden: So lange wartet das Tippen höchstens auf die Schriften des Titels


  /* ===== 2. Elemente und Maße ===== */
  function hole(id) { return document.getElementById(id); }
  var geschichte = hole('geschichte'), karte = hole('karte'), film = hole('film');
  var dunkel = hole('dunkel'), himmel = hole('himmel'), ruhe = hole('ruhe'), aussage = hole('aussage'), hinweis = hole('hinweis');
  var dunkelende = hole('dunkelende'), himmelende = hole('himmelende'), lichtende = hole('lichtende');
  var wege = hole('wege'), schau = hole('schau'), hell = hole('hell'), kacheln = [].slice.call(wege.querySelectorAll('.kachel'));
  var fuss = hole('fuss'), weit = hole('weit'), abwaerts = hole('abwaerts'), abwaertsDa = false;
  var hauptknopf = hole('hauptknopf'), ueberspringen = hole('ueberspringen'), kiLink = fuss.querySelector('a');
  var hoch = window.matchMedia('(max-aspect-ratio: 1/1)');   // Hochformat, dieselbe Bedingung wie in den Stil-Dateien
  /* "Bewegung reduzieren" (Einstellung im Gerät): ein Standbild statt der Fahrt (Entscheidung W16 vom 28.11.2026, gebaut am 07.12.2026).
     Das Video wird dann gar nicht geladen, das erste Bild bleibt stehen. Die Ebenen blenden beim Scrollen nur noch ein und aus, nichts wandert;
     der Scrollweg ist kürzer (css/startseite.css, Abschnitt "Erscheinen beim Laden"). */
  var wenigBewegung = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* Scrollweg: Die Längen stehen im CSS (.geschichte in css/startseite.css) und werden hier nur gelesen.
     VA ist der Anteil des Videos am ganzen Scrollweg, WA der Anteil des Auftritts der vier Wege, der Rest ist Ruhe am Ende. */
  var stil = getComputedStyle(geschichte);
  function ausCss(name, sonst) { var wert = parseFloat(stil.getPropertyValue(name)); return isNaN(wert) ? sonst : wert; }
  var WEG_VIDEO = ausCss('--weg-video', 460), WEG_AUFTRITT = ausCss('--weg-auftritt', 100), WEG_RUHE = ausCss('--weg-ruhe', 30);
  var VA = WEG_VIDEO / (WEG_VIDEO + WEG_AUFTRITT + WEG_RUHE), WA = WEG_AUFTRITT / (WEG_VIDEO + WEG_AUFTRITT + WEG_RUHE);
  var dunkelAnfang = parseFloat(getComputedStyle(dunkel).opacity) || 0.87;

  function grenze(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function teil(x, a, b) { return grenze((x - a) / (b - a), 0, 1); }       // wie weit x zwischen a und b ist, 0 bis 1
  function zwischen(x, spanne) { return teil(x, spanne[0], spanne[1]); }   // dasselbe für eine Spanne aus dem Drehbuch
  function weich(t) { return t * t * (3 - 2 * t); }                        // sanft anfahren und abbremsen

  /* Maße einmal messen, nicht in jedem Bild: Anfang und Länge des Scrollwegs, Breite und Höhe der Karte */
  var mass = { oben: 0, weg: 1, kw: 1, kh: 1, kachelWeg: 0 };
  /* Weg von heller Karte und Zeilen in Pixeln, auf ganze Bildpunkte des Geräts gerundet. Grund: Der Browser rastert die Schrift einer bewegten
     Ebene nur einmal, und zwar dort, wo sie zuerst steht. Beginnt sie auf einem Bruchteil eines Bildpunkts (2,2 % von 686 Pixeln sind 15,09),
     bleibt die Schrift auch am Ziel unscharf. Mit einem ganzen Weg liegen Anfang und Ziel beide auf ganzen Bildpunkten (gemessen 02.12.2026). */
  function ganzePixel(prozentDerHoehe, hoehe) { var d = window.devicePixelRatio || 1; return Math.round(prozentDerHoehe / 100 * hoehe * d) / d; }
  function messe() {
    var r = geschichte.getBoundingClientRect(), kh = karte.clientHeight;
    mass = { oben: r.top + window.scrollY, weg: Math.max(1, r.height - window.innerHeight), kw: karte.clientWidth, kh: kh,
             kachelWeg: wenigBewegung.matches ? 0 : ganzePixel(KACHEL_KOMMT_VON, kh) };
  }
  function scrollAnteil() { return grenze((window.scrollY - mass.oben) / mass.weg, 0, 1); }

  /* Einen Stil nur setzen, wenn er sich geändert hat (die meisten Werte bleiben von Bild zu Bild gleich) */
  function setze(el, eigenschaft, wert) {
    var gesetzt = el.citechGesetzt || (el.citechGesetzt = {});
    if (gesetzt[eigenschaft] !== wert) { el.style[eigenschaft] = wert; gesetzt[eigenschaft] = wert; }
  }
  /* Was gerade nicht zu sehen ist, lässt sich weder anklicken noch mit der Tab-Taste erreichen (inert). Bis 23.12.2026 hielt die Tab-Taste auf unsichtbaren Links.
     Geschaltet wird nur beim Wechsel, nicht in jedem Bild. Am Aussehen ändert inert nichts, die Elemente bleiben gezeichnet. */
  function bedienbar(el, ja) {
    var gesetzt = el.citechGesetzt || (el.citechGesetzt = {});
    if (gesetzt.bedienbar !== ja) { gesetzt.bedienbar = ja; el.inert = !ja; el.style.pointerEvents = ja ? 'auto' : 'none'; }
  }


  /* ===== 3. Video ===== */
  var daten = window.FAHRTEN && window.FAHRTEN[AUFNAHME];   // aus ein-take/<name>-daten.js: wie viel Bewegung in jedem Bild steckt (bahn)

  /* Zustand des Videos.
     spulbar: Die Eckdaten des Videos sind da (seine Länge), es wird gespult. Verliert das Video sie wieder, ruht das Spulen (siehe pruefeVideo).
     bereit:  Das erste Bild ist da, die Seite meldet "geladen".
     Gespult wird schon ab den Eckdaten und nicht erst ab dem ersten Bild: Ein iPhone lädt von sich aus nur die Eckdaten, das erste Bild kommt dort
     erst mit dem ersten Sprung. Bis 03.12.2026 wartete die Seite auf das erste Bild; auf dem Handy des Auftraggebers hat sie deshalb nie gespult. */
  var fassungName = '', fassung = null, spulbar = false, bereit = false;
  var zielBild = 0, gezeigt = -1, springt = false, sprungStart = 0, sprungMs = 0;

  /* Welche Fassung gilt, entscheidet das Format des Fensters. Wird das Handy gedreht, wechselt sie.
     imSpeicher, ausDemNetz: bei ganzLaden die Adresse der Datei im Speicher des Browsers und ihre Adresse im Netz
     (Ersatz, falls der Browser sie aus dem Speicher nicht abspielt).
     wechsel: zählt die Wechsel. Kommt eine Datei erst an, nachdem schon wieder gewechselt wurde (zweimal schnell gedreht), wird sie verworfen. */
  var imSpeicher = null, ausDemNetz = null, wechsel = 0;
  function waehleFassung() {
    var name = hoch.matches ? 'hoch' : 'quer';
    if (name === fassungName) return;
    fassungName = name; fassung = FASSUNGEN[name];
    var dieser = ++wechsel;
    film.poster = PRUEF.standbild || 'ein-take/' + AUFNAHME + fassung.erstesBild;
    if (PRUEF.standbild != null) return;                                          // Prüfhilfe: Standbild statt Video
    if (wenigBewegung.matches) { document.documentElement.setAttribute('data-geladen', 'ja'); return; }   // Standbild statt Fahrt; "geladen" gilt für die Leiste sofort
    setzeVideo('', null);                                                         // nach dem Drehen: das alte Video sofort weg; bis das neue da ist, steht das Standbild
    var adresse = 'ein-take/' + AUFNAHME + fassung.video;
    /* Direkt vom Laufwerk geöffnet (file:) lässt der Browser das Holen in den Speicher nicht zu, dann lädt das Video wie im Querformat. */
    if (!fassung.ganzLaden || !window.fetch || location.protocol === 'file:') { setzeVideo(adresse, null); return; }
    window.fetch(adresse).then(function (antwort) { if (!antwort.ok) throw new Error('Video ' + antwort.status); return antwort.blob(); })
      .then(function (datei) { if (dieser === wechsel) setzeVideo(URL.createObjectURL(datei), adresse); },
            function () { if (dieser === wechsel) setzeVideo(adresse, null); });
  }
  /* Gibt dem Video seine Datei oder nimmt sie ihm (adresse leer). netz: bei einer Datei aus dem Speicher ihre Adresse im Netz, sonst leer.
     Mit jeder Datei beginnt das Spulen neu: erst wieder, wenn ihre Eckdaten da sind (pruefeVideo). */
  function setzeVideo(adresse, netz) {
    if (imSpeicher) URL.revokeObjectURL(imSpeicher);
    imSpeicher = netz ? adresse : null; ausDemNetz = netz;
    spulbar = false; springt = false; gezeigt = -1;
    if (!adresse) { if (film.getAttribute('src')) { film.removeAttribute('src'); film.load(); } return; }
    film.src = adresse;
    /* Kurz anspielen und sofort anhalten: Erst dann lädt ein iPhone mehr als die Eckdaten des Videos (so macht es auch das Vorbild).
       Das Video hat keinen Ton, zu sehen ist davon nichts. Lehnt der Browser ab, bleibt es beim Spulen ohne Anspielen. */
    try { var versuch = film.play(); film.pause(); if (versuch && versuch.catch) versuch.catch(function () {}); } catch (fehler) { /* dann ohne Anspielen */ }
  }
  film.addEventListener('error', function () { if (ausDemNetz) setzeVideo(ausDemNetz, null); });

  /* Scroll-Stelle im Video (0 bis 1) -> Originalbild (mit Nachkommastellen) */
  function quellbild(p) {
    var bahn = daten.bahn, letzt = bahn.length - 1, ende = STATIONEN.length - 1;
    if (p <= STATIONEN[0]) return 0;
    if (p >= STATIONEN[ende]) return letzt;
    var k = 0; while (k < ende - 1 && p > STATIONEN[k + 1]) k++;
    var lokal = teil(p, STATIONEN[k], STATIONEN[k + 1]);
    var a = Math.min(letzt, Math.round(GRENZEN[k] * BILDER_JE_SEKUNDE)), b = Math.min(letzt, Math.round(GRENZEN[k + 1] * BILDER_JE_SEKUNDE));
    var ziel = bahn[a] + lokal * (bahn[b] - bahn[a]), lo = a, hi = b;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (bahn[m] < ziel) lo = m; else hi = m; }
    var spanne = bahn[hi] - bahn[lo];
    return lo + (spanne > 0 ? (ziel - bahn[lo]) / spanne : 0);
  }

  /* Spulen: immer nur ein Sprung zur Zeit. Ist er fertig, geht es gleich zum neuesten Ziel weiter.
     Meldet das Video einen Sprung nicht als fertig (auf Handys kommt das vor, etwa nach dem Wechsel in eine andere App), gilt er nach
     SPRUNG_VERLOREN_NACH als verloren und wird wiederholt. Ohne das bliebe das Spulen für immer stehen. */
  function springe(sekunde) { springt = true; sprungStart = performance.now(); film.currentTime = sekunde; }
  function spule() {
    if (!spulbar || !(film.duration > 0)) return;   // ohne bekannte Länge gibt es kein Ziel, und eine Zeit ohne Wert wirft im Browser einen Fehler
    if (springt) { if (performance.now() - sprungStart < SPRUNG_VERLOREN_NACH) return; springt = false; gezeigt = -1; }
    var b = Math.round(zielBild);
    if (b === gezeigt) return;
    gezeigt = b;
    springe(Math.min(film.duration - 0.001, (b + 0.5) / (BILDER_JE_SEKUNDE * fassung.zwischenbilder)));
  }
  film.addEventListener('seeked', function () { springt = false; sprungMs = performance.now() - sprungStart; spule(); });


  /* ===== 4. Zeichnen ===== */

  /* Video: in Bewegung jedes Bild der Fassung (im Querformat 72 pro Sekunde), in Ruhe immer ein Originalbild (kein errechnetes Zwischenbild).
     p ist die weich nachgeführte Stelle im Video, pRoh die Stelle, an der das Scrollen wirklich steht.
     Das Video selbst wird nie verschoben oder vergrößert: Vergrößern per Code hakte beim Spulen (Regel A.10), der Ausschnitt fürs Hochformat ist ins Video gerechnet. */
  function zeichneVideo(p, pRoh) {
    if (!daten) return;
    var bild = quellbild(p), ruht = Math.abs(pRoh - p) < 0.0004;
    zielBild = (ruht ? Math.round(bild) : bild) * fassung.zwischenbilder;
    spule();
  }

  /* Erster Bildschirm: fast schwarz, im Hinterzimmer gedämpft, im hellen Büro ganz weg. Titel und ruhige Zone gehen, wenn er aufsteht. */
  var gescrollt = false;
  function zeichneAnfang(p) {
    var d = dunkelAnfang - (dunkelAnfang - DUNKEL.nachErstemScroll) * weich(zwischen(p, WANN.dunkelHebtSich))
                         - (DUNKEL.nachErstemScroll - DUNKEL.endeHinterzimmer) * zwischen(p, WANN.hinterzimmer)
                         - DUNKEL.endeHinterzimmer * weich(zwischen(p, WANN.insHelle));
    setze(dunkel, 'opacity', Math.max(0.002, d).toFixed(3));
    setze(himmel, 'opacity', Math.max(0.002, 1 - weich(zwischen(p, WANN.insHelle))).toFixed(3));
    var weg = weich(zwischen(p, WANN.titelGeht));
    setze(aussage, 'opacity', Math.max(0.002, 1 - weg).toFixed(3));
    setze(aussage, 'transform', 'translate3d(0,' + (wenigBewegung.matches ? 0 : -weg * TITEL_HEBT_SICH).toFixed(2) + 'cqh,0)');
    setze(ruhe, 'opacity', Math.max(0.002, 1 - weg).toFixed(3));
    bedienbar(hauptknopf, weg < 0.5);
    if (!gescrollt && window.scrollY > 4) gescrollt = true;
    setze(hinweis, 'opacity', (gescrollt || p > 0.01) ? Math.max(0.002, 1 - zwischen(p, WANN.hinweisGeht)).toFixed(3) : '1');
  }

  /* Ende des Videos: Das Dunkel seines Bildschirms deckt das Video zu, darin das eine Cyan-Licht. Aus diesem Dunkel kommt der nächste Abschnitt;
     das Licht geht vorher, sonst stünde es hinter den Aussparungen des Bildes heller als darin.
     Vorwärmen (Regel A.10): Kurz nach dem Laden wird die Lichtfläche mit 3 % Deckkraft wirklich gezeichnet, danach mit 0,2 %
     nur noch am Leben gehalten (boden). Sonst hakte der Übergang beim allerersten Besuch einmal (79 ms gemessen).
     Nur die Lichtfläche: Schrift wäre mit 3 % im ersten Bildschirm als Geisterschrift zu sehen (im Prüfbild aufgefallen).
     vorhang: Wird mitten in der Fahrt übersprungen, fällt dasselbe Dunkel vorab über die Szene (0 bis 1, gesetzt in zuDenWegen).
     "Überspringen" kommt gleich nach dem Scroll-Hinweis und geht wie KI-Hinweis und Linie mit der Szene. */
  var vorhang = 0;
  function zeichneEnde(p, w, boden) {
    var e = Math.max(weich(zwischen(p, WANN.endeKommt)), vorhang);
    setze(dunkelende, 'opacity', grenze(e, 0.002, 0.998).toFixed(3));   // nie ganz 1: sonst baut der Browser an dieser Stelle die Ebenen um
    setze(himmelende, 'opacity', grenze(e, 0.002, 0.998).toFixed(3));   // der Schein oben kommt mit dem Dunkel zurück (ihr Wunsch, bestätigt am 07.12.2026)
    setze(fuss, 'opacity', Math.max(0.002, 1 - e).toFixed(3));          // KI-Hinweis und Linie gehören zur Szene und gehen mit ihr
    bedienbar(kiLink, e < 0.5);
    var da = weich(zwischen(p, WANN.ueberspringenKommt)) * (1 - e);
    setze(ueberspringen, 'opacity', Math.max(0.002, da).toFixed(3));
    bedienbar(ueberspringen, da > 0.5);
    setze(lichtende, 'opacity', grenze(e * (1 - weich(zwischen(w, WEGE_WANN.lichtGeht))), boden, 0.998).toFixed(3));
  }

  /* Der Abschnitt nach dem Video: erst das große Bild (mit Aussparungen und Frage, eine Ebene, nur Deckkraft: Sie enthält Schrift und bewegt sich nicht),
     dann die helle Karte, dann die vier Zeilen kurz nacheinander (Deckkraft und ein kleines Stück nach oben, Weg in ganzen Bildpunkten, siehe messe). */
  function kommt(el, t) {
    setze(el, 'opacity', grenze(t, 0.002, 0.998).toFixed(3));
    setze(el, 'transform', 'translate3d(0,' + ((1 - t) * mass.kachelWeg).toFixed(3) + 'px,0)');
  }
  var wegeBedienbar = false, abwaertsBedienbar = false;
  function zeichneWege(w) {
    setze(schau, 'opacity', grenze(weich(zwischen(w, WEGE_WANN.bild)), 0.002, 0.998).toFixed(3));
    kommt(hell, weich(zwischen(w, WEGE_WANN.karte)));
    for (var i = 0; i < kacheln.length; i++) kommt(kacheln[i], weich(teil(w, WEGE_WANN.ersteKachel[0] + i * WEGE_WANN.versatz, WEGE_WANN.ersteKachel[1] + i * WEGE_WANN.versatz)));
    wegeBedienbar = w > WEGE_WANN.bedienbarAb;
    setze(wege, 'pointerEvents', wegeBedienbar ? 'auto' : 'none');
    var t = weich(zwischen(w, WEGE_WANN.abwaerts));
    abwaertsBedienbar = t > 0.5;
    setze(abwaerts, 'opacity', grenze(t, 0.002, 0.998).toFixed(3));
    setze(abwaerts, 'pointerEvents', abwaertsBedienbar ? 'auto' : 'none');
    if ((t > 0) !== abwaertsDa) { abwaertsDa = t > 0; abwaerts.classList.toggle('da', abwaertsDa); }   // die Spitze wippt erst, wenn das Zeichen zu sehen ist
  }

  /* Unterer Rand: Der Strich auf der Linie wächst mit dem Video */
  function zeichneFuss(p) { setze(weit, 'transform', 'scaleX(' + Math.max(0.001, p).toFixed(4) + ')'); }

  /* Der Takt: einmal je Bild der Anzeige.
     roh und stelle: Anteil am ganzen Scrollweg, wie er wirklich steht und weich nachgeführt. Daraus p für das Video (0 bis 1) und w für den Auftritt der vier Wege (0 bis 1).
     Prüfhilfe ?p=: fester Punkt statt Scrollen, 0 bis 1 ist das Video, 1 bis 2 der Auftritt der vier Wege. */
  var festerPunkt = PRUEF.p != null ? PRUEF.p : null;
  var stelle = 0, letzteZeit = 0, lichtWarmBis = 0;
  function takt(zeit) {
    window.requestAnimationFrame(takt);   // zuerst das nächste Bild bestellen: Wirft unten einmal etwas einen Fehler, läuft die Seite beim nächsten Bild weiter
    var dt = letzteZeit ? Math.min(80, zeit - letzteZeit) : 16; letzteZeit = zeit;
    var roh = festerPunkt !== null ? (festerPunkt <= 1 ? grenze(festerPunkt, 0, 1) * VA : VA + grenze(festerPunkt - 1, 0, 1) * WA) : scrollAnteil();
    if (festerPunkt !== null) stelle = roh;
    else { stelle += (roh - stelle) * (1 - Math.exp(-dt / NACHLAUF)); if (Math.abs(roh - stelle) < 0.0002 * VA) stelle = roh; }
    var pRoh = Math.min(1, roh / VA), p = Math.min(1, stelle / VA), w = grenze((stelle - VA) / WA, 0, 1);
    pruefeVideo();
    if (!lichtWarmBis) lichtWarmBis = zeit + LICHT_VORWAERMEN;
    zeichneVideo(p, pRoh);
    zeichneAnfang(p);
    zeichneEnde(p, w, zeit < lichtWarmBis ? 0.03 : 0.002);
    zeichneWege(w);
    zeichneFuss(p);
  }


  /* ===== 5. Start ===== */
  /* Wie weit ist das Video (readyState 0: nichts, 1: Eckdaten, 2: erstes Bild)? Nachgesehen wird bei seinen Ereignissen, damit es so früh wie möglich
     losgeht, und zusätzlich bei jedem Bild im Takt: Die Ereignisse können verpasst werden (Regel A.10).
     spulbar folgt dem Video in beide Richtungen. Verliert es seine Eckdaten wieder (es lädt nach einem Fehler neu, oder das Handy hat im Hintergrund
     aufgeräumt), ruht das Spulen, bis sie wieder da sind. Bis 03.12.2026 spulte die Seite dann weiter ins Leere, und der Takt blieb mit einem Fehler stehen. */
  function pruefeVideo() {
    var eckdaten = film.readyState >= 1;
    if (spulbar !== eckdaten) {
      spulbar = eckdaten; springt = false; gezeigt = -1;
      /* Decoder vorwärmen: einmal ein Bild kurz nach dem Anfang dekodieren (sieht aus wie das erste), danach zurück zum Ziel */
      if (spulbar && festerPunkt === null) springe(0.25);
    }
    if (!bereit && film.readyState >= 2) {
      bereit = true; messe();
      document.documentElement.setAttribute('data-geladen', 'ja');   // Zeichen für die Leiste (js/leiste.js) und die Prüfhilfen: Das Video ist bereit
    }
  }
  film.addEventListener('loadedmetadata', pruefeVideo);
  film.addEventListener('loadeddata', pruefeVideo);
  messe();
  waehleFassung();
  window.addEventListener('resize', messe);
  window.addEventListener('resize', waehleFassung);   // Handy gedreht oder Fenster vom Quer- ins Hochformat gezogen
  if (window.ResizeObserver) new ResizeObserver(messe).observe(karte);
  window.requestAnimationFrame(takt);


  /* Der Titel schreibt sich beim Laden Buchstabe für Buchstabe (ihre Wahl vom 22.12.2026 nach einer Probe mit drei Bewegungen; davor stieg jede Zeile weich auf).
     Jede Zeile wird in zwei Teile zerlegt: was schon getippt ist, und den Rest. Der Rest steht durchsichtig an seinem Platz (css/startseite.css): So verschiebt
     sich nichts, und Vorleseprogramme und Suchmaschinen lesen jederzeit den ganzen Titel. Die Texte kommen aus dem HTML, die Dauer ergibt sich aus ihrer Länge.
     Getippt wird im Takt der Anzeige: Es beginnt mit dem ersten gezeichneten Bild und ruht, solange der Tab nicht zu sehen ist.
     Den Stand trägt data-tippen am Titel ("laeuft", dann "fertig"); daran hängen im CSS Satz und Knopf, die erst nach dem Titel kommen. */
  function tippeTitel() {
    var titel = hole('titel'), zeilen = [].slice.call(titel.querySelectorAll('.zeile'));
    if (!zeilen.length) return;
    /* Prüfbilder mit festem Punkt (?p=): Titel ohne Warten wie bis 22.12.2026, sonst entstünden die Aufnahmen mitten im Tippen */
    if (festerPunkt !== null) { aussage.style.setProperty('--titel-wartet', '0s'); return; }
    /* Ist der Titel schon zu sehen, bleibt er, wie er ist: Bei "Bewegung reduzieren" steht er sofort da, und kam das Skript sehr spät, steigt er schon von allein auf. */
    if (parseFloat(getComputedStyle(zeilen[0]).opacity) > 0.01) return;

    var zeichen = 0;
    var teile = zeilen.map(function (zeile) {
      var html = zeile.innerHTML, text = zeile.textContent, da = document.createTextNode(''), rest = document.createElement('span');
      rest.className = 'rest'; rest.textContent = text;
      zeile.textContent = ''; zeile.appendChild(da); zeile.appendChild(rest);
      zeichen += text.length;
      return { zeile: zeile, html: html, text: text, da: da, rest: rest, steht: 0 };
    });
    var marke = document.createElement('span'); marke.className = 'marke'; marke.setAttribute('aria-hidden', 'true');
    titel.setAttribute('data-tippen', 'laeuft');

    var beginn = 0, getippt = -1;
    function schritt() {
      var zeit = performance.now();   // nicht die Zeit, die der Browser dem Bild mitgibt: Beim allerersten Bild liegt sie rund 70 ms zurück, dann stünden schon zwei Buchstaben da (gemessen 22.12.2026)
      beginn = beginn || zeit;
      var n = Math.min(zeichen, Math.floor((zeit - beginn) / TIPPEN_JE_ZEICHEN));
      if (n !== getippt) {
        getippt = n;
        var davor = 0, aktuell = teile[0];
        teile.forEach(function (t) {
          var steht = grenze(n - davor, 0, t.text.length); davor += t.text.length;
          if (steht > 0) aktuell = t;
          if (steht !== t.steht) { t.steht = steht; t.da.data = t.text.slice(0, steht); t.rest.textContent = t.text.slice(steht); }
        });
        aktuell.rest.before(marke);   // bei jedem Buchstaben neu eingesetzt: So beginnt ihr Blinken von vorn, sie steht beim Tippen still und blinkt erst danach
      }
      if (n < zeichen) { window.requestAnimationFrame(schritt); return; }
      titel.setAttribute('data-tippen', 'fertig');
      /* Aufräumen: Die Schreibmarke geht, jede Zeile ist wieder genau das, was im HTML steht */
      window.setTimeout(function () { teile.forEach(function (t) { t.zeile.innerHTML = t.html; }); }, MARKE_BLEIBT);
    }

    /* Erst tippen, wenn die Schriften des Titels geladen sind: Beim allerersten Besuch erschienen die ersten Buchstaben sonst in der Ersatzschrift und sprängen um
       (die Schriften laden mit font-display: swap, css/grund.css). Bleibt eine Schrift aus, geht es nach SCHRIFT_ABWARTEN mit dem los, was da ist. */
    var begonnen = false;
    function beginne() { if (!begonnen) { begonnen = true; window.requestAnimationFrame(schritt); } }
    window.setTimeout(beginne, SCHRIFT_ABWARTEN);
    if (document.fonts && document.fonts.load) {
      Promise.all(zeilen.map(function (zeile) { var s = getComputedStyle(zeile); return document.fonts.load(s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily, zeile.textContent); })).then(beginne, beginne);
    } else beginne();
  }
  tippeTitel();


  /* Das Video überspringen: Die Seite springt ans Ende des Videos (dort ist das Bild schon dunkel), dann treten die vier Wege auf wie beim Scrollen
     von Hand, nur von selbst. Eine Fahrt durch das ganze Video war zu lang (6 Sekunden, verworfen am 03.12.2026).
     stelle wird beim Sprung mitgesetzt, sonst liefe das Video im Nachlauf einmal im Zeitraffer durch. Wer selbst scrollt, tippt oder eine Taste
     drückt, übernimmt wieder.
     Drei Wege führen hierher: der Knopf im ersten Bildschirm, "Überspringen" während der Fahrt (ihr Wunsch vom 21.12.2026) und die Tab-Taste,
     wenn sie den Abschnitt nach dem Video erreicht, bevor er zu sehen ist.
     Mitten in der Fahrt ist das Bild hell. Ein Sprung ins Dunkel wäre dort ein harter Schnitt: Zuerst fällt das Dunkel des Endes über die Szene (vorhang),
     dann erst springt die Seite. Der Vorhang läuft immer zu Ende, auch wenn das Mausrad noch nachläuft: Sonst bliebe ein Klick ohne Wirkung.
     fahrtNr zählt die Fahrten und jedes Eingreifen von Hand; unterwegs ist die Nummer der Fahrt, die gerade läuft. Solange sie läuft, beginnt keine zweite:
     Die Tab-Taste meldet sich bei jedem Halt im Abschnitt neu, die Fahrt begänne sonst jedes Mal von vorn. */
  var fahrtNr = 0, unterwegs = 0;
  function zuDenWegen(ereignis) {
    ereignis.preventDefault();
    var von = mass.oben + VA * mass.weg, bis = mass.oben + (VA + WA) * mass.weg, beginn = 0;
    if (window.scrollY >= bis || vorhang || (unterwegs && unterwegs === fahrtNr)) return;
    var diese = unterwegs = ++fahrtNr;
    if (wenigBewegung.matches || window.scrollY >= von || stelle / VA <= WANN.titelGeht[1]) { zumEnde(); return; }
    window.requestAnimationFrame(function faellt(zeit) {
      beginn = beginn || zeit;
      vorhang = weich(Math.min(1, (zeit - beginn) / VORHANG));
      if (vorhang < 1) window.requestAnimationFrame(faellt); else { beginn = 0; zumEnde(); }
    });

    function zumEnde() {
      window.scrollTo(0, wenigBewegung.matches ? bis : Math.max(von, window.scrollY));
      stelle = scrollAnteil(); vorhang = 0;
      if (wenigBewegung.matches) { unterwegs = 0; return; }
      von = window.scrollY;
      window.requestAnimationFrame(function schritt(zeit) {
        if (diese !== fahrtNr) return;
        beginn = beginn || zeit;
        var t = Math.min(1, (zeit - beginn) / WEGE_NACH_KLICK);
        window.scrollTo(0, von + (bis - von) * weich(t));
        if (t < 1) window.requestAnimationFrame(schritt); else unterwegs = 0;
      });
    }
  }
  hauptknopf.addEventListener('click', zuDenWegen);
  ueberspringen.addEventListener('click', zuDenWegen);
  /* Tab-Taste: Der Abschnitt nach dem Video steht im HTML gleich nach dem ersten Bildschirm. Erreicht ihn der Fokus, bevor er zu sehen ist, fährt die Seite dorthin.
     Mit der Maus kann das nicht geschehen: Solange der Abschnitt nicht bedienbar ist, nimmt er keine Klicks an. */
  wege.addEventListener('focusin', function (ereignis) { if (!wegeBedienbar) zuDenWegen(ereignis); });
  abwaerts.addEventListener('focus', function (ereignis) { if (!abwaertsBedienbar) zuDenWegen(ereignis); });
  /* Zeichen zum Weiterscrollen: sanft zum nächsten Abschnitt (bei "Bewegung reduzieren" ohne Fahrt). Ohne Skript springt der Link dorthin. */
  abwaerts.addEventListener('click', function (ereignis) {
    var ziel = document.querySelector(abwaerts.getAttribute('href'));
    if (!ziel) return;
    ereignis.preventDefault();
    window.scrollTo({ top: ziel.getBoundingClientRect().top + window.scrollY, behavior: wenigBewegung.matches ? 'auto' : 'smooth' });
  });
  /* Von Hand übernommen: Mausrad, Berührung, Taste. Die Tab-Taste zählt nicht dazu, sie scrollt nicht (und führt selbst zum Abschnitt, siehe oben). */
  ['wheel', 'touchstart', 'keydown'].forEach(function (art) { window.addEventListener(art, function (ereignis) { if (ereignis.key !== 'Tab') fahrtNr++; }, { passive: true }); });


  /* ===== 6. Zum Ablesen für die Prüfhilfen (js/pruefhilfen.js). Steuert nichts. ===== */
  window.CITECH = window.CITECH || {};
  window.CITECH.fahrt = {
    stand: function () { return { aufnahme: AUFNAHME, fassung: fassungName, stelle: stelle / VA, spulbar: spulbar, bereit: bereit, gezeigt: gezeigt, ziel: zielBild, springt: springt, sprungMs: sprungMs }; }
  };
})();
