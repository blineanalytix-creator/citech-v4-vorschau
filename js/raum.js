/* CITECH AI · raum.js
   Der begehbare Schulungsraum der Seite Schulungen (css/schulungen.css, Teil "Der Schulungsraum").

   Stand 06.12.2026: PLATZHALTER mit Standbildern. Die Bühne bleibt beim Scrollen stehen (das macht CSS: position: sticky);
   dieses Skript rechnet nur aus, an welcher Station man steht, und zeigt deren Bild und Text. Die Zahlen im Fuß springen zu einer Station.
   Kommt später die Kamerafahrt als Video dazu, bleibt die Rechnung dieselbe: aus der Station wird dann die Stelle im Video.

   Ohne dieses Skript stehen die Stationen untereinander: Die Seite ist auch dann vollständig, die Texte stehen im HTML.
   Das Skript steht für sich (Regel D.4): Es kennt weder die Leiste noch andere Seiten. */
(function () {
  'use strict';

  var raum = document.querySelector('.raum');
  if (!raum) return;
  var buehne = raum.querySelector('.raum-buehne');
  var stationen = raum.querySelectorAll('.station');
  var bilder = raum.querySelectorAll('.raum-bild');
  var wahl = raum.querySelectorAll('.raum-wahl a');
  var zahl = stationen.length;
  if (!buehne || zahl < 2) return;

  var ruhig = window.matchMedia('(prefers-reduced-motion: reduce)');
  var jetzt = -1;
  var wartet = false;

  raum.classList.add('begehbar');

  // Scrollweg von einer Station zur nächsten in Pixeln: was der Abschnitt länger ist als die Bühne, geteilt durch die Schritte
  function schritt() { return (raum.offsetHeight - buehne.offsetHeight) / (zahl - 1); }

  function zeige(i) {
    if (i === jetzt) return;
    jetzt = i;
    for (var k = 0; k < zahl; k++) {
      stationen[k].classList.toggle('da', k === i);
      if (bilder[k]) bilder[k].classList.toggle('da', k === i);
      if (wahl[k]) {
        wahl[k].classList.toggle('da', k === i);
        if (k === i) wahl[k].setAttribute('aria-current', 'step'); else wahl[k].removeAttribute('aria-current');
      }
    }
  }

  function miss() {
    wartet = false;
    var weit = -raum.getBoundingClientRect().top;   // so weit ist der Anfang des Abschnitts schon über den oberen Rand hinaus
    zeige(Math.max(0, Math.min(zahl - 1, Math.round(weit / schritt()))));
  }

  // höchstens eine Rechnung je Bild des Bildschirms, auch wenn der Browser öfter meldet
  function melde() { if (!wartet) { wartet = true; window.requestAnimationFrame(miss); } }

  window.addEventListener('scroll', melde, { passive: true });
  window.addEventListener('resize', melde);

  Array.prototype.forEach.call(wahl, function (link, i) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      var ziel = raum.getBoundingClientRect().top + window.scrollY + i * schritt();
      window.scrollTo({ top: ziel, behavior: ruhig.matches ? 'auto' : 'smooth' });
    });
  });

  miss();
})();
