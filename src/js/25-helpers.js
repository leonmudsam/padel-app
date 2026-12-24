// ╔═══ §10.3 ─── HELPERS (Achievement-Toasts, Utils) ───────────────────╗
// Zahl und Prozentzeichen bleiben in einer Zeile: „53 / % Sturm“ brach im
// Profil dazwischen um, und jede Stelle für sich zu flicken vergaß die nächste.
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/(\d) %/g,'$1\u00a0%');}
// v9.15 PERF: memoisiert + Intl.DateTimeFormat wiederverwendet — toLocaleString
// baute den Formatter bei JEDEM Aufruf neu (läuft pro History-Zeile/Story).
const _dateStrFmt=new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const _dateStrMemo=new Map();
// Tag und Uhrzeit gehören dorthin, wo ein Satz allein steht: der Kopf
// seines Blatts und die Frage vor dem Löschen. Eine Liste vieler Sätze nennt
// den Tag (`datumFmt(…, 'tmx')`) [§C45]: die Uhrzeit je Zeile war eine Zahl
// mehr für eine Reihenfolge, die die Liste schon zeigt, und ohne Jahr stand
// ein August von vor drei Jahren wie der diesjährige da.
function dateStr(ts){
  const k=typeof ts==='string'?ts:+ts;
  let v=_dateStrMemo.get(k);
  if(v===undefined){
    v=_dateStrFmt.format(new Date(ts));
    if(_dateStrMemo.size>20000)_dateStrMemo.clear();
    _dateStrMemo.set(k,v);
  }
  return v;
}
// ── Ein Datum, ein Formatierer ──────────────────────────────────────
// `toLocaleDateString` mit Optionen baut bei jedem Aufruf einen neuen
// Formatierer. Im Feed läuft das je Karte mehrmals (Uhrzeit, Tageskopf,
// Datum im Satz): gemessen 16 ms für die Uhrzeit allein beim Öffnen. Dieselbe
// Ausgabe, einmal gebaut.
const _FMT_ARTEN = {uhr:{hour:'2-digit', minute:'2-digit'}, tm:{day:'2-digit', month:'2-digit'},
  tmj:{day:'2-digit', month:'2-digit', year:'2-digit'}, wt:{weekday:'long'}};
const _FMT = {};
// `tmx` ist ein Tag, den man in einem Satz nennt: ohne Jahr, wenn es das
// laufende ist, sonst mit. Mit den Jahren stand „Der letzte Sieg gegen Leon
// war am 15.03." da, und gemeint war ein März drei Jahre zuvor.
function datumFmt(when, art){
  const d = when instanceof Date ? when : new Date(when);
  if(art === 'tmx') art = d.getFullYear() === new Date().getFullYear() ? 'tm' : 'tmj';
  const f = _FMT[art] || (_FMT[art] = new Intl.DateTimeFormat('de-DE', _FMT_ARTEN[art]));
  return f.format(d);
}
// Ein Tag am Ende eines Satzes trägt dessen Punkt: „am 15.03." hat ihn
// schon, „am 15.03.27" nicht. Vorher stand „bis 21.06.." mit zweien da.
// Nur am Ende: mitten im Satz steht `datumFmt(…, 'tmx')`. Dort stand
// „Zuletzt gewann Ella am 22.03.26. mit 10:6", sobald der Tag aus einem
// anderen Jahr kam.
function tagImSatz(when){
  const t = datumFmt(when, 'tmx');
  return t.endsWith('.') ? t : t + '.';
}
// „am 11.11." über einen Satz vom selben Tag las sich, als läge er Tage
// zurück: an einem Spieltag mit zwanzig Sätzen ist der letzte Sieg oft eine
// Stunde alt. Liegt `when` am Tag von `bezug`, nennt der Satz die Uhrzeit.
// Eine negative Zahl trägt das Minuszeichen, nicht den Bindestrich. Die
// Rangliste schrieb „-68" neben „−1 Tore" und „+31": der Bindestrich ist
// schmaler und sitzt tiefer, die Spalte stand schief, und eine Zahl las
// sich wie ein Gedankenstrich davor.
function mitMinus(n){
  return n < 0 ? '\u2212' + Math.abs(n) : String(n);
}
// Eine Zahl mit Richtung: „+8", „−8" und bei Gleichstand „±0". Die Regel
// stand an vierzig Stellen ausgeschrieben, und an der Hälfte war Null ein
// Plus: der Direkte Vergleich sagte „±0", das Duo darunter „+0". `n` sind
// die Stellen nach dem Komma; was gerundet Null ist, ist Null.
function mitVorz(v, n = 0){
  const b = komma(Math.abs(v), n);
  return (/[1-9]/.test(b) ? (v > 0 ? '+' : '\u2212') : '\u00b1') + b;
}
// Dazu die Farbe: Grün, Rot, und Null hat keine.
const vorzTon = (v, auf = 'pos', ab = 'neg') => v > 0 ? auf : v < 0 ? ab : '';
function wannImSatz(when, bezug){
  if(bezug != null && tagKey(when) === tagKey(bezug)) return `am selben Tag um ${datumFmt(when, 'uhr')} Uhr.`;
  return 'am ' + tagImSatz(when);
}
// ── Eine Dezimalzahl trägt hier ein Komma ───────────────────────────
// Die Oberfläche schreibt „6,9 Gegentore", die Fun Facts schrieben „6.9" —
// acht Stellen mit `toFixed(1)` und ein Punkt mitten im deutschen Satz.
// Eine Stelle für alle, damit es nicht wieder auseinanderläuft [§C27].
function komma(v, n){
  const z = Number(v);
  return (isFinite(z) ? z : 0).toFixed(n == null ? 1 : n).replace('.', ',');
}
// ── Eine lange Zahl trägt Tausenderpunkte ───────────────────────────
// Die Fun Facts setzen ihre Zahlen roh in den Satz, und mit den Jahren
// wurden sie fünfstellig: „82820 Tore in 5152 Partien", „22673 Tore" im
// Jahresrückblick. Ab fünf Stellen gruppiert, wie die Norm es verlangt;
// vierstellige bleiben, wie sie sind, und eine Zahl hinter Komma, Punkt
// oder Buchstabe ist keine eigene.
function tausender(text){
  return String(text == null ? '' : text).replace(/(^|[^\d.,\w])(\d{5,})(?!\d)/g,
    (m, vor, z) => vor + _spZahl(Number(z)));
}
// Der Stand aus Sicht einer Seite, Satz für Satz („6:4 3:6 10:8"). Ohne
// zweites Argument die der Sieger. Gespeichert ist er aus Sicht von Team A;
// mehrere Stellen schrieben ihn so ab und drehten ihn nicht um [§C27].
function standFuer(m, gewonnen = true){ return saetzeText(m, gewonnen); }
// ── Nie ein Rest von eins ───────────────────────────────────────────
// Eine Zeile „und 1 weitere" ist so hoch wie der Eintrag, den sie zählt, und
// sagt weniger: unter einer Tafel-Karte stand sie da, wo der Anlass selbst
// hätte stehen können. Bleibt nach `zeige` genau ein Eintrag aus `alle`
// übrig, kommt er dazu; erst ab zwei zählt eine Zeile den Rest.
function mitEinzelRest(zeige, alle){
  if(alle.length - zeige.length !== 1) return zeige;
  const da = new Set(zeige);
  return zeige.concat(alle.filter(x => !da.has(x)));
}
function emptyState(e,t){
  // Wenn 'e' ein Icon-Name aus ICONS ist → SVG rendern; sonst als Text/Emoji belassen
  const inner = icPfad(e) ? `<div class="ee svg-ic">${svgI(e)}</div>` : `<div class="ee">${e}</div>`;
  return `<div class="leerstand">${inner}${t}</div>`;
}
// ── Die Vorschau [§C27] ──────────────────────────────────────────────
// Eine leere Ansicht sagt, was sie zeigen wird und wie es dahin kommt. Am
// ersten Tag stand in sechs von acht Reitern nur „noch keine Daten", und
// wer die App öffnete, erfuhr nicht, wozu Seiten, Chronik oder Tafel da
// sind — er sah eine leere Fläche und hielt sie für einen Fehler.
//   ic     Zeichen aus ICONS
//   titel  was die Ansicht ist
//   satz   was hier erscheint, sobald gespielt ist (Markup erlaubt)
//   punkte [[ic, name, text], …] wie es funktioniert, wahlweise
//   fuss   ein Knopf oder eine Zeile darunter, wahlweise
// Die Texte sind feste Sätze aus dem Code, keine Eingaben; nur der Titel
// und die Namen werden maskiert, weil sie auch aus Katalogen kommen.
// Jede Erklärkarte lässt sich mit dem Kreuz oben rechts schließen und
// bleibt auf diesem Gerät geschlossen. Gemerkt wird ihr Titel, nicht ihr
// Text: ein umformulierter Satz holt eine geschlossene Karte nicht zurück.
// Der Speicher des Geräts kann fehlen (privates Fenster, gesperrt) — dann
// erscheint die Karte wieder, mehr nicht. Gelesen wird er einmal je Start
// und nicht bei jedem Zeichnen.
// `ersatz` steht, wo die Karte der einzige Inhalt einer Ansicht war: eine
// leere Seite liest sich als Fehler [§6 „Ein leeres Feld liest sich als Fehler"].
const HINWEISE_WEG_LS = 'padel_hinweise_weg_v1';
// Frühere Titel einer Karte und ihr heutiger. Die beiden Seiten hatten je
// eine Karte, die Awards hießen „Die Auszeichnungen der Saison".
const HINWEIS_TITEL_ALT = [['Drive · rechts', 'Die Seiten'], ['Revés · links', 'Die Seiten'],
  ['Die Auszeichnungen der Saison', 'Die Awards der Saison']];
let _hinweiseWeg = null;
function hinweiseWeg(){
  if(!_hinweiseWeg){
    try{
      const a = JSON.parse(localStorage.getItem(HINWEISE_WEG_LS) || '[]');
      _hinweiseWeg = new Set(Array.isArray(a) ? a.filter(x => typeof x === 'string') : []);
    }catch(e){ _hinweiseWeg = new Set(); }
    // Wer eine Karte unter ihrem früheren Titel geschlossen hat, sieht sie
    // unter dem neuen nicht wieder: der Titel ist der Schlüssel.
    for(const [alt, neu] of HINWEIS_TITEL_ALT) if(_hinweiseWeg.has(alt)) _hinweiseWeg.add(neu);
  }
  return _hinweiseWeg;
}
function _hinweiseSpeichern(){
  try{
    if(_hinweiseWeg.size) localStorage.setItem(HINWEISE_WEG_LS, JSON.stringify([..._hinweiseWeg]));
    else localStorage.removeItem(HINWEISE_WEG_LS);
  }catch(e){}
}
function vorschauHtml(ic, titel, satz, punkte, fuss, ersatz){
  if(hinweiseWeg().has(titel)) return ersatz || '';
  const liste = punkte && punkte.length
    ? `<ol class="ek-punkte">${punkte.map(([pi, n, t]) =>
        `<li><span class="ek-pi">${svgI(pi)}</span><span><b>${esc(n)}</b>${t}</span></li>`).join('')}</ol>`
    : '';
  return `<div class="erklaer" data-hinweis="${esc(titel)}">
    <button type="button" class="ek-zu" data-hinweis-zu aria-label="Hinweis schließen">${svgI('x')}</button>
    <div class="ek-kopf"><span class="ek-ic">${svgI(ic)}</span><b>${esc(titel)}</b></div>
    ${satz ? `<p class="ek-satz">${satz}</p>` : ''}${liste}${fuss || ''}${ersatz ? `<template>${ersatz}</template>` : ''}
  </div>`;
}
// Ein Zuhörer für alle Karten, in jeder Ansicht und jedem Blatt: die Karten
// stehen in Reitern, Unterreitern und im News-Blatt, und ein Binden je
// Zeichnen hätte jede Ansicht einzeln kennen müssen. Geschlossen wird an Ort
// und Stelle, ohne die Ansicht neu zu zeichnen; das nächste Zeichnen lässt
// die Karte von selbst weg.
document.addEventListener('click', e => {
  const zu = e.target.closest && e.target.closest('[data-hinweis-zu]');
  if(!zu) return;
  e.preventDefault(); e.stopPropagation();
  const karte = zu.closest('.erklaer');
  if(!karte) return;
  hinweiseWeg().add(karte.dataset.hinweis);
  _hinweiseSpeichern();
  // Dieselbe Karte steht unter Saison, Tag und Gesamt: alle gleichen gehen mit.
  document.querySelectorAll('.erklaer[data-hinweis]').forEach(k => {
    if(k.dataset.hinweis !== karte.dataset.hinweis) return;
    const ers = k.querySelector(':scope > template');
    const ende = () => { if(!k.isConnected) return; if(ers) k.replaceWith(ers.content.cloneNode(true)); else k.remove(); };
    if(k !== karte || matchMedia('(prefers-reduced-motion: reduce)').matches){ ende(); return; }
    k.classList.add('weg');
    setTimeout(ende, 200);
  });
});
// ── Der Hinweis [§C27] ───────────────────────────────────────────────
// Ein Balken in voller Farbe mit einem Satz: grün hieß „gespeichert", rot
// „Fehler", und alles andere stand weiß da — auch „Berechne neu…", das
// gerade noch läuft. Jetzt trägt er seine Rolle als Zeichenkachel [§C25],
// eine zweite Zeile mit der Wirkung und, wo es eine gibt, eine Aktion.
//   kind   'ok' | true (Fehler) | 'info' | nichts (läuft noch)
//   o.sub  die zweite Zeile, o.aktion {label, fn}, o.ms die Standzeit
let tt;
const TOAST_ROLLE = {ok:['check','gruen'], err:['x','rot'], info:['info',''], lauf:['hourglass','']};
function toast(msg, kind, o){
  o = o || {};
  const rolle = kind === true ? 'err' : (TOAST_ROLLE[kind] ? kind : 'lauf');
  let t = document.querySelector('.toast');
  if(!t){ t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  const [ic, ton] = TOAST_ROLLE[rolle];
  t.innerHTML = zkHtml(ic, 'k', ton) + '<span class="toast-tx"><b></b><span></span></span>';
  t.querySelector('b').textContent = msg;
  const sub = t.querySelector('.toast-tx span');
  if(o.sub) sub.textContent = o.sub; else sub.remove();
  if(o.aktion){
    const k = document.createElement('button');
    k.className = 'toast-akt'; k.type = 'button'; k.textContent = o.aktion.label;
    k.onclick = () => { t.classList.remove('show'); clearTimeout(tt); o.aktion.fn(); };
    t.appendChild(k);
    // Wie lange „Rückgängig" noch gilt, sagt eine Linie, die abläuft: der
    // Hinweis verschwand sonst unter dem Finger.
    const zeit = document.createElement('i');
    zeit.className = 'toast-zeit'; zeit.setAttribute('aria-hidden', 'true');
    zeit.style.setProperty('--tz', (o.ms || 6000) + 'ms');
    t.appendChild(zeit);
  }
  t.className = 'toast ' + rolle + (o.aktion ? ' mit-akt' : '');
  void t.offsetWidth; t.classList.add('show');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), o.ms || (o.aktion ? 6000 : 2400));
}

// ── Die Bestätigung [§C27] ───────────────────────────────────────────
// Vier Stellen fragten mit `confirm()` — einem Fenster des Browsers, das
// die App nicht gestalten kann, das auf dem Telefon „Seite sagt" darüber
// schreibt und bei dem der zerstörende Knopf „OK" heißt. Der Dialog nennt,
// was verloren geht, der sichere Knopf steht links, der zerstörende rechts
// und rot. Er liegt über einem offenen Blatt und nicht darin.
//   o.feld  {typ, platz, falsch, pruef}: ein Textfeld, und „ja" gilt erst,
//           wenn `pruef(wert)` zustimmt; sonst steht `falsch` darunter.
function bestaetigen(o){
  return new Promise(fertig => {
    const bg = document.createElement('div');
    bg.className = 'dlg-bg';
    bg.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true">
      ${zkHtml(o.ic || 'alert', 'g', o.gefahr ? 'rot' : '')}
      <h4></h4><p></p>${o.feld ? `<input class="text-in" type="${o.feld.typ}" placeholder="${esc(o.feld.platz)}"
        aria-label="${esc(o.feld.platz)}" autocomplete="off"><div class="dlg-fehler" role="alert"></div>` : ''}
      <div class="blatt-fuss"><button type="button" class="btn ghost" data-dlg="0"></button>
        <button type="button" class="btn ${o.gefahr ? 'gefahr' : ''}" data-dlg="1"></button></div></div>`;
    bg.querySelector('h4').textContent = o.titel;
    bg.querySelector('p').textContent = o.text || '';
    bg.querySelector('[data-dlg="0"]').textContent = o.nein || 'Abbrechen';
    bg.querySelector('[data-dlg="1"]').textContent = o.ja || 'Bestätigen';
    const zu = ja => { bg.classList.remove('show'); setTimeout(() => bg.remove(), 200); _zurueckAbgleichen(); fertig(ja); };
    bg.onclick = e => { if(e.target === bg) zu(false); };
    const feld = bg.querySelector('input'), fehler = bg.querySelector('.dlg-fehler');
    const ja = async () => {
      if(feld && !await o.feld.pruef(feld.value)){ fehler.textContent = o.feld.falsch; feld.value = ''; feld.focus(); return; }
      zu(true);
    };
    bg.querySelector('[data-dlg="0"]').onclick = () => zu(false);
    bg.querySelector('[data-dlg="1"]').onclick = ja;
    document.body.appendChild(bg);
    void bg.offsetWidth; bg.classList.add('show');
    if(feld){
      feld.oninput = () => { fehler.textContent = ''; };
      feld.onkeydown = e => { if(e.key === 'Enter') ja(); };
      feld.focus();
    }
    _zurueckAbgleichen();
  });
}

// ─── Achievement-Toast: gestapelte Anzeige für neue Badges nach Match-Eingabe ───
// Sequenzielle Queue verhindert, dass mehrere Achievements einander überschreiben.
// Jeder Toast 2.6s sichtbar + 0.4s Pause zwischen den Slides.
let _achToastQueue=[], _achToastBusy=false, _achToastTimer=null;
function showAchievementToast(playerName, badge){
  _achToastQueue.push({playerName, badge});
  _processAchToastQueue();
}
function _processAchToastQueue(){
  if(_achToastBusy || !_achToastQueue.length) return;
  _achToastBusy=true;
  const {playerName, badge}=_achToastQueue.shift();
  let el=document.querySelector('.ach-toast');
  if(!el){el=document.createElement('div');el.className='ach-toast';document.body.appendChild(el);}
  // Badge-Icon: zentrale badgeIc()-Logik nutzen (SVG zuerst, Emoji als Fallback)
  // — konsistent mit Profil, Awards-Sheet und Match-Detail. Mein CSS-Selektor
  // .ach-toast-ic svg übernimmt Größe/Stroke; das umliegende <span> ist neutral.
  const icHtml = badgeIc(badge, '22px');
  const subParts=[esc(playerName)];
  if(badge.count && badge.count>1) subParts.push(badge.count+'×');
  el.innerHTML=`
    <div class="ach-toast-ic">${icHtml}</div>
    <div class="ach-toast-text">
      <div class="ach-toast-cat">Neue Auszeichnung</div>
      <div class="ach-toast-name">${esc(badge.name)}</div>
      <div class="ach-toast-sub">${subParts.join(' · ')}</div>
    </div>`;
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(_achToastTimer);
  _achToastTimer=setTimeout(()=>{
    el.classList.remove('show');
    setTimeout(()=>{ _achToastBusy=false; _processAchToastQueue(); }, 400);
  }, 2600);
}

// ── Die Hilfe eines Reiters [§C27] ───────────────────────────────────
// Ein kleines „?" neben der Überschrift öffnet ein Blatt: wie der Reiter
// funktioniert und wie man vorgeht — nicht, was Padel ist; das weiß, wer
// die App öffnet. Die Erklärung steht hinter dem Knopf statt als Absatz
// über der Liste, die sonst jeder bei jedem Öffnen wegscrollen müsste.
// Dieselbe Schwelle steht hier wortgleich und fett wie in der Erklärkarte
// des Reiters, dieselbe Handlung heißt „Ein Tippen …" [§C27]: hier stand
// „ab dem 40. Satz der Liga", in der Karte „sobald die Liga 40 Sätze
// gespielt hat", und „getippt zeigt sie die ersten drei" über einem Blatt,
// das alle Plätze zeigt.
const HILFE = {
  liga: {titel:'Liga', absaetze:[
    () => `<b>Saison</b> ist der laufende Monat. Zu Beginn starten alle mit derselben Elo. <b>Woche</b> geht von Montag bis Sonntag. Einen Player of the Week gibt es ab dem <b>${WOCHE_MIN_SPIELTAGE}. Spieltag</b>. <b>Tag</b> zeigt den Spieltag, <b>Gesamt</b> die Laufbahn über alle Saisons.`,
    // Die Karriere-Elo stand nirgends in der Hilfe; wie sie entsteht, stand
    // allein im Kommentar der Engine (_eloErgebnis), und Gesamt las sich
    // wie die Elo von heute.
    'In <b>Gesamt</b> steht die <b>Karriere-Elo</b>. Sie ist der Schnitt der Elo am Ende jeder Saison. Ein Monat mit vielen Sätzen zählt dabei mehr als einer mit wenigen. Die laufende Saison zählt mit dem Stand von heute.',
    'Die Reiter über der Liste ordnen sie nach Elo, Siegquote, Game-Bilanz und mehr. Ein Tippen auf einen Namen öffnet das Profil.',
    'Ein neuer Satz kommt über das Plus unten rechts dazu. Spielen dieselben Paare mehrere Sätze hintereinander, ist das ein <b>Match</b>.']},
  seiten: {titel:'Seiten', absaetze:[
    'Zwei Ranglisten über alle Saisons: wer rechts (Drive) und wer links (Revés) am stärksten ist.',
    'In den Wert zählen die <b>Siegquote</b> auf der Seite, die <b>Games</b>, die <b>Stärke</b> von Partner und Gegnern und wie <b>oft</b> jemand dort spielt. <b>▲</b> heißt: gewinnt dort mehr, als die Elo erwarten lässt. <b>▼</b> heißt: weniger.',
    'Auf welcher Seite jemand selbst besser ist, zeigen das Profil und die Seiten-Landkarte über der Liste.']},
  awards: {titel:'Awards, Rekorde, Chronik', absaetze:[
    '<b>Awards</b> gelten für eine Saison. Ein Tippen zeigt die Rangfolge und wie gezählt wird.',
    () => `<b>Rekorde</b> sind die Bestwerte über alle Saisons. Es gibt sie, sobald die Liga <b>${CHRON_MIN_GAMES} Sätze</b> gespielt hat. Wer einen Rekord übertrifft, löst den bisherigen Halter ab.`,
    () => `Die <b>Chronik</b> hält fest, was jemand in einem Monat besonders gemacht hat. Dabei ist, wer mindestens <b>${CHRONIK_MIN_SPIELE} Sätze</b> im Monat spielt.`,
    'Auszeichnungen, Chronik und Rekorde bringen <b>Prestige</b>. Mit dem Prestige steigt das <b>Insignium</b>, das Zeichen am Profilbild.']},
  teams: {titel:'Teams', absaetze:[
    () => `Alle Duos ab <b>${DUO_MIN} gemeinsamen Sätzen</b>, geordnet nach Siegquote, Game-Bilanz oder Elo.`,
    'Ein Tippen auf ein Duo öffnet die gemeinsame Bilanz mit Sätzen, Tiebreaks und der besseren Aufstellung.',
    'Das Netz der Duos zeigt, wer wie oft zusammen spielt. Grün heißt besser, Rot schlechter, als die Elo erwarten lässt.']},
  verlauf: {titel:'Verlauf', absaetze:[
    'Alle Sätze, der neueste zuerst. Oben lässt sich ein Spieler auswählen.',
    'Ein Tippen auf einen Satz zeigt, wie sich die Elo der vier Spieler verändert hat und warum. Dort lässt er sich auch bearbeiten oder löschen.']},
  eingabe: {titel:'Sätze eintragen', absaetze:[
    'Vier Spieler wählen. Links steht Revés, rechts Drive; ⇄ tauscht die Seiten eines Teams.',
    'Dann die Games eintragen. Über „+ Satz“ kommen weitere Sätze dazu, jeder zählt für sich. Ein Satz, der nicht zu Ende gespielt wurde, zählt mit, wenn ein Team vorn liegt.',
    'Spielen dieselben Paare weiter, gehört der nächste Satz zum selben Match.']},
};
function hilfeKnopf(key){
  const h = HILFE[key];
  return h ? `<button class="kopf-info" type="button" data-hilfe="${key}" aria-label="So funktioniert ${esc(h.titel)}">${svgI('frage')}</button>` : '';
}
function zeigeHilfe(key){
  const h = HILFE[key]; if(!h) return;
  openSheet(blattKopfHtml({ic:'frage', titel:h.titel, unter:'So funktioniert es'})
    + `<div class="pos-info">${h.absaetze.map(a => `<p>${typeof a === 'function' ? a() : a}</p>`).join('')}</div>`);
}
