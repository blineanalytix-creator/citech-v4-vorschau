// CITECH AI · modus.js
// Hellmodus oder Dunkelmodus: setzt class="hell" an das html-Element. Die Farben dazu stehen in den Stylesheets (grund.css erklärt die Namen).
// Läuft vor dem ersten Bild (im Kopf der Seite mit defer und blocking="render"), damit die Seite nicht erst dunkel und dann hell erscheint.
// VORLÄUFIG (04.12.2026): Der Modus kommt nur aus der Adresse, ?modus=hell. Ohne Angabe ist die Seite dunkel.
// Offen ist ihre Entscheidung, wie Besucher den Modus wählen: über einen Schalter, über die Einstellung ihres Geräts oder beides.
(function () {
  'use strict';
  var m = /[?&]modus=(hell|dunkel)\b/.exec(location.search);
  document.documentElement.classList.toggle('hell', !!m && m[1] === 'hell');
  document.documentElement.classList.toggle('ton-b', location.search.indexOf('ton=b') > -1);   // VORLÄUFIG: zweite Stufe der hellen Fläche zum Vergleich
})();
