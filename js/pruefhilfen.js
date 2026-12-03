/* CITECH AI · pruefhilfen.js
   Prüfhilfen für die Entwürfe. Diese Datei gehört NICHT auf die fertige Website:
   Vor dem Livegang die Zeile <script src="js/pruefhilfen.js"> aus der Seite nehmen, dann sind alle Schalter weg.
   Die Seite läuft ohne diese Datei genauso (die anderen Skripte fragen nur, ob es window.CITECH_PRUEF gibt).
   Sie muss VOR js/leiste.js und js/startseite.js geladen werden.

   Alle Schalter stehen in der Adresse der Seite, zum Beispiel
     startseite-ein-take.html?p=0.5&standbild=pruefung/pruef-hell.webp

   Schalter            Wirkung                                                                  wirkt in
   ?p=0.5              fester Punkt statt Scrollen (0 bis 1: Video, 1 bis 2: Auftritt der Wege)  startseite.js
   ?standbild=Datei    zeigt ein Standbild statt des Videos                                     startseite.js
   ?take=kling         Vergleichsaufnahme statt Seedance (kling oder verbunden)                 startseite.js
   ?offen=2            Bereich 1 bis 4 der Leiste ist von Anfang an offen                       leiste.js
   ?ohnewarm           Leiste: Vorbereiten der offenen Formen abschalten                        leiste.js
   ?ohne=id1,id2       blendet einzelne Ebenen ganz aus (Ursachen von Hängern eingrenzen)       hier
   ?tab=Text           stellt Text vor den Titel im Tab (Fassungen nebeneinander zeigen)        hier
   ?titel=Zeile|Zeile  ersetzt die Zeilen des Titels im ersten Bildschirm (Texte ausprobieren)  hier
   ?unterzeile=Text    ersetzt den Text unter dem Titel                                         hier
   ?selbsttest=1       die Seite scrollt sich in 16 s selbst durch und meldet die Bildzeiten    hier
     &warten=2500      ... so viele Millisekunden nach dem Start des Videos (sonst 2500)
     &melden=8765      ... und schickt das Ergebnis an den Empfänger von pruefung/fluessig.py
   ?zustand            schreibt den Stand des Videos alle 0,4 s in den Titel des Fensters       hier
                       und als Zeile unten auf die Seite (auf dem Handy sieht man den Titel nicht) */
(function () {
  'use strict';
  var adresse = new URLSearchParams(location.search);

  /* Was die Skripte der Seite lesen. Sie kennen die Adresse nicht. */
  window.CITECH_PRUEF = {
    p: adresse.has('p') ? parseFloat(adresse.get('p')) : null,
    standbild: adresse.has('standbild') ? adresse.get('standbild') : null,
    take: adresse.get('take'),
    offen: adresse.has('offen') ? parseInt(adresse.get('offen'), 10) : null,
    ohneWarm: adresse.has('ohnewarm')
  };

  /* ?ohne=id1,id2 */
  (adresse.get('ohne') || '').split(',').forEach(function (id) { var el = id && document.getElementById(id); if (el) el.style.display = 'none'; });

  /* ?titel=Zeile|Zeile und ?unterzeile=Text: Texte im ersten Bildschirm ausprobieren, ohne die Seite zu ändern */
  if (adresse.get('titel')) adresse.get('titel').split('|').forEach(function (text, nr) { var zeile = document.querySelectorAll('#titel .zeile')[nr]; if (zeile) zeile.textContent = text; });
  if (adresse.get('unterzeile')) document.querySelector('#aussage .unterzeile').textContent = adresse.get('unterzeile');

  /* ?tab=Text */
  if (adresse.get('tab')) document.title = adresse.get('tab') + ' · ' + document.title;

  /* Stand der Fahrt, wie ihn js/startseite.js zum Ablesen bereitstellt */
  function stand() { return window.CITECH && window.CITECH.fahrt ? window.CITECH.fahrt.stand() : { aufnahme: '-', fassung: '-', stelle: 0, spulbar: false, bereit: false, gezeigt: -1, ziel: 0, springt: false, sprungMs: 0 }; }

  /* ?zustand. Für den Fall, dass das Video auf einem Handy nicht spult: Seite mit ?zustand öffnen, wischen, Bildschirmfoto der Zeile unten schicken.
     Darin steht alles, was man für die Ursache braucht (welche Fassung, wie weit geladen, ob Sprünge fertig werden, Fehler des Videos). */
  if (adresse.has('zustand')) {
    var zeile = document.createElement('pre'), fertigeSpruenge = 0;
    zeile.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;margin:0;padding:6px 10px;font:11px/1.35 monospace;white-space:pre-wrap;color:#fff;background:rgba(0,0,0,.8);pointer-events:none';
    document.body.appendChild(zeile);
    document.getElementById('film').addEventListener('seeked', function () { fertigeSpruenge++; });
    window.setInterval(function () {
      var film = document.getElementById('film'), s = stand();
      var text = 'Fassung ' + s.fassung + ' | Zeit ' + film.currentTime.toFixed(3) + ' | Dauer ' + film.duration + ' | bereit ' + film.readyState + ' | Netz ' + film.networkState
        + ' | gezeigt ' + s.gezeigt + ' | Ziel ' + s.ziel.toFixed(1) + ' | springt ' + s.springt + ' | Sprünge ' + fertigeSpruenge + ', zuletzt ' + Math.round(s.sprungMs) + ' ms'
        + ' | spulbar ' + s.spulbar + ' | start ' + s.bereit + ' | Fehler ' + (film.error ? film.error.code : '-') + ' | aus dem Speicher ' + (film.currentSrc.indexOf('blob:') === 0 ? 'ja' : 'nein')
        + ' | Fenster ' + window.innerWidth + ' x ' + window.innerHeight;
      document.title = text; zeile.textContent = text;
    }, 400);
  }

  /* ?selbsttest=1: startet, sobald die Seite ihr Video bereit meldet (data-geladen="ja" am html-Element) */
  if (adresse.has('selbsttest')) {
    var wache = new MutationObserver(function () {
      if (document.documentElement.getAttribute('data-geladen') !== 'ja') return;
      wache.disconnect();
      window.setTimeout(selbsttest, adresse.has('warten') ? parseInt(adresse.get('warten'), 10) : 2500);
    });
    wache.observe(document.documentElement, { attributes: true, attributeFilter: ['data-geladen'] });
  }

  function selbsttest() {
    var film = document.getElementById('film'), flaeche = document.getElementById('geschichte').getBoundingClientRect();
    var oben = flaeche.top + window.scrollY, weg = Math.max(1, flaeche.height - window.innerHeight);
    var dauer = 16000, anfang = null, letzte = 0, bildzeiten = [], lange = [], spruenge = [], wechsel = 0;
    film.addEventListener('seeked', function () { wechsel++; spruenge.push(stand().sprungMs); });   // läuft nach dem Zuhörer der Seite, die Dauer des Sprungs steht dann schon bereit
    window.scrollTo(0, 0);
    function schritt(zeit) {
      var dt = letzte ? Math.min(80, zeit - letzte) : 16; letzte = zeit;
      bildzeiten.push(dt);
      if (dt > 11.5 && bildzeiten.length > 5) lange.push(stand().stelle.toFixed(3) + ':' + Math.round(dt));
      if (anfang === null) anfang = zeit;
      var t = Math.min(1, (zeit - anfang) / dauer);
      window.scrollTo(0, oben + weg * t);
      if (t < 1) return window.requestAnimationFrame(schritt);
      var zt = bildzeiten.slice(5).sort(function (a, b) { return a - b; }), n = zt.length;
      var s = spruenge.slice().sort(function (a, b) { return a - b; }), sn = s.length;
      var text = stand().aufnahme + ' | Bilder: ' + n + ' | Mitte: ' + zt[Math.floor(n / 2)].toFixed(1) + ' ms | 95 %: ' + zt[Math.floor(n * 0.95)].toFixed(1) + ' ms | längstes: ' + zt[n - 1].toFixed(1) + ' ms | Fenster: ' + window.innerWidth + ' x ' + window.innerHeight
        + ' | Bildwechsel der Fahrt: ' + wechsel + ' in ' + (dauer / 1000) + ' s | Spulen Mitte: ' + (sn ? s[Math.floor(sn / 2)].toFixed(1) : '-') + ' ms, längstes: ' + (sn ? s[sn - 1].toFixed(1) : '-') + ' ms'
        + ' | längste Bilder (Stelle:ms): ' + lange.slice().sort(function (a, b) { return b.split(':')[1] - a.split(':')[1]; }).slice(0, 14).join(' ') + ' | Bilder ab 12 ms: ' + lange.length;
      var aus = document.createElement('pre');
      aus.id = 'messung'; aus.style.cssText = 'margin:0;padding:12px 20px;font:14px/1.5 monospace;white-space:pre-wrap';
      aus.textContent = text; document.body.appendChild(aus); document.title = text;
      if (adresse.has('melden')) new Image().src = 'http://127.0.0.1:' + adresse.get('melden') + '/?' + encodeURIComponent(text);
    }
    window.requestAnimationFrame(schritt);
  }
})();
