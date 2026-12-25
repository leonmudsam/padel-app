// ═══════════════════════════════════════════════════════════════════════
// [§C33] DAS BILD EINES FUN FACTS
// ═══════════════════════════════════════════════════════════════════════
// Jeder Fun Fact trug dieselbe Form: eine große Zahl links, der Satz rechts.
// „3 Tage ohne Spiel", „41 Awards", „3830 Prestige" und „7:2 Duelle" standen
// untereinander und sahen gleich aus — die Pause wie die Vitrine, das Duell
// wie das Prestige. Jede Vorlage legt jetzt die Daten ihres Bilds in
// `dataRef.bild` [28-news-ambient], und hier wird daraus der Kopf ihres
// Anlasses: das Rennen der ersten drei, das Tauziehen zweier Spieler, der Lauf
// eines Duos, die Tage der Pause, die Vitrine, die Stufe der Leiter, die zwei
// Rollen, die Verteilung der Ergebnisse, die Säulen der Spieltage, der Platz
// im Feld, die Tafel des Monats und das Zählwerk.
//
// Gezeichnet wird nur, was gespeichert ist — ein Fun Fact ist eine Ziehung
// und erzählt vom Tag, an dem er stand. Eine ältere Karte ohne `bild` behält
// ihre Zahl links. Die Bilder sind leise wie die Karte [§C25]: Metall, die
// Farbe ihrer Familie (`--story`) nur am Ersten und an dem, worum es geht.
//
// Jedes Bild nennt die Namen seiner Spieler im Text, nicht nur als Gesicht:
// wer den Feed überfliegt, will wissen, wer gemeint ist, und ein Gesicht mit
// zwei Buchstaben sagt das nicht [§C33]. Kein Name wird gekürzt; er bricht um.

function _ffChip(pid){ const p = pmap()[pid]; return p ? avHtml(p, '', {}) : ''; }
function _ffNm(pid){ return `<span class="ff-nm">${esc(_spName(pid))}</span>`; }
// Eine Zahl, wie sie im Satz steht: ganz, ab fünf Stellen mit Tausenderpunkt
// (`tausender` [§C27]). `_spZahl` setzte den Punkt schon ab vier, und auf
// der Karte stand „1.000" über „1000 Games" in der Schlagzeile.
function _ffZl(v){ return tausender(String(Math.round(Number(v) || 0))); }
function _ffPct(x){ return Math.max(0, Math.min(100, Math.round((Number(x) || 0) * 1000) / 10)); }

function _faktBild(s, gross){
  const d = (s && s.dataRef) || {};
  // Die Pause ist kein Fun Fact aus dem Slot, sie trägt ihre Zahlen aber
  // schon im `dataRef` [27-news-generator].
  if(d.type === 'dry_spell') return _ffPause(d);
  const b = d.bild;
  if(!b || typeof b !== 'object') return '';
  const f = _FF_FORM[b.f];
  if(!f) return '';
  // Jede Zahl steht auf der Karte genau einmal [§C33]: was die Schlagzeile
  // nennt, schreibt das Bild nicht noch einmal daneben. Gefragt wird nach
  // der Zahl als Ganzes („6" steht nicht in „16" und nicht in „6:4").
  const imTitel = (() => { const z = new Set(String((s && s.title) || '').replace(/(\d)\.(\d{3})/g, '$1$2')
    .replace(/\d+:\d+/g, ' ').match(/\d+(,\d+)?/g) || []);
    return v => z.has(String(v)); })();
  let h = '';
  try { h = f(b, d, imTitel) || ''; } catch(e){ h = ''; }
  // Nach unten (`neg`) zeichnet dasselbe Bild in Rot [§C25]: die Klasse
  // gilt auch im Blatt und in der Übersicht, wo keine Karte darum liegt.
  const [was, wie] = FF_TITEL[b.f] || [];
  return h ? `<div class="ff ff-${esc(b.f)}${d.neg ? ' neg' : ''}${gross ? ' gross' : ''}">${was ? `<div class="sz-ti"><b>${was}</b>${wie ? `<span>${wie}</span>` : ''}</div>` : ''}${h}<i class="sz-r r-${_spVisualHash(b.f) % 2 ? 'streif' : 'sterne'}" style="--rd:${(_spVisualHash(b.f) % 20) / 10}s"></i></div>` : '';
}
// Was ein Bild misst, wenn es das nicht selbst sagt: dieselbe Aufschrift wie
// über einem Fuß (`_szMitTitel`) [§C33]. „+18" neben zwei Achsen war die
// Siegquote, „98 · 98 · 60" waren Siege, und die Karte nannte keins davon.
// Bilder mit eigener Legende oder Einheit stehen nicht hier.
const FF_TITEL = {
  steigung:['Siegquote'], saisons:['Platz je Monat'], berge:['Elo je Monat'], gipfel:['Elo im Monat'], aufwind:['Elo über acht Wochen'],
  duoringe:['Siegquote als Duo'], posv:['Platz nach jedem Spieltag'], achterbahn:['Elo nach jedem Spieltag'],
  tempolauf:['Siege nach gleich vielen Sätzen'], halbzeit:['Siegquote im Monat'], quellen:['Prestige in 14 Tagen'],
  partnernetz:['Sätze als Duo', 'dicke Linie: viele'], duonetz:['Partner der beiden'], karriere:['Elo der Laufbahn'],
  chronik:['Eintrag je Monat'], insleiter:['Insignien nach Prestige'], anzeige:['Siege und Niederlagen']
};

// ── Das Rennen: die ersten drei als Balken ──────────────────────────────
// Die Breite rechnet die Vorlage aus; hier steht nur, wie lang.
function _ffRennen(b){
  const r = (b.r || []).filter(x => pmap()[x.p]);
  if(!r.length) return '';
  return r.map((x, k) => `<div class="ff-r${k === 0 ? ' eins' : ''}" style="--k:${k}">${_ffChip(x.p)}`
    + `<span class="ff-r-m">${_ffNm(x.p)}<span class="ff-bar"><i style="width:${_ffPct(x.w)}%"></i></span></span>`
    + `<b class="num">${esc(String(x.t))}</b></div>`).join('');
}

// ── Das Podest: Platz zwei, eins, drei, die Höhe nach dem Platz ─────────
// Für einen Bestwert der Liga: wer ihn hält, steht oben, und die beiden
// dahinter stehen daneben. Wie bei jedem Podest der App [§C27] ist die Höhe
// der Platz und nicht der Wert; den nennt die Zahl im Sockel. Mit `ins` trägt
// jeder sein Wappen — beim Prestige ist das Zeichen die Aussage.
function _ffPodest(b){
  const pm = pmap(), r = (b.r || []).filter(x => pm[x.p]);
  if(!r.length) return '';
  const folge = r.length >= 3 ? [1, 0, 2] : r.length === 2 ? [1, 0] : [0];
  return `<div class="ff-pd">` + folge.map(k => `<span class="ff-pd-s p${k + 1}" style="--k:${k}">`
    + (b.ins ? avHtml(pm[r[k].p], '', {ins:true, px:48, feuer:0}) : _ffChip(r[k].p))
    + `${_ffNm(r[k].p)}<em><b class="num">${esc(String(r[k].t))}</b><small class="num">${k + 1}</small></em></span>`).join('') + `</div>`;
}

// ── Die Sammlung: jeder Titel ein Feld ──────────────────────────────────
// Eine Anzahl ist keine Quote: sie wächst mit jedem Titel, und genau das
// zeigt die Reihe — siebzehn Felder sind siebzehn Tage.
function _ffSammlung(b){
  const r = (b.r || []).filter(x => pmap()[x.p]);
  if(!r.length) return '';
  return r.map((x, k) => {
    const n = Math.max(0, x.n | 0), z = Math.min(n, 30);
    return `<div class="ff-sm${k === 0 ? ' eins' : ''}" style="--k:${k}">${_ffChip(x.p)}<span class="ff-r-m">${_ffNm(x.p)}`
      + `<span class="ff-zl">${'<i class="w"></i>'.repeat(z)}${n > z ? '<i class="mehr"></i>' : ''}</span></span>`
      + `<b class="num">${esc(String(x.t))}</b></div>`;
  }).join('');
}

// ── Die Meistertitel: wer die meisten hat, im ganzen Zeichen ───────────
// Sterne gibt es nur an einem Wappen [§C26]: der Erste steht mit Avatar,
// Insignium und seinen Sternen, die übrigen als Avatar mit ihrer Zahl. In
// der Liste standen lose Sterne neben nackten Gesichtern, und es sah aus,
// als fehlte das Wappen.
function _ffSterne(b){
  const pm = pmap(), r = (b.r || []).filter(x => pm[x.p]);
  if(!r.length) return '';
  return r.map((x, k) => {
    const n = Math.max(0, x.n | 0), z = Math.min(n, 12);
    return `<div class="ff-sn${k === 0 ? ' eins' : ''}" style="--k:${k}">${k === 0 ? avHtml(pm[x.p], '', {ins:true, px:54, feuer:0}) : _ffChip(x.p)}`
      + `<span class="ff-r-m">${_ffNm(x.p)}<span class="ff-zl">${'<i class="w"></i>'.repeat(z)}${n > z ? '<i class="mehr"></i>' : ''}</span></span>`
      + `<b class="num">${n}</b></div>`;
  }).join('');
}

// ── Das Zählwerk einer Summe: die Ziffern des Ersten, der Zweite dahinter
function _ffZahl(b){
  const pm = pmap();
  if(!pm[b.p]) return '';
  const z = b.zweiter && pm[b.zweiter.p] ? b.zweiter : null;
  return `<div class="ff-zw"><span class="ff-zw-z">${String(b.n | 0).split('').map((c, i) => `<i class="num" style="--k:${i}">${c}</i>`).join('')}</span>`
    + `<span class="ff-zw-m"><span class="ff-zw-p">${_ffChip(b.p)}${_ffNm(b.p)}</span>`
    + (z ? `<small class="num">+${(b.n | 0) - (z.n | 0)} vor <b>${esc(_spName(z.p))}</b> mit ${z.n | 0}</small>` : '') + `</span></div>`;
}

// ── Das Tauziehen zweier Spieler ────────────────────────────────────────
function _ffDuell(b){
  const pm = pmap();
  if(!pm[b.a] || !pm[b.b]) return '';
  const n = (b.wa | 0) + (b.wb | 0);
  const pa = n ? Math.round((b.wa | 0) / n * 100) : 50;
  return `<div class="ff-dl"><span class="ff-dl-s${b.wa >= b.wb ? ' vorn' : ''}">${_ffChip(b.a)}<b class="num">${b.wa | 0}</b></span>`
    + `<span class="ff-dl-bar"><i style="width:${pa}%"></i></span>`
    + `<span class="ff-dl-s re${b.wb > b.wa ? ' vorn' : ''}"><b class="num">${b.wb | 0}</b>${_ffChip(b.b)}</span></div>`
    + `<div class="ff-dl-n">${_ffNm(b.a)}<small class="num">${n} Sätze</small>${_ffNm(b.b)}</div>`;
}

// ── Ein Duo: zwei Gesichter, darunter jede gemeinsame Partie oder der Lauf
function _ffDuo(b){
  const pm = pmap();
  if(!pm[b.a] || !pm[b.b]) return '';
  let zellen = '', zahl = '';
  if(b.g){
    const g = Math.min(40, b.g | 0), w = Math.round((b.w | 0) / (b.g | 0) * g);
    zellen = Array.from({length:g}, (_, i) => `<i class="${i < w ? 'w' : ''}"></i>`).join('');
    zahl = `${b.w | 0} von ${b.g | 0}`;
  } else if(b.lauf){
    const best = Math.max(b.lauf | 0, b.best | 0), zeig = Math.min(20, best);
    zellen = Array.from({length:zeig}, (_, i) => `<i class="${i < Math.min(zeig, b.lauf | 0) ? 'w' : 'ziel'}"></i>`).join('');
    zahl = (b.lauf | 0) >= best ? `${b.lauf | 0} in Serie` : `${b.lauf | 0} von ${best}`;
  }
  return `<div class="ff-duo"><span class="ff-duo-k">${_ffChip(b.a)}${_ffChip(b.b)}</span>`
    + `<span class="ff-duo-m"><span class="ff-duo-n">${_ffNm(b.a)}<i>und</i>${_ffNm(b.b)}</span>`
    + `<span class="ff-zl">${zellen}</span></span><b class="num">${esc(zahl)}</b></div>`;
}

// ── Die Pause: ein Feld je Tag seit der letzten Partie ──────────────────
// Wie in einem Kalender: der Spieltag voll, die stillen Tage danach mit
// ihrem Datum, dahinter leer, was bis zur längsten Pause der Liga fehlt. Eine
// kurze Reihe leerer Kästchen stand links in der Karte, und welcher Tag
// welcher war, stand nirgends.
function _ffPause(d){
  const n = Math.max(0, d.daysSince | 0), rek = Math.max(0, d.maxGapDays | 0);
  if(!n) return '';
  const len = Math.min(28, Math.max(n, rek) + 1), sp = len <= 14 ? len : Math.ceil(len / 2);
  const m = d.lastMatchId ? _spMatch(d.lastMatchId) : null, ab = m ? new Date(m.created_at) : null;
  const tag = i => ab ? new Date(ab.getFullYear(), ab.getMonth(), ab.getDate() + i).getDate() : '';
  const zellen = Array.from({length:len}, (_, i) =>
    `<i class="${i === 0 ? 'sp' : i <= n ? 'still' : 'frei'}${i === rek && rek < len ? ' pz-max' : ''}" style="--k:${i}">${tag(i)}</i>`).join('');
  const fehlt = rek - n;
  return `<div class="ff ff-pause"><span class="ff-pz" style="--n:${sp}">${zellen}</span>`
    + `<div class="ff-pz-l"><span class="a">letzter Satz</span>`
    + (rek ? `<span class="e">${fehlt > 0 ? `<b class="num">${fehlt}</b> ${fehlt === 1 ? 'Tag' : 'Tage'} bis zum Rekord` : fehlt ? 'neuer Rekord' : 'Rekord eingestellt'}</span>` : '') + `</div><i class="sz-r r-streif" style="--rd:0s"></i></div>`;
}

// ── Die Vitrine: jede Auszeichnung des Katalogs als Feld ────────────────
// Neue Karten zählen jedes Mal (`gesamt`, je Auszeichnung `n`): ein Feld
// leuchtet so stark, wie oft sie geholt wurde, und die große Zahl ist die
// Summe. Gespeicherte Karten ohne `gesamt` zeigen weiter „41 von 50".
function _ffVitrine(b){
  const pm = pmap();
  if(!pm[b.p]) return '';
  const hat = new Set(b.hat || []), n = b.n || {};
  const kat = b.gold ? BADGES.filter(x => rarityOf(x.id) === 'legendary') : BADGES;
  const max = Math.max(1, ...kat.map(x => Number(n[x.id]) || 0));
  const st = x => b.gesamt && hat.has(x.id)
    ? ` style="--a:${(0.45 + 0.55 * Math.log1p(Number(n[x.id]) || 1) / Math.log1p(max)).toFixed(2)}"` : '';
  const felder = kat.map(x => `<i class="${hat.has(x.id) ? 'hat ' + rarityOf(x.id) : ''}"${st(x)}>${svgI(x.ic || 'trophy')}</i>`).join('');
  const zahl = b.gesamt ? `${_spZahl(b.gesamt)}<small> geholt</small>` : `${hat.size}<small> von ${kat.length}</small>`;
  return `<div class="ff-vt-k">${_ffChip(b.p)}${_ffNm(b.p)}<b class="num">${zahl}</b></div>`
    + `<span class="ff-vt${b.gold ? ' gold' : ''}">${felder}</span>`;
}

// ── Die Medaille: die zuletzt vergebene goldene Auszeichnung ────────────
function _ffMedaille(b){
  const pm = pmap(), x = BADGES.find(y => y.id === b.b);
  if(!pm[b.p] || !x) return '';
  const alle = Object.keys(pm).filter(id => sichtbar(pm[id])).length;
  const n = Math.max(1, Math.min(alle, b.n | 0));
  return `<div class="ff-md"><span class="ff-md-z">${zkHtml(x.ic || 'trophyStar', 'g', 'viol')}${_ffChip(b.p)}</span>`
    + `<span class="ff-md-m"><b>${esc(x.name)}</b>${_ffNm(b.p)}`
    + `<span class="ff-pk">${Array.from({length:alle}, (_, i) => `<i class="${i < n ? 'hat' : ''}"></i>`).join('')}</span>`
    + `<small class="num">${n} von ${alle} tragen sie</small></span></div>`;
}

// ── Die Stufe: das Zeichen von jetzt, der Weg, das nächste ──────────────
function _ffStufe(b){
  const pm = pmap();
  if(!pm[b.p]) return '';
  const rang = (getPlayerRank(b.p) || {}).label;
  const z = k => { try { return insigniumStufeSvg(k, rang, 0, {bild:true}) || ''; } catch(e){ return ''; } };
  const sp = Math.max(1, (b.nachMin | 0) - (b.vonMin | 0));
  const anteil = Math.max(0, Math.min(1, ((b.punkte | 0) - (b.vonMin | 0)) / sp));
  const name = k => ((INSIGNIEN.find(x => x.key === k) || {}).name || '');
  return `<div class="ff-st"><span class="ff-st-z">${z(b.von)}<small>${esc(name(b.von))}</small></span>`
    + `<span class="ff-st-m">${_ffNm(b.p)}<span class="ff-bar"><i style="width:${(anteil * 100).toFixed(1)}%"></i></span>`
    + `<small class="num">${b.punkte | 0} von ${b.nachMin | 0}</small></span>`
    + `<span class="ff-st-z naechst">${z(b.nach)}<small>${esc(name(b.nach))}</small></span></div>`;
}

// ── Das Ziel: der eigene Stand gegen den Bestwert ───────────────────────
function _ffZiel(b){
  const pm = pmap();
  if(!pm[b.p]) return '';
  const halter = (b.halter || []).filter(id => pm[id]);
  return `<div class="ff-zi">${zkHtml(b.ic || 'trophy', '', '')}<span class="ff-zi-m">`
    + `<span class="ff-zi-r">${_ffChip(b.p)}${_ffNm(b.p)}<b class="num">${esc(b.mein || '')}</b><span class="ff-bar"><i style="width:${_ffPct(b.nah)}%"></i></span></span>`
    + (halter.length ? `<span class="ff-zi-r halter"><span class="sp-chips">${halter.map(_ffChip).join('')}</span><span class="ff-nms">${halter.map(_ffNm).join('')}</span>`
      + `<b class="num">${esc(b.stand || '')}</b><span class="ff-bar"><i style="width:100%"></i></span></span>` : '')
    + `</span></div>`;
}

// ── Die Seiten: Drive und Revés, um eine gemeinsame Mitte ────────────────
function _ffRolle(b){
  if(!pmap()[b.p]) return '';
  const s = Math.max(0, Math.min(100, b.s | 0)), a = Math.max(0, Math.min(100, b.a | 0));
  const stark = Math.abs(s - a) < 10 ? '' : s > a ? 's' : 'a';
  return `<div class="ff-rl-k">${_ffChip(b.p)}${_ffNm(b.p)}</div>`
    + `<div class="ff-rl${stark ? ' st-' + stark : ''}"><span class="ff-rl-l"><b class="num">${s} %</b><small>Drive · ${b.gs | 0} Sätze</small></span>`
    + `<span class="ff-rl-b"><span><i class="s" style="width:${s}%"></i></span><span><i class="a" style="width:${a}%"></i></span></span>`
    + `<span class="ff-rl-r"><b class="num">${a} %</b><small>Revés · ${b.ga | 0} Sätze</small></span></div>`;
}

// ── Die Verteilung der Satzergebnisse 6:0 bis 7:6 ───────────────────────
const FF_SAETZE = ['6:0', '6:1', '6:2', '6:3', '6:4', '7:5', '7:6'];
function _ffVerteilung(b){
  const je = (b.je || []).map(x => x | 0);
  if(je.length !== FF_SAETZE.length) return '';
  const max = Math.max(1, ...je), hl = new Set(b.hl || []);
  return `<span class="ff-vs">${je.map((n, i) => `<span class="${hl.has(i) ? 'hl' : ''}" style="--k:${i}">`
    + `<b class="num">${n}</b><em><i style="height:${Math.max(n ? 4 : 0, n / max * 100).toFixed(1)}%"></i></em><small class="num">${FF_SAETZE[i]}</small></span>`).join('')}</span>`;
}

// ── Säulen der Spieltage oder Wochen, die gemeinte hervorgehoben ─────────
function _ffSaeulen(b){
  const v = (b.v || []).map(x => x | 0);
  if(v.length < 2) return '';
  const max = Math.max(1, ...v), hl = new Set(b.hl || []);
  return `<span class="ff-sa${b.still ? ' still' : ''}">${v.map((n, i) => `<i class="${hl.has(i) ? 'hl' : ''}" style="height:${Math.max(6, n / max * 100).toFixed(1)}%;--k:${i}"></i>`).join('')}</span>`
    + `<div class="ff-sa-l"><span>${esc(b.l || '')}</span><span>die letzten ${v.length}</span></div>`;
}

// ── Der Platz im Feld: ein Punkt je Spieler, das eigene Gesicht an seinem
function _ffPlatz(b){
  if(!pmap()[b.p]) return '';
  const von = Math.max(1, Math.min(30, b.von | 0)), pl = Math.max(1, Math.min(von, b.platz | 0));
  return `<div class="ff-pl">${Array.from({length:von}, (_, i) => i + 1 === pl
      ? `<span class="ich">${_ffChip(b.p)}</span>` : `<i class="${i + 1 < pl ? 'vor' : ''}"></i>`).join('')}</div>`
    + `<div class="ff-pl-l">${_ffNm(b.p)}<span><b class="num">Platz ${pl}</b> von ${von}${b.t ? ' · ' + esc(b.t) : ''}</span></div>`;
}

// ── Die Tafel des Monats: jeder Eintrag ein Feld, die Träger daneben ────
function _ffTafel(b){
  const alle = Math.max(1, b.alle | 0), voll = Math.max(0, Math.min(alle, b.voll | 0));
  const tr = (b.traeger || []).filter(x => pmap()[x[0]]);
  return `<div class="ff-tf"><span class="ff-zl dicht">${Array.from({length:alle}, (_, i) => `<i class="${i < voll ? 'w' : ''}"></i>`).join('')}</span>`
    + `<span class="ff-tf-l"><b class="num">${voll}</b><small>von ${alle} vergeben</small></span></div>`
    + (tr.length ? `<div class="ff-tf-t">${tr.map(x => `<span>${_ffChip(x[0])}${_ffNm(x[0])}<b class="num">${x[1]}</b></span>`).join('')}</div>` : '');
}

// ── Die Halbzeit: die beiden Seiten des Monats nebeneinander ──────────
// Je Seite die drei mit der besten Siegquote im Monat, dieselbe Zeile wie
// das Rennen [§C27]: Gesicht, Name, Balken der Quote, die Quote. Revés
// links, Drive rechts wie auf dem Court [§C44]; der Erste jeder Seite in
// der Farbe der Karte.
function _ffHalbzeit(b){
  const seite = (l, ic, wort) => {
    const z = (l || []).filter(x => pmap()[x[0]]);
    if(!z.length) return '';
    return `<div class="ff-hz-s"><div class="ff-hz-k">${svgI(ic)}<b>${wort}</b></div>`
      + z.map((x, k) => { const q = x[2] ? Math.round(x[1] / x[2] * 100) : 0;
        return `<div class="ff-r${k === 0 ? ' eins' : ''}" style="--k:${k}">${_ffChip(x[0])}`
          + `<span class="ff-r-m">${_ffNm(x[0])}<span class="ff-bar"><i style="width:${q}%"></i></span></span>`
          + `<b class="num">${q}\u00a0%</b></div>`; }).join('') + `</div>`;
  };
  const r = seite(b.reves, 'posReves', 'Revés'), d = seite(b.drive, 'posDrive', 'Drive');
  return r && d ? `<div class="ff-hz">${r}${d}</div>` : '';
}

// ── Das Zählwerk: die runde Partie, wer sie gewonnen hat ───────────────
function _ffZaehler(b){
  const ziffern = String(b.n | 0).split('').map((z, i) => `<i class="num" style="--k:${i}">${z}</i>`).join('');
  const s = (b.sieger || []).filter(id => pmap()[id]);
  return `<div class="ff-zw"><span class="ff-zw-z">${ziffern}</span><span class="ff-zw-m">`
    + (s.length ? `<span class="sp-chips">${s.map(_ffChip).join('')}</span><span>${s.map(_ffNm).join('<i>und</i>')}</span>` : '')
    + (b.stand ? `<b class="num">${esc(b.stand)}</b>` : '') + `</span></div>`;
}

// ── Die laufende Serie: derselbe Lauf wie auf der Karte einer Serie [§C27]
function _ffLauf(b){
  if(!pmap()[b.p]) return '';
  return `<div class="ff-lf">${_ffChip(b.p)}${_ffNm(b.p)}</div>${_newsSerienBand(b.n | 0, false, true)}`;
}

// ═══ Die acht Fragen [§C33] ═══════════════════════════════════════════
// Ab hier zeichnet jede Form die Antwort auf genau eine Frage, mit den
// Zahlen, aus denen sie entsteht. Die Formen darüber bleiben stehen, solange
// eine gespeicherte Karte sie tragen kann: eine Karte ist ein Snapshot und
// behält ihr Bild. Jedes Gesicht trägt `data-pid` und öffnet im Blatt das
// Profil. Grün (`--acid`) und Rot stehen nur für eine Richtung [§C25]; was
// keine hat, ist Metall oder die leise Farbe der Karte.
//
// Die Formen stehen als Einträge der Tafel und nicht als eigene Funktionen:
// sie werden nur von hier aus gerufen, und jede Funktion auf oberster Ebene
// teilt sich ihren Namen mit der ganzen App.
// Eine Bahn der Erwartung: der Balken die geholten, der Strich die
// erwarteten, die Zahl rechts. Dieselbe für „mehr Siege als erwartet" und
// die Duo-Chemie [§C27].
function _ffErwartungReihe(wort, ist, erw, von){
  const a = Math.max(0, Math.min(100, ist / von * 100)), e = Math.max(0, Math.min(100, erw / von * 100));
  const lo = Math.min(a, e), hi = Math.max(a, e), mehr = a >= e;
  return `<span class="ff-ew-k">${wort}</span>`
    + `<span class="ff-ew-b"><i class="ist" style="width:${lo.toFixed(1)}%"></i>`
    + `<i class="${mehr ? 'mehr' : 'weniger'}" style="left:${lo.toFixed(1)}%;width:${(hi - lo).toFixed(1)}%"></i>`
    + `<u style="left:${e.toFixed(1)}%"></u><em class="num" style="left:${Math.max(12, Math.min(88, e)).toFixed(1)}%">erwartet ${_ffZl(erw)}</em></span>`
    + `<b class="num">${_ffZl(ist)}<small> von ${_ffZl(von)}</small></b>`;
}
const _FF_FORM = {
  rennen:_ffRennen, podest:_ffPodest, sammlung:_ffSammlung, sterne:_ffSterne, zahl:_ffZahl, duell:_ffDuell, duo:_ffDuo, vitrine:_ffVitrine, medaille:_ffMedaille,
  stufe:_ffStufe, ziel:_ffZiel, rolle:_ffRolle, verteilung:_ffVerteilung, saeulen:_ffSaeulen,
  platz:_ffPlatz, tafel:_ffTafel, zaehler:_ffZaehler, lauf:_ffLauf, halbzeit:_ffHalbzeit,

  // ── Die Meister: je Monat das Gesicht und der Abstand ─────────────
  // Gold, denn es ist ein Titel [§C25]; wer sie gesammelt hat, steht hell.
  // Ein goldener Ring statt eines Sterns: Sterne trägt nur ein Wappen
  // [§C26], und für sechs Wappen nebeneinander ist hier kein Platz.
  meister(b){
    const pm = pmap(), m = (b.m || []).filter(x => pm[x[1]]);
    if(m.length < 2) return '';
    // Die Monate vor den gezeigten in einem Satz: nach Jahren der Liga
    // stand darüber „holte fünf der vierzig Meistertitel“, und von den
    // übrigen vierunddreißig Monaten war nichts zu sehen.
    const a = b.alt, wer = b.hl && pm[b.hl] ? pm[b.hl].name : null;
    const davor = a && a[0] > 0 ? `<span>Davor ${a[0] === 1 ? 'ein Monat' : a[0] + ' Monate'}`
      + (wer ? `, ${a[1] ? (a[1] === 1 ? 'ein Titel' : a[1] + ' Titel') : 'kein Titel'} für ${esc(wer)}` : '') + `</span>` : '';
    return `<div class="ff-ms" style="--n:${m.length}">` + m.map((x, i) => `<span class="ff-ms-c${!b.hl || x[1] === b.hl ? ' hl' : ''}" style="--k:${i}">`
      + `<small>${esc(String(seasonLabel(x[0])).split(' ')[0].slice(0, 3))}</small>${rcpAvHtml(x[1], 32, {})}${_ffNm(x[1])}`
      + (x[2] != null ? `<b class="num">${mitMinus(x[2])}</b>` : '')
      + (x[2] != null && x[4] != null ? `<i class="num">+${x[2] - x[4]}</i>` : '') + `</span>`).join('') + `</div>`
      + `<div class="ff-se-l num"><span>Elo zum Monatsende und Vorsprung</span>${davor}</div>`;
  },

  // ── So hoch wie nie: je Monat ein Berg ─────────────────────────────
  // Der höchste Stand jedes Monats als Gipfel, der laufende in der Farbe
  // der Karte und mit dem Gesicht auf seiner Spitze; die gestrichelte
  // Linie ist der höchste Stand davor. Ob der Berg darüber hinausragt, ist
  // die Aussage; die Zahl steht im Titel.
  berge(b){
    const pm = pmap(), mp = (b.mp || []).map(x => [String(x[0] || ''), Number(x[1]) || 0]);
    if(!pm[b.p] || mp.length < 2) return '';
    const W = 260, H = 80, n = mp.length, f = v => v.toFixed(1);
    const lo = Math.min(0, ...mp.map(x => x[1])), hi = Math.max(...mp.map(x => x[1]), b.peak || 0);
    const Y = e => H - 2 - (e - lo) / Math.max(1, hi - lo) * (H - 14);
    const cx = i => (i + .5) / n * W, hw = W / n * .78;
    // Der Fuß eines Bergs am Rand endet am Rand: darüber hinaus lief die
    // Zeichnung aus der Karte.
    const rand = v => f(Math.max(0, Math.min(W, v)));
    // Ein Hügel mit runder Kuppe statt eines Dreiecks: die Spitze ist der
    // höchste Stand, die Flanken laufen weich aus [`glattPfad`].
    const berge = mp.map((x, i) => { const c = cx(i), y = f(Y(x[1]));
      return `<path class="ff-gp-m${i === n - 1 ? ' jetzt' : ''}" d="M${rand(c - hw)} ${H}C${rand(c - hw * .45)} ${H} ${rand(c - hw * .4)} ${y} ${f(c)} ${y}`
        + `C${rand(c + hw * .4)} ${y} ${rand(c + hw * .45)} ${H} ${rand(c + hw)} ${H}Z"/>`; }).join('');
    const vorher = b.peak != null ? Y(b.peak) : null;
    return `<div class="ff-kopf">${_ffNm(b.p)}${vorher != null ? `<small class="ff-gp-leg">${b.neu ? 'bester Monat davor' : 'eigener Höchststand'}</small>` : ''}</div>`
      + `<div class="ff-gp"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${berge}`
      + (vorher != null ? `<path class="ff-gp-r" d="M0 ${f(vorher)}H${W}"/>` : '') + `</svg>`
      + `<span class="ff-gp-p" data-pid="${esc(b.p)}" style="left:${(cx(n - 1) / W * 100).toFixed(2)}%;top:${(Y(mp[n - 1][1]) / H * 100).toFixed(2)}%">${rcpAvHtml(b.p, 24, {})}</span></div>`
      + `<div class="ff-gp-x" style="--n:${n}">${mp.map((x, i) => `<small${i === n - 1 ? ' class="jetzt"' : ''}>${esc(x[0])}</small>`).join('')}</div>`;
  },

  // ── Das Netz eines Spielers: jeder Partner auf einem Kreis ─────────
  // Die Linie so stark wie die gemeinsamen Sätze, wie im Netz der Duos
  // [§C27]; wer fehlt, steht ohne Linie und umrandet, wer neu dazukam, in
  // der Farbe der Karte. Jeder Name klein unter seinem Gesicht.
  partnernetz(b){
    const pm = pmap(), z = (b.z || []).filter(x => pm[x[0]]);
    if(!pm[b.p] || z.length < 4) return '';
    const fehlt = new Set(b.fehlt || []), max = Math.max(1, ...z.map(x => x[1] | 0));
    const W = 260, H = 170, n = z.length, f = v => v.toFixed(1);
    const pos = i => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [W / 2 + 104 * Math.cos(a), H / 2 + 62 * Math.sin(a)]; };
    const pc = (x, y) => `left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%`;
    const linien = z.map((x, i) => { if(!x[1]) return ''; const [px, py] = pos(i);
      return `<path class="ff-pn-l${x[0] === b.neu ? ' neu' : ''}" d="M${W / 2} ${H / 2}L${f(px)} ${f(py)}" style="stroke-width:${(.8 + (x[1] | 0) / max * 3.4).toFixed(2)}"/>`; }).join('');
    return `<div class="ff-pn"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${linien}</svg>`
      + z.map((x, i) => { const [px, py] = pos(i);
        return `<span class="ff-pn-p${fehlt.has(x[0]) ? ' fehlt' : ''}${x[0] === b.neu ? ' neu' : ''}" data-pid="${esc(x[0])}" style="${pc(px, py)}">${_ffChip(x[0])}<b>${esc(_spName(x[0]))}</b></span>`; }).join('')
      + `<span class="ff-pn-m" data-pid="${esc(b.p)}" style="${pc(W / 2, H / 2)}">${rcpAvHtml(b.p, 34, {})}${_ffNm(b.p)}</span></div>`;
  },

  // ── Ein Duo in Serie: die Kette zwischen zwei Gesichtern ───────────
  // Jeder gemeinsame Sieg ein Glied; gestrichelt bis zur besten Serie der
  // beiden, der Strich die längste eines anderen Duos — wie die Serie eines
  // Spielers, aber als Kette, die die beiden verbindet.
  kette(b){
    const pm = pmap();
    if(!pm[b.a] || !pm[b.b]) return '';
    const n = b.n | 0, best = b.best | 0, liga = b.liga | 0, len = Math.min(24, Math.max(n, best, liga, 2));
    const glieder = Array.from({length:len}, (_, i) => { const k = i < n ? 'w' : i < best ? 'ziel' : 'leer', x = 6 + i * 9;
      return i % 2 ? `<rect class="ff-kt-g ${k}" x="${x - 4.5}" y="5.5" width="9" height="5" rx="2.5"/>`
        : `<rect class="ff-kt-g ${k}" x="${x - 6}" y="3" width="12" height="10" rx="5"/>`; }).join('')
      + (liga > n && liga <= len ? `<path class="ff-kt-l" d="M${6 + (liga - 1) * 9 + 6} 0V16"/>` : '');
    const rechts = [best > n ? `beste der beiden ${best}` : '', liga > n ? `längste eines Duos ${liga}` : ''].filter(Boolean).join(' · ');
    return `<div class="ff-kt"><span class="ff-kt-p" data-pid="${esc(b.a)}">${rcpAvHtml(b.a, 28, {})}${_ffNm(b.a)}</span>`
      + `<svg viewBox="0 0 ${len * 9 + 3} 16" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${glieder}</svg>`
      + `<span class="ff-kt-p" data-pid="${esc(b.b)}">${rcpAvHtml(b.b, 28, {})}${_ffNm(b.b)}</span></div>`
      + `<div class="ff-se-l num"><span>seit ${esc(datumFmt(b.seit, 'tm'))}</span>${rechts ? `<span>${esc(rechts)}</span>` : ''}</div>`;
  },

  // ── Das Rennen um das Team der Saison: der Verlauf des Monats ──────
  // Je Duo seine Elo zusammen nach jedem Spieltag, an dem es spielte, als
  // Kurve über die Tage des Monats; das gemeinte in der Farbe der Karte,
  // die übrigen in Metall, das dritte gestrichelt. Darunter die Duos mit
  // dem Stand von heute.
  teamrennen(b){
    const pm = pmap(), z = (b.z || []).filter(x => pm[x[0]] && pm[x[1]]);
    if(!z.length) return '';
    const W = 260, H = 78, tage = Math.max(2, b.tag | 0), f = v => v.toFixed(1);
    const alle = z.flatMap(x => (x[4] || []).map(e => e[1])).concat([0]);
    const lo = Math.min(...alle), hi = Math.max(1, ...alle);
    const X = d => 4 + (d - 1) / (tage - 1) * (W - 8), Y = e => H - 6 - (e - lo) / Math.max(1, hi - lo) * (H - 14);
    const andere = z.filter(x => paarKey(x[0], x[1]) !== b.hl);
    const art = x => paarKey(x[0], x[1]) === b.hl ? 'hl' : andere.indexOf(x) ? 'm2' : 'm1';
    // Glatt von Spieltag zu Spieltag [`glattPfad`], vom ersten Tag des
    // Monats bis heute. Als Treppe las sich jeder Spieltag als Sprung und
    // jede Pause als Kante. Spielte das Duo am ersten, beginnt die Linie
    // dort mit seinem Stand statt senkrecht von null.
    const linie = x => { const l = x[4] || [];
      const pts = (l.length && l[0][0] <= 1 ? [] : [[X(1), Y(0)]]).concat(l.map(e => [X(e[0]), Y(e[1])]));
      const z = l.length ? l[l.length - 1][1] : 0;
      if(!l.length || l[l.length - 1][0] < tage) pts.push([X(tage), Y(z)]);
      return `<path class="ff-trn-l ${art(x)}" d="${glattPfad(pts)}"/>`; };
    return `<div class="ff-trn"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="ff-trn-0" d="M0 ${f(Y(0))}H${W}"/>`
      + andere.concat(z.filter(x => andere.indexOf(x) < 0)).map(linie).join('') + `</svg></div>`
      + z.map((x, i) => `<div class="ff-trn-z ${art(x)}" style="--k:${i}"><i></i><span class="sp-chips">${_ffChip(x[0])}${_ffChip(x[1])}</span>`
        + `<span class="ff-trn-n">${_ffNm(x[0])}<em>und</em>${_ffNm(x[1])}</span><b class="num">${x[2] > 0 ? '+' : ''}${mitMinus(x[2])}</b></div>`).join('')
      + `<div class="ff-se-l num"><span>Elo zusammen im Monat</span></div>`;
  },

  // ── 1. Aufwind: die Elo der Sätze als Linie, die vierzehn Tage hell ──
  // Die Summe Satz für Satz, nicht der Stand der Elo: die beginnt jeden
  // Monat neu. Links die Wochen davor in Metall, rechts das Fenster in der
  // Richtung seines Ergebnisses, am Ende das Gesicht. Gezeichnet in einer
  // festen Fläche (260 × 76), die mit der Karte wächst; das Gesicht steht
  // darüber im HTML, damit es rund bleibt, wie breit die Karte auch ist.
  aufwind(b){
    const pm = pmap(), v = (b.v || []).map(Number).filter(isFinite);
    if(!pm[b.p] || v.length < 3) return '';
    const W = 260, H = 76, L = 4, R = 22, O = 15, U = 6, n = v.length - 1;
    const ab = Math.max(1, Math.min(n - 1, b.ab | 0));
    let lo = Math.min(...v), hi = Math.max(...v); if(hi === lo){ hi += 1; lo -= 1; }
    const X = i => L + i * (W - L - R) / n, Y = y => O + (hi - y) * (H - O - U) / (hi - lo);
    // Eine Kurve [`glattPfad`], in Stücke geteilt: davor und das Fenster
    // sind Abschnitte derselben Linie und stoßen ohne Knick aneinander.
    const f = x => x.toFixed(1), stk = glattPfad(v.map((y, i) => [X(i), Y(y)])).split(/(?=[CL])/);
    const pfad = (i0, i1) => 'M' + f(X(i0)) + ' ' + f(Y(v[i0])) + stk.slice(i0 + 1, i1 + 1).join('');
    const id = 'ffa' + _spVisualHash(v.join() + '|' + b.p);
    const flaeche = pfad(ab, n) + `L${f(X(n))} ${H}L${f(X(ab))} ${H}Z`;
    const pc = (x, w) => (x / w * 100).toFixed(2) + '%';
    // Kein Wert neben dem Namen: „+287 · Elo in 14 Tagen" stand unter der
    // Schlagzeile „holt in 14 Tagen 287 Elo" [§C33]. Die Achse nennt deshalb
    // auch den Zeitraum nicht; die Schlagzeile trägt ihn.
    return `<div class="ff-kopf">${_ffNm(b.p)}</div>`
      + `<div class="ff-aw"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`
      + `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-opacity=".26"/><stop offset="1" stop-opacity="0"/></linearGradient></defs>`
      + `<line class="ff-aw-g" x1="${L}" x2="${W - R}" y1="${f(Y(v[ab]))}" y2="${f(Y(v[ab]))}"/>`
      + `<path class="ff-aw-f" fill="url(#${id})" d="${flaeche}"/>`
      + `<path class="ff-aw-v" d="${pfad(0, ab)}"/><path class="ff-aw-l" d="${pfad(ab, n)}"/>`
      + `<line class="ff-aw-t" x1="${f(X(ab))}" x2="${f(X(ab))}" y1="2" y2="${H}"/>`
      + `</svg><span class="ff-aw-p" data-pid="${esc(b.p)}" style="left:${pc(X(n), W)};top:${pc(Y(v[n]), H)}">${rcpAvHtml(b.p, 24, {})}</span></div>`
      + `<div class="ff-aw-x" style="grid-template-columns:${ab}fr ${n - ab}fr"><span>davor</span><span>zuletzt</span></div>`;
  },

  // ── 2. Über der Erwartung: Siege und Games, je mit ihrer Marke ───────
  // Der Balken ist das Geholte, die Marke das Erwartete aus der Elo aller
  // vier. Liegt der Balken über der Marke, ist das Stück darüber grün.
  erwartung(b){
    if(!pmap()[b.p] || !(b.n > 0) || !(b.g > 0)) return '';
    const reihe = _ffErwartungReihe;
    // Wie viele Siege mehr, sagt die Schlagzeile; daneben stand dieselbe
    // Zahl noch einmal als „+3 · Siege mehr als erwartet" [§C33]. Das Bild
    // zeigt das Geholte gegen die Marke, die Differenz liest man ab.
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span></div>`
      + `<div class="ff-ew">${reihe('Siege', b.s | 0, Number(b.e) || 0, b.n | 0)}${reihe('Games', b.gf | 0, Number(b.ge) || 0, b.g | 0)}</div>`;
  },

  // ── 3. Form gegen Laufbahn: je Spieler eine Hantel ───────────────────
  // Der leere Punkt ist die Laufbahn davor, der volle die vierzehn Tage,
  // der Steg dazwischen die Richtung. Die Achse beginnt und endet auf vollen
  // Zehnern um die Werte herum: bei 0 bis 100 lagen 59 und 83 % so nah, dass
  // die Hantel ein Punkt war.
  hantel(b){
    const pm = pmap(), r = (b.r || []).filter(x => pm[x[0]]);
    if(!r.length) return '';
    const alle = r.flatMap(x => [x[1], x[2]]);
    let lo = Math.floor(Math.min(...alle) / 10) * 10, hi = Math.ceil(Math.max(...alle) / 10) * 10;
    if(hi - lo < 40){ const m = (lo + hi) / 2; lo = Math.max(0, Math.round((m - 20) / 10) * 10); hi = Math.min(100, lo + 40); lo = hi - 40; }
    const P = x => ((x - lo) / (hi - lo) * 100).toFixed(1);
    return `<div class="ff-ht">` + r.map((x, k) => {
      const hoch = x[2] >= x[1], a = Math.min(x[1], x[2]), e = Math.max(x[1], x[2]);
      return `<div class="ff-ht-r${k ? '' : ' eins'}"><span class="ff-ht-p" data-pid="${esc(x[0])}" style="--k:${k}">${rcpAvHtml(x[0], 22, {})}${_ffNm(x[0])}</span>`
        + `<span class="ff-ht-b" style="--k:${k}"><i class="steg${hoch ? ' hoch' : ' tief'}" style="left:${P(a)}%;width:${(P(e) - P(a)).toFixed(1)}%"></i>`
        + `<i class="pkt l" style="left:${P(x[1])}%"></i><i class="pkt j${hoch ? ' hoch' : ' tief'}" style="left:${P(x[2])}%"></i></span>`
        + `<b class="num">${esc(_spVz(x[2] - x[1]))}</b></div>`;
    }).join('')
      // Keine Zahlen an der Achse und kein Zeitraum in der Legende: „80 %"
      // und „14 Tage" standen schon in der Schlagzeile [§C33]. Was die
      // Achse misst, sagt die Legende; den Abstand je Spieler die Zahl
      // am Ende der Zeile.
      + `<div class="ff-ht-lg"><span><i class="l"></i>Laufbahn davor</span><span><i class="j"></i>zuletzt</span></div></div>`;
  },

  // ── 4. Marke in Sicht: ein Ring von der letzten Marke bis zur nächsten
  // Das Gesicht in der Mitte, daneben der Rest groß und die Marke darunter.
  // Beim Prestige steht das Zeichen der nächsten Schwelle dabei.
  marke(b){
    const pm = pmap();
    if(!pm[b.p] || !(b.ziel > b.von)) return '';
    const anteil = Math.max(0, Math.min(1, (b.ist - b.von) / (b.ziel - b.von)));
    const R = 30, U = 2 * Math.PI * R, rest = Math.max(0, Math.round(b.ziel - b.ist));
    // Was fehlt, groß, darunter nur die Einheit: die Marke steht in der
    // Schlagzeile, und „bis zum 100. Satz" und „99 von 100" nannten sie
    // darunter zweimal [§C33]. Den Weg dorthin zeigt der Ring.
    const eins = rest === 1;
    const was = {saetze:eins ? 'Satz' : 'Sätze', siege:eins ? 'Sieg' : 'Siege',
      games:eins ? 'Game' : 'Games', prestige:'Prestige'}[b.art] || '';
    let zeichen = '';
    if(b.art === 'prestige' && b.st){
      try { zeichen = insigniumStufeSvg(b.st, (getPlayerRank(b.p) || {}).label, b.grad | 0, {bild:true}) || ''; } catch(e){ zeichen = ''; }
    }
    return `<div class="ff-mk"><span class="ff-mk-r" data-pid="${esc(b.p)}"><svg viewBox="0 0 72 72" aria-hidden="true">`
      + `<circle class="ff-mk-h" cx="36" cy="36" r="${R}"/><circle class="ff-mk-v" cx="36" cy="36" r="${R}" stroke-dasharray="${(U * anteil).toFixed(1)} ${U.toFixed(1)}"/></svg>`
      + `${rcpAvHtml(b.p, 44, {})}</span>`
      + `<span class="ff-mk-m">${_ffNm(b.p)}<b class="num">noch ${_ffZl(rest)}</b><small>${esc(was)}</small></span>`
      + (zeichen ? `<span class="ff-mk-z">${zeichen}</span>` : '') + `</div>`;
  },

  // ── 5. Chronik einer Laufbahn: die Monate als Streifen ───────────────
  // Jede Zelle in der Farbe ihrer Stufe wie in der Chronik-Tabelle [§C25]:
  // Gold legendär, Lila selten, Metall besonders. Ein Strich heißt gewertet
  // ohne Eintrag, ein leeres Feld nicht gewertet. Die Reihe ohne Pause trägt
  // eine Klammer darunter.
  reihe(b){
    const pm = pmap(), z = (b.z || []).filter(x => x && x[0]);
    if(!pm[b.p] || !z.length) return '';
    const MON = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
    const n = Math.max(0, b.n | 0), von = b.art === 'serie' ? z.length - n : -1;
    const zellen = z.map((x, i) => {
      const st = x[1], mit = st && st !== '-';
      const t = mit ? titleTone(CHRONIK_STUFE_TON[st] || 'silver') : null;
      return `<span class="ff-rh-c${mit ? ' mit' : st === '-' ? ' ohne' : ' leer'}${i >= von && von >= 0 ? ' serie' : ''}"`
        + (t ? ` data-kl="${esc(st)}"` : '') + ` style="--k:${i}${t ? `;--tt:${t.c};--ttr:${t.rgb}` : ''}">`
        + `<i>${mit ? svgI(x[2] || 'scroll') : ''}</i><small class="num">${MON[Number(String(x[0]).slice(5, 7)) - 1] || ''}</small></span>`;
    }).join('');
    // Die Zahl der Monate steht in der Schlagzeile, der Streifen zeigt sie;
    // „3 · Monate ohne Pause" daneben sagte es ein drittes Mal [§C33].
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span></div>`
      // Mehr als zwölf Monate stehen in Zeilen zu zwölf, nicht in einer
      // Zeile aus Zellen von acht Pixeln.
      + `<div class="ff-rh" style="--n:${Math.min(12, z.length)}">${zellen}</div>`
      + `<div class="ff-rh-j"><span class="num">${esc(seasonLabel(z[0][0]))}</span><span class="num">${esc(seasonLabel(z[z.length - 1][0]))}</span></div>`;
  },

  // ── 6. Duo-Chemie: zwei Gesichter, ein Bogen, die Leistung darüber ───
  // Der Bogen ist so dick, wie oft die beiden zusammen gespielt haben, und
  // grün, weil sie zusammen mehr gewinnen als erwartet. Darunter dieselbe
  // Bahn wie bei „mehr Siege als erwartet" (`_ffErwartungReihe`). Hier stand
  // „dahinter X und Y mit +2": eine Karte über ein Duo zeigte zwei, und was
  // das zweite mit der Aussage zu tun hatte, sagte nichts.
  chemie(b){
    const pm = pmap();
    if(!pm[b.a] || !pm[b.b]) return '';
    const dick = (2 + Math.min(1, (b.g | 0) / 60) * 3).toFixed(1);
    const seite = id => `<span class="ff-ch-p" data-pid="${esc(id)}">${rcpAvHtml(id, 36, {})}${_ffNm(id)}</span>`;
    return `<div class="ff-ch">${seite(b.a)}<span class="ff-ch-m">`
      + `<svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path class="ff-ch-gl" d="M2 38Q60 -8 118 38"/>`
      + `<path class="ff-ch-l" d="M2 38Q60 -8 118 38" style="stroke-width:${dick}"/></svg>`
      // Im Bogen stand „+2 · Siege mehr als erwartet" unter der Schlagzeile
      // „gewinnen zusammen 2 Sätze mehr als erwartet" [§C33]; er verbindet
      // jetzt nur die beiden, die Zahlen stehen in der Bahn darunter.
      + `</span>${seite(b.b)}</div>`
      + (b.g > 0 ? `<div class="ff-ew ff-ch-ew">${_ffErwartungReihe('Siege', b.w | 0, Number(b.e) || 0, b.g | 0)}</div>` : '');
  },

  // ── 7. Rolle: ein Ausschnitt der Seiten-Landkarte [§C44] ─────────────
  // Waagerecht, wo jemand meist steht (Revés links, Drive rechts), senkrecht,
  // wo die Leistung gegen den eigenen Schnitt höher ist, symmetrisch um null
  // wie die Landkarte. Getönt sind die beiden Felder der schwächeren Seite.
  // Die übrigen Spieler stehen als Punkte, das Gesicht an seiner Stelle; ein
  // Wechsel zeigt mit einem Pfeil, woher er kam.
  landkarte(b){
    if(!pmap()[b.p]) return '';
    const W = 260, H = 112, S = Math.max(.10, Number(b.S) || .1), m = W / 2, f = x => x.toFixed(1);
    const X = a => 12 + Math.max(0, Math.min(1, a)) * (W - 24);
    // Das Gesicht (26 px) bleibt ganz im Feld, auch wenn die Karte nur
    // 191 px breit ist und das Feld damit 82 px hoch.
    const Y = v => H / 2 - Math.max(-1, Math.min(1, v / S)) * (H / 2 - 19);
    const yo = Y(.03), yu = Y(-.03);
    const wechsel = b.art === 'wechsel', xp = wechsel ? X(b.x14) : X(b.x), yp = Y(b.y);
    const pc = (x, w) => Math.max(7, Math.min(93, x / w * 100)).toFixed(2) + '%';
    const pkt = (b.o || []).map(o => `<circle class="ff-lk-o" cx="${f(X(o[0]))}" cy="${f(Y(o[1]))}" r="3.2"/>`).join('');
    const pfeil = wechsel ? `<circle class="ff-lk-alt" cx="${f(X(b.xv))}" cy="${f(yp)}" r="7"/>`
      + `<path class="ff-lk-pf" d="M${f(X(b.xv) + (xp > X(b.xv) ? 9 : -9))} ${f(yp)}H${f(xp + (xp > X(b.xv) ? -15 : 15))}"/>`
      + `<path class="ff-lk-pk" d="M${f(xp + (xp > X(b.xv) ? -15 : 15))} ${f(yp)}l${xp > X(b.xv) ? -6 : 6} -4.5v9z"/>` : '';
    return `<div class="ff-lk"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`
      + `<path class="ff-lk-q" d="M0 0H${m}V${f(yo)}H0Z"/><path class="ff-lk-q" d="M${m} ${f(yu)}H${W}V${H}H${m}Z"/>`
      + `<rect class="ff-lk-b" x="0" y="${f(yo)}" width="${W}" height="${f(yu - yo)}"/>`
      + `<line class="ff-lk-m" x1="${m}" x2="${m}" y1="0" y2="${H}"/><rect class="ff-lk-r" x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="8"/>`
      + pkt + pfeil + `</svg>`
      + `<span class="ff-lk-f o">Drive besser</span><span class="ff-lk-f u">Revés besser</span>`
      + `<span class="ff-lk-p${xp > m ? ' li' : ''}" data-pid="${esc(b.p)}" style="left:${pc(xp, W)};top:${pc(yp, H)}">${rcpAvHtml(b.p, 26, {})}${_ffNm(b.p)}</span></div>`
      + `<div class="ff-lk-x"><span>← meist Revés</span><span>meist Drive →</span></div>`;
  },

  // ── 8. Die Liga: der Stand am Ende jedes Monats, die Marke als Linie ─
  // Die Form gespeicherter Karten; neue tragen die Leiste darunter. Ohne die
  // Gesichter der Sieger: sie standen da, ohne dass die Karte sagte, wofür.
  ligaband(b){
    const mon = (b.mon || []).filter(x => x && x[0]);
    if(!mon.length || !(b.m > 0)) return '';
    const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    const max = Math.max(b.m, ...mon.map(x => x[1] | 0)), hoehe = v => Math.max(4, v / max * 100).toFixed(1);
    const kurz = mon.length > 8;
    const linie = Math.min(1, b.m / max);
    return `<div class="ff-lb-k"><span class="ff-lb-t"><b>${b.art === 'saetze' ? 'Sätze der Liga' : 'Games der Liga'}</b>`
      + `<small class="num">${b.erreicht ? `jetzt ${_ffZl(b.n)}` : `noch ${_ffZl(b.m - b.n)}`}</small></span></div>`
      + `<div class="ff-lb" style="--h:${linie.toFixed(3)}"><span class="ff-lb-m"></span>`
      + mon.map((x, i) => `<span class="ff-lb-c${i === b.hl ? ' hl' : ''}${(x[1] | 0) >= b.m ? ' drueber' : ''}" style="--k:${i}">`
        + `<i style="height:${hoehe(x[1] | 0)}%"></i><small>${esc(kurz ? MON[Number(x[0].slice(5, 7)) - 1].charAt(0) : MON[Number(x[0].slice(5, 7)) - 1])}</small></span>`).join('')
      + `</div>`;
  },

  // ── 8. Die Liga: die letzten runden Marken als Leiste ────────────────
  // Jede Marke mit Monat und Jahr, in dem sie fiel, und dazwischen, wie
  // lange es bis zur nächsten dauerte: ob die Liga schneller wird, steht
  // zwischen den Punkten. Die neue Marke leuchtet in der Farbe der Karte;
  // ihre Zahl steht in der Schlagzeile und hier nicht noch einmal [§C33].
  // Eine Marke in Sicht ist ein offener Punkt mit dem, was fehlt. Die Punkte
  // stehen gleich weit auseinander: nach der Zeit gesetzt, lagen Marken
  // eines starken Sommers übereinander, und ihre Monate überdeckten sich.
  // Das Jahr steht immer dabei: die Marken liegen Monate auseinander, und
  // „Mai" ohne Jahr hieß über einen Jahreswechsel zweierlei.
  ligaleiste(b, d, imTitel){
    const l = (b.l || []).filter(x => Array.isArray(x) && x[0] > 0);
    if(!l.length || !(b.m > 0)) return '';
    const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    const mj = t => { const x = new Date(t); return MON[x.getMonth()] + '\u00a0' + x.getFullYear(); };
    const dauer = (t0, t1) => { const tg = Math.max(1, Math.round((t1 - t0) / 864e5));
      return tg < 14 ? (tg === 1 ? '1 Tag' : tg + ' Tage') : tg < 61 ? Math.round(tg / 7) + ' Wo.'
        : tg < 730 ? Math.round(tg / 30.44) + ' Mon.' : komma(tg / 365.25) + ' J.'; };
    const n = l.length;
    const knoten = l.map(([v, t], i) => {
      const neu = v === b.m, offen = neu && !b.erreicht;
      const oben = offen ? `noch ${_spZahl(b.m - b.n)}` : neu && imTitel && imTitel(v) ? '' : _spZahl(v, l[n - 1][0]);
      return `<span class="ff-ll-n${neu ? (offen ? ' offen' : ' neu') : ''}" style="--k:${i}">`
        + `<b class="num">${oben}</b><i></i><small class="num">${t ? mj(t) : 'in Sicht'}</small></span>`;
    }).join('');
    const strecken = l.slice(1).map(([v, t], i) => t && l[i][1]
      ? `<em class="num" style="left:${((i + 1) / n * 100).toFixed(2)}%">${dauer(l[i][1], t)}</em>` : '').join('');
    return `<div class="ff-lb-k"><span class="ff-lb-t"><b>${b.art === 'saetze' ? 'Sätze der Liga' : 'Games der Liga'}</b></span></div>`
      + `<div class="ff-ll${n > 1 ? '' : ' eins'}${l[n - 1][1] ? '' : ' auf'}" style="--n:${n}">${knoten}${strecken}</div>`;
  },

  // ═══ Die zweite Reihe der Fragen [§C33] ═════════════════════════════
  // Wo eine Frage ein Bauteil der ersten Reihe teilt (Podest, Säulen, das
  // Ziel), ruft ihr Eintrag es auf, unter eigenem Namen: Knopf und Zahlen
  // des Blatts hängen an der Form (`_ND_FF_WEGE`, 31a `ambient`), und eine
  // gespeicherte Karte mit dem alten Podest behielte sonst ihr altes Blatt
  // nicht.

  // ── 9. Die Serie: jedes Feld ein Sieg, die Bestmarke als Kante ──────
  // Die Reihe reicht eine Stelle über die Bestmarke hinaus: man sieht, wie
  // weit es bis dorthin ist und was danach käme.
  serie(b, d, imTitel){
    if(!pmap()[b.p] || !(b.k > 0)) return '';
    const k = b.k | 0, best = b.best | 0, len = Math.min(24, Math.max(k, best) + 1);
    const zellen = Array.from({length:len}, (_, i) => `<i class="${i < k ? 'w' : ''}${i === best - 1 ? ' best' : ''}" style="--k:${i}"></i>`).join('');
    const neu = k > best;
    // Die Länge zeigen die Felder, die Schlagzeile nennt sie; „4 · Siege in
    // Folge" daneben und „Bestmarke 4" darunter sagten es zweimal mehr
    // [§C33]. Die Bestmarke trägt ihre Zahl nur, wenn die Schlagzeile sie
    // nicht nennt.
    const bz = imTitel && imTitel(best) ? '' : ' ' + best;
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span></div>`
      + `<div class="ff-se" style="--n:${len}">${zellen}</div>`
      + `<div class="ff-se-l num"><span>seit ${esc(datumFmt(b.ab, 'tm'))}</span><span>${(neu ? 'davor' : 'Bestmarke') + bz}</span></div>`;
  },

  // ── 10. Die Wende: jedes gedrehte Match als Reihe seiner Sätze ───────
  // Ein verlorener Satz in Metall, ein gewonnener in der Farbe der Karte:
  // keine Richtung, nur wer ihn holte [§C25].
  wende(b){
    if(!pmap()[b.p]) return '';
    const l = (b.l || []).filter(x => x && Array.isArray(x[1]));
    if(!l.length) return '';
    // Wie viele, sagt die Schlagzeile; jede Reihe ist eines [§C33].
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span></div>`
      + `<div class="ff-wd">` + l.map((x, i) => `<div class="ff-wd-r" style="--k:${i}"><small class="num">${esc(datumFmt(x[0], 'tm'))}</small>`
        + `<span class="ff-wd-s">${x[1].map(z => `<i class="num${z[0] > z[1] ? ' w' : ''}">${z[0] | 0}:${z[1] | 0}</i>`).join('')}</span></div>`).join('')
      + `</div>`;
  },

  // ── 11. Knappe Sätze: zwei Quoten auf einer Achse, die Mitte markiert ─
  knapp(b){
    if(!pmap()[b.p] || !(b.kn > 0) || !(b.on > 0)) return '';
    const q1 = Math.round(b.kw / b.kn * 100), q2 = Math.round(b.ow / b.on * 100);
    const reihe = (wort, q, w, n, hl) => `<span class="ff-ew-k">${wort}</span>`
      + `<span class="ff-kn-b${hl ? ' hl' : ''}"><i style="width:${q}%"></i><u></u></span>`
      + `<b class="num">${q} %<small> ${w | 0} von ${n | 0}</small></b>`;
    // Die Quote der knappen Sätze stand groß im Kopf und in ihrer Zeile
    // darunter noch einmal [§C33]; sie steht jetzt nur in der Zeile.
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span></div>`
      + `<div class="ff-kn">${reihe('knapp', q1, b.kw, b.kn, true)}${reihe('übrige', q2, b.ow, b.on, false)}</div>`;
  },

  // ── 12. Die Spitze einer Seite: das Podest, darüber die Seite ────────
  // Die Zahl im Sockel ist die Wertung der Seiten-Rangliste [§C27].
  seite(b){
    const r = (b.r || []).filter(x => pmap()[x[0]]);
    if(r.length < 3) return '';
    const d = b.s === 'drive';
    return `<div class="ff-sd-k">${svgI(d ? 'posDrive' : 'posReves')}<b>${d ? 'Drive' : 'Revés'}</b><small>${d ? 'rechts' : 'links'}</small></div>`
      + _ffPodest({r:r.map(x => ({p:x[0], t:x[1]}))});
  },

  // ── 13. Das erfolgreichste Duo: das Podest der Paare ────────────────
  duos(b){
    const pm = pmap(), r = (b.r || []).filter(x => pm[x[0]] && pm[x[1]]);
    if(r.length < 3) return '';
    return `<div class="ff-pd ff-pd-duo">` + [1, 0, 2].map(k => `<span class="ff-pd-s p${k + 1}" style="--k:${k}">`
      + `<span class="ff-duo-k">${_ffChip(r[k][0])}${_ffChip(r[k][1])}</span>`
      + `<span class="ff-pd-n">${_ffNm(r[k][0])}${_ffNm(r[k][1])}</span>`
      + `<em><b class="num">${r[k][2] | 0} %</b><small class="num">${k + 1}</small></em></span>`).join('') + `</div>`;
  },

  // ── 14. Ein neues Duo: die gemeinsamen Sätze je Woche ───────────────
  duoneu(b){
    const pm = pmap();
    if(!pm[b.a] || !pm[b.b]) return '';
    const v = (b.v || []).map(x => x | 0);
    return `<div class="ff-kopf"><span class="ff-kopf-p"><span class="ff-duo-k">${_ffChip(b.a)}${_ffChip(b.b)}</span>`
      + `<span class="ff-duo-n">${_ffNm(b.a)}<i>und</i>${_ffNm(b.b)}</span></span>`
      // Kurze Beschriftungen: „Sätze zusammen" und „gemeinsame Sätze je
      // Woche" brachen auf 288 px um. Dass es gemeinsame sind, sagen die
      // beiden Gesichter davor.
      + `<span class="ff-wert"><b class="num">${b.n | 0}</b><small>Sätze</small></span></div>`
      + _ffSaeulen({v, hl:[v.length - 2, v.length - 1], l:'je Woche'}).replace('die letzten ' + v.length, v.length + ' Wochen');
  },

  // ── 15/16. Sätze gegeneinander: das Tauziehen und der Abstand ───────
  // Die Linie ist der Abstand Satz für Satz, über der Mitte führt, wer
  // links steht. Bei einer Wende sind die letzten Sätze hell.
  rivalen(b){
    const pm = pmap();
    if(!pm[b.a] || !pm[b.b]) return '';
    const v = (b.v || []).map(Number).filter(isFinite);
    let linie = '';
    if(v.length > 2){
      const W = 260, H = 54, n = v.length - 1, m = Math.max(2, ...v.map(Math.abs));
      const X = i => 4 + i * (W - 8) / n, Y = y => H / 2 - y / m * (H / 2 - 5), f = x => x.toFixed(1);
      const stk = glattPfad(v.map((y, i) => [X(i), Y(y)])).split(/(?=[CL])/);
      const pfad = (i0, i1) => 'M' + f(X(i0)) + ' ' + f(Y(v[i0])) + stk.slice(i0 + 1, i1 + 1).join('');
      const ab = b.art === 'wende' ? Math.max(0, n - Math.round((b.l | 0) * n / Math.max(1, (b.wa | 0) + (b.wb | 0)))) : n;
      linie = `<div class="ff-rv"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">`
        + `<rect class="ff-rv-o" x="0" y="0" width="${W}" height="${H / 2}"/>`
        + `<line class="ff-rv-m" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>`
        + `<path class="ff-rv-l${b.art === 'wende' ? ' alt' : ''}" d="${pfad(0, ab)}"/>`
        + (ab < n ? `<path class="ff-rv-l" d="${pfad(ab, n)}"/>` : '')
        + `<path class="ff-rv-p" d="M${f(X(n))} ${f(Y(v[n]))}h0"/></svg>`
        // „die letzten 6" stand unter der Schlagzeile „gewinnt 5 der letzten
        // 6 Sätze" [§C33]; die helle Strecke zeigt, welche es sind.
        + `<span class="ff-rv-x num"><span>erster Satz</span><span>zuletzt</span></span></div>`;
    }
    return _ffDuell({a:b.a, b:b.b, wa:b.wa, wb:b.wb}) + linie;
  },

  // ── 17. Die Ewige Tafel: das Podest der Karriere-Elo ────────────────
  // Gesichter statt Wappen: das Wappen zeichnete den Stand des Lesers,
  // nicht den des Tages, an dem die Karte stand.
  ewig(b){
    const r = (b.r || []).filter(x => pmap()[x[0]]);
    if(r.length < 3) return '';
    // Nur die Einheit: „Ewige Tafel" nennt die Schlagzeile, und neben
    // „Karriere-Elo" stand es auf 288 px als „EWIGE TAFE…" [§C33].
    return `<div class="ff-sd-k">${svgI('crown')}<b>Karriere-Elo</b></div>`
      + _ffPodest({r:r.map(x => ({p:x[0], t:x[1]}))})
      .replace(/(<span class="ff-pd-s p(\d)"[^>]*>)/g, (m0, m1, k) => r[k - 1] && !r[k - 1][2] ? m1.replace('ff-pd-s', 'ff-pd-s neu') : m1);
  },

  // ── 18. Der Wettlauf: der Abstand der zwei, Monat für Monat ─────────
  // Gezeichnet wird der Abstand und nicht die beiden Summen: zwei Linien,
  // die bei 112 zu 112 enden, lagen aufeinander, und man sah weder, wer
  // vorn war, noch wann es sich drehte. Über der Mitte führt der Erste.
  wettlauf(b){
    const pm = pmap(), r = (b.r || []).filter(x => pm[x[0]] && Array.isArray(x[1]));
    const mon = b.mon || [];
    if(r.length < 2 || mon.length < 2) return '';
    const v = r[0][1].map((y, i) => (y | 0) - (r[1][1][i] | 0));
    const W = 260, H = 54, n = v.length - 1, m = Math.max(2, ...v.map(Math.abs));
    const X = i => 4 + i * (W - 8) / n, Y = y => H / 2 - y / m * (H / 2 - 5), f = x => x.toFixed(1);
    const MON = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
    const wort = {siege:'Siege', saetze:'Sätze', games:'Games'}[b.art] || '';
    const seite = (x, k) => `<span class="ff-wl-p${k ? ' re' : ' eins'}" data-pid="${esc(x[0])}">${k ? '' : rcpAvHtml(x[0], 24, {})}`
      + `<span>${_ffNm(x[0])}<b class="num">${_ffZl(x[1][x[1].length - 1])}</b></span>${k ? rcpAvHtml(x[0], 24, {}) : ''}</span>`;
    return `<div class="ff-kopf">${seite(r[0], 0)}<small>${esc(wort)}</small>${seite(r[1], 1)}</div>`
      + `<div class="ff-rv"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">`
      + `<rect class="ff-rv-o" x="0" y="0" width="${W}" height="${H / 2}"/>`
      + `<line class="ff-rv-m" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>`
      + `<path class="ff-rv-l" d="${glattPfad(v.map((y, i) => [X(i), Y(y)]))}"/>`
      + `<path class="ff-rv-p" d="M${f(X(n))} ${f(Y(v[n]))}h0"/></svg>`
      + `<div class="ff-wl-x num">${mon.map(x => `<span>${MON[Number(String(x).slice(5, 7)) - 1] || ''}</span>`).join('')}</div></div>`;
  },

  // ── 19. Das Prestige: das Podest mit den Wappen ─────────────────────
  // Hier ist das Wappen die Aussage, wie im Podest der Prestige-Rangliste.
  prestige(b){
    const r = (b.r || []).filter(x => pmap()[x[0]]);
    return r.length < 3 ? '' : _ffPodest({ins:true, r:r.map(x => ({p:x[0], t:_ffZl(x[1])}))});
  },

  // ── 20. Die Spitze des Monats: die Tabelle mit ihrer Woche ──────────
  // Grün und Rot nur für die Richtung des Platzes [§C25].
  monat(b){
    const r = (b.r || []).filter(x => pmap()[x[0]]);
    if(r.length < 3) return '';
    const pfeil = d => d == null ? '<em class="neu">neu</em>' : d > 0 ? `<em class="auf num">▲${d}</em>` : d < 0 ? `<em class="ab num">▼${-d}</em>` : '<em class="num">–</em>';
    // Der Monat ohne Jahr und der Vergleich in zwei Wörtern: „August 2026"
    // und „gegen vor einer Woche" überlappten auf 288 px.
    return `<div class="ff-sd-k">${svgI('chartBar')}<b>${esc(seasonLabel(b.sid || '').replace(/\s*\d{4}$/, ''))}</b><small>zur Vorwoche</small></div>`
      + `<div class="ff-mt">` + r.map((x, i) => `<div class="ff-mt-r${i ? '' : ' eins'}" data-pid="${esc(x[0])}" style="--k:${i}">`
        + `<small class="num">${i + 1}</small>${_ffChip(x[0])}${_ffNm(x[0])}<b class="num">${x[1] | 0}</b>${pfeil(x[2])}</div>`).join('') + `</div>`;
  },

  // ── 20. Die Spitze des Monats: der Verlauf der Plätze ───────────────
  // Dieselbe Vorschau wie unter der Rangliste (`posvMiniSvg`), ohne
  // Nummern: die Karte nennt die Genannten selbst. Gespeicherte Karten mit
  // der Tabelle (`monat`) behalten ihr Bild.
  posv(b){
    const r = (b.r || []).filter(x => pmap()[x[0]] && Array.isArray(x[1]));
    if(r.length < 2 || !(b.D > 0)) return '';
    return posvMiniSvg({N:b.N, D:b.D, st:b.st, r, hl:b.hl, nummern:false});
  },

  // ── 21. Gegen den Vormonat: die Plätze beider Monate als Linien ─────
  // Links der Vormonat, rechts der laufende; die Linie des Spielers in der
  // Farbe der Karte, die übrigen in Metall, das Podest rechts getönt.
  vormonat(b){
    const pm = pmap(), r = (b.r || []).filter(x => pm[x[0]] && x[1] > 0 && x[2] > 0);
    if(!pm[b.p] || r.length < 3) return '';
    const n = Math.max(...r.flatMap(x => [x[1], x[2]])), W = 260, H = Math.max(70, 14 + n * 9);
    const Y = p => 8 + (p - 1) * (H - 16) / Math.max(1, n - 1), L = 64, R = W - 64, f = x => x.toFixed(1);
    const ich = r.find(x => x[0] === b.p);
    // Die Punkte sind Striche ohne Länge mit runder Kappe: ein Kreis würde in
    // der gestreckten Zeichnung zur Ellipse.
    // Die übrigen leise, mit einem Punkt an jedem Ende: als blosse Linien
    // lagen sie wie ein Knäuel hinter der einen, um die es geht.
    const linien = r.filter(x => x[0] !== b.p).map(x => `<path class="ff-vm-o" d="M${L} ${f(Y(x[1]))}L${R} ${f(Y(x[2]))}"/>`
      + `<path class="ff-vm-d" d="M${L} ${f(Y(x[1]))}h0"/><path class="ff-vm-d" d="M${R} ${f(Y(x[2]))}h0"/>`).join('');
    const pc = y => (y / H * 100).toFixed(2) + '%';
    return `<div class="ff-vm-k"><span>${esc(seasonLabel(b.v))}</span><span>${esc(seasonLabel(b.m))}</span></div>`
      + `<div class="ff-vm"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">`
      + `<rect class="ff-vm-pd" x="${R - 8}" y="0" width="${W - R + 8}" height="${f(Y(3) + 5)}" rx="6"/>` + linien
      + (ich ? `<path class="ff-vm-l" d="M${L} ${f(Y(ich[1]))}L${R} ${f(Y(ich[2]))}"/>` : '') + `</svg>`
      + (ich ? `<span class="ff-vm-p l" style="top:${pc(Y(ich[1]))}"><b class="num">${ich[1]}.</b>${rcpAvHtml(b.p, 20, {})}</span>`
        + `<span class="ff-vm-p r" data-pid="${esc(b.p)}" style="top:${pc(Y(ich[2]))}">${rcpAvHtml(b.p, 22, {})}<b class="num">${ich[2]}.</b></span>` : '')
      + `</div><div class="ff-vm-n">${_ffNm(b.p)}</div>`;
  },

  // ── 22. Die Ergebnisse: Säulen des Monats, die Marke der Monate davor
  ergebnisse(b){
    const je = (b.je || []).map(x => x | 0), vor = (b.vor || []).map(x => (x | 0) / 1000);
    if(je.length !== FF_SAETZE.length || vor.length !== FF_SAETZE.length) return '';
    const n = Math.max(1, je.reduce((a, x) => a + x, 0)), q = je.map(x => x / n), max = Math.max(...q, ...vor, .01);
    return `<span class="ff-vs" style="grid-template-columns:repeat(${je.length},minmax(0,1fr))">` + je.map((x, i) => `<span class="${i === b.hl ? 'hl' : ''}" style="--k:${i}">`
      + `<b class="num">${Math.round(q[i] * 100)}</b><em><i style="height:${Math.max(x ? 4 : 0, q[i] / max * 100).toFixed(1)}%"></i>`
      + `<u style="bottom:${(vor[i] / max * 100).toFixed(1)}%"></u></em><small class="num">${FF_SAETZE[i]}</small></span>`).join('') + `</span>`
      + `<div class="ff-es-l"><span><i></i>${esc(seasonLabel(b.mk || '').replace(/\s*\d{4}$/, ''))} in %</span><span><u></u>Monate davor</span></div>`;
  },

  // ── 23. Das Tempo: Sätze je Spieltag, Monat für Monat ───────────────
  tempo(b){
    const mon = (b.mon || []).filter(x => x && x[0]);
    if(mon.length < 2) return '';
    const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    const max = Math.max(1, ...mon.map(x => x[1] | 0)), kurz = mon.length > 7;
    return `<span class="ff-vs ff-tp" style="grid-template-columns:repeat(${mon.length},minmax(0,1fr))">` + mon.map((x, i) => `<span class="${i === b.hl ? 'hl' : ''}" style="--k:${i}">`
      + `<b class="num">${esc(komma((x[1] | 0) / 10))}</b><em><i style="height:${Math.max(4, (x[1] | 0) / max * 100).toFixed(1)}%"></i></em>`
      + `<small>${esc((MON[Number(x[0].slice(5, 7)) - 1] || '').slice(0, kurz ? 1 : 3))}</small></span>`).join('') + `</span>`
      + `<div class="ff-sa-l"><span>Sätze je Spieltag</span><span>${mon.length} Monate</span></div>`;
  },

  // ── 24. Die Auszeichnungen des Monats: je Spieler eine Strichliste ──
  // Gold die legendären, Lila die seltenen, Metall die übrigen [§C25].
  awmonat(b){
    const r = (b.r || []).filter(x => pmap()[x[0]]);
    if(!r.length) return '';
    return r.map((x, k) => {
      const n = x[1] | 0, z = Math.min(n, 40), l = Math.min(z, x[2] | 0), s = Math.min(z - l, x[3] | 0);
      const felder = Array.from({length:z}, (_, i) => `<i class="${i < l ? 'lg' : i < l + s ? 'rr' : 'w'}"></i>`).join('');
      return `<div class="ff-sm ff-am${k === 0 ? ' eins' : ''}" style="--k:${k}">${_ffChip(x[0])}<span class="ff-r-m">${_ffNm(x[0])}`
        + `<span class="ff-zl">${felder}${n > z ? '<i class="mehr"></i>' : ''}</span></span><b class="num">${n}</b></div>`;
    }).join('');
  },

  // ── 25. Ein Rekord in Reichweite: der eigene Stand gegen den Rekord ─
  // Ohne Kopf mit dem Namen des Rekords: den nennt die Schlagzeile [§C33].
  rekordziel(b){
    return _ffZiel(b);
  },

  // ═══ Jede Frage ihr eigenes Bild [§C33] ═════════════════════════════
  // Vier Fragen trugen dasselbe Podest (Seite, Duo, Tafel, Prestige), zwei
  // dasselbe Tauziehen mit derselben Linie, und gezogen wurde nach Rubrik:
  // am 27. und 28.11. standen „führt die Prestige-Rangliste an" und „führt
  // die Rangliste der Drive-Seite an" als dasselbe Bild untereinander. Das
  // Podest gehört jetzt allein der Ewigen Tafel; jede andere Frage zeichnet
  // ihre Sache. Die Formen darüber bleiben für gespeicherte Karten.

  // ── Die Spitze einer Seite: der halbe Court, die Seite hell ─────────
  // Der Court quer wie in der Satz-Eingabe und auf der Karte eines Satzes
  // (`SP_FELD_PLATZ`): hinten das Glas, rechts das Netz, Revés oben, Drive
  // unten, wie Team A zum Netz blickt [§C44]. Der Erste steht vorn am Netz,
  // die beiden dahinter; die Größe des Gesichts ist die Wertung der Seite.
  court(b){
    const pm = pmap(), r = (b.r || []).filter(x => pm[x[0]]).slice(0, 3);
    if(r.length < 3) return '';
    const d = b.s === 'drive', max = Math.max(1, ...r.map(x => x[1] | 0));
    const X = [74, 44, 17], Y = d ? 75 : 25;
    const spieler = r.map((x, k) => { const px = Math.round(22 + 14 * Math.max(0, (x[1] | 0) / max) ** 2);
      return `<span class="ff-ct-p${k ? '' : ' eins'}" data-pid="${esc(x[0])}" style="left:${X[k]}%;top:${Y}%;--k:${k}">`
        + `${rcpAvHtml(x[0], k ? Math.min(px, 30) : Math.max(px, 32), {})}${_ffNm(x[0])}</span>`; }).join('');
    return `<div class="ff-sd-k">${svgI(d ? 'posDrive' : 'posReves')}<b>${d ? 'Drive' : 'Revés'}</b><small>${d ? 'rechts' : 'links'}</small></div>`
      + `<div class="ff-ct"><svg viewBox="0 0 200 110" preserveAspectRatio="none" aria-hidden="true">`
      + `<rect class="ff-ct-boden" x="1" y="1" width="198" height="108" rx="3"/>`
      + `<rect class="ff-ct-s" x="1" y="${d ? 55 : 1}" width="198" height="54"/>`
      + `<rect class="ff-ct-box" x="61" y="${d ? 55 : 1}" width="138" height="54"/>`
      + `<path class="ff-ct-glas" d="M1 1V109M1 1H41M1 109H41"/>`
      + `<path class="ff-ct-linie" d="M61 1V109M61 55H199"/>`
      + `<path class="ff-ct-netz" d="M199 0V110"/></svg>`
      + `<span class="ff-ct-a" style="top:${d ? 25 : 75}%">${d ? 'Revés' : 'Drive'}</span>${spieler}</div>`;
  },

  // ── Das Prestige: die Insignium-Leiter mit denen, die darauf stehen ─
  // Die Stufen von der des Dritten bis eine über der des Ersten, die
  // höchste oben, jede eine Sprosse weiter rechts; an jeder ihr Zeichen
  // (`insigniumStufeSvg` [§C30]) und wer sie an diesem Tag trug. Die
  // Sprosse über dem Ersten ist leer: sie ist das Ziel. Im Violett der
  // Liga (`INS_BILD_RANG`), weil die Karte keinem Rang gehört.
  insleiter(b){
    const pm = pmap(), r = (b.r || []).filter(x => pm[x[0]] && x[2] != null);
    if(r.length < 3) return '';
    const oben = Math.min(INSIGNIEN.length - 1, Math.max(...r.map(x => x[2] | 0)) + 1);
    let stufen = [];
    for(let i = oben; i >= Math.min(...r.map(x => x[2] | 0)); i--) stufen.push(i);
    // Mehr als vier Sprossen passen nicht; leere in der Mitte fallen weg.
    if(stufen.length > 4) stufen = stufen.filter((i, k) => k === 0 || r.some(x => (x[2] | 0) === i)).slice(0, 4);
    const n = stufen.length;
    return `<div class="ff-il">` + stufen.map((i, k) => {
      const da = r.filter(x => (x[2] | 0) === i), ins = INSIGNIEN[i];
      let z = ''; try { z = insigniumStufeSvg(ins.key, INS_BILD_RANG, da.length ? Math.max(...da.map(x => x[3] | 0)) : 0, {bild:true}) || ''; } catch(e){ z = ''; }
      return `<div class="ff-il-z${da.length ? '' : ' ziel'}" style="--e:${n - 1 - k};--k:${k}"><span class="ff-il-i">${z}</span>`
        + `<span class="ff-il-p">${da.map(x => `<span class="${x === r[0] ? 'eins' : ''}" data-pid="${esc(x[0])}">`
          + `${rcpAvHtml(x[0], 22, {})}${_ffNm(x[0])}</span>`).join('')}</span></div>`;
    }).join('') + `</div>`;
  },

  // ── Das erfolgreichste Duo: die beiden in einem Ring ────────────────
  // Der Ring ist die Siegquote des Duos, die Striche darauf die der Duos
  // auf Platz zwei und drei: man sieht den Abstand, ohne dass ein zweites
  // Duo auf der Karte steht.
  duoring(b){
    const pm = pmap(), r = (b.r || []).filter(x => pm[x[0]] && pm[x[1]]);
    if(r.length < 2) return '';
    const R = 30, U = 2 * Math.PI * R, q = Math.max(0, Math.min(100, r[0][2] | 0));
    // Ein Strich für das nächste Duo, ohne Ziffer daran. Vorher standen „2"
    // und „3" am Ring: ein Rang für Duos, den es nicht gibt, und bei fast
    // gleicher Quote lagen die beiden Ziffern übereinander. Die Quote des
    // Duos dahinter steht jetzt als Zahl unter der eigenen.
    const q2 = Math.max(0, Math.min(100, r[1][2] | 0));
    const strich = x => { const w = (Math.max(0, Math.min(100, x[2] | 0)) / 100) * 2 * Math.PI - Math.PI / 2;
      const p = (rr) => `${(36 + rr * Math.cos(w)).toFixed(1)} ${(36 + rr * Math.sin(w)).toFixed(1)}`;
      return `<path class="ff-dr-t" d="M${p(R - 5.5)}L${p(R + 5.5)}"/>`; };
    return `<div class="ff-dr"><span class="ff-dr-r"><svg viewBox="-4 -4 80 80" aria-hidden="true">`
      + `<circle class="ff-mk-h" cx="36" cy="36" r="${R}"/><circle class="ff-dr-v" cx="36" cy="36" r="${R}" transform="rotate(-90 36 36)" stroke-dasharray="${(U * q / 100).toFixed(1)} ${U.toFixed(1)}"/>`
      + strich(r[1]) + `</svg>`
      + `<span class="ff-duo-k">${_ffChip(r[0][0])}${_ffChip(r[0][1])}</span></span>`
      + `<span class="ff-dr-m"><span class="ff-dr-n">${_ffNm(r[0][0])}<i>und</i>${_ffNm(r[0][1])}</span>`
      + `<b class="num">${q} %</b><small>Siegquote</small><small class="ff-dr-z num">das Duo dahinter ${q2} %</small></span></div>`;
  },

  // ── Duo-Chemie: der Bogen zwischen den beiden ──────────────────────
  // Der Bogen sind die gemeinsamen Sätze, gefüllt, was sie gewonnen haben;
  // der Strich ist die Erwartung aus der Elo aller vier, das Stück darüber
  // grün [§C25]. Vorher stand unter dem Bogen dieselbe Bahn wie bei „mehr
  // Siege als erwartet", und beide Karten sahen gleich aus.
  bogen(b){
    const pm = pmap();
    if(!pm[b.a] || !pm[b.b] || !(b.g > 0)) return '';
    const g = b.g | 0, w = Math.max(0, Math.min(g, b.w | 0)), e = Math.max(0, Math.min(g, Number(b.e) || 0));
    const CX = 130, CY = 70, R = 58, f = x => x.toFixed(1);
    const P = (t, rr) => [CX - (rr || R) * Math.cos(Math.PI * t), CY - (rr || R) * Math.sin(Math.PI * t)];
    const bog = (t0, t1) => { const [x0, y0] = P(t0), [x1, y1] = P(t1); return `M${f(x0)} ${f(y0)}A${R} ${R} 0 0 1 ${f(x1)} ${f(y1)}`; };
    const tw = w / g, te = e / g, [ex0, ey0] = P(te, R - 7), [ex1, ey1] = P(te, R + 7), [lx, ly] = P(te, R + 15);
    const pc = (x, y) => `left:${(x / 260 * 100).toFixed(2)}%;top:${(y / 104 * 100).toFixed(2)}%`;
    const seite = (id, x) => `<span class="ff-bg-p" data-pid="${esc(id)}" style="${pc(x, CY)}">${rcpAvHtml(id, 34, {})}${_ffNm(id)}</span>`;
    return `<div class="ff-bg"><svg viewBox="0 0 260 104" aria-hidden="true">`
      + `<path class="ff-bg-h" d="${bog(0, 1)}"/>`
      + (tw > 0 ? `<path class="ff-bg-w" d="${bog(0, Math.min(tw, te))}"/>` : '')
      + (tw > te ? `<path class="ff-bg-m" d="${bog(te, tw)}"/>` : '')
      // Weniger als erwartet: das fehlende Stück bis zur Marke, gestrichelt.
      + (tw < te ? `<path class="ff-bg-n" d="${bog(tw, te)}"/>` : '')
      + `<path class="ff-bg-e" d="M${f(ex0)} ${f(ey0)}L${f(ex1)} ${f(ey1)}"/></svg>`
      + `<span class="ff-bg-l num" style="${pc(lx, ly)}">erwartet ${_ffZl(e)}</span>`
      + `<span class="ff-bg-z" style="${pc(CX, CY - 16)}"><b class="num">${_ffZl(w)}</b><small class="num">von ${_ffZl(g)}</small></span>`
      + seite(b.a, CX - R) + seite(b.b, CX + R) + `</div>`;
  },

  // ── Ein neues Duo: das Netz der beiden ─────────────────────────────
  // Wie im Netz der Duos [§C44]: die beiden verbunden, hell, weil die
  // Verbindung neu ist; an jedem die Partner, mit denen er vorher stand,
  // so dick wie die gemeinsamen Sätze.
  duonetz(b){
    const pm = pmap();
    if(!pm[b.a] || !pm[b.b]) return '';
    const W = 260, H = 96, A = [98, 46], B = [162, 46], f = x => x.toFixed(1);
    const max = Math.max(1, ...[].concat(b.pa || [], b.pb || []).map(x => x[1] | 0));
    const pc = (x, y) => `left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%`;
    const kreis = (l, o, links) => (l || []).filter(x => pm[x[0]]).slice(0, 3).map((x, k, all) => {
      const t = all.length === 1 ? 0 : (k / (all.length - 1) - .5) * 1.7;
      const px = o[0] + (links ? -1 : 1) * 64 * Math.cos(t), py = o[1] + 40 * Math.sin(t);
      return {x:px, y:py, id:x[0], d:(1 + 2.5 * (x[1] | 0) / max).toFixed(1), o};
    });
    const pk = kreis(b.pa, A, true).concat(kreis(b.pb, B, false));
    return `<div class="ff-nz"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`
      + pk.map(q => `<path class="ff-nz-alt" d="M${f(q.o[0])} ${f(q.o[1])}L${f(q.x)} ${f(q.y)}" style="stroke-width:${q.d}"/>`).join('')
      + `<path class="ff-nz-gl" d="M${A[0]} ${A[1]}L${B[0]} ${B[1]}"/><path class="ff-nz-l" d="M${A[0]} ${A[1]}L${B[0]} ${B[1]}"/></svg>`
      + pk.map(q => `<span class="ff-nz-o" data-pid="${esc(q.id)}" style="${pc(q.x, q.y)}">${_ffChip(q.id)}</span>`).join('')
      + [[b.a, A], [b.b, B]].map(([id, o]) => `<span class="ff-nz-p" data-pid="${esc(id)}" style="${pc(o[0], o[1])}">${rcpAvHtml(id, 32, {})}</span>`).join('')
      + `</div><div class="ff-nz-n">${_ffNm(b.a)}<i>und</i>${_ffNm(b.b)}</div>`;
  },

  // ── Gleichauf: das Tauziehen ───────────────────────────────────────
  // Ein Seil zwischen den beiden, der Knoten so weit zur Seite gezogen, wie
  // einer vorn liegt; die Mitte ist markiert. Das Seil zeigt den Ausschnitt
  // von 35 bis 65 % der Sätze: gleichauf heißt, nah an der Mitte, und auf
  // der ganzen Breite stünde jeder Knoten auf dem Strich.
  tau(b){
    const pm = pmap();
    if(!pm[b.a] || !pm[b.b]) return '';
    const wa = b.wa | 0, wb = b.wb | 0, n = wa + wb, pa = n ? wa / n : .5;
    const kx = 130 - Math.max(-1, Math.min(1, (pa - .5) / .15)) * 84;
    const seil = 'M40 30C70 33 100 27 130 30S190 33 220 30';
    return `<div class="ff-tz"><svg viewBox="0 0 260 60" aria-hidden="true">`
      + `<path class="ff-tz-m" d="M130 12V48"/><path class="ff-tz-s" d="${seil}"/><path class="ff-tz-d" d="${seil}"/>`
      + `<g class="ff-tz-k" transform="translate(${kx.toFixed(1)} 30)"><path d="M0 -3L-5 -13H5Z"/><path d="M0 3L-5 13H5Z"/><circle r="4"/></g></svg>`
      + `<span class="ff-tz-p l" data-pid="${esc(b.a)}">${rcpAvHtml(b.a, 32, {})}</span><span class="ff-tz-p r" data-pid="${esc(b.b)}">${rcpAvHtml(b.b, 32, {})}</span></div>`
      + `<div class="ff-tz-n"><span>${_ffNm(b.a)}<b class="num${wa >= wb ? ' vorn' : ''}">${wa}</b></span>`
      + `<small class="num">${n} Sätze</small><span class="re"><b class="num${wb > wa ? ' vorn' : ''}">${wb}</b>${_ffNm(b.b)}</span></div>`;
  },

  // ── Die Wende gegeneinander: jeder Satz eine Perle ─────────────────
  // Oben, was der eine gewann, unten der andere, in der Folge der Sätze;
  // die letzten hell. Man sieht, wie die Perlen von unten nach oben
  // wandern. Auf der Karte die letzten zwanzig, im Blatt alle gespeicherten.
  perlen(b){
    const pm = pmap(), s = String(b.s || '').replace(/[^01]/g, '');
    if(!pm[b.a] || !pm[b.b] || s.length < 4) return '';
    const l = Math.max(1, Math.min(s.length, b.l | 0)), ab = s.length - l;
    const zelle = (c, i) => `<span class="ff-pr-c${i >= ab ? ' jetzt' : ''}${i < s.length - 20 ? ' fr' : ''}${i === ab && ab > 0 ? ' ab' : ''}" style="--k:${i}">`
      + `<i class="${c === '1' ? 'o' : 'u'}"></i></span>`;
    return `<div class="ff-pr"><span class="ff-pr-k"><span data-pid="${esc(b.a)}">${_ffChip(b.a)}${_ffNm(b.a)}</span>`
      + `<span data-pid="${esc(b.b)}">${_ffChip(b.b)}${_ffNm(b.b)}</span></span>`
      + `<span class="ff-pr-r">${s.split('').map(zelle).join('')}</span></div>`
      + `<div class="ff-pr-x"><span>davor</span><span>zuletzt</span></div>`;
  },

  // ── Die Serie: eine Treppe, die Bestmarke als Kante ────────────────
  // Jeder Sieg eine Stufe höher; die gestrichelte Linie ist die längste
  // Serie der Laufbahn davor, die Stufen bis dorthin stehen leer. Oben auf
  // der letzten gewonnenen Stufe das Gesicht.
  treppe(b, d, imTitel){
    if(!pmap()[b.p] || !(b.k > 0)) return '';
    const k = b.k | 0, best = b.best | 0, n = Math.min(24, Math.max(k, best) + 1);
    const W = 260, H = 64, sw = W / n, h = i => 8 + (i + 1) * (H - 8) / n, f = x => x.toFixed(1);
    const stufen = Array.from({length:n}, (_, i) => `<rect class="${i < k ? 'w' : 'leer'}" x="${f(i * sw + .8)}" y="${f(H - h(i))}" width="${f(sw - 1.6)}" height="${f(h(i))}" rx="1.5" style="--k:${i}"/>`).join('');
    const yb = H - h(best - 1);
    const bz = imTitel && imTitel(best) ? '' : ' ' + best;
    return `<div class="ff-tr"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${stufen}`
      + (best > 0 ? `<path class="ff-tr-b" d="M0 ${f(yb)}H${W}"/>` : '') + `</svg>`
      + `<span class="ff-tr-p" data-pid="${esc(b.p)}" style="left:${((k - .5) * sw / W * 100).toFixed(2)}%;top:${((H - h(k - 1)) / H * 100).toFixed(2)}%">${rcpAvHtml(b.p, 24, {})}</span></div>`
      + `<div class="ff-se-l num"><span>${_ffNm(b.p)} seit ${esc(datumFmt(b.ab, 'tm'))}</span><span>${(k > best ? 'davor' : 'Bestmarke') + bz}</span></div>`;
  },

  // ── Das Tempo: der Tacho der Sätze je Spieltag ─────────────────────
  // Die Nadel ist der laufende Monat, die Punkte am Rand die Monate davor;
  // benannt ist nur der schnellste von ihnen, gegen den die Nadel misst.
  tacho(b){
    const mon = (b.mon || []).filter(x => x && x[0]);
    if(mon.length < 2) return '';
    const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    const hl = Math.max(0, Math.min(mon.length - 1, b.hl | 0)), v = mon.map(x => (x[1] | 0) / 10);
    const lo = Math.max(0, Math.floor(Math.min(...v) * .8)), hi = Math.ceil(Math.max(...v) * 1.1 + .01);
    const CX = 100, CY = 92, R = 74, f = x => x.toFixed(1);
    const P = (val, rr) => { const t = Math.max(0, Math.min(1, (val - lo) / Math.max(.1, hi - lo)));
      return [CX - rr * Math.cos(Math.PI * t), CY - rr * Math.sin(Math.PI * t)]; };
    const bog = (a, z) => { const [x0, y0] = P(a, R), [x1, y1] = P(z, R); return `M${f(x0)} ${f(y0)}A${R} ${R} 0 0 1 ${f(x1)} ${f(y1)}`; };
    const vor = v.map((x, i) => [x, i]).filter(([, i]) => i !== hl);
    const schnell = vor.slice().sort((a, c) => c[0] - a[0])[0];
    const [nx, ny] = P(v[hl], R - 14), [sx, sy] = schnell ? P(schnell[0], R + 19) : [0, 0];
    return `<div class="ff-tc"><svg viewBox="0 0 200 104" aria-hidden="true">`
      + `<path class="ff-tc-h" d="${bog(lo, hi)}"/><path class="ff-tc-v" d="${bog(lo, v[hl])}"/>`
      + vor.map(([x]) => { const [px, py] = P(x, R + 7); return `<circle class="ff-tc-o" cx="${f(px)}" cy="${f(py)}" r="2.2"/>`; }).join('')
      + `<path class="ff-tc-n" d="M${CX} ${CY}L${f(nx)} ${f(ny)}"/><circle class="ff-tc-hub" cx="${CX}" cy="${CY}" r="5"/></svg>`
      + (schnell ? `<span class="ff-tc-m" style="left:${f(sx / 2)}%;top:${f(sy / 104 * 100)}%">${esc(MON[Number(mon[schnell[1]][0].slice(5, 7)) - 1] || '')}</span>` : '')
      + `<span class="ff-tc-z"><b class="num">${esc(komma(v[hl]))}</b><small>Sätze je Spieltag</small></span></div>`;
  },

  // ── Die Rolle: die eigene Hälfte des Courts von hinten ───────────
  // Wie ein Spieler zum Netz blickt: Revés links, Drive rechts [§C44]. Jede
  // Seite ist so hoch gefüllt, wie viele Sätze dort stehen, grün die Seite,
  // auf der die Leistung über dem eigenen Schnitt liegt, rot die darunter
  // [§C25]; das Gesicht steht auf der Seite, wo er meist spielt. Ein
  // Wechsel zeigt mit einem Strich, wie hoch die Seite davor stand. Vorher
  // stand hier ein Ausschnitt der Seiten-Landkarte: ein leeres Viereck mit
  // einem Gesicht in der Mitte und blassen Feldnamen, aus dem niemand las,
  // wo der Spieler steht.
  haelfte(b){
    if(!pmap()[b.p]) return '';
    const a = Math.max(0, Math.min(1, Number(b.a) || 0)), rA = Number(b.rA) || 0, rD = Number(b.rD) || 0;
    const besser = Math.abs(rA - rD) < .03 ? '' : rA > rD ? 'drive' : 'reves';
    const wechsel = b.art === 'wechsel' && b.av != null;
    const bahn = (seite, q, qv) => {
      const ton = !besser ? '' : besser === seite ? ' gut' : ' schwach';
      const ich = (seite === 'drive') === (a >= .5);
      const h = (q * 100).toFixed(1);
      return `<span class="ff-hf-b${ton}" style="--k:${seite === 'drive' ? 1 : 0}"><i style="height:${h}%"></i>`
        + (wechsel ? `<u style="bottom:${(qv * 100).toFixed(1)}%"></u>` : '')
        + (ton ? `<em>${ton === ' gut' ? '▲' : '▼'}</em>` : '')
        + (ich ? `<span class="ff-hf-p" data-pid="${esc(b.p)}" style="bottom:${Math.min(100, q * 100).toFixed(1)}%">${rcpAvHtml(b.p, 28, {})}</span>` : '')
        + `</span>`;
    };
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${_ffNm(b.p)}</span>`
      + (wechsel ? `<small class="ff-hf-lg"><u></u>davor</small>` : '') + `</div>`
      + `<div class="ff-hf"><span class="ff-hf-n"></span>${bahn('reves', 1 - a, 1 - (Number(b.av) || 0))}${bahn('drive', a, Number(b.av) || 0)}</div>`
      + `<div class="ff-hf-x"><span><b>Revés</b><i class="num">${Math.round((1 - a) * 100)} %</i></span>`
      + `<span><i class="num">${Math.round(a * 100)} %</i><b>Drive</b></span></div>`;
  },

  // ── Knappe Sätze: zwei Anzeigetafeln ───────────────────────────────
  // Links die knappen Sätze, rechts die übrigen, je die Bilanz und darunter
  // die Quote als Balken; die knappen in der Farbe der Karte.
  anzeige(b){
    if(!pmap()[b.p] || !(b.kn > 0) || !(b.on > 0)) return '';
    const tafel = (wort, w, n, hl) => { const q = Math.round((w | 0) / (n | 0) * 100);
      return `<span class="ff-az-t${hl ? ' hl' : ''}"><small>${wort}</small><b class="num">${w | 0}<em>:</em>${(n | 0) - (w | 0)}</b>`
        + `<span class="ff-bar"><i style="width:${q}%"></i></span></span>`; };
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span></div>`
      + `<div class="ff-az">${tafel('knapp', b.kw, b.kn, true)}${tafel('übrige', b.ow, b.on, false)}</div>`;
  },

  // ── Die knappen der dreißig Tage: Balken und Kacheln ────────────────
  // Oben der Anteil der knappen an allen Siegen der dreißig Tage (nach
  // unten an allen Niederlagen), der Strich der Anteil knapper Sätze in der
  // Liga: so vergleicht das Bild selbst. Darunter die knappen Sätze als
  // Kacheln mit ihrem Tag. Dasselbe Bild wie in der Kicker-Liga [§C27];
  // eine Reihe mit einem Feld je Sieg trüge bei vielen Sätzen nicht.
  knappreihe(b){
    const n = b.n | 0, k = b.k | 0;
    if(!pmap()[b.p] || !(n > 0)) return '';
    const q = Math.min(100, k / n * 100), liga = Math.min(100, Math.max(0, b.liga | 0));
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span></div>`
      + `<div class="ff-kr-bar"><i style="width:${q.toFixed(1)}%"></i><b style="left:${liga}%"></b></div>`
      + `<div class="ff-kr">${(b.kn || []).map((x, i) => `<span style="--k:${i}"><b class="num">${esc(x[1] || '')}</b><small class="num">${esc(x[0] || '')}</small></span>`).join('')}</div>`
      + `<div class="ff-kr-leg"><span class="g">${b.neg ? 'knappe Niederlagen' : 'knappe Siege'}</span><span class="l">Anteil in der Liga</span></div>`;
  },

  // ── Die Stelle im Spieltag: vier Punkte auf der Höhe ihrer Quote ───
  // Vom ersten Satz bis zur vierten und späteren von links nach rechts,
  // verbunden wie ein Tag, der Strich die Quote insgesamt. Die Zahl steht
  // im Punkt, der gemeinte ist hell. Die Höhe reicht nur über den Bereich
  // der vier Quoten: zwischen null und hundert lägen sie auf einer Linie.
  tageslauf(b){
    const z = (b.z || []).map(x => x[0] ? x[1] / x[0] * 100 : 0);
    if(!pmap()[b.p] || z.length < 4) return '';
    const alle = z.concat(b.q | 0), mitte = (Math.min(...alle) + Math.max(...alle)) / 2, halb = Math.max(10, (Math.max(...alle) - Math.min(...alle)) / 2);
    const X = i => 12.5 + i * 25, Y = v => 50 - (v - mitte) / halb * 30, f = v => v.toFixed(1);
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span><small>Siegquote</small></div>`
      + `<div class="ff-tl"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + `<line class="ff-tl-q" x1="0" x2="100" y1="${f(Y(b.q | 0))}" y2="${f(Y(b.q | 0))}"/><path class="ff-tl-l" d="${glattPfad(z.map((v, i) => [X(i), Y(v)]))}"/></svg>`
      + z.map((v, i) => `<b class="num${i === b.hl ? ' hl' : ''}" style="left:${X(i)}%;top:${f(Y(v))}%;--k:${i}">${Math.round(v)}<i>%</i></b>`).join('') + `</div>`
      + `<div class="ff-tl-x">${['1. Satz', '2.', '3.', 'ab dem 4.'].map((t, i) => `<small${i === b.hl ? ' class="hl"' : ''}>${t}</small>`).join('')}</div>`
      + `<div class="ff-gl"><span class="r">insgesamt ${b.q | 0} %</span></div>`;
  },

  // ── Die Wochentage: je Tag eine Säule ──────────────────────────────
  // Nur die Tage, an denen die Liga spielt. Die Säule steht in ihrer
  // Bahn von null bis hundert, die Quote darüber; ein Tag ohne Satz
  // bleibt leer.
  wochentage(b){
    const z = b.z || [], TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
    if(!pmap()[b.p] || !z.length) return '';
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span><small>Siegquote in %</small></div>`
      + `<div class="ff-wt">${z.map((x, i) => { const q = x[1] ? Math.round(x[2] / x[1] * 100) : null;
        return `<span class="${x[0] === b.hl ? 'hl' : q == null ? 'leer' : ''}" style="--k:${i}"><b class="num">${q == null ? '–' : q}</b><i><u style="height:${q || 0}%"></u></i><small>${TAGE[x[0]]}</small></span>`; }).join('')}</div>`;
  },

  // ── Nach Niederlagen und nach Siegen: je zehn Punkte ───────────────
  // So viele von zehn nächsten Sätzen wurden gewonnen. Zehn Punkte liest
  // man als Menge, und beide Zeilen stehen untereinander.
  zehner(b){
    if(!pmap()[b.p] || !b.n || !b.s || !b.n[0] || !b.s[0]) return '';
    const zeile = (wort, z, art, hl) => { const q = z[1] / z[0], voll = Math.round(q * 10);
      return `<div class="ff-zr-z ${art}${hl ? ' hl' : ''}"><small>${wort}</small><span>${Array.from({length:10}, (_, i) => `<i${i < voll ? ' class="w"' : ''} style="--k:${i}"></i>`).join('')}</span><b class="num">${Math.round(q * 100)} %</b></div>`; };
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span><small>gewinnt danach</small></div>`
      + `<div class="ff-zr">${zeile('nach Niederlagen', b.n, 'n', b.hl === 0)}${zeile('nach Siegen', b.s, 's', b.hl === 1)}</div>`;
  },

  // ── Die Partner auf einer Skala ────────────────────────────────────
  // Über der Linie die beiden Genannten mit Name und Quote, darunter die
  // übrigen Partner an ihrer Stelle, in Reihen, damit sich keine zwei
  // Gesichter verdecken. Die Skala reicht vom schwächsten zum besten.
  skala(b){
    const pm = pmap(), z = (b.z || []).filter(x => pm[x[0]]).map(x => ({id:x[0], q:x[1] ? x[2] / x[1] * 100 : 0}));
    const A = z.find(x => x.id === b.a), B = z.find(x => x.id === b.b);
    if(!pm[b.p] || !A || !B) return '';
    const lo = Math.min(...z.map(x => x.q)), hi = Math.max(...z.map(x => x.q)), X = q => 6 + (q - lo) / Math.max(1, hi - lo) * 88;
    const reihen = [];
    const unten = z.filter(x => x !== A && x !== B).sort((x, y) => x.q - y.q).map(x => { const p = X(x.q);
      let r = reihen.findIndex(e => p - e >= 10); if(r < 0) r = reihen.length;
      reihen[r] = p; return {id:x.id, p, r}; });
    const oben = x => { const p = X(x.q), seite = p > 70 ? 're' : p < 30 ? 'li' : '';
      return `<span class="ff-qs-o hl ${seite}" style="left:${p.toFixed(1)}%" data-pid="${esc(x.id)}">${_ffNm(x.id)}<b class="num">${Math.round(x.q)} %</b>${rcpAvHtml(x.id, 28, {})}</span>`; };
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span><small>Siegquote je Partner</small></div>`
      + `<div class="ff-qs" style="--r:${reihen.length}">${oben(B)}${oben(A)}<i class="ff-qs-l"></i>`
      + unten.map(x => `<span class="ff-qs-u" style="left:${x.p.toFixed(1)}%;--i:${x.r}" data-pid="${esc(x.id)}">${rcpAvHtml(x.id, 22, {})}</span>`).join('') + `</div>`;
  },

  // ── Die Achterbahn: die Elo von Spieltag zu Spieltag ───────────────
  // Eine Bahn auf Stützen, eine je Spieltag, das Gesicht im Wagen am Ende.
  // Der beste und der schwächste Tag tragen ihre Elo; die Bahn beginnt bei
  // null, weil die Elo jeden Monat neu beginnt und die Tage zählen.
  achterbahn(b){
    const t = (b.t || []).filter(x => x && x.length > 1);
    if(!pmap()[b.p] || t.length < 3) return '';
    const v = t.reduce((l, x) => l.concat(l[l.length - 1] + Number(x[1])), [0]), n = v.length - 1;
    const lo = Math.min(...v), hi = Math.max(...v), X = i => 3 + i / n * 88, Y = w => 68 - (w - lo) / Math.max(1, hi - lo) * 48, f = w => w.toFixed(1);
    const gut = t.reduce((k, x, i) => x[1] > t[k][1] ? i : k, 0), schwach = t.reduce((k, x, i) => x[1] < t[k][1] ? i : k, 0);
    const d = glattPfad(v.map((w, i) => [X(i), Y(w)]));
    // Auf dem Weg hinauf steht die Zahl über der Bahn, hinunter darunter:
    // an zwei Tagen hintereinander verdeckten sie sich, und am letzten Tag
    // stand sie hinter dem Gesicht.
    const tag = (i, kl) => t[i][1] ? `<b class="num ${kl}" style="left:${f(Math.max(9, Math.min(78, (X(i) + X(i + 1)) / 2)))}%;top:${f((Y(v[i]) + Y(v[i + 1])) / 2)}%">${t[i][1] > 0 ? '+' : '−'}${Math.abs(t[i][1])}</b>` : '';
    return `<div class="ff-ac"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + v.map((w, i) => `<line class="ff-ac-s" x1="${f(X(i))}" x2="${f(X(i))}" y1="${f(Y(w))}" y2="94"/>`).join('')
      + `<line class="ff-ac-b" x1="0" x2="100" y1="94" y2="94"/><path class="ff-ac-u" d="${d}"/><path class="ff-ac-l" d="${d}"/></svg>`
      + tag(gut, 'auf') + tag(schwach, 'ab') + `<span class="ff-ac-p hl" style="left:${f(X(n))}%;top:${f(Y(v[n]))}%" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 26, {})}</span></div>`
      + `<div class="ff-ac-x"><small>${esc(t[0][0])}</small>${_ffNm(b.p)}<small>${esc(t[t.length - 1][0])}</small></div>`;
  },

  // ── Der Abstand vorn: dieser Monat gegen die Monate davor ──────────
  // Je Monat hängen Zweiter und Dritter so tief unter dem Ersten, wie ihnen
  // am selben Tag Elo fehlten; die Monate davor als Punkte, der laufende mit
  // den Gesichtern. Die Zahl darunter ist der Abstand, um den es geht: bis
  // zum Dritten, wenn es eng ist, bis zum Zweiten, wenn einer weit vorn ist.
  // Eng stehen die Gesichter als Stufen nebeneinander, sonst verdeckten sie
  // sich.
  abstand(b){
    const mon = (b.mon || []).filter(x => x && x[0]), pm = pmap(), hl = (b.hl || []).filter(id => pm[id]);
    if(mon.length < 2 || hl.length < 3) return '';
    const KURZ = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'], jahr = String(mon[mon.length - 1][0]).slice(0, 4);
    const max = Math.max(1, ...mon.map(x => x[2])), Y = e => (e / max * 100).toFixed(1), eng = b.art === 'eng';
    const name = k => (KURZ[Number(String(k).slice(5, 7)) - 1] || '') + (String(k).slice(0, 4) === jahr ? '' : ' ' + String(k).slice(2, 4));
    return `<div class="ff-eg" style="--n:${mon.length - 1}">${mon.map((x, i) => { const jetzt = i === mon.length - 1, ab = [0, x[1], x[2]];
        return `<span class="ff-eg-m${jetzt ? ' jetzt' : ''}" style="--k:${i}"><span class="ff-eg-f"><u style="height:${Y(eng ? x[2] : x[1])}%"></u>`
          + ab.map((e, k) => jetzt ? `<span class="ff-eg-p${eng || !k ? ' hl' : ''}" style="top:${Y(e)}%;--x:${eng ? k - 1 : k >> 1}" data-pid="${esc(hl[k])}">${rcpAvHtml(hl[k], 24, {})}</span>` : `<i class="p${k + 1}" style="top:${Y(e)}%"></i>`).join('')
          + `</span><b class="num">${eng ? x[2] : x[1]}</b><small>${esc(name(x[0]))}</small></span>`; }).join('')}</div>`
      + `<div class="ff-gl"><span class="u">Elo vom Ersten zum ${eng ? 'Dritten' : 'Zweiten'}</span><span class="ff-eg-n">${(eng ? hl : hl.slice(0, 2)).map(id => _ffNm(id)).join(', ')}</span></div>`;
  },

  // ── Woher das Prestige kam: die Bahn der Laufbahn ──────────────────
  // Dieselbe Bahn wie in der Laufbahn eines Rückblicks [§C27]: je Spieler
  // die Stücke aus Auszeichnungen, Monatschroniken und Rekorden in ihren
  // Farben, rechts der Null, was dazukam, links, was verloren ging, und
  // daneben der Zuwachs. Die Legende ohne Summen: sie wären die Summe der
  // drei Zeilen, nicht die der Liga.
  quellen(b){
    const z = (b.z || []).filter(x => pmap()[x[0]]);
    if(!z.length) return '';
    return rcpLaufbahnHtml(z.map(x => ({pid:x[0], delta:x[1] | 0,
      teile:{auszeichnung:x[2] | 0, monat:x[3] | 0, rekord:x[4] | 0}})), {summe:false});
  },

  // ── Das Tempo der Laufbahn: Siege über die ersten N Sätze ──────────
  // Links die Zeichnung, rechts die Namen in der Folge der Siege nach N,
  // jeder mit einer feinen Linie zum Ende seiner Kurve. Die Kurven beginnen
  // bei null und enden bei N; wer steiler läuft, sammelt schneller. Die
  // Zahl rechts sind die Siege nach N, auch die des Genannten, denn der
  // Titel nennt nur den Rang. Gesichter, Punkte und Schrift stehen als HTML
  // über der gedehnten Zeichnung, damit nichts verzerrt. Die Achse trägt
  // keine Beschriftung: „100 Sätze" unter den Kurven wiederholte die Zahl
  // des Titels [§C33].
  tempolauf(b){
    const pm = pmap(), r = (b.z || []).filter(x => pm[x[0]] && (x[2] || []).length > 1);
    if(r.length < 2) return '';
    const pc = v => (Math.round(v * 100) / 100).toFixed(2) + '%';
    const hi = Math.max(1, ...r.map(x => x[1]));
    const XL = 8, XR = 40, Y = w => 10 + (1 - w / hi) * 80;
    const pfad = v => glattPfad(v.map((w, k) => [XL + k / (v.length - 1) * (XR - XL), Y(w)]));
    const folge = r.slice().sort((a, c) => c[1] - a[1] || (a[0] === b.hl ? -1 : 1));
    const slot = i => 14 + i * 72 / Math.max(1, folge.length - 1);
    const hl = x => x[0] === b.hl ? ' hl' : '';
    // Der Genannte zuletzt: seine Kurve liegt über den anderen.
    const linien = r.slice().sort((a, c) => (a[0] === b.hl) - (c[0] === b.hl))
      .map(x => `<path class="ff-sg-l ff-tp-l${hl(x)}" d="${pfad(x[2])}"/>`).join('')
      + folge.map((x, i) => `<line class="ff-sg-v${hl(x)}" x1="${XR}" y1="${Y(x[1]).toFixed(1)}" x2="45" y2="${slot(i).toFixed(1)}"/>`).join('');
    const punkte = r.map(x => `<i class="ff-sg-p j${hl(x)}" style="left:${XR}%;top:${pc(Y(x[1]))}"></i>`).join('');
    return `<div class="ff-sg ff-tp"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + `<line class="ff-sg-a" x1="${XL}" x2="${XL}" y1="6" y2="94"/><line class="ff-sg-a" x1="${XR}" x2="${XR}" y1="6" y2="94"/>`
      + `<line class="ff-sg-h" x1="${XL}" x2="${XR}" y1="90" y2="90"/>${linien}</svg>${punkte}`
      + folge.map((x, i) => `<span class="ff-sg-n${hl(x)}" style="top:${pc(slot(i))}" data-pid="${esc(x[0])}">${rcpAvHtml(x[0], 20, {})}${_ffNm(x[0])}<b class="num">${_ffZl(x[1])}</b></span>`).join('')
      + `</div>`;
  },

  // ── Der Weg durch die Leiter: das Prestige seit dem ersten Satz ────
  // Die Fläche ist das Prestige vom ersten Satz bis heute, die waagrechten
  // Linien sind die Stufen der Leiter mit ihrem Zeichen [§C30], die oberste
  // gestrichelt, wenn sie noch vor dem Spieler liegt. Das Gesicht sitzt am
  // Ende der Kurve; links unten der erste Tag, rechts heute.
  weg(b){
    const v = (b.v || []).map(Number), st = (b.st || []).slice().sort((x, y) => x[1] - y[1]);
    if(!pmap()[b.p] || v.length < 3 || !st.length) return '';
    const pc = q => (Math.round(q * 100) / 100).toFixed(2) + '%';
    const n = v.length - 1, ende = v[n];
    const top = Math.max(1, ...v, st[st.length - 1][1]) * 1.06;
    const X = i => 2 + i / n * 90, Y = p => 94 - p / top * 86;
    const d = glattPfad(v.map((p, i) => [X(i), Y(p)]));
    const zeichen = s => { try { return insigniumStufeSvg(s[0], INS_BILD_RANG, 0, {bild:true}) || ''; } catch(e){ return ''; } };
    const stufen = st.filter(s => s[1] > 0), ziel = s => s[1] > ende;
    return `<div class="ff-wg"><div class="ff-wg-f"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + stufen.map(s => `<line class="ff-wg-s${ziel(s) ? ' ziel' : ''}" x1="0" x2="100" y1="${Y(s[1]).toFixed(1)}" y2="${Y(s[1]).toFixed(1)}"/>`).join('')
      + `<path class="ff-wg-fl" d="${d}L${X(n).toFixed(1)} 94L${X(0).toFixed(1)} 94Z"/><path class="ff-wg-l" d="${d}"/></svg>`
      + stufen.map(s => `<span class="ff-wg-t${ziel(s) ? ' ziel' : ''}" style="top:${pc(Y(s[1]))}">${zeichen(s)}<small>${esc(s[2])}</small></span>`).join('')
      + `<span class="ff-wg-p" style="left:${pc(X(n))};top:${pc(Y(ende))}" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}</span></div>`
      + `<div class="ff-wg-x"><span>${esc(b.ab || '')}</span>${_ffNm(b.p)}<span>heute</span></div></div>`;
  },

  // ── Die Ergebnisse der Liga: ein Hügel von 6:0 bis 7:6 ───────────
  // Wie oft jedes Ergebnis vorkam, als eine Kurve; das gemeinte trägt den
  // Punkt und steht unten hell. Ohne Zahlen: die Höhe sagt, was öfter ist.
  huegel(b){
    const e = b.e || [], je = e.map(x => x[1] | 0), n = je.length, hl = b.hl || [];
    if(!n) return '';
    const max = Math.max(1, ...je), f = v => v.toFixed(1);
    const X = i => 50 / n + i * 100 / n, Y = v => 92 - v / max * 76, d = glattPfad(je.map((v, i) => [X(i), Y(v)]));
    return `<div class="ff-hg"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + `<path class="ff-hg-f" d="${d}L${f(X(n - 1))} 100L${f(X(0))} 100Z"/><path class="ff-hg-l" d="${d}"/>`
      + hl.map(i => `<line class="ff-hg-s" x1="${f(X(i))}" x2="${f(X(i))}" y1="${f(Y(je[i] | 0))}" y2="100"/>`).join('') + `</svg>`
      + je.map((v, i) => `<i class="${hl.includes(i) ? 'hl' : ''}" style="left:${f(X(i))}%;top:${f(Y(v))}%;--k:${i}"></i>`).join('') + `</div>`
      + `<div class="ff-hg-x">${e.map((x, i) => `<small class="num${hl.includes(i) ? ' hl' : ''}">${esc(x[0])}</small>`).join('')}</div>`;
  },

  // ── Vier Wochen als Kalender: ein Punkt je Spieltag ────────────────
  // Die Spalten sind die Wochentage, beginnend mit dem des ersten Tages;
  // der Punkt wächst mit der Zahl der Sätze. Der Wochentag des Titels ist
  // hell, der letzte Tag des Kalenders umrandet.
  wochen(b){
    const v = (b.v || []).map(x => x | 0), TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
    if(v.length !== 28) return '';
    const max = Math.max(1, ...v), hl = b.hl == null ? -1 : b.hl | 0;
    return `<div class="ff-wo">${v.slice(0, 7).map((_, i) => `<small class="${i === hl ? 'hl' : ''}">${TAGE[((b.w | 0) + i) % 7]}</small>`).join('')}`
      + v.map((n, i) => `<span class="${i % 7 === hl ? 'hl' : ''}${i === 27 ? ' ende' : ''}">${n ? `<i style="--g:${(.42 + .58 * n / max).toFixed(2)};--k:${i % 7 + (i / 7 | 0)}"></i>` : ''}</span>`).join('') + `</div>`
      + `<div class="ff-wo-x"><small class="num">${esc(b.von || '')}</small><small>größer heißt mehr Sätze</small><small class="num">${esc(b.bis || '')}</small></div>`;
  },

  // ── Wer schon mit wem: das Dreieck aller Duos ──────────────────────
  // Je zwei Spieler ein Feld. Das Gesicht steht am Ende seiner Zeile und
  // über seiner Spalte, sein Name daneben im freien Dreieck. Je heller das
  // Feld, desto öfter spielten die zwei zusammen; ein leeres ist umrandet.
  paarfeld(b){
    const pm = pmap(), p = b.p || [], n = p.length, v = (b.v || []).map(x => x | 0);
    if(n < 3 || p.some(id => !pm[id]) || v.length < n * (n - 1) / 2) return '';
    const max = Math.max(1, ...v); let k = 0;
    return `<div class="ff-pf" style="--n:${n}">${p.map((id, i) => `<div class="ff-pf-z">`
      + Array.from({length:i}, () => { const x = v[k++]; return `<i class="${x ? 'w' : ''}" style="--o:${x ? (.28 + .72 * Math.sqrt(x / max)).toFixed(2) : 0};--k:${i}"></i>`; }).join('')
      + `<span class="ff-pf-p" data-pid="${esc(id)}">${rcpAvHtml(id, 16, {})}${_ffNm(id)}</span></div>`).join('')}</div>`;
  },

  // ── Wer dabei war: je Spieltag ein Feld ────────────────────────────
  // Die ersten vier nach ihrer Zahl, der jüngste Spieltag rechts.
  dabei(b){
    const pm = pmap(), r = (b.r || []).filter(x => pm[x[0]] && (x[1] || []).length);
    if(!r.length) return '';
    return `<div class="ff-da">${r.map((x, i) => `<div class="ff-da-z${i ? '' : ' hl'}"><span class="ff-kopf-p" data-pid="${esc(x[0])}">${rcpAvHtml(x[0], 24, {})}${_ffNm(x[0])}</span>`
      + `<span class="ff-da-t">${x[1].map((w, k) => `<i class="${w ? 'w' : ''}" style="--k:${k + i}"></i>`).join('')}</span></div>`).join('')}</div>`
      + `<div class="ff-wo-x"><small></small><small>die letzten ${r[0][1].length} Spieltage</small></div>`;
  }

};

// ── Die Familien der Bilder [§C33] ─────────────────────────────────────
// Was auf dem Bildschirm gleich aussieht, ist eine Familie, und dieselbe
// Familie steht nie zweimal hintereinander im Feed (`_buildAmbientStories`).
// Die Liste steht hier, neben den Zeichnern, und nennt auch die alten
// Formen: gespeicherte Karten zählen mit ihrem `bild.f`. Eine Form, die
// hier fehlt, ist ihre eigene Familie.
const FF_FAMILIE = {
  aufwind:'kurve', wettlauf:'kurve', rivalen:'kurve',
  erwartung:'bahn', rekordziel:'bahn', ziel:'bahn', chemie:'bahn', knapp:'bahn', rennen:'bahn', stufe:'bahn', rolle:'bahn',
  hantel:'punkte',
  marke:'ring', duoring:'ring',
  reihe:'monate',
  ligaband:'saeulen', ligaleiste:'leiste', ergebnisse:'saeulen', verteilung:'saeulen', saeulen:'saeulen', duoneu:'saeulen', tempo:'saeulen',
  serie:'felder', awmonat:'felder', sammlung:'felder', tafel:'felder', duo:'felder', lauf:'felder', vitrine:'felder',
  ewig:'podest', podest:'podest', seite:'podest', duos:'podest', prestige:'podest',
  monat:'tabelle', posv:'plaetze', halbzeit:'seiten', vormonat:'plaetze', platz:'plaetze',
  wende:'saetze', tau:'tau', duell:'tau', perlen:'perlen', treppe:'treppe', tacho:'tacho', anzeige:'anzeige', knappreihe:'kacheln',
  bogen:'bogen', duonetz:'netz', landkarte:'landkarte', haelfte:'haelfte', court:'court', insleiter:'leiter',
  zaehler:'zahl', zahl:'zahl', sterne:'zeichen', medaille:'zeichen',
  meister:'meister', berge:'berge', partnernetz:'netz', kette:'kette', teamrennen:'kurve',
  quellen:'quellen', tempolauf:'steigung', weg:'weg',
  tageslauf:'tageslauf', wochentage:'saeulen', zehner:'zehner', skala:'skala', achterbahn:'achterbahn', abstand:'abstand',
  huegel:'berge', wochen:'kalender', paarfeld:'matrix', dabei:'felder'
};
