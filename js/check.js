/* CITECH AI · check.js
   Die drei Checks (css/check.css): Förder-Check, AI-Act-Check, KI-Kompetenz-Check. Gebaut am 18.12.2026 im autarken Durchlauf.
   Immer ist genau eine Frage zu sehen; eine Antwort führt zur nächsten Frage oder zum Ergebnis. Gerechnet wird nur im Browser:
   Die Antworten werden nirgends hingeschickt und nicht gespeichert; nach dem Neuladen sind sie weg.
   Die Regeln (welche Frage folgt, welches Ergebnis gilt, welche Prozente) sind unverändert aus der Online-Website übernommen (dort js/main.js:
   FoerderCheck, AiActCheck, KompetenzCheck). Wer an den Regeln etwas ändert, ändert die Aussage des Checks: nur mit der Firma.
   Alle Texte stehen im HTML. Das Skript liest von dort:
     [data-check]      der Dialog; der Wert nennt die Regeln: foerder, aiact, kompetenz
     [data-schritt]    eine Frage (section.frage); der Wert ist ihr Name
     [data-feld] [data-wert]   eine Antwort; in .antworten.mehrfach sind mehrere wählbar, weiter geht es mit [data-weiter]; "none" heißt "nichts davon"
     [data-ergebnis]   die Auswertung; darin [data-block] (eines davon wird gezeigt), [data-hinweis] (Sätze, die nur bei bestimmten Antworten gelten),
                       [data-aus] (Stellen, in die ein Wert oder eine Aufzählung geschrieben wird)
     [data-leiste]     "Zurück" [data-zurueck] und "Neu starten" [data-neu]
     [data-stand], [data-gang]   der Stand ab der zweiten Frage: "Frage 2 von 7" (die zwei Zahlen stehen in data-aus="frageNr" und "frageVon") und ein Stück je Frage
   Dem Rahmen um den Dialog (.check-rahmen) setzt es .unterwegs (ab der zweiten Frage und im Ergebnis) und .am-ziel (im Ergebnis): Danach richtet css/check.css den Aufbau.
   Die zwei Rechenfelder des Förder-Checks (Kurskosten, Bruttolohn) gibt es seit 23.12.2026 nicht mehr (ihr Wunsch); an den Regeln hat sich dabei nichts geändert.
   Ohne dieses Skript ist die erste Frage zu sehen, die Antworten tun nichts; der Text darunter (Hintergrund) bleibt lesbar.
   Das Skript steht für sich (Regel D.4). Auf www.citech-ai.de meldet es Matomo einmal je Seitenaufruf, dass ein Check zu Ende gerechnet wurde,
   mit der Art des Ergebnisses, nie mit den Antworten (wie in V3 und in der Datenschutzerklärung beschrieben). */
(function () {
  'use strict';

  var wurzel = document.querySelector('[data-check]');
  if (!wurzel) return;
  var art = wurzel.getAttribute('data-check');
  var ergebnis = wurzel.querySelector('[data-ergebnis]');
  var leiste = wurzel.querySelector('[data-leiste]');
  var rahmen = wurzel.closest('.check-rahmen') || wurzel;
  var stand = wurzel.querySelector('[data-stand]'), gang = wurzel.querySelector('[data-gang]');
  var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var z = {};          /* Antworten: Name der Frage -> Wert, bei Mehrfachwahl eine Liste */
  var wahl = {};       /* Mehrfachwahl, solange die Frage offen ist: Name der Frage -> { Wert: true } */
  var namen = {};      /* Name der Frage -> gewählte Antwort als Text (für Aufzählungen im Ergebnis) */
  var verlauf = [];    /* Namen der gezeigten Fragen, die letzte ist die sichtbare */
  var gemeldet = false;

  function alle(sel, tu) { Array.prototype.forEach.call(wurzel.querySelectorAll(sel), tu); }
  function schritt(name) { return wurzel.querySelector('[data-schritt="' + name + '"]'); }
  function hat(liste, wert) { return Array.isArray(liste) && liste.indexOf(wert) !== -1; }
  function titel(knopf) { var t = knopf.querySelector('strong'); return (t ? t.textContent : knopf.textContent).trim(); }

  /* ---------- Die Regeln der drei Checks ----------
     erste:     Name der ersten Frage
     mehrfach:  Fragen mit Mehrfachwahl
     weiter:    nach der Antwort auf "feld": Name der nächsten Frage, oder { ende: Name des Ergebnisblocks }
     zeige:     schreibt das Ergebnis für den Block "klasse" (Hinweise, Werte) */
  var REGELN = {

    foerder: {
      erste: 'audience', mehrfach: [], name: 'Foerder-Check',
      folgen: { arbeitgeber: ['sv', 'size', 'bv', 'age', 'struct', 'recent'], beschaeftigt: ['sv', 'size', 'bv', 'age', 'recent'], arbeitslos: [] },
      saetze: { lt50: { kurs: 100, lohn: 75 }, mid: { kurs: 50, lohn: 50 }, ge500: { kurs: 25, lohn: 25 } },
      weiter: function (feld, wert) {
        var folge = this.folgen[z.audience] || [];
        if (feld === 'sv' && (wert === 'minijob' || wert === 'werkstudent' || wert === 'selbststaendig')) return { ende: 'qcgout' };
        var i = feld === 'audience' ? 0 : folge.indexOf(feld) + 1;
        if (i < folge.length) return folge[i];
        return { ende: z.audience === 'arbeitslos' ? 'bg' : 'qcg' };
      },
      meldung: function (klasse) { return klasse === 'qcgout' ? 'nicht-foerderbar' : klasse === 'qcg' ? 'qcg' : 'bildungsgutschein'; },
      zeige: function (klasse) {
        if (klasse !== 'qcg') return;
        var r = this.saetze[z.size] || this.saetze.lt50, kurs = r.kurs, lohn = r.lohn;
        var alter = z.age === 'yes' && z.size !== 'ge500';
        if (alter) kurs = 100;
        var bv = z.bv === 'yes';
        if (bv) { kurs = Math.min(100, kurs + 5); lohn = Math.min(80, lohn + 5); }
        aus('kurs', kurs); aus('lohn', lohn);
        hinweis('employee', z.audience === 'beschaeftigt');
        hinweis('age', alter);
        hinweis('bvYes', bv);
        hinweis('bvHint', !bv);
        hinweis('struct', z.audience === 'arbeitgeber' && z.struct === 'yes');
        hinweis('recent', z.recent === 'yes');
      }
    },

    aiact: {
      erste: 'role', mehrfach: ['prohibited', 'transparency'], name: 'AI-Act-Check',
      weiter: function (feld, wert) {
        switch (feld) {
          case 'role': return wert === 'betreiber' ? 'roleMod' : 'gpai';
          case 'roleMod': return 'prohibited';
          case 'gpai': return 'prohibited';
          case 'prohibited': return wert.length ? { ende: 'prohibited' } : 'area';
          case 'area': return wert === 'none' ? 'transparency' : 'art63';
          case 'art63': return (wert === 'decides' || wert === 'unsure') ? { ende: 'highrisk' } : 'profiling';
          case 'profiling': return { ende: wert === 'yes' ? 'highrisk' : 'exempt' };
          case 'transparency': return { ende: wert.length ? 'limited' : 'minimal' };
        }
        return { ende: 'minimal' };
      },
      meldung: function (klasse) { return klasse; },
      zeige: function () {
        var rolle = z.role, veraendert = z.roleMod === 'modified';
        hinweis('roleProvider', rolle === 'anbieter' || rolle === 'beides' || veraendert);
        hinweis('roleDeployer', (rolle === 'betreiber' && !veraendert) || rolle === 'beides');
        hinweis('roleMod', veraendert);
        hinweis('gpai', z.gpai === 'yes');
        hinweis('reviewArt63', z.art63 === 'unsure');
        hinweis('csamPending', hat(z.prohibited, 'csam'));
        aus('prohibitedList', namen.prohibited || '');
        aus('areaName', namen.area || '');
        aus('transList', namen.transparency || '');
      }
    },

    kompetenz: {
      erste: 'use', mehrfach: ['coverage'], name: 'Kompetenz-Check',
      weiter: function (feld, wert) {
        switch (feld) {
          case 'use': return wert === 'none' ? { ende: 'notaffected' } : 'format';
          case 'format': return 'coverage';
          case 'coverage': return 'highrisk';
          case 'highrisk':
            var c = z.coverage || [];
            var gut = z.format === 'systematic' && hat(c, 'basics') && hat(c, 'risks') && hat(c, 'legal') && hat(c, 'role') && hat(c, 'documented');
            return { ende: gut ? 'wellpositioned' : 'gap' };
        }
        return { ende: 'gap' };
      },
      meldung: function (klasse) { return klasse; },
      zeige: function () {
        hinweis('highrisk', z.highrisk === 'yes' && z.use !== 'none');
        /* was fehlt: die Bausteine der Frage "coverage", die nicht gewählt wurden, mit ihrem Text aus dem HTML */
        var fehlt = [], gewaehlt = z.coverage || [];
        alle('[data-schritt="coverage"] [data-feld]', function (k) {
          var w = k.getAttribute('data-wert');
          if (w !== 'none' && !hat(gewaehlt, w)) fehlt.push(titel(k));
        });
        aus('missing', fehlt.join(', '));
      }
    }
  };

  var regeln = REGELN[art];
  if (!regeln || !ergebnis || !leiste) return;

  function aus(name, wert) { alle('[data-aus="' + name + '"]', function (e) { e.textContent = wert; }); }
  function hinweis(name, da) { alle('[data-hinweis="' + name + '"]', function (e) { e.hidden = !da; }); }

  /* Wie viele Fragen kommen nach dieser höchstens noch? Die Antwort steht in den Regeln: Jede Antwort der Frage wird durchgespielt (bei Mehrfachwahl "nichts gewählt"
     und "etwas gewählt"), der längste Weg zählt. So bleibt die Zahl richtig, wenn sich die Regeln ändern. Im Förder-Check steht der Weg nach der ersten Antwort fest;
     im AI-Act-Check hängt er von den Antworten ab, dort kann der Weg kürzer enden als angekündigt. */
  function noch(feld) {
    var werte = [], laengster = 0;
    if (regeln.mehrfach.indexOf(feld) !== -1) werte = [[], ['x']];
    else alle('[data-schritt="' + feld + '"] [data-feld]', function (k) { werte.push(k.getAttribute('data-wert')); });
    werte.forEach(function (w) {
      var n = regeln.weiter(feld, w);
      if (typeof n === 'string') laengster = Math.max(laengster, 1 + noch(n));
    });
    return laengster;
  }

  /* Der Stand über der Frage, ab der zweiten: "Frage 2 von 7" und ein Stück je Frage, die bisherigen gefüllt */
  function zeigeStand(da) {
    var n = verlauf.length, von, i, stueck;
    if (stand) stand.hidden = !da;
    if (gang) gang.hidden = !da;
    if (!da) return;
    von = n + noch(verlauf[n - 1]);
    aus('frageNr', n); aus('frageVon', von);
    if (!gang) return;
    gang.textContent = '';
    for (i = 0; i < von; i++) { stueck = document.createElement('i'); if (i < n) stueck.className = 'voll'; gang.appendChild(stueck); }
  }

  function verstecke() { alle('[data-schritt]', function (s) { s.hidden = true; }); ergebnis.hidden = true; }

  /* Nach jedem Wechsel: den Titel für Tastatur und Vorleseprogramm ansteuern und den Blick an den Anfang des Rahmens holen (auf diesen Seiten der Anfang der Seite).
     Dort stehen Foto, Titel und Glaskarte so, wie sie gebaut sind, und die Karte beginnt unter der Leiste. Vorher blieb die Seite nach einer langen Frage
     (Mehrfachwahl, zu "Weiter" gescrollt) um ein Stück verschoben stehen (23.12.2026). Begänne die Karte am Anfang erst unten im Fenster, kommt sie selbst nach oben.
     Beim Laden der Seite (still) geschieht nichts davon: Der erste Halt der Tab-Taste bleibt der Sprunglink. Bis 23.12.2026 wurde die Frage auch beim Laden angesteuert
     und gleich wieder losgelassen; die Tab-Taste begann danach trotzdem bei der ersten Antwort, am Menü vorbei. */
  function hin(el, still) {
    if (still) return;
    var ziel = el.querySelector('h2') || el.querySelector('[data-block]:not([hidden]) .vorzeile') || el;   /* im Ergebnis die Zeile des Blocks, der zu sehen ist */
    if (!ziel.hasAttribute('tabindex')) ziel.setAttribute('tabindex', '-1');
    ziel.focus({ preventScroll: true });
    var y = window.scrollY, oben = wurzel.getBoundingClientRect().top + y;
    var anfang = Math.max(0, rahmen.getBoundingClientRect().top + y - 110);
    var wohin = oben - anfang < window.innerHeight * 0.8 ? anfang : oben - 110;
    if (Math.abs(wohin - y) > 2) window.scrollTo({ top: wohin, behavior: ruhig ? 'auto' : 'smooth' });
  }

  function zeigeFrage(name, still) {
    verstecke();
    var el = schritt(name);
    if (!el) return;
    el.hidden = false;
    leiste.hidden = verlauf.length <= 1;
    rahmen.classList.toggle('unterwegs', verlauf.length > 1);
    rahmen.classList.remove('am-ziel');
    zeigeStand(verlauf.length > 1);
    hin(el, still);
  }

  function zeigeErgebnis(klasse) {
    verstecke();
    alle('[data-block]', function (b) { b.hidden = b.getAttribute('data-block') !== klasse; });
    regeln.zeige(klasse);
    /* Ein Wert in Prozent (.wert.prozent) bekommt seinen Balken: Die Zahl steht im inneren <strong> und wird als --p an css/check.css gereicht */
    alle('.wert.prozent', function (w) { var p = parseFloat((w.querySelector('strong strong') || w).textContent); if (p >= 0) w.style.setProperty('--p', Math.min(p, 100)); });
    ergebnis.hidden = false;
    leiste.hidden = false;
    rahmen.classList.add('unterwegs', 'am-ziel');
    zeigeStand(false);
    hin(ergebnis);
    if (!gemeldet && window._paq) {   /* einmal je Seitenaufruf: Wer mit "Neu starten" andere Antworten durchspielt, ist derselbe Mensch */
      gemeldet = true;
      window._paq.push(['trackEvent', 'Check', regeln.name + ' abgeschlossen', regeln.meldung(klasse)]);
    }
  }

  function weiter(feld, wert) {
    var n = regeln.weiter(feld, wert);
    if (typeof n === 'string') { verlauf.push(n); zeigeFrage(n); }
    else { verlauf.push('#ergebnis'); zeigeErgebnis(n.ende); }
  }

  function neu(still) {
    z = {}; wahl = {}; namen = {}; verlauf = [regeln.erste];
    alle('.gewaehlt', function (k) { k.classList.remove('gewaehlt'); });
    alle('[aria-pressed]', function (k) { k.setAttribute('aria-pressed', 'false'); });
    zeigeFrage(regeln.erste, still);
  }

  function zurueck() {
    if (verlauf.length <= 1) return;
    verlauf.pop();
    zeigeFrage(verlauf[verlauf.length - 1]);
  }

  function antworte(knopf) {
    var feld = knopf.getAttribute('data-feld'), wert = knopf.getAttribute('data-wert');
    var frage = knopf.closest('[data-schritt]');
    if (regeln.mehrfach.indexOf(feld) !== -1) {
      /* Mehrfachwahl: antippen wählt und wählt ab; "nichts davon" hebt alle anderen auf und umgekehrt */
      var w = wahl[feld] = wahl[feld] || {};
      if (wert === 'none') { wahl[feld] = w = { none: true }; }
      else { delete w.none; if (w[wert]) delete w[wert]; else w[wert] = true; }
      Array.prototype.forEach.call(frage.querySelectorAll('[data-feld]'), function (k) {
        var an = !!w[k.getAttribute('data-wert')];
        k.classList.toggle('gewaehlt', an); k.setAttribute('aria-pressed', an ? 'true' : 'false');
      });
      return;
    }
    Array.prototype.forEach.call(frage.querySelectorAll('[data-feld]'), function (k) { k.classList.toggle('gewaehlt', k === knopf); });
    z[feld] = wert; namen[feld] = titel(knopf);
    weiter(feld, wert);
  }

  function mehrfachWeiter() {
    var feld = verlauf[verlauf.length - 1], w = wahl[feld] || {};
    var werte = Object.keys(w).filter(function (k) { return k !== 'none'; });
    var texte = [];
    alle('[data-schritt="' + feld + '"] .gewaehlt', function (k) { if (k.getAttribute('data-wert') !== 'none') texte.push(titel(k)); });
    z[feld] = werte; namen[feld] = texte.join(', ');
    weiter(feld, werte);
  }

  wurzel.addEventListener('click', function (e) {
    var k = e.target.closest('[data-feld], [data-weiter], [data-zurueck], [data-neu]');
    if (!k || !wurzel.contains(k)) return;
    e.preventDefault();
    if (k.hasAttribute('data-feld')) antworte(k);
    else if (k.hasAttribute('data-weiter')) mehrfachWeiter();
    else if (k.hasAttribute('data-zurueck')) zurueck();
    else neu();
  });

  alle('.mehrfach [data-feld]', function (k) { k.setAttribute('aria-pressed', 'false'); });
  neu(true);   /* still: Beim Laden wird nichts angesteuert und nicht gescrollt */
})();
