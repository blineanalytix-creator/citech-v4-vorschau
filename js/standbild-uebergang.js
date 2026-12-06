/* CITECH AI · standbild-uebergang.js
   Nur für standbild-uebergang.html: liest die Fassung aus der Adresse (?fassung=a oder b), schreibt sie ans <html> (css/standbild-uebergang.css richtet sich danach)
   und in den Titel des Tabs, und stellt die Seite fest ans Ende der Fahrt (Prüfschalter ?p=2 aus js/pruefhilfen.js; darum läuft dieses Skript davor). */
(function () {
  var adresse = new URLSearchParams(window.location.search), fassung = adresse.get('fassung') === 'b' ? 'b' : 'a';
  document.documentElement.setAttribute('data-fassung', fassung);
  document.title = 'Fassung ' + fassung.toUpperCase() + ': Ende der Startsequenz (Standbild)';
  if (adresse.get('p') !== '2') { adresse.set('p', '2'); window.history.replaceState(null, '', window.location.pathname + '?' + adresse.toString()); }
})();
