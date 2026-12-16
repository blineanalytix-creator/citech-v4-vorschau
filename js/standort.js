/* CITECH AI · standort.js
   Gehört zu css/standort.css. Zwei Aufgaben:
   1. Die Standortanzeige (nav.standort) zeigen, sobald die Leiste oben aus dem Bild gescrollt ist, und wieder verstecken, wenn sie zurückkommt.
   2. Den Abschnitt markieren, der gerade im Bild ist. Ein Abschnitt gehört zu dem Link der Liste (ol), der auf seine ID zeigt; Abschnitte ohne eigenen Link
      (der erste Bildschirm) zählen zum ersten Link. Im Seitenfuß ist kein Abschnitt markiert, dort steht nur noch die Seite.
   Der Browser meldet die Wechsel selbst (IntersectionObserver), beim Scrollen wird nichts gerechnet.
   Das Skript steht für sich (Regel D.4): Es liest die Leiste nur, es ändert sie nicht. Ohne das Skript bleibt die Anzeige unsichtbar. */
(function () {
  'use strict';

  var anzeige = document.querySelector('.standort'), leiste = document.querySelector('header.leiste');
  if (!anzeige || !leiste || !('IntersectionObserver' in window)) return;
  var links = Array.prototype.slice.call(anzeige.querySelectorAll('ol a'));

  new IntersectionObserver(function (treffer) {
    anzeige.classList.toggle('da', !treffer[treffer.length - 1].isIntersecting);
  }).observe(leiste);

  function markiere(teil) {
    var hier = null;
    if (teil.tagName !== 'FOOTER') hier = links.filter(function (a) { return a.hash === '#' + teil.id; })[0] || links[0];
    links.forEach(function (a) { if (a === hier) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }
  var blick = new IntersectionObserver(function (treffer) {
    treffer.forEach(function (t) { if (t.isIntersecting) markiere(t.target); });
  }, { rootMargin: '-40% 0px -60% 0px' });   // eine Linie bei 40 % der Fensterhöhe: Der Abschnitt auf dieser Linie ist der aktuelle
  document.querySelectorAll('main section, footer.seitenfuss').forEach(function (teil) { blick.observe(teil); });
})();
