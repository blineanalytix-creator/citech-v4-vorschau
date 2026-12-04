// CITECH AI · modus.js
// Hellmodus oder Dunkelmodus: setzt class="hell" an das html-Element. Die Farben dazu stehen in den Stylesheets (grund.css erklärt die Namen).
// Läuft vor dem ersten Bild (im Kopf der Seite mit defer und blocking="render"), damit die Seite nicht erst dunkel und dann hell erscheint.
// Entschieden am 04.12.2026 ("3", beides): Die Seite richtet sich nach der Einstellung des Geräts, und ein Schalter erlaubt es, das zu ändern.
// Was gilt, in dieser Reihenfolge:
//   1. ein Klick auf den Schalter in dieser Ansicht
//   2. die Adresse, ?modus=hell oder ?modus=dunkel (zum Zeigen und für die Prüfungen in pruefung/)
//   3. die Wahl, die sich der Browser von einem früheren Klick gemerkt hat (localStorage, Schlüssel "citech-modus": nur das Wort "hell" oder "dunkel",
//      es verlässt das Gerät nicht; gehört in die Datenschutzerklärung)
//   4. die Einstellung des Geräts (prefers-color-scheme)
// Der Schalter im HTML: <button data-modus-knopf data-zu-hell="..." data-zu-dunkel="...">. Seine Beschriftung für Vorleseprogramme steht dort,
// nicht hier (wichtig für die englische Fassung); dieses Skript setzt nur die jeweils passende ein.
(function () {
  'use strict';
  var wurzel = document.documentElement, SCHLUESSEL = 'citech-modus', geklickt = '';
  var geraet = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

  function gemerkt() { try { var w = localStorage.getItem(SCHLUESSEL); return w === 'hell' || w === 'dunkel' ? w : ''; } catch (e) { return ''; } }
  function ausAdresse() { var m = /[?&]modus=(hell|dunkel)/.exec(location.search); return m ? m[1] : ''; }
  function modus() { return geklickt || ausAdresse() || gemerkt() || (geraet && geraet.matches ? 'hell' : 'dunkel'); }

  function setze() {
    var hell = modus() === 'hell';
    wurzel.classList.toggle('hell', hell);
    [].forEach.call(document.querySelectorAll('[data-modus-knopf]'), function (k) {
      var wort = k.getAttribute(hell ? 'data-zu-dunkel' : 'data-zu-hell') || '';
      k.setAttribute('aria-label', wort); k.title = wort;
    });
  }

  setze();
  if (geraet && geraet.addEventListener) geraet.addEventListener('change', setze);   // das Gerät wechselt abends von selbst auf dunkel
  document.addEventListener('click', function (e) {
    var k = e.target.closest ? e.target.closest('[data-modus-knopf]') : null;
    if (!k) return;
    geklickt = wurzel.classList.contains('hell') ? 'dunkel' : 'hell';
    try { localStorage.setItem(SCHLUESSEL, geklickt); } catch (x) { /* ohne Speicher gilt die Wahl nur für diese Ansicht */ }
    setze();
  });
})();
