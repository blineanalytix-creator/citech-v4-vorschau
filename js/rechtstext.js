/* CITECH AI · rechtstext.js
   Gehört zu css/rechtstext.css (Impressum, Datenschutz). Eine Aufgabe: Das Inhaltsverzeichnis (details.inhalt) ist am Rechner offen und steht beim Lesen links,
   am Handy ist es zu und lässt sich aufklappen (so mit ihr abgestimmt am 07.12.2026). Beim Drehen des Geräts stellt es sich um.
   Ohne dieses Skript ist das Verzeichnis überall zu und lässt sich aufklappen: Die Seite ist auch dann vollständig.
   Das Skript steht für sich (Regel D.4). Hochformat heißt dasselbe wie in grund.css. */
(function () {
  'use strict';

  var inhalt = document.querySelector('details.inhalt');
  if (!inhalt) return;
  var hoch = window.matchMedia('(max-aspect-ratio: 1/1)');

  function stelle() { inhalt.open = !hoch.matches; }
  stelle();
  if (hoch.addEventListener) hoch.addEventListener('change', stelle); else hoch.addListener(stelle);
})();
