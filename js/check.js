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
     [data-kosten], [data-lohn], [data-kosten-aus]   die zwei Rechenfelder des Förder-Checks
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
        this.kurs = kurs; this.lohn = lohn;
        aus('kurs', kurs); aus('lohn', lohn);
        hinweis('employee', z.audience === 'beschaeftigt');
        hinweis('age', alter);
        hinweis('bvYes', bv);
        hinweis('bvHint', !bv);
        hinweis('struct', z.audience === 'arbeitgeber' && z.struct === 'yes');
        hinweis('recent', z.recent === 'yes');
        this.kosten(); this.lohnzuschuss();
      },
      kosten: function () {
        var feld = wurzel.querySelector('[data-kosten]'), satz = wurzel.querySelector('[data-kosten-aus]');
        if (!feld || !satz) return;
        var k = parseFloat(feld.value);
        if (!k || k <= 0) { satz.hidden = true; return; }
        var gefoerdert = Math.round(k * this.kurs / 100);
        aus('costFunded', zahl(gefoerdert)); aus('costOwn', zahl(Math.max(0, Math.round(k - gefoerdert))));
        satz.hidden = false;
      },
      lohnzuschuss: function () {
        var feld = wurzel.querySelector('[data-lohn]');
        if (!feld) return;
        aus('wageSub', zahl(Math.round((parseFloat(feld.value) || 0) * this.lohn / 100)));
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
  function zahl(n) { return Number(n).toLocaleString(document.documentElement.lang || 'de-DE'); }

  function verstecke() { alle('[data-schritt]', function (s) { s.hidden = true; }); ergebnis.hidden = true; }

  /* Nach jedem Wechsel: Frage oder Ergebnis ins Bild holen (unter die Leiste) und den Titel für Tastatur und Vorleseprogramm ansteuern */
  function hin(el, ohneRollen) {
    var ziel = el.querySelector('h2, .vorzeile') || el;
    if (!ziel.hasAttribute('tabindex')) ziel.setAttribute('tabindex', '-1');
    ziel.focus({ preventScroll: true });
    if (ohneRollen) return;
    var oben = wurzel.getBoundingClientRect().top;
    if (oben < 90 || oben > window.innerHeight * 0.6) window.scrollTo({ top: oben + window.scrollY - 110, behavior: ruhig ? 'auto' : 'smooth' });
  }

  function zeigeFrage(name, ohneRollen) {
    verstecke();
    var el = schritt(name);
    if (!el) return;
    el.hidden = false;
    leiste.hidden = verlauf.length <= 1;
    hin(el, ohneRollen);
  }

  function zeigeErgebnis(klasse) {
    verstecke();
    alle('[data-block]', function (b) { b.hidden = b.getAttribute('data-block') !== klasse; });
    regeln.zeige(klasse);
    ergebnis.hidden = false;
    leiste.hidden = false;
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

  function neu(ohneRollen) {
    z = {}; wahl = {}; namen = {}; verlauf = [regeln.erste];
    alle('.gewaehlt', function (k) { k.classList.remove('gewaehlt'); });
    alle('[aria-pressed]', function (k) { k.setAttribute('aria-pressed', 'false'); });
    zeigeFrage(regeln.erste, ohneRollen);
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

  if (art === 'foerder') {
    var kosten = wurzel.querySelector('[data-kosten]'), lohn = wurzel.querySelector('[data-lohn]');
    if (kosten) kosten.addEventListener('input', function () { regeln.kosten(); });
    if (lohn) lohn.addEventListener('input', function () { regeln.lohnzuschuss(); });
  }

  alle('.mehrfach [data-feld]', function (k) { k.setAttribute('aria-pressed', 'false'); });
  neu(true);
  /* neu(true) richtet den Blick nicht aus und soll beim Laden auch nichts ansteuern: Der Titel der Seite bleibt der Anfang */
  if (document.activeElement && wurzel.contains(document.activeElement)) document.activeElement.blur();
})();
