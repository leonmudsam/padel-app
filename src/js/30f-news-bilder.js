// ─── §11.6g — Die Köpfe der Partie-Karten [§C33] ───
// Ein Kopf zeigt, wer gegen wen wie gespielt hat, und zwar auf einen Blick:
// vier Gesichter, der Stand, ein Motiv. Er ist eine Szene wie der Fuß
// (`_szene`, 30g) und reicht bis an die Kanten der Karte. Was früher in ihm
// stand (Siegchance, Überschrift, Zähler, Elo unter jedem Gesicht), steht in
// der Namenszeile darunter, in der Beschreibung oder im Blatt.
// Ein klarer Sieg, ein knapper und eine Überraschung haben je zwei
// Zeichnungen, die sich abwechseln (`SP_KOPF_PAAR`).

// Die Lage eines Kopfs, aus jeder Form seiner Daten: Team A links, Team B
// rechts, wie am Tisch und bei der Eingabe; `X` spiegelt, was für die Sieger
// links gezeichnet ist.
function _skLage(d){
  const aw = d.aw !== false, teil = w => (d.slots || []).filter(s => !!s.w === w).map(s => s.id);
  const W = d.slots ? teil(true) : Array.isArray(d.A) && Array.isArray(d.B) ? (aw ? d.A : d.B) : d.W || d.dog || [];
  const L = d.slots ? teil(false) : Array.isArray(d.A) && Array.isArray(d.B) ? (aw ? d.B : d.A) : d.L || d.fav || [];
  const [a, b] = d.sa != null ? [d.sa, d.sb] : aw ? [d.hoch, d.tief] : [d.tief, d.hoch];
  return {aw, W, L, a, b, hoch:Math.max(a, b), tief:Math.min(a, b), X:x => aw ? x : 360 - x};
}
// Zwei Gesichter: `o` ist der Versatz des zweiten gegen das erste. Die
// Sieger leuchten, die Verlierer treten zurück.
function _skPaar(l, w, x, y, gr, dx, dy, kl){
  return (w ? l.W : l.L).slice(0, 2).map((id, i) => [id, l.X(x + i * dx), y + i * dy, gr, kl || (w ? 'w' : 'aus')]);
}
const _skStand = (l, x, y, gr) => _szStand(x, y, gr, l.a, l.b, l.aw);

// Die Zählstangen: jedes Game eine Perle auf der Stange, was den
// Verlierern zum Stand der Sieger fehlt, bleibt leer. Er heißt weiter
// `plakat`, denn so steht er in gespeicherten Karten: dort lag vorher ein
// schräger Schnitt zwischen den Zahlen, der nichts zeigte.
function _skPerlen(d, l){
  const n = Math.max(1, l.hoch), s = Math.min(26, 178 / n), r = Math.min(8.4, s * .43);
  // Team A steht links und zählt nach rechts, Team B rechts und zählt nach
  // links: so steht jedes über seinen Namen. Die Zahl steht bei ihren
  // Gesichtern, nicht am Ende der Stange: dort stand die von Team A genau
  // über den Gesichtern von Team B.
  const von = 106 + _szB(_spZahl(l.hoch), 40);
  const reihe = (A, y) => { const w = A === l.aw, z = w ? l.hoch : l.tief, luft = z < n ? 16 : 0, X = x => A ? x : 360 - x;
    return `<path d="M${_sz1(X(von - 6))} ${y}H${_sz1(X(von + n * s + 22))}" stroke="#fff" stroke-opacity=".22" stroke-width="2.4" stroke-linecap="round"/>`
      + Array.from({length:n}, (_, i) => `<circle class="sz-spur" style="--i:${i}" cx="${_sz1(X(von + i * s + s / 2 + (i < z ? 0 : luft)))}" cy="${y}" r="${_sz1(i < z ? r : r - 1)}" ${i < z ? `fill="var(--${w ? 'acid' : 'ink2'})"` : 'fill="var(--buehne)" stroke="var(--red)" stroke-width="1.8"'}/>`).join('')
      + _szT(X(94), y + 14.5, 40, _spZahl(z), w ? 'var(--acid)' : 'var(--ink2)', A ? 'start' : 'end'); };
  const paar = (A, y) => (A === l.aw ? l.W : l.L).slice(0, 2).map((id, i) => [id, A ? 20 + i * 43 : 340 - i * 43, y, 40, A === l.aw ? 'w' : 'aus']);
  return _szene('perlen', [10, 120], _szSchein(l.X(150), l.aw ? 38 : 92, 120, 'A', .5) + reihe(true, 38) + reihe(false, 92), paar(true, 38).concat(paar(false, 92)));
}
// Das Ticket: Abriss, laufende Nummer und Strichcode.
function _skTicket(d, l){
  const nr = d.nr || 0, h = _spVisualHash('ticket' + nr);
  let x = 276;
  const code = Array.from({length:14}, (_, i) => { const b = 1.4 + ((h >>> i) & 1) * 1.8, r = `<rect x="${_sz1(x)}" y="92" width="${_sz1(b)}" height="26"/>`; x += b + 2.2; return x < 337 ? r : ''; }).join('');
  const z = _spZahl(nr), W = l.aw ? l.W : l.L, L = l.aw ? l.L : l.W, kw = l.aw ? 'w' : 'aus', kl = l.aw ? 'aus' : 'w';
  return _szene('ticket', [8, 138], `<g class="sz-steht"><path d="M24 14H252A8 8 0 0 0 268 14H336Q346 14 346 24V122Q346 132 336 132H268A8 8 0 0 0 252 132H24Q14 132 14 122V24Q14 14 24 14Z" fill="url(#szW)" stroke="var(--line2)" stroke-width="1.6"/><path d="M260 30V118" stroke="var(--line2)" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`
    + _skStand(l, 137, 88, 40) + `<text class="sz-e" x="307" y="46" font-size="13" text-anchor="middle" fill="var(--ink2)">${SK_WORT.eins}</text>` + _szT(307, 74, Math.min(26, 66 / _szB(z, 1)), z, 'var(--gold)', 'middle') + `<g fill="var(--muted)">${code}</g></g>`,
    [[W[0], 44, 50, 42, kw], [W[1], 62, 97, 42, kw], [L[0], 230, 50, 42, kl], [L[1], 212, 97, 42, kl]]);
}
// Die Strichliste: fünf Striche ein Bündel, keiner ganz gerade.
function _skKreide(d, l){
  const liste = (n, x0, x1, w) => { const g = Math.max(1, Math.ceil(n / 5)), b = Math.min(56, (x1 - x0) / g), s0 = (x0 + x1 - g * b) / 2, wk = i => ((_spVisualHash('k' + x0 + i) % 7) - 3) * .5;
    return Array.from({length:n}, (_, i) => { const k = Math.floor(i / 5), j = i % 5, X = s0 + k * b, u = (b - 12) / 4; return `<path class="sz-strich" style="--i:${i}" pathLength="1" d="${j < 4 ? `M${_sz1(X + 5 + j * u + wk(i))} 90L${_sz1(X + 5 + j * u - wk(i + 9))} 122` : `M${_sz1(X - 2)} ${_sz1(117 + wk(i))}L${_sz1(X + b - 9)} ${_sz1(95 + wk(i))}`}" stroke="var(--${w ? 'acid' : 'ink2'})" stroke-opacity="${w ? 1 : .5}"/>`; }).join(''); };
  return _szene('kreide', [18, 131], `<path d="M180 88V126" stroke="#fff" stroke-opacity=".12" stroke-width="1.4"/>` + _skStand(l, 180, 64, 44) + liste(l.a, 18, 164, l.aw) + liste(l.b, 196, 342, !l.aw), _skPaar(l, true, 38, 50, 48, 54, 0).concat(_skPaar(l, false, 322, 50, 48, -54, 0)));
}
// Zwei Berge, jeder so hoch wie die Zahl seines Teams. Die Unterlegenen
// stehen am Hang: auf dem Gipfel schoben sie bei einem 7:6 die Zahl aus dem
// Bild.
function _skBerge(d, l){
  const X = l.X, g = Math.max(1, l.hoch), y = n => 154 - 88 * Math.max(.16, n / g), yw = y(l.hoch), yl = y(l.tief);
  return _szene('berge', [18, 152], _szSchein(X(104), yw, 100, 'A') + `<g class="sz-hoch">${_szBerg(X(280), yl, 96, 166, false)}</g><g class="sz-hoch" style="--i:3">${_szBerg(X(104), yw, 128, 166, true)}</g>`
    + _skStand(l, X(256), Math.min(62, yl - 10), 44), _skPaar(l, true, 76, yw + 38, 48, 56, 12).concat(_skPaar(l, false, 262, Math.min(122, yl + 24), 38, 44, 6)));
}
// Das Rennen: jedes Team bleibt auf seiner Seite, die Sieger sind knapp über
// der Linie. Beide liefen von links nach rechts, und gewann Team A, standen
// seine Gesichter rechts im Ziel, während sein Name links darunter stand.
function _skRennen(d, l){
  // Gezeichnet für einen Sieg von Team B, das rechts steht.
  const X = x => l.aw ? 360 - x : x, bahn = (y, w) => { const x = w ? 226 : 108; return `<path class="sz-zug" pathLength="1" d="M${X(-4)} ${y}H${X(x)}" stroke="var(--${w ? 'acid' : 'ink2'})" stroke-opacity="${w ? .8 : .5}" style="stroke-width:${w ? 4 : 3}"/>` + [-9, 9].map((v, i) => `<path class="sz-zug" pathLength="1" d="M${X(18 + i * 22)} ${y + v}H${X(x - 22)}" stroke="var(--${w ? 'acid' : 'ink2'})" stroke-opacity=".3" style="stroke-width:1.8"/>`).join(''); };
  const paar = (w, y) => (w ? l.W : l.L).slice(0, 2).map((id, i) => [id, X((w ? 285 : 166) - i * 43), y, 40, w ? 'w' : 'aus']);
  const yA = 71, yB = 118;
  return _szene('rennen', [4, 143], _szSchein(X(264), l.aw ? yA : yB, 90, 'A', .6) + `<path d="M${-SZ_RAND} 48H${360 + SZ_RAND}M${-SZ_RAND} 94H${360 + SZ_RAND}" stroke="#fff" stroke-opacity=".12" stroke-width="1.4"/>` + bahn(l.aw ? yA : yB, true) + bahn(l.aw ? yB : yA, false)
    + `<g class="sz-flagge" fill="var(--ink2)" opacity=".75">${Array.from({length:32}, (_, i) => (i % 2 ^ Math.floor(i / 2) % 2) ? `<rect x="${_sz1(X(204) - 6 + (i % 2) * 6)}" y="${_sz1(48 + Math.floor(i / 2) * 6)}" width="6" height="6"/>` : '').join('')}</g>` + _skStand(l, 180, 40, 38),
    paar(true, l.aw ? yA : yB).concat(paar(false, l.aw ? yB : yA)));
}
// David gegen Goliath: so groß wie die Chance vorher.
function _skRiese(d, l){
  const X = l.X;
  return _szene('riese', [10, 140], _szSchein(X(66), 110, 90, 'A') + _skStand(l, X(142), 56, 44) + _szT(X(66), 82, 28, `${_spZahl(d.pct)} %`, 'var(--acid)', 'middle'), _skPaar(l, false, 318, 50, 70, -58, 50).concat(_skPaar(l, true, 40, 112, 42, 48, 0)));
}
// Klappziffern auf einer Anzeigetafel.
function _skTafel(d, l){
  const karte = (n, x, w) => { const z = _spZahl(n), gr = Math.min(56, 56 / _szB(z, 1)); return `<g class="sz-klapp" style="transform-origin:${x + 36}px 70px"><rect x="${x}" y="26" width="72" height="88" rx="12" fill="url(#szW)" stroke="var(--${w ? 'acid' : 'line2'})"${w ? ' stroke-opacity=".6"' : ''} stroke-width="1.6"/><path d="M${x + 1} 70h70" stroke="var(--buehne)" stroke-width="2"/>${_szT(x + 36, 70 + gr * .36, gr, z, w ? 'var(--acid)' : 'var(--ink2)', 'middle')}</g>`; };
  return _szene('tafel', [14, 126], _szSchein(l.X(141), 70, 100, 'A') + karte(l.a, 104, l.aw) + karte(l.b, 184, !l.aw), _skPaar(l, true, 34, 48, 44, 34, 44).concat(_skPaar(l, false, 326, 48, 44, -34, 44)));
}
// Zwei Strahlen treffen aufeinander, der stärkere drückt den anderen weg.
function _skStrom(d, l){
  const X = l.X, c = 192 + 40 * (1 - l.tief / Math.max(1, l.hoch)), y = 90;
  const strahl = (a, b, r, f, o) => `<path class="sz-flut" d="M${X(a)} ${y}L${_sz1(X(b))} ${y - r}V${y + r}Z" fill="${f}" opacity="${o}"/>`;
  return _szene('strom', [8, 122], _szSchein(X(c), y, 88, 'A') + strahl(84, c, 20, 'var(--acid)', .2) + strahl(84, c, 8, 'var(--acid)', .9) + strahl(276, c, 13, 'var(--ink2)', .18) + strahl(276, c, 4, 'var(--ink2)', .6)
    + `<path class="sz-knall" d="M${_sz1(X(c))} ${y - 30}V${y + 30}" stroke="var(--ink)" stroke-width="3.4" stroke-linecap="round"/>` + _skStand(l, 180, 48, 44), _skPaar(l, true, 32, y, 46, 52, 0).concat(_skPaar(l, false, 328, y, 46, -52, 0)));
}
// Der letzte Schlag: oben die Balken, der eine leer, der andere nicht.
function _skBalken(d, l){
  const X = l.X, rest = Math.max(.1, 1 - l.tief / Math.max(1, l.hoch)), p = (a, b, s) => `M${X(a)} 14L${X(b)} 14L${X(b - s)} 26L${X(a - s)} 26Z`;
  return _szene('balken', [6, 130], _szSchein(X(60), 78, 100, 'A') + `<path d="${p(24, 166, 6)}" fill="rgba(255,255,255,.08)"/><path class="sz-flut" d="${p(24, 24 + 142 * rest, 6)}" fill="var(--acid)"/><path d="${p(200, 342, 6)}" fill="rgba(255,255,255,.08)"/><path class="sz-flut" d="${p(334, 342, 6)}" fill="var(--red)"/>`
    + _skStand(l, 180, 94, 50), _skPaar(l, true, 38, 60, 50, 46, 38).concat(_skPaar(l, false, 322, 60, 46, -46, 38)));
}
// Das Seil: der Knoten ist auf der Seite der Sieger.
function _skSeil(d, l){
  const X = l.X, k = 180 - 16 - 34 * (1 - l.tief / Math.max(1, l.hoch)), y = 88;
  return _szene('tauziehen', [8, 118], _szSchein(X(60), y, 80, 'A') + `<path d="M180 62V114" stroke="#fff" stroke-opacity=".25" stroke-width="1.8" stroke-dasharray="3 5"/>`
    + `<g class="sz-zieht" style="--r:${l.aw ? 1 : -1}"><path d="M${X(24)} ${y}H${X(k)}" stroke="var(--acid)" stroke-width="4" stroke-linecap="round"/><path d="M${X(k)} ${y}H${X(336)}" stroke="var(--ink2)" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/><circle cx="${_sz1(X(k))}" cy="${y}" r="9" fill="var(--buehne)" stroke="var(--acid)" stroke-width="3"/></g>` + _skStand(l, 180, 48, 44),
    _skPaar(l, true, 32, y, 46, 52, 0).concat(_skPaar(l, false, 328, y, 46, -52, 0)));
}
// Die Siegchance als Bogen über dem Stand.
function _skTacho(d, l){
  const pct = Math.max(2, Math.min(98, d.pct || 50)), w = l.aw ? Math.PI * (1 + pct / 100) : Math.PI * (2 - pct / 100), P = (r, a) => `${_sz1(180 + r * Math.cos(a))} ${_sz1(112 + r * Math.sin(a))}`, A0 = l.aw ? Math.PI : 2 * Math.PI, [ex, ey] = P(86, w).split(' ');
  return _szene('tacho', [14, 134], _szSchein(180, 102, 110, 'A') + `<path d="M${P(86, Math.PI)}A86 86 0 0 1 ${P(86, 2 * Math.PI)}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="8" stroke-linecap="round"/><path class="sz-bogen" pathLength="1" d="M${P(86, A0)}A86 86 0 0 ${l.aw ? 1 : 0} ${ex} ${ey}" fill="none" stroke="var(--acid)" stroke-width="8" stroke-linecap="round"/>`
    + `<circle class="sz-ziel" cx="${ex}" cy="${ey}" r="8" fill="var(--ink)" stroke="var(--buehne)" stroke-width="3"/>` + _skStand(l, 180, 98, 42) + _szT(180, 126, 18, `${_spZahl(d.pct)} %`, 'var(--ink2)', 'middle'), _skPaar(l, true, 34, 52, 44, 8, 50).concat(_skPaar(l, false, 326, 52, 44, -8, 50)));
}
// Die Münze: es hätte so oder so ausgehen können.
function _skMuenze(d, l){
  return _szene('muenze', [15, 133], _szSchein(180, 74, 120, 'G') + `<g class="sz-wurf" style="transform-origin:180px 74px">${_szMuenze(180, 74, 53, 'G')}${_skStand(l, 180, 86, 33)}</g>`,
    _skPaar(l, true, 34, 52, 48, 42, 44).concat(_skPaar(l, false, 326, 52, 48, -42, 44)));
}
// Zwei Welten in einem Team: jeder auf einer Säule, so hoch wie seine Elo.
function _skGefaelle(d, l){
  const e = d.elo || {}, ids = l.W.concat(l.L), lo = Math.min(...ids.map(i => e[i] || 0)), hi = Math.max(...ids.map(i => e[i] || 0)), Y = id => 116 - 62 * ((e[id] || 0) - lo) / Math.max(1, hi - lo);
  const team = (t, x, dx, w) => t.map((id, i) => _szSaeule(l.X(x + i * dx) - 22, Y(id), 44, 156 - Y(id), w ? 'A' : 'S', w, i * 3)).join('');
  const g = (t, x, dx, w) => t.map((id, i) => [id, l.X(x + i * dx), Y(id) - 25, 44, w ? 'w' : 'aus']);
  return _szene('gefaelle', [2, 134], team(l.W, 36, 54, true) + team(l.L, 324, -54, false) + _skStand(l, 180, 84, 44), g(l.W, 36, 54, true).concat(g(l.L, 324, -54, false)));
}
// Eine Sternschnuppe: so ein Ausgang fällt aus der Reihe.
function _skSchnuppe(d, l){
  const X = l.X;
  return _szene('schnuppe', [4, 132], _szSterne(28, 132) + `<g class="sz-schnuppe" style="--r:${l.aw ? 1 : -1}"><path d="M${X(24)} 8L${X(236)} 35.500L${X(234)} 41Z" fill="url(#sz${l.aw ? 'Az' : 'Azr'})" opacity=".8"/>${_szSchein(X(236), 38, 40, 'A')}<circle cx="${X(236)}" cy="38" r="6" fill="var(--acid)"/></g>` + _skStand(l, 180, 100, 46),
    _skPaar(l, true, 34, 72, 44, 40, 34).concat(_skPaar(l, false, 326, 72, 44, -40, 34)));
}
// Der Herzschlag: bei den Siegern schlägt er noch.
function _skHerz(d, l){
  const zug = [[0, 0], [30, 0], [40, -8], [48, 0], [58, 0], [66, 10], [78, -30], [90, 22], [98, 0], [112, 0], [122, -10], [132, 0], [150, 0]], X = l.X, y = 100;
  const w = zug.map(([x, v]) => `${_sz1(X(x * 1.2))} ${y + v}`).join('L'), v = [[360, 0], [306, 0], [298, -5], [291, 4], [284, 0], [180, 0]].map(([x, u]) => `${X(x)} ${y + u}`).join('L');
  return _szene('herz', [12, 129], _szSchein(X(94), y, 90, 'A') + `<path class="sz-linie" pathLength="1" d="M${v}" stroke="var(--red)" stroke-opacity=".7"/><path class="sz-linie" pathLength="1" d="M${w}" stroke="var(--acid)"/><circle class="sz-ziel" cx="180" cy="${y}" r="5" fill="var(--acid)"/>` + _skStand(l, 180, 60, 44),
    _skPaar(l, true, 32, 42, 44, 52, 0).concat(_skPaar(l, false, 328, 42, 44, -52, 0)));
}
// Der klare Sieg: eine Welle, die fast die ganze Karte nimmt.
function _skWelle(d, l){
  const X = l.X, k = 256, a = 22, w = `C${X(k + a)} 34 ${X(k - a)} 58 ${X(k)} 84S${X(k + a)} 128 ${X(k - 6)} 150`;
  return _szene('welle2', [10, 138], `<path class="sz-flut" d="M${X(-SZ_RAND)} 0H${X(k)}${w}H${X(-SZ_RAND)}Z" fill="url(#szBA)"/><path class="sz-linie" pathLength="1" d="M${X(k)} 0${w}" stroke="var(--acid)"/>`
    + _skStand(l, X(176), 94, l.hoch > 9 ? 52 : 60), _skPaar(l, true, 36, 48, 52, 38, 50).concat(_skPaar(l, false, 332, 50, 38, -8, 48)));
}
// Ohne Anlass: vier Gesichter, der Stand, das Licht bei den Siegern.
function _skLicht(d, l){
  return _szene('licht', [8, 109], _szSchein(l.X(60), 60, 110, 'A') + _skStand(l, 180, 78, 54), _skPaar(l, true, 36, 36, 46, 38, 44).concat(_skPaar(l, false, 324, 36, 46, -38, 44)));
}
// ── Was nur hier so aussieht: der Court ──────────────────────────────
const SK_WORT = {eins:'Satz'};
// Der Court von oben, jeder auf seiner Seite.
function _skFeld(d, l){
  const s = (d.slots || []).slice(0, 4), p = [[74, 40], [74, 92], [286, 40], [286, 92]];
  if(s.length < 4) return _skLicht(d, l);
  return _szene('feld', [2, 131], `<path d="M14 12H346V120H14Z" fill="url(#szTi)" stroke="var(--line2)" stroke-width="1.8"/><path d="M42 12V120M318 12V120M42 66H106M254 66H318" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1.6"/><path d="M180 6V38M180 94V126" stroke="var(--ink2)" stroke-width="2.6" stroke-linecap="round"/>`
    + _szSchein(l.X(88), 66, 84, 'A') + _skStand(l, 180, 81, 42), s.map((x, i) => [x.id, p[i][0], p[i][1], 46, x.w ? 'w' : 'aus']));
}
// Ein Ball mit Naht und seinem Schatten am Boden. Der letzte hat beides
// getrennt (`nur`): der Ball fliegt, und der Schatten kommt, wenn er landet.
function _skBall(x, y, R, nur){
  const r = _sz1;
  return (nur === true ? '' : `<ellipse cx="${r(x)}" cy="${r(y + R)}" rx="${r(R * 1.05)}" ry="${r(R * .3)}" fill="#000" opacity=".5"/>`) + (nur === false ? '' : `<circle cx="${r(x)}" cy="${r(y)}" r="${R}" fill="url(#szBu)"/><path d="M${r(x - R * .92)} ${r(y - R * .3)}Q${r(x - R * .1)} ${r(y + R * .1)} ${r(x - R * .28)} ${r(y + R * .95)}M${r(x + R * .3)} ${r(y - R * .95)}Q${r(x + R * .16)} ${r(y - R * .12)} ${r(x + R * .96)} ${r(y + R * .2)}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="${r(R * .17)}"/>`);
}
// Zu Null: der Glaskäfig des Courts von innen, davor die Zahl der Sieger aus
// Metall und die Null als leerer Umriss; am Boden liegt je Game ein Ball. Der
// letzte kommt von den Siegern, knallt ans Glas und rollt zu den anderen; er
// fällt hinter der Zahl herunter, deshalb liegt der Stand auf eigener Lage.
// Vorher war die Null ein Bagel: der Witz verdeckte das Ergebnis, und wer
// ihn nicht kannte, sah einen goldenen Reifen neben einer Ziffer.
function _skZunull(d, l){
  const x0 = 91, x1 = 269, o = 18, m = 40, u = 114, s = 22, r = _sz1, feld = [6, 152], b = 360 + 2 * SZ_RAND;
  // Das Gitter über dem Glas, jede Masche an den Pfosten abgeschnitten.
  let netz = '';
  for(let x = x0 - s + 4; x < x1; x += 7.5) for(const auf of [true, false]){
    const y = t => auf ? m + (o - m) * t : o + (m - o) * t, a = Math.max(0, (x0 - x) / s), z = Math.min(1, (x1 - x) / s);
    if(z > a) netz += `M${r(x + a * s)} ${r(y(a))}L${r(x + z * s)} ${r(y(z))}`;
  }
  const stab = (x, y, w, h, q) => `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="${r(Math.min(w, h) / 2)}" fill="url(#szM${q})"/>`, n = Math.min(10, l.hoch), dx = Math.min(21, 150 / n);
  const ort = i => 180 + (i - (n - 1) / 2) * dx, letzter = l.aw ? n - 1 : 0, um = l.aw ? '' : ' um';
  const zahl = (x, t, art) => `<text class="sz-n" x="${l.X(x)}" y="${l.hoch > 9 ? 100 : 109}" font-size="${l.hoch > 9 ? 50 : 78}" text-anchor="middle" ${art}>${t}</text>`;
  return _szene('zunull', feld, `<path d="M${x0} ${u}H${x1}L404 158H-44Z" fill="url(#szHa)"/><path d="M180 ${u}V158M58 130H302" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.6"/>`
    + `<path d="M${x0} ${m}L16 22L-20 146L${x0} ${u}ZM${x1} ${m}L344 22L380 146L${x1} ${u}Z" fill="var(--blue)" fill-opacity=".06"/><path d="M${x0} ${o}L30 -6M${x1} ${o}L330 -6M${x0} ${m}L16 22M${x1} ${m}L344 22M${x0} ${u}L-20 146M${x1} ${u}L380 146" fill="none" stroke="var(--gold)" stroke-opacity=".34" stroke-width="2.4"/>`
    + `<path d="M${x0} ${m}H${x1}V${u}H${x0}Z" fill="url(#szGl)"/><path class="sz-netz" d="${netz}" fill="none" stroke="#fff" stroke-opacity=".2"/><path d="M${r(x0 + (x1 - x0) / 3)} ${o}V${u}M${r(x1 - (x1 - x0) / 3)} ${o}V${u}" stroke="var(--gold)" stroke-opacity=".28" stroke-width="1.8"/>` + _szSchein(180, 78, 100, 'G')
    + `<g class="sz-rahmen">${stab(x0 - 3, o - 3, 6, u - o + 6, 'g')}${stab(x1 - 3, o - 3, 6, u - o + 6, 'g')}${stab(x0 - 3, o - 3, x1 - x0 + 6, 6, 'q')}${stab(x0, m - 1.6, x1 - x0, 3.2, 'q')}</g>`
    + Array.from({length:n}, (_, i) => i === letzter ? '' : `<g class="sz-spur" style="--i:${i}">${_skBall(ort(i), 137, 7)}</g>`).join(''),
    _skPaar(l, true, 28, 45, 50, 31, 47).concat(_skPaar(l, false, 340, 38, 42, -30, 38)),
    `<i class="sz-glas" style="left:${r((x0 + SZ_RAND) / b * 100)}%;width:${r((x1 - x0) / b * 100)}%;top:${r((m - feld[0]) / (feld[1] - feld[0]) * 100)}%;height:${r((u - m) / (feld[1] - feld[0]) * 100)}%"></i><i class="sz-treffer" style="${_szOrt(l.X(250), 62, feld, 34)}"></i>` + _szLage('sz-schatten' + um, feld, _skBall(ort(letzter), 137, 7, false))
    + `<i class="sz-ball${um}" style="${_szOrt(ort(letzter), 137, feld, 14)}"><svg viewBox="-28 -28 56 56" aria-hidden="true">${_skBall(0, 0, 7, true)}</svg></i>`
    + _szLage('sz-ziel', feld, `${zahl(143, _spZahl(l.hoch), 'fill="url(#szZi)" stroke="#2c1d04" stroke-width="5" stroke-linejoin="round" paint-order="stroke"')}${zahl(219, '0', 'fill="var(--buehne)" fill-opacity=".35" stroke="var(--ink2)" stroke-opacity=".7" stroke-width="1.8"')}<g fill="var(--ink2)" fill-opacity=".8"><circle cx="${l.X(181)}" cy="70" r="4.2"/><circle cx="${l.X(181)}" cy="96" r="4.2"/></g>`));
}

// Welche Zeichnung zu welcher Form gehört. `krimi`, `zeile`, `abstand`,
// `weste`, `transfer` und `pucks` stehen nur noch in alten Karten und
// bekommen die nächste Verwandte.
const SK_BILD = {
  plakat:_skPerlen, ticket:_skTicket, kreide:_skKreide, berge:_skBerge, rennen:_skRennen, riese:_skRiese,
  tafel:_skTafel, strom:_skStrom, balken:_skBalken, feld:_skFeld, tauziehen:_skSeil, tacho:_skTacho, muenze:_skMuenze,
  gefaelle:_skGefaelle, streu:_skSchnuppe, herz:_skHerz, zunull:_skZunull, deutlich:_skWelle,
  aussenseiter:d => _szWippe(d, true),
  krimi:_skHerz, zeile:_skLicht, abstand:_skWelle, weste:_skZunull, transfer:_skStrom, pucks:_skTafel
};
function _skBild(key, d){ return d && SK_BILD[key] ? SK_BILD[key](d, _skLage(d)).replace('class="sp-fk sz', 'class="sp-fk sz sp-kopf') : ''; }

// Welche Zeichnung ein Fuß bekommt: reihum die nächste nach der, die dieser
// Anlass beim letzten Mal trug; `null` ist seine erste. Was zu den Daten
// nicht passt (ein Platz fehlt, zwei runde Zahlen auf einmal), fällt aus.
function _spFussArt(m, key, data){
  const arten = [null].concat(Object.keys(SP_FUSS_ART).filter(a => SP_FUSS_ART[a].key === key && SP_FUSS_ART[a].bild(data)));
  if(arten.length < 2) return null;
  const B = _spBasis(), bis = B.idx.get(m.id);
  for(let j = (bis == null ? 0 : bis) - 1, n = 0; j >= 0 && n < 150; j--, n++){
    const o = _spFussVon(B.chrono[j].id);
    if(o && o.key === key) return arten[(arten.indexOf((o.data && o.data.art) || null) + 1) % arten.length];
  }
  return null;
}
