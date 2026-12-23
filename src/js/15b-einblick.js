// ─── §5.9 — Der Einblick: eine Grafik über einer Rangliste [§C27] ────
// Seiten und Teams tragen je eine Grafik, die die Liste darunter nicht
// zeigen kann: die Seiten-Landkarte aus Drive und Revés und das Netz der
// Duos. Im Liga-Reiter gibt es keinen: das Titelrennen der Saison war
// dieselbe Frage wie der Positionsverlauf, der darunter schon als Kachel
// steht — zwei Bauteile für dieselbe Aussage sind eins zu viel [§C27]. Als volle Karte nahm jede davon den
// halben Bildschirm über der Rangliste weg, und die Rangliste ist der Grund,
// warum man den Reiter öffnet. Der Einblick ist deshalb eine schmale Zeile,
// die aufklappt — und gezeichnet wird erst beim Aufklappen: zu ist er eine
// Zeile Markup und kostet keine Rechnung.
//
// Offen bleibt er, bis der Reiter gewechselt wird (`einblickOffen`,
// 01-update.js): ein Neuzeichnen nach einer neuen Partie oder einem anderen
// Zeitraum klappt ihn nicht zu, ein neuer Reiter beginnt geschlossen.
//
// Die Ruheständler stehen in derselben Zeile [§C40]: unter Gesamt, unter den
// Seiten und unter den Teams, zu und am Ende. Sie gehören nicht in die
// Rangliste der aktiven Liga, aber ihre Laufbahn ist nicht weg. Weil ein
// Reiter damit zwei Einblicke tragen kann, merkt `einblickOffen` jeden
// offenen; mit einem einzigen Wert klappte der zweite den ersten im Zustand
// zu, und nach dem nächsten Neuzeichnen stand er geschlossen da.
const EINBLICK = {
  rollen:{titel:'Die Seiten-Landkarte', ic:'sideSwap', inhalt:() => _einblickRollen()},
  netz:{titel:'Das Netz der Duos', ic:'duo', inhalt:() => _einblickNetz()},
  ruhe_liga:{titel:'Karriere beendet', ic:'hourglass', ruhestand:true, inhalt:() => ruhestandTafelHtml()},
  ruhe_pos:{titel:'Karriere beendet', ic:'hourglass', ruhestand:true, inhalt:() => positionenRuheHtml()},
  ruhe_teams:{titel:'Duos mit Karriereende', ic:'hourglass', ruhestand:true, inhalt:() => vTeams(true).ruhe},
  // Die Chronik-Matrix trägt eigene Knöpfe (Monat, Spieler, Zelle), die erst
  // mit ihrem Inhalt entstehen — `nach` verdrahtet sie, wenn er aufgeht.
  ruhe_chronik:{titel:'Karriere beendet', ic:'hourglass', ruhestand:true, inhalt:() => ruhestandChronikHtml(),
    nach:i => { _bindChronikClicks(i); chronikMatrixScrollen(i); }}
};
function _einblickAuf(key){ return einblickOffen.split(' ').includes(key); }
function einblickHtml(key, rechts){
  const e = EINBLICK[key];
  if(!e) return '';
  const auf = _einblickAuf(key);
  let inhalt = '';
  if(auf){ try { inhalt = e.inhalt() || ''; } catch(err){ inhalt = ''; } }
  // `data-ruhestand` ist die eine Erlaubnis, in einer Ansicht der aktiven
  // Liga einen Ruheständler zu zeigen [§C40]; `tests/ruheliga` sucht ihn
  // überall sonst.
  return einblickRahmen(`data-einblick="${key}"${e.ruhestand ? ' data-ruhestand' : ''}`, e.ic, e.titel, rechts, auf, inhalt);
}
// Die Zeile mit ihrem Inhalt, ohne Katalog: auch ein Blatt, dessen
// Abschnitte von einem Spieler abhängen, klappt so auf wie ein Reiter
// [§C27]. `attr` sagt, wer die Zeile bindet.
function einblickRahmen(attr, ic, titel, rechts, auf, inhalt){
  return `<div class="einblick${auf ? ' auf' : ''}" ${attr}>
    <button class="einblick-k" type="button" aria-expanded="${auf}">${svgI(ic)}<span>${esc(titel)}</span>`
    + `${rechts ? `<em>${esc(rechts)}</em>` : ''}<i class="einblick-pf">${svgI('chevron')}</i></button>
    <div class="einblick-i">${inhalt || ''}</div></div>`;
}
// Aufklappen ohne die ganze Ansicht neu zu zeichnen: die Liste darunter
// bleibt stehen, nur der Inhalt des Einblicks entsteht.
function einblickBinden(wurzel){
  (wurzel || document).querySelectorAll('[data-einblick] > .einblick-k').forEach(k => {
    k.onclick = () => {
      const box = k.parentElement, key = box.dataset.einblick;
      const auf = !_einblickAuf(key);
      const offen = einblickOffen.split(' ').filter(k => k && k !== key);
      if(auf) offen.push(key);
      einblickOffen = offen.join(' ');
      const i = box.querySelector('.einblick-i');
      if(auf && !i.innerHTML.trim()){
        try { i.innerHTML = EINBLICK[key].inhalt() || ''; } catch(err){ i.innerHTML = ''; }
        bindDetailLinks(i);
        if(EINBLICK[key].nach) EINBLICK[key].nach(i);
      }
      box.classList.toggle('auf', auf);
      k.setAttribute('aria-expanded', String(auf));
    };
  });
}
function bindDetailLinks(el){
  el.querySelectorAll('[data-detail]').forEach(x => {
    x.onclick = () => sheetNav(() => showPlayer(x.dataset.detail));
  });
  // Die Duos eines Einblicks entstehen erst beim Aufklappen und waren damit
  // nach dem Binden der Ansicht gar nicht mehr erreichbar.
  el.querySelectorAll('[data-team]').forEach(x => {
    x.onclick = () => { const [a, b] = x.dataset.team.split('|'); if(a && b) showTeam(a, b); };
  });
}


// Die Seiten-Landkarte [§C44]: jeder Spieler steht nach dem Seitenprofil,
// derselben Rechnung wie im Profil (`positionsLage`). Waagerecht, wo jemand
// meist steht (Anteil der Sätze rechts; Revés links wie auf dem Platz und im
// Umschalter darunter), senkrecht, auf welcher Seite jemand besser spielt:
// die Leistung je Satz rechts gegen links, beide am eigenen Schnitt gemessen
// und mit POS_SCHRUMPF Sätzen zu ihm gezogen.
// Vorher kreuzten sich hier die Werte der Seiten-Rangliste (`positionsListe`).
// Die fragen, wer auf einer Seite der Beste der Liga ist, und das Bild wurde
// eine Diagonale der Gesamtstärke: die Starken oben rechts, die Schwächeren
// unten links „auf beiden unter der Mitte" — über die Seite sagte es nichts,
// und wer weniger gewann, stand immer schlecht da. Jetzt misst jeder gegen
// sich selbst, und ein schwächerer Spieler, der rechts besser spielt als
// links, steht genauso oben wie ein starker.
// Das Band um die Mitte ist `staerker` 'beide' (bis drei Prozentpunkte,
// oder ohne Satz auf einer Seite) — dieselbe Grenze wie die hell gezeichnete
// Rolle im Profil. Die Skala ist symmetrisch, mindestens zehn
// Prozentpunkte: sonst bliese eine Liga, in der alle fast gleich spielen,
// zwei Prozentpunkte über die ganze Höhe auf.
// Keine Mindestzahl: wenige Sätze zieht die Rechnung schon zum Schnitt. Wer
// noch weniger als POS_SCHRUMPF Sätze hat, steht blass, weil der Punkt dann
// mehr vom Ziehen als vom Spielen kommt. Nur wer gar keinen Satz hat, fehlt:
// der Punkt stünde in der Mitte, ohne dass dort etwas gemessen wäre.
// Unter jedem Gesicht steht der Name, wie im Netz daneben [§C27]: nur
// Initialen und die Namen in einer Liste darunter verlangten, Kürzel
// abzugleichen, und zwei mit denselben Initialen waren nicht zu trennen.
// Auseinandergeschoben wird deshalb nach Kästen aus Gesicht und Name, nicht
// nach Kreisen: mit Kreisen lag der Name des einen unter dem Gesicht des
// anderen. Geschoben wird nur innerhalb des eigenen Felds — die Mitte eines
// Gesichts bleibt auf ihrer Seite der Mitte und über, in oder unter dem
// Band, sonst stünde jemand im Bild in einem anderen Feld als in der Liste.
// Das Band ist deshalb mindestens zwei Reihen hoch gezeichnet (`BAND`), auch
// wenn ein einzelner Spieler die Skala weit aufzieht: in ihm stehen meist
// die meisten, und eine Reihe ließ ihnen nur das Nebeneinander.
// Wer im Bild steht: die ganze Liga, solange sie hineinpasst, sonst die
// vierzehn mit den meisten Sätzen. Mit neunundzwanzig Spielern lagen
// Gesichter und Namen auf dem Kreis und in der Landkarte übereinander, und
// zu lesen war keiner. Die Rangliste darunter nennt weiter alle.
const EINBLICK_KOEPFE = 14;
function _einblickKoepfe(){
  const da = activePlayers();
  if(da.length <= EINBLICK_KOEPFE) return da;
  const n = p => matchesOfPlayer(p.id, matches).length;
  const oben = new Set(da.slice().sort((a, b) => n(b) - n(a)).slice(0, EINBLICK_KOEPFE).map(p => p.id));
  return da.filter(p => oben.has(p.id));
}
function _einblickNur(){
  return activePlayers().length > EINBLICK_KOEPFE
    ? `<p class="rk-n">Im Bild stehen die ${EINBLICK_KOEPFE} Spieler mit den meisten Sätzen.</p>` : '';
}

// Wie viele Reihen die Gesichter eines Bands brauchen: je Hälfte die Summe
// ihrer Breiten durch die Breite der Hälfte.
function _einblickReihen(liste, halb){
  const summe = r => liste.filter(x => x.rechts === r).reduce((a, x) => a + x.b, 0);
  return Math.ceil(Math.max(summe(true), summe(false)) / halb);
}
// Schiebt Gesichter mit Namen auseinander, die übereinander liegen. Jedes
// bleibt in seinem Kasten (`x0`, `x1`, `y0`, `y1`). `ueber` sagt, wie weit
// zwei sich überdecken. Zuerst die kürzere Richtung; hält der Kasten dort
// dagegen, dann die andere. Auf genau demselben Punkt entscheidet die
// Reihenfolge, sonst gab es keine Richtung. Steht einer am Rand, nimmt der
// andere den ganzen Weg: sonst ging es quer weiter, in den nächsten
// Nachbarn, und zurück. Die Antwort sagt, ob am Ende alle frei stehen; ein
// halbes Pixel zählt nicht, sonst galt eine Karte, die längst passte, als voll.
function _einblickSchieben(lage, ueber){
  const halten = p => { p.x = Math.max(p.x0, Math.min(p.x1, p.x)); p.y = Math.max(p.y0, Math.min(p.y1, p.y)); };
  lage.forEach(halten);
  for(let n = 0; n < 160; n++){
    let bewegt = false;
    for(let i = 0; i < lage.length; i++) for(let j = i + 1; j < lage.length; j++){
      const p = lage[i], q = lage[j];
      let {ox, oy} = ueber(p, q);
      if(ox <= .5 || oy <= .5) continue;
      bewegt = true;
      const schieben = (achse, um) => {
        const s = (q[achse] - p[achse] || (j - i)) > 0 ? 1 : -1, vor = Math.abs(q[achse] - p[achse]);
        p[achse] -= s * um / 2; q[achse] += s * um / 2; halten(p); halten(q);
        for(const [x, v] of [[q, s], [p, -s]]){
          const rest = um - Math.abs(Math.abs(q[achse] - p[achse]) - vor);
          if(rest > .01){ x[achse] += v * rest; halten(x); }
        }
      };
      schieben(oy < ox ? 'y' : 'x', Math.min(ox, oy));
      ({ox, oy} = ueber(p, q));
      if(ox > 0 && oy > 0) schieben(oy < ox ? 'x' : 'y', oy < ox ? ox : oy);
    }
    if(!bewegt) return true;
  }
  return false;
}
// Wo jeder auf der Karte steht. `mehr` macht sie um so viele Reihen höher;
// der Platz geht dorthin, wo die meisten Reihen stehen: in das Band der
// Gleichstarken oder in die Felder darüber und darunter.
function _einblickLage(pkt, mehr){
  // Gerechnet wird in Einheiten der Zeichnung, ein Pixel je Einheit: so
  // breit ist die Karte ab 360 px Bildschirm (302 px), breiter wird alles
  // nur luftiger. Oben und unten bleibt je ein Streifen für die Namen der
  // Felder frei: ganz am Rand der Skala stand sonst ein Gesicht darauf.
  const W = 300, H = 262 + mehr * 50, P = 16, R = 13, RAND = 15, NAME_H = 15, GLEICH = .03;
  const S = Math.max(.10, ...pkt.map(x => Math.abs(x.v)));
  const yo0 = RAND + R + 2, yu0 = H - RAND - R - NAME_H, mitte = (yo0 + yu0) / 2, halb = (yu0 - yo0) / 2;
  const X = a => P + a * (W - 2 * P);
  // Die Breite des Namens aus der Schrift, die ihn zeichnet; ohne Leinwand
  // (Rechentests ohne Browser) geschätzt.
  let ctx = null;
  try { ctx = document.createElement('canvas').getContext('2d'); ctx.font = `600 10px ${getComputedStyle(document.body).fontFamily}`; } catch(e){ ctx = null; }
  const breite = t => Math.ceil((ctx ? ctx.measureText(t).width : t.length * 6.2) * 1.08) + 6;
  // Mindestens zwei Reihen, sonst so viele, wie die Gesichter im Band
  // brauchen: mit den Jahren gleichen sich die Seiten an, und dann lagen
  // dort zehn Namen in einer Zeile übereinander.
  const reihen = st => _einblickReihen(pkt.filter(x => x.st === st).map(x => ({rechts:x.anteil >= .5, b:Math.max(2 * R, breite(pname(x.id))) + 4})), W / 2);
  const eng = reihen('beide'), gleich = eng + (eng >= Math.max(reihen('drive'), reihen('reves')) ? mehr : 0);
  const BAND = Math.min(halb * .75, Math.max(24, gleich * (2 * R + NAME_H) / 2));
  const Y = v => Math.abs(v) <= GLEICH ? mitte - v / GLEICH * BAND
    : mitte - Math.sign(v) * (BAND + (Math.abs(v) - GLEICH) / (S - GLEICH) * (halb - BAND));
  // Ein Gesicht hält Abstand zur Kante des Bands: genau auf ihr geschoben
  // stand es im Bild halb im Nachbarfeld.
  const yo = Y(GLEICH), yu = Y(-GLEICH), m = W / 2, KANTE = 5;
  const lage = pkt.map(x => {
    const hw = Math.max(R, breite(pname(x.id)) / 2) + 1;
    const rechts = x.anteil >= .5, f = x.st === 'beide' ? 0 : x.v > 0 ? 1 : -1;
    return {id:x.id, x:X(x.anteil), y:Y(x.v), hw, wenig:x.n < POS_SCHRUMPF,
      x0:rechts ? Math.max(m + .5, hw + 2) : hw + 2, x1:rechts ? W - hw - 2 : Math.min(m - .5, W - hw - 2),
      y0:f > 0 ? yo0 : f < 0 ? yu + KANTE : yo + KANTE, y1:f > 0 ? yo - KANTE : f < 0 ? yu0 : yu - KANTE};
  });
  const ueber = (p, q) => ({ox:Math.min(p.x + p.hw, q.x + q.hw) - Math.max(p.x - p.hw, q.x - q.hw) + 2,
    oy:Math.min(p.y + R + NAME_H, q.y + R + NAME_H) - Math.max(p.y - R, q.y - R) + 2});
  return {frei:_einblickSchieben(lage, ueber), W, H, R, NAME_H, m, yo, yu, ym:Y(0), lage};
}
function _einblickRollen(){
  const MIN = 3;
  const pkt = _einblickKoepfe().map(p => ({id:p.id, l:positionsLage(posPerfFrom(p.id, matches))}))
    .filter(x => x.l.aG + x.l.dG > 0)
    .map(x => ({id:x.id, n:x.l.aG + x.l.dG, anteil:x.l.anteil, v:x.l.rA - x.l.rD, st:x.l.staerker}));
  if(pkt.length < MIN) return `<p class="einblick-leer">Die Seiten-Landkarte steht ab ${MIN} Spielern mit Sätzen.</p>`;
  // Passen nicht alle nebeneinander, wird die Karte höher: vierzehn lange
  // Namen in derselben Hälfte haben in der flachen keinen Platz.
  let bild;
  for(let mehr = 0; mehr <= 4; mehr++){ bild = _einblickLage(pkt, mehr); if(bild.frei) break; }
  const {W, H, R, NAME_H, m, yo, yu, ym, lage} = bild;
  // Der Name des Bands steht dort, wo kein Gesicht und kein Name ist, am
  // liebsten rechts: fest am rechten Rand lag er unter einem Gesicht. Ist
  // das Band voll, fehlt er im Bild; die Liste darunter nennt das Feld mit
  // demselben Zeichen.
  const BAND_B = 96;
  let bandX = null;
  for(let x0 = W - BAND_B - 6; x0 >= 6 && bandX == null; x0 -= 6)
    if(!lage.some(p => p.x + p.hw > x0 && p.x - p.hw < x0 + BAND_B && p.y - R < ym + 7 && p.y + R + NAME_H > ym - 7)) bandX = x0;
  // Besser heißt: die Seite, auf der jemand meist steht, ist die, auf der
  // jemand besser spielt. Bei genau halb und halb zählt rechts.
  const feld = x => x.st === 'beide' ? 'g' : (x.st === 'drive') === (x.anteil >= .5) ? 'b' : 's';
  const NAME = {b:'Auf der besseren Seite', s:'Auf der schwächeren Seite', g:'Auf beiden gleich'};
  const gruppen = {b:[], s:[], g:[]};
  pkt.slice().sort((p, q) => Math.abs(q.v) - Math.abs(p.v)).forEach(x => gruppen[feld(x)].push(x.id));
  const liste = ['b', 's', 'g'].filter(k => gruppen[k].length)
    .map(k => `<div class="rk-g-${k}"><i></i><b>${NAME[k]}</b><span>${esc(_namenListe(gruppen[k].map(pname)))}</span></div>`).join('');
  const blass = lage.some(p => p.wenig)
    ? `<p class="rk-n">Blass steht, wer weniger als ${POS_SCHRUMPF} Sätze hat.</p>` : '';
  const r = 8, f1 = v => v.toFixed(1);
  const pc = v => (v * 100).toFixed(1) + '%';
  return `<div class="rk-ax rk-ax-o"><span>↑ Drive besser</span></div>
    <div class="rk" style="--h:${H}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <path class="rk-q" d="M${m} 0H${W - r}A${r} ${r} 0 0 1 ${W} ${r}V${f1(yo)}H${m}Z"/>
      <path class="rk-q" d="M0 ${f1(yu)}H${m}V${H}H${r}A${r} ${r} 0 0 1 0 ${H - r}Z"/>
      <rect class="rk-b" x="0" y="${f1(yo)}" width="${W}" height="${f1(yu - yo)}"/>
      <line class="rk-m" x1="${m}" x2="${m}" y1="0" y2="${H}"/>
      <line class="rk-m" x1="0" x2="${W}" y1="${f1(ym)}" y2="${f1(ym)}"/>
      <rect class="rk-r" x="0" y="0" width="${W}" height="${H}" rx="${r}"/>
    </svg>
    <span class="rk-f rk-f-ol">${NAME.s}</span><span class="rk-f rk-f-or b">${NAME.b}</span>
    <span class="rk-f rk-f-ul b">${NAME.b}</span><span class="rk-f rk-f-ur">${NAME.s}</span>
    ${bandX == null ? '' : `<span class="rk-f rk-f-g" style="left:${pc(bandX / W)};top:${pc(ym / H)}">${NAME.g}</span>`}
    ${lage.map((p, i) => `<span class="rk-p${p.wenig ? ' wenig' : ''}" data-detail="${esc(p.id)}" style="left:${pc(p.x / W)};top:${pc(p.y / H)};--i:${i}">${rcpAvHtml(p.id, 26, {})}<b>${esc(pname(p.id))}</b></span>`).join('')}</div>
    <div class="rk-ax"><span>← meist Revés</span><span>↓ Revés besser</span><span>meist Drive →</span></div>
    <div class="rk-l">${liste}</div>${blass}${_einblickNur()}`;
}

// Das Netz der Duos: jede Linie ein Duo ab DUO_MIN gemeinsamen Sätzen, so
// dick, wie oft es zusammen gespielt hat; die Farbe sagt, ob es zusammen
// besser oder schlechter spielt, als die Elo der vier erwarten lässt [§C25].
// Gemessen wird wie im Seitenprofil [§C44]: je Satz Sieg und Games gegen die
// Erwartung, je zur Hälfte (`posGameLeistung`), aufsummiert und mit
// POS_SCHRUMPF Sätzen zu null gezogen, damit fünf Sätze wenig sagen.
// Vorher färbte die rohe Siegquote (ab 60 % grün, bis 40 % rot): zwei
// schwächere Spieler standen zusammen immer rot da, auch wenn sie zusammen
// weit besser spielten, als ihre Elo erwarten ließ, und zwei starke immer
// grün. Bis drei Prozentpunkte ist ein Duo „wie erwartet", dieselbe Grenze
// wie `staerker` im Profil.
// Ein Satz zählt hier einmal, gleich wie lang er war, und nicht nach
// `partieGewicht`: die Landkarte daneben misst mit demselben Profil, und
// das wiegt jeden Satz gleich. Zwei Rechnungen für „besser als erwartet"
// färbten ein Duo grün, dessen beide Spieler im Profil auf keiner Seite
// über ihrem Schnitt stehen.
// Nur die achtzehn meistgespielten: alle Duos waren ein Knäuel, in dem keine
// Linie mehr zu verfolgen war.
// Die Reihenfolge auf dem Kreis setzt häufige Partner nebeneinander (gierig,
// ab dem Spieler mit den meisten Sätzen, dann je der mit den meisten
// gemeinsamen Sätzen mit dem zuletzt gesetzten), und die Linien biegen sich
// zur Mitte: in der Reihenfolge der Spielerliste kreuzten sich die Linien
// quer über den Kreis, und gerade Linien zwischen Nachbarn liefen unter den
// Gesichtern entlang. Der Name steht an jedem Gesicht; die Liste „Im
// Uhrzeigersinn ab oben" darunter verlangte, Gesichter abzuzählen.
function _einblickNetz(){
  const ids = _einblickKoepfe().map(p => p.id), da = new Set(ids);
  const duo = {}, gesamt = {};
  matches.forEach(m => {
    const p = partie(m);
    if(p.winner !== 'A' && p.winner !== 'B') return;
    const e = m.exp_a != null ? m.exp_a : .5;
    [[m.a1, m.a2, p.winner === 'A', e, p.gamesA, p.gamesB], [m.b1, m.b2, p.winner === 'B', 1 - e, p.gamesB, p.gamesA]]
      .forEach(([x, y, w, exp, gf, ga]) => {
        if(!da.has(x) || !da.has(y)) return;
        const k = paarKey(x, y), d = duo[k] = duo[k] || {g:0, s:0};
        d.g++; d.s += ((w ? 1 : 0) - exp + posGameLeistung(gf, ga, exp)) / 2;
        gesamt[x] = (gesamt[x] || 0) + 1; gesamt[y] = (gesamt[y] || 0) + 1;
      });
  });
  const ks = Object.keys(duo).filter(k => duo[k].g >= DUO_MIN).sort((a, b) => duo[b].g - duo[a].g).slice(0, 18);
  if(ids.length < 2 || !ks.length) return `<p class="einblick-leer">Noch kein Duo mit ${DUO_MIN} gemeinsamen Sätzen.</p>`;
  const gem = (a, b) => (duo[paarKey(a, b)] || {g:0}).g;
  const rest = ids.slice().sort((a, b) => (gesamt[b] || 0) - (gesamt[a] || 0));
  const kreis = [rest.shift()];
  while(rest.length){
    const z = kreis[kreis.length - 1];
    let best = 0;
    rest.forEach((id, i) => { if(gem(z, id) > gem(z, rest[best])) best = i; });
    kreis.push(rest.splice(best, 1)[0]);
  }
  const W = 300, H = 304, R = 112, cx = 150, cy = 152, n = kreis.length, GLEICH = .03;
  const lage = {};
  kreis.forEach((id, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; lage[id] = [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; });
  const gmax = Math.max(1, ...ks.map(k => duo[k].g));
  const mitLinie = new Set();
  // Die meistgespielten zuletzt: sie liegen oben und nehmen das Tippen.
  const bahnen = ks.slice().reverse().map((k, i) => {
    const [x, y] = k.split('|'), [x1, y1] = lage[x], [x2, y2] = lage[y];
    mitLinie.add(x); mitLinie.add(y);
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const d = `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${(mx + (cx - mx) * .4).toFixed(1)} ${(my + (cy - my) * .4).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    const v = duo[k].s / (duo[k].g + POS_SCHRUMPF), b = Math.abs(v);
    const cls = v > GLEICH ? 'w' : v < -GLEICH ? 'l' : 'm';
    const deck = cls === 'm' ? .4 : .45 + .5 * Math.min(1, (b - GLEICH) / .12);
    return {x, y, d, linie:`<path class="netz-l ${cls}" style="--i:${i};--o:${deck.toFixed(2)}" d="${d}" stroke-width="${(1.5 + duo[k].g / gmax * 6).toFixed(1)}"/>`};
  });
  // Der Name steht unter dem Gesicht, in der oberen Hälfte des Kreises
  // darüber: dort liefen die Linien zur Mitte mitten durch ihn.
  const oben = id => lage[id][1] < cy - R * .5;
  const gesichter = kreis.map((id, i) => `<span class="netz-p${mitLinie.has(id) ? '' : ' still'}${oben(id) ? ' oben' : ''}" data-detail="${esc(id)}" style="left:${(lage[id][0] / W * 100).toFixed(1)}%;top:${(lage[id][1] / H * 100).toFixed(1)}%;--i:${i}">${rcpAvHtml(id, 28, {})}<b>${esc(pname(id))}</b></span>`).join('');
  return `<div class="netz"><svg viewBox="0 0 ${W} ${H}"><g aria-hidden="true">${bahnen.map(b => b.linie).join('')}</g>${
      bahnen.map(b => `<path class="netz-t" d="${b.d}" data-team="${esc(b.x)}|${esc(b.y)}" role="button" aria-label="${esc(pname(b.x))} und ${esc(pname(b.y))}"/>`).join('')}</svg>${gesichter}</div>
    <div class="netz-leg"><span class="w">besser als erwartet</span><span class="m">wie erwartet</span><span class="l">schlechter als erwartet</span><span class="d">je dicker, desto öfter zusammen</span></div>${_einblickNur()}`;
}
