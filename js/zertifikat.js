/* CITECH AI · zertifikat.js (08.12.2026)
   Das Musterzertifikat mit dem eigenen Namen: Was im Feld steht, erscheint auf dem Blatt. Aussehen und Schutz: css/zertifikat.css.
   Im HTML:  <div class="zertifikat" data-feld="ID des Eingabefelds"> <img ...> <p class="name leer"><span>«Vorname Nachname»</span></p> </div>
   Der Name bleibt im Browser: Dieses Skript speichert nichts und sendet nichts. */
(() => {
  const LAENGE = 60;      // so viele Zeichen höchstens
  const BREITE = 0.86;    // so viel der Blattbreite darf der Name füllen, ein längerer wird kleiner gesetzt

  for (const blatt of document.querySelectorAll('.zertifikat[data-feld]')) {
    const feld = document.getElementById(blatt.dataset.feld);
    const zeile = blatt.querySelector('.name');
    const wort = zeile && zeile.querySelector('span');
    if (!feld || !wort) continue;
    const platzhalter = wort.textContent;

    const passe = () => {
      wort.style.removeProperty('--kleiner');
      const frei = blatt.clientWidth * BREITE;
      if (wort.offsetWidth > frei) wort.style.setProperty('--kleiner', (frei / wort.offsetWidth).toFixed(3));
    };
    const zeige = () => {
      const name = feld.value.replace(/\s+/g, ' ').trim().slice(0, LAENGE);
      wort.textContent = name || platzhalter;   // textContent: Eingaben werden nie als HTML gelesen
      zeile.classList.toggle('leer', !name);
      passe();
    };
    feld.maxLength = LAENGE;
    feld.addEventListener('input', zeige);
    new ResizeObserver(passe).observe(blatt);
    if (document.fonts) document.fonts.ready.then(passe);   // die Breite stimmt erst mit der geladenen Schrift
    zeige();

    // kein Rechtsklick und kein Ziehen auf dem Blatt (hält niemanden auf, der es darauf anlegt; siehe css/zertifikat.css)
    for (const art of ['contextmenu', 'dragstart']) blatt.addEventListener(art, (e) => e.preventDefault());
  }
})();
