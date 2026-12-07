/* CITECH AI · leiste.js
   Die Menü-Lasche im Kopf der Karte: rechnet ihre Form aus und klappt die Bereiche auf. Aussehen und Übergänge stehen in css/leiste.css,
   dieses Skript setzt nur Klassen und gemessene Maße.

   Das Skript steht für sich: Es braucht nur das HTML der Leiste (nav#menue mit den Worten und ihren Flächen, davor div#schleier)
   und kennt die übrige Seite nicht. Die Zahl der Bereiche steht nirgends fest: Sie ergibt sich aus dem HTML.

   Einen Bereich hinzufügen oder ändern (nur im HTML):
     <a href="..." aria-expanded="false" aria-controls="flaecheN">Wort</a>
     <div class="flaeche" id="flaecheN" inert> <ul> Unterpunkte </ul> <a class="vorschau"> Bild </a> </div>
   Form, Höhe und Abschluss von Bild und Schrift rechnet das Skript für jede Zahl von Unterpunkten selbst.

   Bedienung:
   Maus: Eine Fläche öffnet sich, sobald der Zeiger auf einem Wort zur Ruhe kommt. Solange er unterwegs ist, öffnet und wechselt nichts:
     Die Leiste lässt sich überfahren, ohne dass etwas aufblitzt, und der schräge Weg vom Wort ins Bild der offenen Fläche wechselt nicht
     zum Nachbarn (beides in der ersten Fassung mit reiner Wartezeit gemessen und verworfen). Ein Klick auf das Wort führt zur Seite des Bereichs.
   Tastatur: Fokus auf dem Wort öffnet, die Tabulator-Taste läuft in die Unterpunkte, Escape schließt.
   Finger: Es gibt kein Verweilen, ein Tippen führt gleich zur Seite des Bereichs. Im Hochformat gibt es die Leiste nicht:
     Dort öffnet der runde Knopf das Menü fürs Handy (eigener Abschnitt unten), gebaut aus denselben Bereichen und Unterpunkten.

   Prüfung mit echter Maus und Tastatur, ohne Fenster: node pruefung/menue_test.mjs <chrome|edge> <ausgabeordner außerhalb des Projekts> */
(function () {
  'use strict';
  var menue = document.getElementById('menue');
  if (!menue) return;
  var PRUEF = window.CITECH_PRUEF || {};   // Prüfhilfen aus js/pruefhilfen.js (?offen=, ?ohnewarm); auf der fertigen Website gibt es sie nicht


  /* ===== Einstellungen (Zeiten in Millisekunden) =====
     Wie schnell die Leiste reagiert. Die Dauer der Überblendung selbst steht im CSS (--blende in css/leiste.css). */
  var ZEIT = {
    oeffnen: 120,      // so lange muss der Zeiger auf einem Wort gewesen sein, bevor sich sein Bereich öffnet
    wechseln: 70,      // dasselbe, wenn schon ein Bereich offen ist (Wechsel zum Nachbarn)
    blick: 50,         // so oft wird nachgesehen, ob der Zeiger ruht
    schliessen: 240,   // so lange bleibt die Fläche nach dem Verlassen stehen, damit ein kleiner Ausrutscher sie nicht schließt
    abkuehlen: 1200,   // so lange bleiben die offenen Formen nach dem Verlassen der Leiste vorbereitet
    rollRuhe: 200,     // so lange ruhen die offenen Formen nach jeder Scroll-Bewegung
    warmSpaetestens: 4000   // Vorbereiten nach dem Laden: beginnt, sobald die Seite "geladen" meldet, spätestens nach dieser Zeit
  };
  var RUHE_WEG = 5;        // der Zeiger "ruht", wenn er sich zwischen zwei Blicken höchstens so viele Pixel bewegt hat
  var WARM_BILDER = 90;    // Vorbereiten nach dem Laden: so viele flüssige Bilder lang (ein Bild unter 40 ms zählt als flüssig)


  /* ===== Elemente =====
     Fünf Formen bei vier Bereichen, jede für sich EINE Kontur: Nummer 0 ist die geschlossene Lasche (steht im HTML, Klasse "zu"),
     danach je Bereich die Lasche samt seiner Fläche (Klasse "offen", hier angelegt). Jede Form hat einen Schatten und zwei
     deckungsgleiche Lagen mit derselben Maske: Unschärfe (glaeser) und Tönung (toene). */
  var bezug = menue.closest('.fest') || document.documentElement;   // der feste Rahmen: Auf ihn bezogen liegen alle Kanten auf ganzen Gerätepixeln
  var karte = menue.closest('.karte');
  var schleier = document.getElementById('schleier');
  var worte = [].slice.call(menue.querySelectorAll(':scope > a')), flaechen = [].slice.call(menue.querySelectorAll('.flaeche'));
  ['schatten', 'glas', 'ton'].forEach(function (art) {
    var zu = menue.querySelector('.' + art + '.zu'), formen = '';
    worte.forEach(function () { formen += '<span class="' + art + ' offen" aria-hidden="true"></span>'; });
    zu.insertAdjacentHTML('afterend', formen);
  });
  var glaeser = [].slice.call(menue.querySelectorAll('.glas')), toene = [].slice.call(menue.querySelectorAll('.ton')), schatten = [].slice.call(menue.querySelectorAll('.schatten'));
  var flaecheHoch = flaechen.map(function () { return 0; });   // Höhe der Flächen, für die Reihenfolge der Unschärfe beim Wechsel


  /* ===== Form der Lasche =====
     EINE Kontur für die Glasfläche (Maske). Alle Kanten liegen auf ganzen Gerätepixeln; links und rechts wird gleich gerechnet.
     Eine helle Linie an der Kante gibt es seit 06.12.2026 nicht mehr (ihr Wunsch: "die schatten reichen doch vollkommen aus"). Sie war eine Linie auf der Kontur,
     deren äußere Hälfte die Maske abschnitt; die Maske schnitt links und rechts verschieden viel ab (gemessen: in 7 von 8 Fenstergrößen ungleich hell).
     Soll je wieder eine Linie her: als eigene Form ganz innerhalb der Kontur zeichnen, nie von der Maske beschneiden lassen.
     Wird nach jeder Größenänderung neu gerechnet und wenn die Schriften geladen sind (Breite des Menüs und Höhe der Flächen hängen an der Schrift). */
  var sonden = [0, 1].map(function () { var s = document.createElement('span'); s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; return s; });
  var leinwand = document.createElement('canvas').getContext('2d');   // nur zum Messen der Schrift
  function lasche() {
    menue.classList.add('geformt');
    var mb = menue.getBoundingClientRect(); if (!mb.width) return;        // Hochformat: Menü ist ausgeblendet
    var fb = bezug.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    var rund = parseFloat(getComputedStyle(schatten[0]).borderBottomLeftRadius) || 20;
    function pixel(v, v0) { return Math.round((v0 + v) * d) / d - v0; }
    function raster(y) { return Math.round((y - fb.top) * d) / d + fb.top; }   // eine Höhe im Fenster auf ganze Gerätepixel legen
    function z(v) { return v.toFixed(2); }
    /* Bild und Schrift schließen genau ab: Das CSS rückt das Bild nur ungefähr ein (der Browser rundet die Maße der Schrift je Größe anders,
       gemessen bis 1,8 px daneben). Hier wird nachgemessen: Zwei unsichtbare Sonden stehen kurz auf der Grundlinie des ersten Titels und der
       letzten Zeile, die Höhe der Großbuchstaben kommt aus der Schrift selbst. Oberkante des Bildes = Oberkante der Großbuchstaben,
       Unterkante = Grundlinie der letzten Zeile, beide auf ganzen Gerätepixeln (scharfe Kante). Die Höhe der Fläche ändert sich dadurch nicht. */
    flaechen.forEach(function (f) {
      var liste = f.querySelector('ul'), erster = f.querySelector('strong'), zeilen = f.querySelectorAll('ul span'), letzter = zeilen[zeilen.length - 1], bild = f.querySelector('.vorschau');
      if (!liste || !erster || !letzter || !bild) return;
      erster.insertBefore(sonden[0], erster.firstChild); letzter.appendChild(sonden[1]);
      var lb = liste.getBoundingClientRect(), grund1 = sonden[0].getBoundingClientRect().bottom, grund2 = sonden[1].getBoundingClientRect().bottom, stil = getComputedStyle(erster);
      erster.removeChild(sonden[0]); letzter.removeChild(sonden[1]);
      leinwand.font = stil.fontWeight + ' ' + stil.fontSize + ' ' + stil.fontFamily;
      var gross = leinwand.measureText('H').actualBoundingBoxAscent || parseFloat(stil.fontSize) * .7;
      bild.style.margin = (raster(grund1 - gross) - lb.top).toFixed(2) + 'px 0 ' + (lb.bottom - raster(grund2)).toFixed(2) + 'px';
    });
    var hoehen = flaechen.map(function (f) { return f.getBoundingClientRect().height; });
    /* Die Glasfläche einer offenen Form reicht 2 px weiter als ihre Kontur, damit die untere Kante sicher in ihr liegt */
    hoehen.forEach(function (h, i) { flaecheHoch[i] = h; glaeser[i + 1].style.setProperty('--f', (h + 2).toFixed(2) + 'px'); toene[i + 1].style.setProperty('--f', (h + 2).toFixed(2) + 'px'); });
    var masse = glaeser.map(function (glas) { return glas.getBoundingClientRect(); });
    glaeser.forEach(function (glas, i) {
      var gb = masse[i], ton = toene[i];
      var x0 = gb.left - fb.left, y0 = gb.top - fb.top;                    // Lage im festen Rahmen (unabhängig vom Scrollstand)
      var r = mb.left - gb.left, l = pixel(r, x0), re = pixel(gb.width - r, x0), u = pixel(i ? mb.height + hoehen[i - 1] : gb.height, y0);
      var R = Math.min(rund, u - r, (re - l) / 2);
      var weg = 'M' + z(l - r) + ' 0A' + z(r) + ' ' + z(r) + ' 0 0 1 ' + z(l) + ' ' + z(r) + 'V' + z(u - R) +
                'A' + z(R) + ' ' + z(R) + ' 0 0 0 ' + z(l + R) + ' ' + z(u) + 'H' + z(re - R) +
                'A' + z(R) + ' ' + z(R) + ' 0 0 0 ' + z(re) + ' ' + z(u - R) + 'V' + z(r) +
                'A' + z(r) + ' ' + z(r) + ' 0 0 1 ' + z(re + r) + ' 0';
      /* Die Form als Maske (ein einziges Bild), nicht als clip-path: Chromium schneidet mit clip-path nur die Farbe ab,
         die Unschärfe (backdrop-filter) bliebe als Rechteck stehen (30.11.2026 über hellem Prüfbild gesehen). */
      var bild = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + z(gb.width) + '" height="' + z(gb.height) +
                 '" viewBox="0 0 ' + z(gb.width) + ' ' + z(gb.height) + '"><path d="' + weg + 'Z"/></svg>') + '")';
      glas.style.webkitMaskImage = bild; glas.style.maskImage = bild; ton.style.webkitMaskImage = bild; ton.style.maskImage = bild;
      if (i) schatten[i].style.setProperty('--f', (u - mb.height).toFixed(2) + 'px');   // der Schatten endet genau an der Kontur
    });
  }


  /* ===== Vorbereiten der offenen Formen (Vorwärmen, Regel A.10) =====
     Die offenen Formen sind mitgezeichnet (Klasse "warm"), solange nach dem Laden vorbereitet wird (warmBilder) oder jemand an der Leiste ist (nah).
     Nach dem Verlassen bleiben sie noch kurz, damit ein kurzer Ausflug sie nicht ab- und wieder aufbaut.
     Solange die Seite scrollt, ruhen sie: Vier Unschärfen mehr kosten beim Scrollen rund 5 % der Bildwechsel des Videos
     (gemessen 02.12.2026: 1211 Bildwechsel in 16 s ohne, 1117 bis 1176 mit). Die nächste Bewegung des Zeigers in der Leiste holt sie wieder. */
  var nah = false, kuehlUhr = 0, rolltBis = 0;
  var warmBilder = PRUEF.ohneWarm ? -1 : 0;   // zählt die flüssigen Bilder nach dem Laden, -1 heißt: vorbei
  function waerme() { menue.classList.toggle('warm', warmBilder >= 0 || nah); }
  function naehe(da) {
    window.clearTimeout(kuehlUhr);
    if (da) { if (!PRUEF.ohneWarm && performance.now() >= rolltBis) { nah = true; waerme(); } }
    else kuehlUhr = window.setTimeout(function () { nah = false; waerme(); }, ZEIT.abkuehlen);
  }
  window.addEventListener('scroll', function () {
    rolltBis = performance.now() + ZEIT.rollRuhe;
    if (nah) { window.clearTimeout(kuehlUhr); nah = false; waerme(); }
  }, { passive: true });
  /* Nach dem Laden: mitzeichnen, bis genug flüssige Bilder gezeichnet sind. Gewartet wird, bis die Seite ihr schweres Material bereit meldet
     (data-geladen="ja" am html-Element, auf der Startseite setzt das js/startseite.js, sobald das Video bereit ist), höchstens aber warmSpaetestens. */
  var warmAnfang = 0, warmZuletzt = 0;
  function waermeVor(zeit) {
    if (!warmAnfang) warmAnfang = zeit;
    var dt = warmZuletzt ? zeit - warmZuletzt : 16; warmZuletzt = zeit;
    var soweit = document.documentElement.getAttribute('data-geladen') === 'ja' || zeit - warmAnfang > ZEIT.warmSpaetestens;
    if (soweit && dt < 40 && ++warmBilder > WARM_BILDER) { warmBilder = -1; waerme(); return; }
    window.requestAnimationFrame(waermeVor);
  }


  /* ===== Öffnen, Wechseln, Schließen =====
     zeige(nr) setzt nur Klassen, das Ein- und Ausblenden steht im CSS. nr ist die Nummer des Bereichs ab 0, -1 heißt: alles zu. */
  var offenNr = -1, geplant = null, uhr = 0, stumm = false, zx = 0, zy = 0;
  function maus(e) { return e.pointerType === 'mouse' || e.pointerType === 'pen'; }
  function merke(e) { zx = e.clientX; zy = e.clientY; if (!nah && maus(e)) naehe(true); }
  function vergiss() { window.clearTimeout(uhr); geplant = null; }
  function zeige(nr) {
    vergiss();
    if (nr === offenNr) return;
    var alt = offenNr; offenNr = nr;
    menue.classList.toggle('auf', nr >= 0); schleier.classList.toggle('da', nr >= 0);
    worte.forEach(function (wort, i) {
      var an = i === nr, glas = glaeser[i + 1];
      wort.classList.toggle('an', an); wort.setAttribute('aria-expanded', an ? 'true' : 'false');
      flaechen[i].classList.toggle('da', an); flaechen[i].inert = !an;
      toene[i + 1].classList.toggle('da', an); schatten[i + 1].classList.toggle('da', an);
      /* Unschärfe: Wo alte und neue Form übereinander liegen, ist immer eine ganz da (siehe CSS) */
      glas.classList.toggle('sofort', an && alt >= 0 && flaecheHoch[nr] < flaecheHoch[alt]);          // die neue Form ist kleiner: sofort da, die alte blendet aus
      glas.classList.toggle('bleibt', i === alt && nr >= 0 && flaecheHoch[nr] >= flaecheHoch[alt]);   // die neue Form ist größer oder gleich: die alte bleibt, bis die neue da ist
      glas.classList.toggle('da', an);
    });
  }
  /* plane(-1, ms) schließt nach ms. plane(nr, ms) öffnet Bereich nr, sobald der Zeiger ruht und mindestens ms auf dem Wort war. */
  function plane(nr, ms) {
    window.clearTimeout(uhr); geplant = nr;
    if (nr < 0) { uhr = window.setTimeout(function () { zeige(-1); }, ms); return; }
    var seit = performance.now(), bx = zx, by = zy;
    (function blick() {
      uhr = window.setTimeout(function () {
        var ruht = Math.abs(zx - bx) + Math.abs(zy - by) <= RUHE_WEG; bx = zx; by = zy;
        if (ruht && performance.now() - seit >= ms) zeige(nr); else blick();
      }, ZEIT.blick);
    })();
  }
  menue.addEventListener('pointermove', merke);
  worte.forEach(function (wort, i) {
    wort.addEventListener('pointerenter', function (e) { if (!maus(e)) return; merke(e); if (i === offenNr) vergiss(); else plane(i, offenNr < 0 ? ZEIT.oeffnen : ZEIT.wechseln); });
    wort.addEventListener('pointerleave', function (e) { if (maus(e) && geplant === i) vergiss(); });
  });
  flaechen.forEach(function (f) { f.addEventListener('pointerenter', vergiss); });
  menue.addEventListener('pointerenter', function (e) { if (maus(e)) naehe(true); if (geplant === -1) vergiss(); });
  menue.addEventListener('pointerleave', function (e) { if (!maus(e)) return; naehe(false); if (offenNr >= 0 || geplant !== null) plane(-1, ZEIT.schliessen); });
  menue.addEventListener('focusin', function (e) { naehe(true); var i = worte.indexOf(e.target); if (i >= 0 && !stumm && e.target.matches(':focus-visible')) zeige(i); });
  menue.addEventListener('focusout', function (e) {
    if (stumm || menue.contains(e.relatedTarget)) return;
    if (!menue.matches(':hover')) { naehe(false); zeige(-1); }
  });
  menue.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || offenNr < 0) return;
    stumm = true; worte[offenNr].focus(); stumm = false;                  // erst der Fokus zurück aufs Wort, dann schließen (die Fläche wird dabei unbedienbar)
    zeige(-1);
  });


  /* ===== Menü fürs Handy (07.12.2026) =====
     Im Hochformat öffnet der runde Knopf (button.menue-knopf) eine Fläche über die ganze Karte. Ihr Inhalt entsteht hier aus der Leiste:
     erste Ebene je Bereich eine Zeile; zweite Ebene je Bereich "Zurück", das Wort als Link zu seiner Seite, sein Bild und seine Unterpunkte; unten der Hauptknopf
     (aus a.aktion, entfällt auf der Seite, zu der er führt). So stehen Bereiche und Unterpunkte nur einmal im HTML.
     Was es nur hier gibt, steht als Text am Knopf im HTML: data-schliessen (Name des Knopfs, solange das Menü offen ist) und data-zurueck.
     Die Pfeile kommen aus den Symbolen der Seite (#pfeil-rechts, #pfeil-schraeg, #pfeil-links), das Kreuz im Knopf aus #kreuz.
     Schließen: der Knopf (jetzt ein Kreuz), Escape, ein Link im Menü, Drehen ins Querformat. Aussehen und Übergänge: css/leiste.css, "Menü fürs Handy". */
  var hmKnopf = document.querySelector('.menue-knopf'), hmLeiste = menue.closest('.leiste');
  if (hmKnopf && hmLeiste && karte) (function () {
    var wurzel = document.documentElement, hoch = window.matchMedia('(max-aspect-ratio: 1/1)');
    var nameAuf = hmKnopf.getAttribute('aria-label'), nameZu = hmKnopf.getAttribute('data-schliessen') || nameAuf;
    function zeichen(name, klasse, strich) {
      return '<span class="' + klasse + '" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="' + (strich || 1.4) +
             '" stroke-linecap="round" stroke-linejoin="round"><use href="#' + name + '"/></svg></span>';
    }
    function teil(tag, klasse) { var el = document.createElement(tag); el.className = klasse; return el; }

    var hm = teil('div', 'handymenue'), ebenen = teil('div', 'hm-ebenen'), start = teil('div', 'hm-ebene hm-start'), liste = teil('ul', 'hm-liste');
    hm.id = 'handymenue'; hm.inert = true;
    start.appendChild(liste); ebenen.appendChild(start); hm.appendChild(ebenen);
    var alle = [start], zeilen = [];
    worte.forEach(function (wort, i) {
      var hier = wort.hasAttribute('aria-current');
      var flaeche = document.getElementById(wort.getAttribute('aria-controls')), bild = flaeche && flaeche.querySelector('.vorschau img');
      /* erste Ebene: das kleine Bild, das Wort und ein Pfeil nach rechts (es geht eine Ebene tiefer, noch nicht zur Seite) */
      var li = document.createElement('li'), zeile = teil('button', 'hm-zeile'), name = teil('span', hier ? 'hm-wort an' : 'hm-wort');
      zeile.type = 'button'; name.textContent = wort.textContent;
      if (hier) zeile.setAttribute('aria-current', 'true');
      if (bild) { var klein = teil('span', 'hm-vorschau'); klein.appendChild(bild.cloneNode(true)); zeile.appendChild(klein); }
      zeile.appendChild(name); zeile.insertAdjacentHTML('beforeend', zeichen('pfeil-rechts', 'kreis'));
      li.appendChild(zeile); liste.appendChild(li); zeilen.push(zeile);
      /* zweite Ebene */
      var ebene = teil('div', 'hm-ebene'), zurueck = teil('button', 'hm-zurueck'), titel = teil('a', 'hm-titel'), unter = teil('ul', 'hm-liste hm-unter');
      zurueck.type = 'button'; zurueck.innerHTML = zeichen('pfeil-links', 'zeichen', 1.6); zurueck.appendChild(document.createTextNode(hmKnopf.getAttribute('data-zurueck') || ''));
      titel.href = wort.getAttribute('href'); titel.textContent = wort.textContent; titel.insertAdjacentHTML('beforeend', zeichen('pfeil-schraeg', 'kreis'));
      if (hier) titel.setAttribute('aria-current', wort.getAttribute('aria-current'));
      ebene.appendChild(zurueck); ebene.appendChild(titel);
      var gross = flaeche && flaeche.querySelector('.vorschau');
      if (gross) { gross = gross.cloneNode(true); gross.className = 'hm-bild'; ebene.appendChild(gross); }
      if (flaeche) [].forEach.call(flaeche.querySelectorAll('ul a'), function (a) {
        var punkt = document.createElement('li'), link = a.cloneNode(true), text = teil('span', 'hm-text');
        while (link.firstChild) text.appendChild(link.firstChild);
        link.className = 'hm-zeile'; link.appendChild(text); link.insertAdjacentHTML('beforeend', zeichen('pfeil-schraeg', 'kreis'));
        punkt.appendChild(link); unter.appendChild(punkt);
      });
      ebene.appendChild(unter); ebenen.appendChild(ebene); alle.push(ebene);
      zeile.addEventListener('click', function () { ebeneZeigen(i + 1); });
      zurueck.addEventListener('click', function () { ebeneZeigen(0); });
    });
    var aktion = hmLeiste.querySelector('.aktion');
    if (aktion && !aktion.hasAttribute('aria-current')) {
      var fuss = teil('div', 'hm-fuss'), knopf = teil('a', 'knopf');
      knopf.href = aktion.getAttribute('href'); knopf.textContent = aktion.textContent.trim(); knopf.insertAdjacentHTML('beforeend', zeichen('pfeil-rechts', 'rund', 1.6));
      fuss.appendChild(knopf); hm.appendChild(fuss);
    }
    hmLeiste.parentNode.insertBefore(hm, hmLeiste);   // vor der Leiste: Sie liegt darüber (z-index), Logo und Knopf bleiben zu sehen
    hmKnopf.setAttribute('aria-controls', hm.id); hmKnopf.setAttribute('aria-expanded', 'false');

    /* Ebene wechseln. Der Fokus geht mit (Vorleseprogramme, Tastatur): in der zweiten Ebene auf "Zurück", zurück in der ersten auf die Zeile, von der man kam. */
    var jetzt = 0;
    function ebeneZeigen(nr, ohneFokus) {
      var von = jetzt; jetzt = nr;
      alle.forEach(function (e, i) { e.classList.toggle('da', i === nr); e.inert = i !== nr; });
      alle[nr].scrollTop = 0;
      if (ohneFokus) return;
      var ziel = nr ? alle[nr].querySelector('.hm-zurueck') : zeilen[Math.max(von - 1, 0)];
      if (ziel) ziel.focus({ preventScroll: true });
    }
    /* Öffnen: Ist die Karte schon ein Stück aus dem Bild gescrollt, rückt die Seite sie erst ganz ins Bild (die Fläche deckt genau die Karte).
       Was hinter der Fläche liegt, nimmt solange keine Tastatur an (inert); Logo und die Knöpfe oben bleiben bedienbar. */
    var stumm = [];
    function oeffnen() {
      var kb = karte.getBoundingClientRect();
      if (kb.top < 0) window.scrollBy(0, kb.top - (parseFloat(getComputedStyle(karte.parentNode).paddingTop) || 0));
      ebeneZeigen(0, true);
      hm.inert = false; hm.classList.add('da'); hmLeiste.classList.add('hm-offen'); wurzel.classList.add('hm-offen');
      hmKnopf.setAttribute('aria-expanded', 'true'); hmKnopf.setAttribute('aria-label', nameZu);
      stumm = [].filter.call(karte.children, function (el) { return el !== hm && el !== hmLeiste; });
      // dazu auf jeder Stufe von der Karte bis zum body alles daneben: die Bildschirme darunter und der Seitenfuß außerhalb von main (seit 07.12.2026)
      for (var teil = karte.parentNode; teil && teil.parentNode && teil !== document.body; teil = teil.parentNode) {
        stumm = stumm.concat([].filter.call(teil.parentNode.children, function (el) { return el !== teil; }));
      }
      stumm = stumm.filter(function (el) { return !el.inert && el.tagName !== 'SCRIPT'; });
      stumm.forEach(function (el) { el.inert = true; });
      if (zeilen[0]) zeilen[0].focus({ preventScroll: true });
    }
    function schliessen(fokus) {
      if (!hm.classList.contains('da')) return;
      hm.classList.remove('da'); hm.inert = true; hmLeiste.classList.remove('hm-offen'); wurzel.classList.remove('hm-offen');
      hmKnopf.setAttribute('aria-expanded', 'false'); hmKnopf.setAttribute('aria-label', nameAuf);
      stumm.forEach(function (el) { el.inert = false; }); stumm = [];
      if (fokus) hmKnopf.focus({ preventScroll: true });
    }
    hmKnopf.addEventListener('click', function () { if (hm.classList.contains('da')) schliessen(true); else oeffnen(); });
    hm.addEventListener('click', function (e) { if (e.target.closest('a')) schliessen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') schliessen(true); });
    function gedreht() { if (!hoch.matches) schliessen(false); }
    if (hoch.addEventListener) hoch.addEventListener('change', gedreht); else hoch.addListener(gedreht);
    /* Zurück mit dem Browser auf eine Seite, die noch im Speicher lag: Das Menü ist zu */
    window.addEventListener('pageshow', function (e) { if (e.persisted) schliessen(false); });
  })();


  /* ===== Start ===== */
  lasche();
  window.addEventListener('resize', lasche);
  if (window.ResizeObserver) { if (karte) new ResizeObserver(lasche).observe(karte); new ResizeObserver(lasche).observe(menue); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(lasche);
  if (PRUEF.offen != null) zeige(PRUEF.offen - 1);
  waerme();
  if (warmBilder >= 0) window.requestAnimationFrame(waermeVor);
})();
