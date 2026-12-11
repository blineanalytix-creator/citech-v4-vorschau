/* CITECH AI · erstgespraech.js
   Der geführte Dialog der Seite Erstgespräch: wechselt von Bild zu Bild, merkt sich die Antworten, führt zurück,
   füllt am Ende die Zusammenfassung und den E-Mail-Link, liest die freiwillige Ergänzung aus dem Textfeld des letzten Bildes. Aussehen und Übergänge stehen in css/erstgespraech.css.

   Das Skript kennt keine Frage und keine Antwort: Welche Bilder es gibt und wohin eine Antwort führt, steht im HTML
   (data-weiter an der Antwort oder an ihrem Bild, Erklärung im Kopf von erstgespraech.html). Es setzt nur Klassen (da, sofort),
   den Versatz --dx und die Merkmale aria-pressed und hidden (auch an Elementen mit data-nur, die nur zu einem Weg gehören).

   Zurück geht auf drei Wegen, alle über den Verlauf des Browsers: der Knopf "Zurück" unten, die Zurück-Taste des Browsers
   und die Wischgeste am Handy. Ohne das würde die Wischgeste mitten im Dialog die Seite verlassen.

   Wer von einer Modulseite kommt, bringt Modul und Starttermin in der Adresse mit (?modul=ki-manager&start=00.00.0000): Der Dialog beginnt dann beim Bild
   mit der Zeile data-mitgebracht, als wäre die erste Frage schon beantwortet. Welche Module es gibt und wie die Zeile lautet, steht im HTML.

   Es werden keine Angaben gespeichert oder gesendet: Die Antworten und die Ergänzung stehen nur im Speicher dieser Seite, bis der Besucher
   selbst einen Termin wählt oder seine E-Mail abschickt. */
(function () {
  'use strict';
  var dialog = document.getElementById('dialog');
  if (!dialog) return;


  /* ===== Einstellungen ===== */
  var WECHSEL = 520;   // Dauer des Wechsels in Millisekunden (dieselbe Zahl steht als --blende in css/erstgespraech.css)
  var VERSATZ = 28;    // so viele Pixel kommt ein Bild von der Seite herein. 28 ergibt bei 100, 125, 150 und 175 % Skalierung ganze Gerätepunkte.


  /* ===== Elemente ===== */
  var bilder = [].slice.call(dialog.querySelectorAll('.bild'));
  var zurueck = document.getElementById('zurueck'), zaehler = document.getElementById('zaehler'), weit = document.getElementById('weit');
  var schritte = bilder.reduce(function (max, b) { return Math.max(max, Number(b.getAttribute('data-schritt')) || 1); }, 1);
  var ruhig = window.matchMedia('(prefers-reduced-motion: reduce)');
  var eingabe = dialog.querySelector('[data-eingabe]');   // das Textfeld der freiwilligen Ergänzung im letzten Bild (fehlt es, gibt es keine)

  /* Der Weg des Besuchers: die Bilder, die er gesehen hat, in dieser Reihenfolge. "stand" zeigt auf das sichtbare (ab 1 gezählt).
     Bilder hinter dem Stand bleiben stehen, bis er eine andere Antwort wählt: So geht auch die Vorwärts-Taste des Browsers. */
  var weg = [dialog.querySelector('.bild.da') || bilder[0]], stand = 1;
  var gewaehlt = new Map();   // Bild -> die Antwort, die dort gewählt wurde
  var laeuft = 0;             // Zeitpunkt, bis zu dem ein Wechsel läuft (Klicks währenddessen zählen nicht)

  /* Mitgebracht: Modul und Starttermin aus der Adresse. Gilt nur, was das HTML kennt (data-modul-…) und was wie ein Datum aussieht;
     so kann niemand über einen Link fremden Text auf die Seite schreiben. "mit" bleibt sonst leer. */
  var mit = (function () {
    var zeile = dialog.querySelector('[data-mitgebracht]'), ziel = zeile && zeile.closest('.bild');
    var modul = /[?&]modul=([a-z-]+)(&|$)/.exec(location.search), start = /[?&]start=(\d{2}\.\d{2}\.\d{4})(&|$)/.exec(location.search);
    var name = modul && zeile ? zeile.getAttribute('data-modul-' + modul[1]) : '';
    if (!name) return null;
    var antwort = weg[0].querySelector('.antwort[data-weiter="' + ziel.id + '"]');   // die Antwort der ersten Frage, die zu diesem Bild führt
    if (!antwort || ziel === weg[0]) return null;
    zeile.textContent = start ? (zeile.getAttribute('data-mit-start') || '{modul} {start}').replace('{modul}', name).replace('{start}', start[1]) : name;
    zeile.hidden = false;
    return { text: zeile.textContent, bild: ziel, antwort: antwort };
  })();


  /* ===== Anzeige ===== */
  function zwei(n) { return (n < 10 ? '0' : '') + n; }

  function rand(bild) {
    var s = Number(bild.getAttribute('data-schritt')) || 1;
    zaehler.textContent = zwei(Math.floor(s)) + ' / ' + zwei(schritte);   // ein Zwischenbild (data-schritt="2.5") zählt nicht eigens, nur die Linie rückt vor
    weit.style.transform = 'scaleX(' + (s / schritte).toFixed(3) + ')';
    zurueck.hidden = stand < 2;
  }

  // Zusammenfassung im Abschluss: je beantwortetem Bild eine Zeile (sein Kurzwort und die gewählte Antwort)
  function wortVon(a) { var w = a.querySelector('strong'); return a.getAttribute('data-wort') || (w ? w.textContent.trim() : ''); }   // data-wort: das kurze Wort einer Antwort, die als ganzer Satz dasteht

  function antworten() {
    return weg.slice(0, stand - 1).map(function (b) {
      var a = gewaehlt.get(b), kurz = b.getAttribute('data-kurz') || '';
      if (!a) return { kurz: kurz, text: '' };
      // Mehrfachauswahl: eine Antwort steht mit ihrem Wort da, mehrere als Anzahl (der Satz dafür steht im HTML, data-mehrfach); "alle" ist für die E-Mail
      if (Array.isArray(a)) {
        var worte = a.map(wortVon), muster = (b.querySelector('[data-mehrfach]') || b).getAttribute('data-mehrfach') || '';
        return { kurz: kurz, text: worte.length > 1 && muster ? muster.replace('{n}', worte.length) : worte.join(', '), alle: worte.join(', ') };
      }
      // data-ohne-zeile: Diese Antwort wird vom nächsten Bild genauer gefasst und bekommt keine eigene Zeile (sonst wird die Zusammenfassung zu hoch)
      if (a.hasAttribute('data-ohne-zeile')) return { kurz: '', text: '' };
      // Mitgebracht: Statt des Worts der ersten Antwort ("Schulungen") steht da, was der Besucher angeklickt hatte; in der E-Mail steht beides
      if (mit && a === mit.antwort) return { kurz: kurz, text: mit.text, alle: wortVon(a) + ', ' + mit.text };
      return { kurz: kurz, text: wortVon(a) };
    }).filter(function (z) { return z.text; });
  }

  function abschluss(bild) {
    var liste = bild.querySelector('[data-auswahl]'), post = bild.querySelector('[data-postfach]'), zeilen = antworten();
    var notiz = eingabe ? eingabe.value.trim() : '';   // die Ergänzung kommt mit in die E-Mail (unter dem Wort aus data-kurz)
    if (liste) {
      liste.textContent = '';
      zeilen.forEach(function (z) {
        var li = document.createElement('li'), kurz = document.createElement('span'), text = document.createElement('strong');
        kurz.className = 'nur-vorlesen'; kurz.textContent = z.kurz; text.textContent = z.text;   // das Kurzwort ist nur für Vorleseprogramme da (Grund in css/erstgespraech.css)
        li.appendChild(kurz); li.appendChild(text); liste.appendChild(li);
      });
    }
    if (post) {
      var inhalt = zeilen.map(function (z) { return z.kurz + ': ' + (z.alle || z.text); }).join('\n') +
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
    // data-nur: Dieses Element gehört zu einem bestimmten Weg und ist nur zu sehen, wenn der Besucher über das genannte Bild gekommen ist
    [].forEach.call(neu.querySelectorAll('[data-nur]'), function (e) { e.hidden = weg.slice(0, stand).indexOf(document.getElementById(e.getAttribute('data-nur'))) < 0; });
    var weite = ruhig.matches ? 0 : VERSATZ * richtung;
    neu.classList.add('sofort');
    neu.style.setProperty('--dx', weite + 'px');
    void neu.offsetWidth;   // der Browser muss die Ausgangslage einmal berechnet haben, sonst gleitet nichts
    neu.classList.remove('sofort');
    if (alt) { alt.classList.remove('da'); alt.style.setProperty('--dx', -weite + 'px'); }
    neu.classList.add('da');
    neu.style.setProperty('--dx', '0px');
    laeuft = Date.now() + WECHSEL;
    if (fokus) { var frage = neu.querySelector('h2'); if (frage) frage.focus({ preventScroll: true }); }
  }

  function waehle(antwort) {
    if (Date.now() < laeuft) return;
    var bild = antwort.closest('.bild');
    // Mehrfachauswahl (data-mehrfach an den Antworten): Antippen kreuzt an oder ab und führt nicht weiter, das tut der Knopf mit data-vor
    if (antwort.closest('[data-mehrfach]')) {
      antwort.setAttribute('aria-pressed', antwort.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      gewaehlt.set(bild, [].slice.call(bild.querySelectorAll('.antwort[aria-pressed="true"]')));
      return;
    }
    [].forEach.call(bild.querySelectorAll('.antwort'), function (a) { a.setAttribute('aria-pressed', a === antwort ? 'true' : 'false'); });
    gewaehlt.set(bild, antwort);
    weiter(bild, antwort.getAttribute('data-weiter'));
  }

  // Zum nächsten Bild: Das Ziel nennt die Antwort oder ihr Bild (data-weiter)
  function weiter(bild, zielName) {
    var ziel = document.getElementById(zielName || bild.getAttribute('data-weiter') || '');
    if (!ziel) return;
    // Das Bild, das jetzt neu betreten wird, zeigt keine Wahl aus einem früheren Durchgang mehr: Die Markierung "schon gewählt" ist nur für den Rückweg da.
    // Sonst steht nach einem Neuanfang eine Antwort hervorgehoben da, die der Besucher auf diesem Weg nie angetippt hat (Rückmeldung vom 04.12.2026).
    gewaehlt.delete(ziel);
    [].forEach.call(ziel.querySelectorAll('.antwort'), function (a) { a.removeAttribute('aria-pressed'); });
    weg.length = stand;      // was hinter dem Stand lag, gilt nicht mehr
    weg.push(ziel); stand = weg.length;
    history.pushState({ stand: stand }, '');
    zeige(ziel, 1, true);
  }


  /* ===== Bedienung ===== */
  dialog.addEventListener('click', function (e) {
    var antwort = e.target.closest('.antwort');
    if (antwort && dialog.contains(antwort)) { waehle(antwort); return; }
    var vor = e.target.closest('[data-vor]');
    if (vor && Date.now() >= laeuft) weiter(vor.closest('.bild'));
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


  /* ===== Start =====
     Mit Mitgebrachtem steht gleich das zweite Bild da, die erste Antwort gilt als gewählt, und "Zurück" führt zur ersten Frage.
     Wer dort schon war und die Seite neu lädt (der Verlauf nennt Stand 1), bleibt bei der ersten Frage; nach einem Neuladen weiter hinten kommt kein zweiter Eintrag dazu. */
  var vorher = history.state && history.state.stand;
  if (mit && vorher !== 1) {
    gewaehlt.set(weg[0], mit.antwort);
    mit.antwort.setAttribute('aria-pressed', 'true');
    weg[0].classList.remove('da');
    mit.bild.classList.add('sofort', 'da');
    void mit.bild.offsetWidth;
    mit.bild.classList.remove('sofort');
    weg.push(mit.bild); stand = 2;
    if (vorher) history.replaceState({ stand: 2 }, '');
    else { history.replaceState({ stand: 1 }, ''); history.pushState({ stand: 2 }, ''); }
  } else history.replaceState({ stand: 1 }, '');
  rand(weg[stand - 1]);
  document.documentElement.setAttribute('data-geladen', 'ja');   // sagt der Leiste, dass die Seite bereit ist (js/leiste.js bereitet dann ihre Formen vor)
})();
