/* CITECH AI · besuche.js
   Besuche zählen mit Matomo (vorbereitet am 07.12.2026, ihr "ja, bereite das so vor"). Matomo läuft schon heute auf dem eigenen Server
   der Firma unter /matomo/ (Website V3, Messnummer 1); die neue Seite zählt dort weiter, die Zahlen laufen also durch.

   Wie V3 ohne Einwilligung: ohne Cookies und ohne sonst etwas auf dem Gerät zu speichern (disableCookies). Die IP-Adresse kürzt Matomo
   selbst (Einstellung im Matomo, nicht hier). Was V3 außerdem hatte, fehlt hier mit Absicht: Matomo mit Cookie und der Meta-Pixel,
   beides nur nach Einwilligung im Cookie-Dialog. Ob es den Pixel und damit einen Dialog wieder braucht, entscheidet sie (FAHRPLAN.md, Schritt 4).
   Rechtlich prüfen lassen: RECHT-KRITISCH.md, Nr. 11.

   Tut nur etwas auf www.citech-ai.de. In der Vorschau (GitHub Pages) und in Entwürfen auf dem Rechner sendet es nichts.
   Das Skript steht für sich (Regel D.4) und hält die Seite nicht auf: defer, ohne blocking="render"; matomo.js lädt danach nebenbei. */
(function () {
  'use strict';

  if (!/(^|\.)citech-ai\.de$/.test(location.hostname)) return;

  var MATOMO = '/matomo/';   /* wie in V3 */
  var _paq = window._paq = window._paq || [];
  _paq.push(['disableCookies']);
  _paq.push(['alwaysUseSendBeacon']);   /* wie in V3: Ein Klick, der die Seite verlässt, kommt sonst nicht mehr an */
  _paq.push(['setTrackerUrl', MATOMO + 'matomo.php']);
  _paq.push(['setSiteId', '1']);
  _paq.push(['trackPageView']);
  _paq.push(['enableLinkTracking']);

  var s = document.createElement('script');
  s.async = true;
  s.src = MATOMO + 'matomo.js';
  document.head.appendChild(s);
})();
