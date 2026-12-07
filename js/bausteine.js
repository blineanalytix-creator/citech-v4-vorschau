/* CITECH AI · bausteine.js
   Gehört zu css/bausteine.css. Zwei Aufgaben:
   1. Auftritt: Kommt ein Bildschirm (.schirm) ins Bild, bekommt er einmal das Merkmal "da"; die Stile lassen dann seine Felder und seine Karte erscheinen.
      Das html-Element bekommt dafür "auftritt". Ohne dieses Skript und bei der Geräte-Einstellung "weniger Bewegung" ist alles sofort da.
   2. Die ruhigen Videos der Abschnitte (Art "Video" und Video in einer .form). Je Abschnitt (section) ein Video und sein Knopf zum Anhalten.

   Ein Video steht im HTML ohne Quelle, nur mit seinem ersten Bild (poster) und der Adresse in data-quelle.
   Geladen und gestartet wird es erst, wenn sein Abschnitt ins Bild kommt; außerhalb des Bilds hält es an.
   Es startet nicht bei der Geräte-Einstellung "weniger Bewegung", nicht im Datensparmodus und nicht, wenn der Besucher es mit dem Knopf angehalten hat.
   Ohne dieses Skript bleibt das erste Bild stehen: Die Seite ist auch dann vollständig.

   Das Skript steht für sich (Regel D.4): Es kennt weder die Leiste noch die Fahrt der Startseite. */
(function () {
  'use strict';

  if (!('IntersectionObserver' in window)) return;
  var ruhig = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ----- 1. Auftritt -----
  var schirme = document.querySelectorAll('.schirm');
  if (schirme.length && !ruhig.matches) {
    document.documentElement.classList.add('auftritt');
    var blick = new IntersectionObserver(function (treffer) {
      treffer.forEach(function (t) { if (t.isIntersecting) { t.target.classList.add('da'); blick.unobserve(t.target); } });
    }, { rootMargin: '0px 0px -28% 0px' });   // erst, wenn der Bildschirm gut ein Viertel weit ins Fenster ragt: Dann sieht man den Auftritt auch
    schirme.forEach(function (s) { blick.observe(s); });
  }

  // ----- 2. Videos -----
  var videos = document.querySelectorAll('video[data-quelle]');
  if (!videos.length) return;

  var sparen = !!(navigator.connection && navigator.connection.saveData);

  function darf(video) { return !sparen && !ruhig.matches && video.dataset.halt !== 'ja'; }

  function starte(video) {
    if (!video.getAttribute('src')) { video.muted = true; video.src = video.dataset.quelle; }
    var lauf = video.play();
    if (lauf && lauf.catch) lauf.catch(function () {});   // der Browser darf das Abspielen ablehnen: dann bleibt das erste Bild
  }

  var wache = new IntersectionObserver(function (treffer) {
    treffer.forEach(function (t) {
      t.target.dataset.sichtbar = t.isIntersecting ? 'ja' : 'nein';
      if (t.isIntersecting && darf(t.target)) starte(t.target); else t.target.pause();
    });
  }, { rootMargin: '200px 0px' });

  videos.forEach(function (video) {
    wache.observe(video);
    var knopf = video.closest('section').querySelector('.video-halt');
    if (!knopf) return;
    if (sparen || ruhig.matches) { video.dataset.halt = 'ja'; knopf.setAttribute('aria-pressed', 'true'); knopf.setAttribute('aria-label', knopf.dataset.weiter); }
    knopf.addEventListener('click', function () {
      var halt = video.dataset.halt !== 'ja';
      video.dataset.halt = halt ? 'ja' : 'nein';
      knopf.setAttribute('aria-pressed', halt ? 'true' : 'false');
      knopf.setAttribute('aria-label', halt ? knopf.dataset.weiter : knopf.dataset.halt);
      if (halt) video.pause(); else if (video.dataset.sichtbar === 'ja') starte(video);   // ein Klick auf "abspielen" gilt auch bei "weniger Bewegung"
    });
  });
})();
