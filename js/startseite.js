/* CITECH AI · startseite.js
   Die Fahrt der Startseite: Beim Scrollen spult das Video vor und zurück, die Ebenen davor blenden ein und aus,
   am Ende wird das Video zur kleinen Fläche, daneben erscheinen die vier Wege.

   Aufbau dieser Datei:
     1. Einstellungen   alles, was man verstellen kann (Aufnahme, Drehbuch mit allen Zeitpunkten)
     2. Elemente und Maße
     3. Video           welches Bild gehört zu welcher Scroll-Stelle, Spulen
     4. Zeichnen        je Bild der Anzeige: Scroll-Stelle lesen, weich nachführen, Ebenen setzen
     5. Start
     6. Zum Ablesen für die Prüfhilfen

   Grundsätze (Regel A.10, gemessen): Beim Scrollen ändern sich nur Deckkraft und transform, nie Layout-Größe, Filter oder Masken.
   Solange das Video spult, wird es nie verkleinert oder verschoben; es schrumpft erst, wenn es auf seinem letzten Bild steht.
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
     GRENZEN: die vier gespielten Abschnitte der Aufnahme in Sekunden (Bild für Bild bestimmt):
              1 Papier · 2 aufstehen und durch die Tür · 3 Büro und Papierkorb · 4 zum Platz und hinsetzen.
              Bei 17,6 s sitzt er am Platz, vor ihm der Bildschirm mit dem Licht: Auf diesem Bild bleibt das Video stehen und schrumpft (seit 06.12.2026).
              Der fünfte Abschnitt der Aufnahme (Fahrt in den Bildschirm, bis 20,0 s) wird nicht mehr gespielt; er steckt noch in den Videodateien.
     Wo der Mann waagerecht im Bild ist (für den Ausschnitt im Hochformat), steht in werkzeuge/hochvideo.py (SCHWENK): Der Ausschnitt ist ins Video gerechnet. */
  var AUFNAHME = 'seedance';
  var GRENZEN = [0, 5.8, 9.8, 13.2, 17.6];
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
     STATIONEN: Bis zur ersten Station hebt sich nur das Dunkel, zwischen den Stationen läuft je einer der vier Abschnitte der Aufnahme, nach der letzten steht das Schlussbild.
     Innerhalb eines Abschnitts richtet sich das Tempo nach der gemessenen Bewegung im Bild (bahn in den Daten). */
  var STATIONEN = [0.06, 0.29, 0.50, 0.70, 0.92];
  var WANN = {
    dunkelHebtSich: [0, 0.06],     // erster Scroll: Das Dunkel hebt sich, das Bild kommt aus dem fast Schwarzen
    hinterzimmer:   [0.06, 0.29],  // im Hinterzimmer wird es gleichmäßig noch etwas heller
    insHelle:       [0.30, 0.49],  // durch die Tür ins helle Büro: Dunkel und Schein oben gehen ganz
    titelGeht:      [0.32, 0.43],  // Titel, Text, Knopf und die ruhige Zone gehen, wenn er aufsteht
    hinweisGeht:    [0, 0.035]     // der Scroll-Hinweis
  };
  /* Wie dunkel das Bild ist (Deckkraft der Ebene .dunkel). Der Anfangswert steht im CSS (.dunkel in css/startseite.css, 87 %) und wird von dort gelesen. */
  var DUNKEL = { nachErstemScroll: 0.45, endeHinterzimmer: 0.35 };   // im hellen Büro: 0
  var TITEL_HEBT_SICH = 3;        // beim Gehen wandert der Titel so viele Prozent der Kartenhöhe nach oben

  /* Drehbuch, Teil 2: Das Video schrumpft, die vier Wege treten auf (0 = Video zu Ende, 1 = alles steht). */
  var WEGE_WANN = {
    videoSchrumpft: [0, 0.58],    // das Video wird zur kleinen Fläche links (Lage und Größe: .film-ziel im CSS)
    licht:        [0.12, 0.62],   // das Licht hinter den Kacheln blendet ein
    frage:        [0.34, 0.68],   // die Frage unter dem Video
    ersteKachel:  [0.40, 0.76],   // die erste Kachel ...
    versatz:      0.07,           // ... jede weitere so viel später
    bedienbarAb:  0.7             // ab hier lassen sich die Kacheln anklicken
  };
  var FRAGE_KOMMT_VON = 2.2, KACHEL_KOMMT_VON = 2.4;   // sie kommen so viele Prozent der Kartenhöhe von unten (wird in messe() auf ganze Bildpunkte gerundet)

  var WEGE_NACH_KLICK = 1400;     // Millisekunden: So lange dauern Schrumpfen und Auftritt der vier Wege nach dem Klick auf den Knopf im ersten Bildschirm
  var SPRUNG_BLENDE = 450;        // Millisekunden: So lange blendet nach diesem Klick der erste Bildschirm aus (siehe zuDenWegen)
  var NACHLAUF = 160;             // Millisekunden: So weich gleitet die Bewegung dem Scrollen nach


  /* ===== 2. Elemente und Maße ===== */
  function hole(id) { return document.getElementById(id); }
  var geschichte = hole('geschichte'), karte = hole('karte'), film = hole('film');
  var filmrahmen = hole('filmrahmen'), filminnen = hole('filminnen'), filmziel = hole('filmziel');
  var dunkel = hole('dunkel'), oben = hole('oben'), himmel = hole('himmel'), ruhe = hole('ruhe'), aussage = hole('aussage'), hinweis = hole('hinweis');
  var lichtwege = hole('lichtwege');
  var wege = hole('wege'), frage = hole('frage'), kacheln = [].slice.call(wege.querySelectorAll('.kachel'));
  var weit = hole('weit');
  var hoch = window.matchMedia('(max-aspect-ratio: 1/1)');   // Hochformat, dieselbe Bedingung wie in den Stil-Dateien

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

  /* Maße einmal messen, nicht in jedem Bild: Anfang und Länge des Scrollwegs, Breite und Höhe der Karte,
     ziel: wohin das Video am Ende schrumpft (Lage in der Karte, Breite, Höhe und Rundung von .film-ziel; die Kanten auf ganzen Bildpunkten des Geräts),
     fb und fh: Breite und Höhe des Videos selbst (im Querformat die der Karte, im Hochformat ragt es links und rechts über die Karte hinaus) */
  var mass = { oben: 0, weg: 1, kw: 1, kh: 1, fb: 1, fh: 1, frageWeg: 0, kachelWeg: 0, ziel: { x: 0, y: 0, b: 1, h: 1, rund: 0 } };
  /* Wege von Frage und Kacheln in Pixeln, auf ganze Bildpunkte des Geräts gerundet. Grund: Der Browser rastert die Schrift einer bewegten
     Ebene nur einmal, und zwar dort, wo sie zuerst steht. Beginnt sie auf einem Bruchteil eines Bildpunkts (2,2 % von 686 Pixeln sind 15,09),
     bleibt die Schrift auch am Ziel unscharf. Mit einem ganzen Weg liegen Anfang und Ziel beide auf ganzen Bildpunkten (gemessen 02.12.2026). */
  function ganzePixel(prozentDerHoehe, hoehe) { var d = window.devicePixelRatio || 1; return Math.round(prozentDerHoehe / 100 * hoehe * d) / d; }
  function messe() {
    var r = geschichte.getBoundingClientRect(), k = karte.getBoundingClientRect(), z = filmziel.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    function kante(v) { return Math.round(v * d) / d; }
    function vomFilm(v, karte) { return v && Math.abs(v - karte) >= 1 ? v : Math.max(1, karte); }   // offsetWidth rundet auf ganze Pixel: Füllt das Video die Karte, gilt ihr genaues Maß
    mass = { oben: r.top + window.scrollY, weg: Math.max(1, r.height - window.innerHeight), kw: Math.max(1, k.width), kh: Math.max(1, k.height),
             fb: vomFilm(film.offsetWidth, k.width), fh: vomFilm(film.offsetHeight, k.height),
             frageWeg: ganzePixel(FRAGE_KOMMT_VON, k.height), kachelWeg: ganzePixel(KACHEL_KOMMT_VON, k.height),
             ziel: { x: kante(z.left) - k.left, y: kante(z.top) - k.top, b: Math.max(1, kante(z.right) - kante(z.left)), h: Math.max(1, kante(z.bottom) - kante(z.top)),
                     rund: parseFloat(getComputedStyle(filmziel).borderTopLeftRadius) || 0 } };
  }
  function scrollAnteil() { return grenze((window.scrollY - mass.oben) / mass.weg, 0, 1); }

  /* Einen Stil nur setzen, wenn er sich geändert hat (die meisten Werte bleiben von Bild zu Bild gleich) */
  function setze(el, eigenschaft, wert) {
    var gesetzt = el.citechGesetzt || (el.citechGesetzt = {});
    if (gesetzt[eigenschaft] !== wert) { el.style[eigenschaft] = wert; gesetzt[eigenschaft] = wert; }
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
    if (p >= STATIONEN[ende]) return Math.min(letzt, Math.round(GRENZEN[ende] * BILDER_JE_SEKUNDE));   // das Schlussbild: Ende des letzten gespielten Abschnitts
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

  /* Erster Bildschirm: fast schwarz, im Hinterzimmer gedämpft, im hellen Büro ganz weg. Titel und ruhige Zone gehen, wenn er aufsteht.
     blende (1 bis 0): nur nach dem Klick auf den Knopf im ersten Bildschirm. Der erste Bildschirm blendet dann aus, statt hart zu verschwinden (siehe zuDenWegen). */
  var gescrollt = false;
  function zeichneAnfang(p, blende) {
    var d = dunkelAnfang - (dunkelAnfang - DUNKEL.nachErstemScroll) * weich(zwischen(p, WANN.dunkelHebtSich))
                         - (DUNKEL.nachErstemScroll - DUNKEL.endeHinterzimmer) * zwischen(p, WANN.hinterzimmer)
                         - DUNKEL.endeHinterzimmer * weich(zwischen(p, WANN.insHelle));
    setze(dunkel, 'opacity', Math.max(0.002, d, dunkelAnfang * blende).toFixed(3));
    setze(himmel, 'opacity', Math.max(0.002, 1 - weich(zwischen(p, WANN.insHelle)), blende).toFixed(3));
    var weg = weich(zwischen(p, WANN.titelGeht));
    setze(aussage, 'opacity', Math.max(0.002, 1 - weg, blende).toFixed(3));
    setze(aussage, 'transform', 'translate3d(0,' + (-weg * TITEL_HEBT_SICH).toFixed(2) + 'cqh,0)');
    setze(ruhe, 'opacity', Math.max(0.002, 1 - weg, blende).toFixed(3));
    if (!gescrollt && window.scrollY > 4) gescrollt = true;
    setze(hinweis, 'opacity', (gescrollt || p > 0.01) ? Math.max(0.002, 1 - zwischen(p, WANN.hinweisGeht)).toFixed(3) : '1');
  }

  /* Ende des Videos: Es steht auf seinem letzten Bild und wird zur kleinen Fläche neben den vier Wegen (von ihr gewählt am 06.12.2026).
     Der Rahmen (.film-rahmen) wandert an den Platz von .film-ziel und wird so breit und hoch wie er; nur transform, kein Layout.
     Hat das Ziel eine andere Form als die Karte (Hochformat: ein kleines Bild im Format des Videos), würde das Bild dabei gestaucht: Die innere Hülle (.film-innen)
     gleicht das aus, das Bild bleibt unverzerrt und füllt die Fläche gerade eben (wie object-fit: cover, gerechnet auf das ganze Video). Die Rundung wächst mit und wird gegen die Verkleinerung gerechnet,
     damit sie am Ziel so groß ist wie die der Kacheln. Der dunkle Verlauf von oben (.oben) geht, sonst läge er über der oberen Hälfte der kleinen Fläche.
     Das Licht hinter den Kacheln liegt unter dem Video und blendet ein, während das Video den Platz freigibt. */
  function zeichneEnde(w) {
    var t = weich(zwischen(w, WEGE_WANN.videoSchrumpft)), z = mass.ziel;
    var sx = 1 + (z.b / mass.kw - 1) * t, sy = 1 + (z.h / mass.kh - 1) * t, fuellt = 1 + (Math.max(z.b / mass.fb, z.h / mass.fh) - 1) * t;
    setze(filmrahmen, 'transform', 'translate3d(' + (z.x * t).toFixed(2) + 'px,' + (z.y * t).toFixed(2) + 'px,0) scale(' + sx.toFixed(5) + ',' + sy.toFixed(5) + ')');
    setze(filminnen, 'transform', 'scale(' + (fuellt / sx).toFixed(5) + ',' + (fuellt / sy).toFixed(5) + ')');
    setze(filmrahmen, 'borderRadius', (z.rund * t / sx).toFixed(2) + 'px / ' + (z.rund * t / sy).toFixed(2) + 'px');
    setze(oben, 'opacity', grenze(1 - t, 0.002, 0.998).toFixed(3));
    setze(lichtwege, 'opacity', grenze(weich(zwischen(w, WEGE_WANN.licht)), 0.002, 0.998).toFixed(3));
  }

  /* Die vier Wege: erst die Frage, dann die Kacheln kurz nacheinander. Nur Deckkraft und ein kleines Stück nach oben (Weg in ganzen Bildpunkten, siehe messe). */
  function zeichneWege(w) {
    var tf = weich(zwischen(w, WEGE_WANN.frage));
    setze(frage, 'opacity', grenze(tf, 0.002, 0.998).toFixed(3));
    setze(frage, 'transform', 'translate3d(0,' + ((1 - tf) * mass.frageWeg).toFixed(3) + 'px,0)');
    for (var i = 0; i < kacheln.length; i++) {
      var tk = weich(teil(w, WEGE_WANN.ersteKachel[0] + i * WEGE_WANN.versatz, WEGE_WANN.ersteKachel[1] + i * WEGE_WANN.versatz));
      setze(kacheln[i], 'opacity', grenze(tk, 0.002, 0.998).toFixed(3));
      setze(kacheln[i], 'transform', 'translate3d(0,' + ((1 - tk) * mass.kachelWeg).toFixed(3) + 'px,0)');
    }
    setze(wege, 'pointerEvents', w > WEGE_WANN.bedienbarAb ? 'auto' : 'none');
  }

  /* Unterer Rand: Der Strich auf der Linie wächst mit dem Video */
  function zeichneFuss(p) { setze(weit, 'transform', 'scaleX(' + Math.max(0.001, p).toFixed(4) + ')'); }

  /* Der Takt: einmal je Bild der Anzeige.
     roh und stelle: Anteil am ganzen Scrollweg, wie er wirklich steht und weich nachgeführt. Daraus p für das Video (0 bis 1) und w für den Auftritt der vier Wege (0 bis 1).
     Prüfhilfe ?p=: fester Punkt statt Scrollen, 0 bis 1 ist das Video, 1 bis 2 der Auftritt der vier Wege. */
  var festerPunkt = PRUEF.p != null ? PRUEF.p : null;
  var stelle = 0, letzteZeit = 0, sprungZeit = 0;   // sprungZeit: Zeitpunkt des Klicks auf den Knopf im ersten Bildschirm (0: keiner)
  /* Vorwärmen der Grafikkarte: Der Browser übersetzt das Zeichenprogramm (Shader) für das verkleinerte, runde Video erst in dem Augenblick, in dem er es zum
     ersten Mal so zeichnet. Das dauerte genau dort, wo das Schrumpfen beginnt, einmalig rund 160 ms: ein sichtbarer Ruck (gemessen 06.12.2026 mit einem Trace,
     Wartezeit in SkiaOutputSurfaceImplOnGpu::FinishPaintRenderPass). Darum zeichnet die Seite das Video einmal vorab ein kleines Stück verkleinert: für
     VORWAERMEN.bilder Bilder, gleich nachdem sein erstes Bild gezeichnet ist, und nur solange der erste Bildschirm noch dunkel ist (dort fällt es nicht auf).
     w: Stelle im Auftritt, die dabei gezeichnet wird; unter etwa 0.04 reicht die Verkleinerung nicht, der Ruck bleibt.
     Grenze: Startet der Browser erst mit dieser Seite (so misst pruefung/fluessig_unsichtbar.py), greift das Vorwärmen nicht, dort bleibt ein Bild von 80 ms.
     Läuft der Browser schon und öffnet dann die Seite, ist die Stelle glatt (Edge und Chrome, längstes Bild um 30 ms). */
  var VORWAERMEN = { bilder: 3, w: 0.07 }, vorwaermen = 0;
  function takt(zeit) {
    window.requestAnimationFrame(takt);   // zuerst das nächste Bild bestellen: Wirft unten einmal etwas einen Fehler, läuft die Seite beim nächsten Bild weiter
    var dt = letzteZeit ? Math.min(80, zeit - letzteZeit) : 16; letzteZeit = zeit;
    var roh = festerPunkt !== null ? (festerPunkt <= 1 ? grenze(festerPunkt, 0, 1) * VA : VA + grenze(festerPunkt - 1, 0, 1) * WA) : scrollAnteil();
    if (festerPunkt !== null) stelle = roh;
    else { stelle += (roh - stelle) * (1 - Math.exp(-dt / NACHLAUF)); if (Math.abs(roh - stelle) < 0.0002 * VA) stelle = roh; }
    var pRoh = Math.min(1, roh / VA), p = Math.min(1, stelle / VA), w = grenze((stelle - VA) / WA, 0, 1);
    var blende = sprungZeit ? Math.max(0, 1 - (zeit - sprungZeit) / SPRUNG_BLENDE) : 0;
    if (!blende) sprungZeit = 0;
    pruefeVideo();
    zeichneVideo(p, pRoh);
    zeichneAnfang(p, blende);
    if (vorwaermen > 0) vorwaermen--;
    zeichneEnde(vorwaermen > 0 && p < WANN.hinweisGeht[1] ? Math.max(w, VORWAERMEN.w) : w);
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
      if (!film.requestVideoFrameCallback) vorwaermen = VORWAERMEN.bilder + 1;
      document.documentElement.setAttribute('data-geladen', 'ja');   // Zeichen für die Leiste (js/leiste.js) und die Prüfhilfen: Das Video ist bereit
    }
  }
  film.addEventListener('loadedmetadata', pruefeVideo);
  film.addEventListener('loadeddata', pruefeVideo);
  /* Vorwärmen (siehe VORWAERMEN) beginnt, sobald der Browser meldet, dass er ein Bild des Videos wirklich gezeichnet hat. Vorher zeichnet er noch das
     Standbild (poster), und das Vorwärmen liefe ins Leere. Browser ohne diese Meldung: sobald das erste Bild geladen ist (siehe pruefeVideo). */
  if (film.requestVideoFrameCallback) film.requestVideoFrameCallback(function () { vorwaermen = VORWAERMEN.bilder + 1; });
  messe();
  waehleFassung();
  window.addEventListener('resize', messe);
  window.addEventListener('resize', waehleFassung);   // Handy gedreht oder Fenster vom Quer- ins Hochformat gezogen
  if (window.ResizeObserver) new ResizeObserver(messe).observe(karte);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(messe);   // der Platz des kleinen Videos hängt an der Höhe der Frage, also an der Schrift
  window.requestAnimationFrame(takt);


  /* Der Knopf im ersten Bildschirm überspringt das Video: Die Seite springt ans Ende des Videos, der erste Bildschirm blendet dabei kurz aus (SPRUNG_BLENDE,
     sonst stünde von einem Bild aufs nächste das helle Büro da), dann schrumpft das Video und die vier Wege treten auf wie beim Scrollen von Hand, nur von selbst. Eine Fahrt durch das ganze Video war zu lang (6 Sekunden, verworfen am 03.12.2026).
     stelle wird beim Sprung mitgesetzt, sonst liefe das Video im Nachlauf einmal im Zeitraffer durch. Wer selbst scrollt, tippt oder eine Taste
     drückt, übernimmt wieder. */
  var fahrtNr = 0, wenigBewegung = window.matchMedia('(prefers-reduced-motion: reduce)');
  function zuDenWegen(ereignis) {
    ereignis.preventDefault();
    var von = mass.oben + VA * mass.weg, bis = mass.oben + (VA + WA) * mass.weg, beginn = 0, diese = ++fahrtNr;
    if (window.scrollY >= bis) return;
    if (!wenigBewegung.matches && window.scrollY < von) sprungZeit = performance.now();   // der erste Bildschirm blendet aus, statt hart zu verschwinden
    window.scrollTo(0, wenigBewegung.matches ? bis : Math.max(von, window.scrollY));
    stelle = scrollAnteil();
    if (wenigBewegung.matches) return;
    von = window.scrollY;
    window.requestAnimationFrame(function schritt(zeit) {
      if (diese !== fahrtNr) return;
      beginn = beginn || zeit;
      var t = Math.min(1, (zeit - beginn) / WEGE_NACH_KLICK);
      window.scrollTo(0, von + (bis - von) * weich(t));
      if (t < 1) window.requestAnimationFrame(schritt);
    });
  }
  hole('hauptknopf').addEventListener('click', zuDenWegen);
  ['wheel', 'touchstart', 'keydown'].forEach(function (art) { window.addEventListener(art, function () { fahrtNr++; }, { passive: true }); });


  /* ===== 6. Zum Ablesen für die Prüfhilfen (js/pruefhilfen.js). Steuert nichts. ===== */
  window.CITECH = window.CITECH || {};
  window.CITECH.fahrt = {
    stand: function () { return { aufnahme: AUFNAHME, fassung: fassungName, stelle: stelle / VA, spulbar: spulbar, bereit: bereit, gezeigt: gezeigt, ziel: zielBild, springt: springt, sprungMs: sprungMs }; }
  };
})();
