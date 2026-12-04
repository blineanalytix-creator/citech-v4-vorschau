/* CITECH AI · erstgespraech.js
   Der geführte Dialog der Seite Erstgespräch: wechselt von Bild zu Bild, merkt sich die Antworten, führt zurück,
   füllt am Ende die Zusammenfassung und den E-Mail-Link, nimmt eine freiwillige Anmerkung auf. Aussehen und Übergänge stehen in css/erstgespraech.css.

   Das Skript kennt keine Frage und keine Antwort: Welche Bilder es gibt und wohin eine Antwort führt, steht im HTML
   (data-weiter an der Antwort oder an ihrem Bild, data-zu und data-zurueck an anderen Knöpfen, Erklärung im Kopf von erstgespraech.html). Es setzt nur Klassen (da, sofort),
   den Versatz --dx und die Merkmale aria-pressed und hidden.

   Zurück geht auf drei Wegen, alle über den Verlauf des Browsers: der Knopf "Zurück" unten, die Zurück-Taste des Browsers
   und die Wischgeste am Handy. Ohne das würde die Wischgeste mitten im Dialog die Seite verlassen.

   Es werden keine Angaben gespeichert oder gesendet: Die Antworten und die Anmerkung stehen nur im Speicher dieser Seite, bis der Besucher
   selbst einen Termin wählt oder seine E-Mail abschickt. */
(function () {
  'use strict';
  var dialog = document.getElementById('dialog');
  if (!dialog) return;


  /* ===== Einstellungen ===== */
  var WECHSEL = 260;   // Dauer des Wechsels in Millisekunden (dieselbe Zahl steht als --blende in css/erstgespraech.css)
  var VERSATZ = 28;    // so viele Pixel kommt ein Bild von der Seite herein. 28 ergibt bei 100, 125, 150 und 175 % Skalierung ganze Gerätepunkte.


  /* ===== Elemente ===== */
  var bilder = [].slice.call(dialog.querySelectorAll('.bild'));
  var zurueck = document.getElementById('zurueck'), zaehler = document.getElementById('zaehler'), weit = document.getElementById('weit');
  var schritte = bilder.reduce(function (max, b) { return Math.max(max, Number(b.getAttribute('data-schritt')) || 1); }, 1);
  var ruhig = window.matchMedia('(prefers-reduced-motion: reduce)');
  var eingabe = dialog.querySelector('[data-eingabe]');   // das Textfeld der freiwilligen Anmerkung (fehlt es, gibt es keine)
  var mitMaus = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* Der Weg des Besuchers: die Bilder, die er gesehen hat, in dieser Reihenfolge. "stand" zeigt auf das sichtbare (ab 1 gezählt).
     Bilder hinter dem Stand bleiben stehen, bis er eine andere Antwort wählt: So geht auch die Vorwärts-Taste des Browsers. */
  var weg = [dialog.querySelector('.bild.da') || bilder[0]], stand = 1;
  var gewaehlt = new Map();   // Bild -> die Antwort, die dort gewählt wurde
  var laeuft = 0;             // Zeitpunkt, bis zu dem ein Wechsel läuft (Klicks währenddessen zählen nicht)


  /* ===== Anzeige ===== */
  function zwei(n) { return (n < 10 ? '0' : '') + n; }

  function rand(bild) {
    var s = Number(bild.getAttribute('data-schritt')) || 1;
    zaehler.textContent = zwei(Math.floor(s)) + ' / ' + zwei(schritte);   // ein Zwischenbild (data-schritt="2.5") zählt nicht eigens, nur die Linie rückt vor
    weit.style.transform = 'scaleX(' + (s / schritte).toFixed(3) + ')';
    zurueck.hidden = stand < 2;
  }

  // Zusammenfassung im Abschluss: je beantwortetem Bild eine Zeile (sein Kurzwort und die gewählte Antwort)
  function antworten() {
    return weg.slice(0, stand - 1).map(function (b) {
      var a = gewaehlt.get(b), wort = a && a.querySelector('strong');
      // data-ohne-zeile: Diese Antwort wird vom nächsten Bild genauer gefasst und bekommt keine eigene Zeile (sonst wird die Zusammenfassung zu hoch)
      if (a && a.hasAttribute('data-ohne-zeile')) return { kurz: '', text: '' };
      // data-wort: das kurze Wort einer Antwort, die auf der Seite als ganzer Satz steht
      return { kurz: b.getAttribute('data-kurz') || '', text: a ? (a.getAttribute('data-wort') || (wort ? wort.textContent.trim() : '')) : '' };
    }).filter(function (z) { return z.text; });
  }

  function abschluss(bild) {
    var liste = bild.querySelector('[data-auswahl]'), post = bild.querySelector('[data-postfach]'), zeilen = antworten();
    // Die Anmerkung: ihr Anfang steht in der Zeile, die zum Textfeld führt (data-notiz; leer steht dort das Wort aus data-leer), der ganze Text in der E-Mail
    var platz = bild.querySelector('[data-notiz]'), notiz = eingabe ? eingabe.value.trim() : '';
    if (platz) platz.textContent = notiz || platz.getAttribute('data-leer') || '';
    if (liste) {
      liste.textContent = '';
      zeilen.forEach(function (z) {
        var li = document.createElement('li'), kurz = document.createElement('span'), text = document.createElement('strong');
        kurz.textContent = z.kurz; text.textContent = z.text;
        li.appendChild(kurz); li.appendChild(text); liste.appendChild(li);
      });
    }
    if (post) {
      var inhalt = zeilen.map(function (z) { return z.kurz + ': ' + z.text; }).join('\n') +
                   (notiz ? '\n' + (eingabe.getAttribute('data-kurz') || '') + ': ' + notiz : '') + '\n\n';
      post.href = 'mailto:' + post.getAttribute('data-postfach') + '@' + post.getAttribute('data-haus') +
                  '?subject=' + encodeURIComponent(post.getAttribute('data-betreff') || '') + '&body=' + encodeURIComponent(inhalt);
    }
  }


  /* ===== Wechsel =====
     richtung +1: Das neue Bild kommt von rechts, das alte geht nach links. -1: umgekehrt. */
  function zeige(neu, richtung, fokus) {
    var alt = dialog.querySelector('.bild.da');
    if (neu === alt) return;
    abschluss(neu);
    rand(neu);
    var weite = ruhig.matches ? 0 : VERSATZ * richtung;
    neu.classList.add('sofort');
    neu.style.setProperty('--dx', weite + 'px');
    void neu.offsetWidth;   // der Browser muss die Ausgangslage einmal berechnet haben, sonst gleitet nichts
    neu.classList.remove('sofort');
    if (alt) { alt.classList.remove('da'); alt.style.setProperty('--dx', -weite + 'px'); }
    neu.classList.add('da');
    neu.style.setProperty('--dx', '0px');
    laeuft = Date.now() + WECHSEL;
    // Fokus auf die Frage. Im Bild mit dem Textfeld am Rechner gleich ins Feld; am Handy nicht, dort würde die Tastatur die Frage sofort verdecken.
    if (fokus) { var frage = (mitMaus.matches && neu.querySelector('[data-eingabe]')) || neu.querySelector('h2'); if (frage) frage.focus({ preventScroll: true }); }
  }

  function waehle(antwort) {
    if (Date.now() < laeuft) return;
    var bild = antwort.closest('.bild'), ziel = document.getElementById(antwort.getAttribute('data-weiter') || bild.getAttribute('data-weiter') || '');
    if (!ziel) return;
    [].forEach.call(bild.querySelectorAll('.antwort'), function (a) { a.setAttribute('aria-pressed', a === antwort ? 'true' : 'false'); });
    gewaehlt.set(bild, antwort);
    // Das Bild, das jetzt neu betreten wird, zeigt keine Wahl aus einem früheren Durchgang mehr: Die Markierung "schon gewählt" ist nur für den Rückweg da.
    // Sonst steht nach einem Neuanfang eine Antwort hervorgehoben da, die der Besucher auf diesem Weg nie angetippt hat (Rückmeldung vom 04.12.2026).
    gewaehlt.delete(ziel);
    [].forEach.call(ziel.querySelectorAll('.antwort'), function (a) { a.removeAttribute('aria-pressed'); });
    gehe(ziel);
  }

  // Ein Bild weiter, mit Eintrag im Verlauf des Browsers. Auch für Knöpfe, die keine Antwort sind (data-zu: der Abstecher zum Textfeld).
  function gehe(ziel) {
    weg.length = stand;      // was hinter dem Stand lag, gilt nicht mehr
    weg.push(ziel); stand = weg.length;
    history.pushState({ stand: stand }, '');
    zeige(ziel, 1, true);
  }


  /* ===== Bedienung ===== */
  dialog.addEventListener('click', function (e) {
    var antwort = e.target.closest('.antwort');
    if (antwort && dialog.contains(antwort)) { waehle(antwort); return; }
    if (Date.now() < laeuft) return;
    var zu = e.target.closest('[data-zu]'), ziel = zu && document.getElementById(zu.getAttribute('data-zu'));
    if (ziel) gehe(ziel);
    else if (e.target.closest('[data-zurueck]') && stand > 1) history.back();
  });
  zurueck.addEventListener('click', function () { if (stand > 1 && Date.now() >= laeuft) history.back(); });

  // Zurück und Vor im Browser. Einträge ohne unsere Angabe (ein Sprung zu "#" über einen Link der Seite) ändern nichts.
  window.addEventListener('popstate', function (e) {
    if (!e.state || !e.state.stand) return;
    var ziel = Math.min(Math.max(1, e.state.stand), weg.length);
    if (ziel === stand) return;
    var richtung = ziel < stand ? -1 : 1;
    stand = ziel;
    zeige(weg[stand - 1], richtung, true);
  });


  /* ===== Start ===== */
  history.replaceState({ stand: 1 }, '');
  rand(weg[0]);
  document.documentElement.setAttribute('data-geladen', 'ja');   // sagt der Leiste, dass die Seite bereit ist (js/leiste.js bereitet dann ihre Formen vor)
})();
