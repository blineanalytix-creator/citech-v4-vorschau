/* CITECH AI · fuss.js
   Seitenfuß am Handy und am Tablet hochkant (Hochformat): Die sechs Bereiche sind zugeklappt, jede Überschrift ist ein Knopf.
   Ein Tipp klappt den Bereich auf (das Plus wird zum Strich), ein zweiter klappt ihn wieder zu. Mehrere Bereiche können zugleich offen sein.
   Anlass: ihr Urteil vom 07.12.2026 ("auf dem handy ist der fuß viel zu umfangreich"); Beispielbild bestätigt am 08.12.2026.

   Im Querformat bleibt der Fuß, wie er ist: Das Skript nimmt seine Knöpfe dann wieder heraus (auch nach dem Drehen des Geräts).
   Ohne dieses Skript stehen alle Links offen untereinander. Die Links stehen immer im HTML (Suchmaschinen lesen sie), zugeklappt sind sie nur ausgeblendet.
   Der Text der Knöpfe kommt aus den Überschriften im HTML: Für die englische Fassung ist hier nichts zu ändern.
   Die Stile dazu: css/bausteine.css, Abschnitt 8 (.fuss-spalten.klappt, .fuss-auf, .offen). Das Skript steht für sich (Regel D.4). */
(function () {
  'use strict';
  var spalten = document.querySelector('.fuss-spalten');
  if (!spalten || !window.matchMedia) return;
  var hoch = window.matchMedia('(max-aspect-ratio: 1/1)');   // dieselbe Bedingung wie in den Stil-Dateien
  var bereiche = [].slice.call(spalten.children);

  function stelle() {
    spalten.classList.toggle('klappt', hoch.matches);
    bereiche.forEach(function (bereich, i) {
      var titel = bereich.querySelector('h3'), liste = bereich.querySelector('ul');
      if (!titel || !liste) return;
      var knopf = titel.querySelector('button');
      if (hoch.matches && !knopf) {
        knopf = document.createElement('button');
        knopf.type = 'button'; knopf.className = 'fuss-auf'; knopf.textContent = titel.textContent;
        var plus = document.createElement('span'); plus.className = 'plus'; plus.setAttribute('aria-hidden', 'true'); knopf.appendChild(plus);
        liste.id = liste.id || 'fuss-liste-' + i;
        knopf.setAttribute('aria-controls', liste.id); knopf.setAttribute('aria-expanded', 'false');
        knopf.addEventListener('click', function () { knopf.setAttribute('aria-expanded', bereich.classList.toggle('offen') ? 'true' : 'false'); });
        titel.textContent = ''; titel.appendChild(knopf);
      } else if (!hoch.matches && knopf) {
        titel.textContent = knopf.textContent;   // die Überschrift wieder als reiner Text
        bereich.classList.remove('offen');
      }
    });
  }
  stelle();
  if (hoch.addEventListener) hoch.addEventListener('change', stelle); else hoch.addListener(stelle);   // addListener: ältere Safari
})();
