/* CITECH AI, Anmeldung zum Newsletter in zwei Schritten.
   Die Startseite hat ein Feld für die E-Mail-Adresse (form[data-merken]). Gesendet wird erst auf der Seite Newsletter, weil dort
   die Zustimmung zum Datenschutz steht. Dieses Skript reicht die eingetragene Adresse weiter, damit niemand sie zweimal tippt:
   Sie liegt bis zur nächsten Seite im Sitzungsspeicher des Browsers und wird dort ins Feld input[data-einsetzen] gesetzt.
   Sie steht nie in der Adresszeile und geht an keinen Server. Ohne JavaScript führt das Feld einfach zur Seite Newsletter. */
(function () {
  'use strict';
  var NAME = 'citech-anmeldung';
  var start = document.querySelector('form[data-merken]');
  if (start) start.addEventListener('submit', function (ereignis) {
    ereignis.preventDefault();
    try { sessionStorage.setItem(NAME, start.querySelector('input[type="email"]').value); } catch (fehler) { /* Speicher gesperrt: dann eben ohne Übergabe */ }
    location.href = start.getAttribute('action');
  });
  var ziel = document.querySelector('input[data-einsetzen]');
  if (!ziel) return;
  try {
    var adresse = sessionStorage.getItem(NAME);
    if (adresse) { ziel.value = adresse; sessionStorage.removeItem(NAME); }
  } catch (fehler) { /* ohne Speicher bleibt das Feld leer */ }
})();
