// Die Regeln des Feeds am Ende eines Zeitraums und der Fun Facts [§C33],
// aus der Kicker-Liga übernommen: die Ewige Tafel steht nach der letzten
// Partie fest; was der Tagesschluss um 23:59 ändert, steht in der Ehrung des
// Tages, und die ist eine eigene knappe Karte unter dem Spieler des Tages;
// Tag, Woche und Monat schließen in fester Reihenfolge, die größere Ehrung
// trägt den Tag; gelesen ist nur, was vor dem Lesestand liegt; die Fun Facts
// sprechen in ganzen Sätzen, melden einen Platz nur auf dem Podest, zeigen
// zur Halbzeit die beiden Seiten und schweigen, wenn die Liga ruht.
//
// Rechnet ohne Browser (tests/runtime.js) mit der Testliga
// (tests/fixture.js). Am 24.07. ändert der Schluss die Tafel („David
// übernimmt ‚Der letzte Ball'"), der 02.08. ist ein Sonntag, dessen Woche
// den Tag trägt. Jede Rechnung steht in einem try: gegen eine Fassung ohne
// die Regel soll die Zusicherung fallen und nicht die Suite abbrechen.
const {K, setNow} = require('./runtime.js').createRuntime();
const {ladeLiga} = require('./fixture.js');
let checks = 0, fails = 0;
const ok = (c, msg) => { checks++; if(!c) fails++; console.log((c ? '  ok  ' : '  ✗   ') + msg); };
const J = s => { try { return JSON.parse(K(`JSON.stringify(${s})`)); } catch(e){ return {fehler:String(e && e.message || e).slice(0, 160)}; } };
const L = ladeLiga();
const ms = (tag, h, mi, s) => new Date(`${tag}T${String(h).padStart(2, '0')}:${String(mi || 0).padStart(2, '0')}:${String(s || 0).padStart(2, '0')}`).getTime();

// Ein Stand der Liga: alle Sätze bis `bis`, die Uhr auf `jetzt`, ohne
// gespeicherte Stories — der Generator bildet alles, was er bilden würde.
const stand = (bis, jetzt, dazu) => {
  setNow(jetzt);
  const liste = L.matches.filter(m => new Date(m.created_at).getTime() <= bis).concat(dazu || [])
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  K(`players=${JSON.stringify(L.players)};seasons=${JSON.stringify(L.seasons)};matches=${JSON.stringify(liste)};
    invalidateCache();_cache._stories=[];window.__roh=_buildStories();0`);
};

// ── Die Tafel steht nach der letzten Partie fest ─────────────────────
// Um 23:59 schrieb der Generator Tafel und Zeichen-Karte des Tages in einer
// neuen Fassung („z") neu, und die gelesene Karte stand am Morgen wieder als
// ungelesen da.
const D1 = '2026-07-24', D1E = ms(D1, 23, 59, 59) + 999;
const tafel = tag => J(`__roh.filter(x => STORY_TAFEL_UPDATE.has((x.dataRef||{}).type) && tagKey(x.when) === '${tag}' || /^instag_${tag}/.test(x.id))
  .map(x => x.id + '|' + x.title + '|' + JSON.stringify((x.dataRef||{}).laufbahn||{}) + '|' + JSON.stringify((x.dataRef||{}).zuege||[])).sort()`);
stand(D1E, ms(D1, 21, 0));
const tVor = tafel(D1);
stand(D1E, ms('2026-07-25', 0, 5));
const tNach = tafel(D1);
ok(Array.isArray(tVor) && tVor.length > 0 && JSON.stringify(tVor) === JSON.stringify(tNach)
   && !tNach.some(x => /z$/.test(x.split('|')[0])),
  `Die Tafel des ${D1} ist nach dem Schluss um 23:59 dieselbe wie nach der letzten Partie (${(tVor || []).length} / ${(tNach || []).length} Zeilen, keine Fassung „z")`);

// ── Was der Schluss ändert, steht in der Ehrung des Tages ───────────
const SOLL = ['David holt „Der Tagesregent“', 'David holt „Der Endspurt“'];
const e1 = J(`(()=>{const p=__roh.find(x=>x.id==='potd_${D1}'), e=__roh.find(x=>x.id==='tagesehrung_${D1}');
  const ts=(e&&(e.dataRef||{}).tagesschluss||[]).map(z=>z.text);
  const inTafel=__roh.filter(x=>STORY_TAFEL_UPDATE.has((x.dataRef||{}).type)).map(x=>x.title).join(' | ');
  return {p:!!p, e:!!e, ts, inTafel, potdEhrung:!!(p&&(Array.isArray(p.dataRef.ehrung)||Array.isArray(p.dataRef.tagesschluss))),
    gleich:!!(p&&e)&&new Date(p.when).getTime()===new Date(e.when).getTime(), prio:!!(p&&e)&&e.prio<p.prio,
    folge:(()=>{const l=__roh.slice().sort(_storyFolge).map(x=>x.id);return l.indexOf('tagesehrung_${D1}')-l.indexOf('potd_${D1}');})()};})()`);
ok(e1.p && e1.e && SOLL.every(t => (e1.ts || []).indexOf(t) >= 0) && !SOLL.some(t => String(e1.inTafel).indexOf(t) >= 0),
  `Was der Schluss des ${D1} an der Tafel ändert, trägt die Ehrung des Tages und nicht die Tafel (${(e1.ts || []).join(' · ') || e1.fehler || 'keine Zeilen'})`);
ok(e1.e && !e1.potdEhrung && e1.gleich && e1.prio && e1.folge === 1,
  'Die Ehrung des Tages ist eine eigene Karte zur Zeit des Spielers des Tages, direkt unter ihm; er selbst trägt keine Auszeichnungen');
const k1 = J(`(()=>{const p=__roh.find(x=>x.id==='potd_${D1}'), e=__roh.find(x=>x.id==='tagesehrung_${D1}');
  return {e:e?_newsCardHtmlM2(e,false,false,''):'', p:p?_newsCardHtmlM2(p,false,false,''):'', b:e?String((_ndEhrungBlatt(e)||{}).mitte||''):''};})()`);
ok(/Am Ende des Tages/.test(k1.e || '') && /Der letzte Ball/.test(k1.e || '') && /Am Ende des Tages/.test(k1.b || '')
   && /Ehrung des Tages/.test(k1.e || '') && !/Ehrung des Tages|nf-eht/.test(k1.p || ''),
  'Karte und Blatt der Ehrung des Tages zeigen, was das Ende des Tages ändert, die Karte des Spielers des Tages keine Ehrung');

// ── Ein Sonntag: die größere Ehrung trägt den Tag ───────────────────
// Am 02.08. endet die Woche mit dem Spieltag. Es gibt nur die Ehrung der
// Woche; was der Schluss an der Tafel ändert, steht unter dem Spieler des
// Tages. Reihenfolge: Woche und Ehrung der Woche 23:59:05, darunter der
// Spieler des Tages 23:59.
// In der Testliga ist der Sonntag der einzige Spieltag seiner Woche, und
// eine solche Woche hat weder Karte noch Ehrung [§C31]: der Sonntag behält
// dann seine. Für die Woche, die ihn trägt, bekommt sie einen zweiten
// Spieltag, einen Satz am Donnerstag.
const D2 = '2026-08-02';
const sonntag = L.matches.filter(m => m.created_at.slice(0, 10) === D2);
stand(ms(D2, 23, 59, 59) + 999, ms('2026-08-03', 0, 5));
const s2allein = J(`({tag:__roh.some(x=>x.id==='tagesehrung_${D2}'), woche:__roh.some(x=>/^woche_/.test(x.id)&&tagKey(x.when)==='${D2}'),
  ew:__roh.some(x=>/^ehrung_der_woche_2026-07-27/.test(x.id))})`);
ok(s2allein.tag && !s2allein.woche && !s2allein.ew,
  'Ist der Sonntag der einzige Spieltag seiner Woche, behält er seine Ehrung, und die Woche hat weder Karte noch Ehrung');
stand(ms(D2, 23, 59, 59) + 999, ms('2026-08-03', 0, 5),
  [Object.assign({}, sonntag[0], {id:sonntag[0].id + '-do', created_at:'2026-07-30T18:00:00'})]);
const s2 = J(`(()=>{const l=__roh.slice().sort(_storyFolge), i=id=>l.findIndex(x=>x.id===id);
  const p=l.find(x=>x.id==='potd_${D2}'), w=l.find(x=>/^woche_/.test(x.id)&&tagKey(x.when)==='${D2}'), ew=l.find(x=>/^ehrung_der_woche_/.test(x.id));
  return {tagesehrung:i('tagesehrung_${D2}')>=0, ein:p&&p.dataRef.ehrungIn, ts:((p&&p.dataRef.tagesschluss)||[]).map(z=>z.text),
    karte:p?_newsCardHtmlM2(p,false,false,''):'',
    woche:w?new Date(w.when).toTimeString().slice(0,8):null, ew:ew?new Date(ew.when).toTimeString().slice(0,8):null,
    potd:p?new Date(p.when).toTimeString().slice(0,8):null,
    folge:w&&ew&&p?[i(w.id),i(ew.id),i(p.id)]:null};})()`);
ok(!s2.tagesehrung && s2.ein === 'woche' && (s2.ts || []).indexOf('Ben übernimmt „Der letzte Ball“') >= 0
   && /Am Ende des Tages/.test(s2.karte || ''),
  `Endet mit dem Spieltag die Woche, gibt es keine Ehrung des Tages; der Spieler des Tages trägt, was das Ende des Tages ändert (${(s2.ts || []).length} Zeilen)`);
ok(s2.woche === '23:59:05' && s2.ew === '23:59:05' && s2.potd === '23:59:00' && !!s2.folge
   && s2.folge[1] === s2.folge[0] + 1 && s2.folge[2] > s2.folge[1],
  `Am Sonntag: Wochenkarte und Ehrung der Woche um 23:59:05, die wichtigere oben, darunter der Spieler des Tages um 23:59 (${s2.woche}/${s2.ew}/${s2.potd})`);

// ── Gespeicherte Karten werden beim Anzeigen überführt ──────────────
// Ältere Fassungen speicherten die Ehrung des Tages im Spieler des Tages
// und die Wochenkarte um 23:00. Eine gespeicherte Zeile ändert sich nicht
// [§C33]; beim Anzeigen entsteht aus ihr die neue Form.
stand(D1E, ms('2026-07-25', 0, 5));
const alt = J(`(()=>{const p=__roh.find(x=>x.id==='potd_${D1}'), e=__roh.find(x=>x.id==='tagesehrung_${D1}');
  if(!p||!e) return {fehlt:true};
  const potd=Object.assign({}, p, {dataRef:Object.assign({}, p.dataRef, {ehrung:e.dataRef.spieler, ehrungVoll:true, ehrungBrk:false,
    tagesschluss:e.dataRef.tagesschluss})});
  const woche={id:'woche_2026-W31', cat:'season', ic:'weekKing', when:new Date(2026,7,2,23,0,0), prio:84, title:'Die Woche der Liga', desc:'.', dataRef:{type:'woche'}};
  _cache._stories=[potd, woche];
  const l=getStoriesCache(), k=l.find(x=>x.id==='tagesehrung_${D1}'), q=l.find(x=>x.id==='potd_${D1}'), w=l.find(x=>x.id==='woche_2026-W31');
  _cache._stories=[];
  return {k:!!k, ts:k?((k.dataRef||{}).tagesschluss||[]).length:0, brk:k?(k.dataRef||{}).breaking:null,
    q:!!q&&!(q.dataRef||{}).ehrung&&!(q.dataRef||{}).tagesschluss, w:w?new Date(w.when).toTimeString().slice(0,8):null};})()`);
ok(!alt.fehlt && alt.k && alt.ts > 0 && alt.brk === false && alt.q,
  'Ein gespeicherter Spieler des Tages mit Ehrung zeigt sie als eigene Karte, mit ihren Zeilen des Schlusses und ihrer Antwort auf Breaking');
ok(alt.w === '23:59:05', `Eine gespeicherte Wochenkarte von 23:00 steht am Sonntag um 23:59:05 (${alt.w})`);

// ── Der Lesestand zählt nur, was davor liegt ────────────────────────
// Die Ehrung der Woche steht zur Zeit der Wochenkarte und entsteht erst am
// Montag um 00:00; wer dazwischen las, bekam sie nie als neu zu sehen.
const T0 = ms('2026-08-02', 23, 59, 5);
const lese = J(`[_newsGelesen({id:'ehrung_der_woche_x', when:new Date(${T0}), dataRef:{type:'ehrung'}}, new Set(), ${T0}),
  _newsGelesen({id:'ehrung_der_woche_x', when:new Date(${T0}), dataRef:{type:'ehrung'}}, new Set(), ${T0 + 1})]`);
ok(Array.isArray(lese) && lese[0] === false && lese[1] === true,
  'Eine Karte zur selben Zeit wie der Lesestand ist ungelesen, eine davor gelesen');

// ── Das Fenster des Generators beginnt um Mitternacht ───────────────
// Auf die Millisekunde geschnitten sah es vom ältesten Tag nur die Partien
// nach der Uhrzeit des Öffnens und fand keinen oder einen anderen Spieler
// des Tages. Der 24.07. hat Sätze von 17:18 bis 19:06; vierzehn Tage später
// um 18:00 liegt die Grenze mitten darin.
const voll = J(`(()=>{const p=__roh.find(x=>x.id==='potd_${D1}');return p?p.dataRef.games:null;})()`);
stand(ms('2026-08-07', 18, 0), ms('2026-08-07', 18, 0));
const rand = J(`(()=>{const p=__roh.find(x=>x.id==='potd_${D1}');return p?p.dataRef.games:null;})()`);
ok(voll != null && rand === voll,
  `Der älteste Tag des Fensters zählt ganz: der Spieler des Tages vom ${D1} mit ${voll} Sätzen auch vierzehn Tage später (${rand})`);

// ── Fun Facts in ganzen Sätzen, ein Platz nur auf dem Podest ────────
// Gemessen standen in der Kicker-Liga „Duell der Liga: Leon vs Maxi",
// „Rekord im Fokus: …", „vor Maxi mit 218 Siege" und „Nummer 9 bei der
// Siegquote" im Feed. Geprüft wird jede Vorlage an vielen Tagen.
// Ein Fun Fact erzählt eine Entwicklung, keinen Einzeleintrag [§C33]: der
// Pool trägt die acht Fragen, und jede muss an der Testliga ziehen. Dafür
// trägt jeder Satz Elo und Erwartung, wie in der App (`exp_a`, `deltas`);
// die Testliga lädt beides nicht mit.
stand(Infinity, ms('2026-08-26', 21, 0));
K(`(()=>{const h=new Map(simulateEloWithSliders(matches).history.map(x=>[x.matchId,x]));
  matches.forEach(m=>{const x=h.get(m.id);m.deltas=x?x.deltas:{};m.exp_a=x?x.expA:.5;});invalidateCache();})();0`);
const FF_FRAGEN = ['form_aufwind','form_erwartung','form_laufbahn','chronik_reihe','duo_chemie','rolle_seite','liga_marke',
  'form_serie','form_wende','spieler_knapp','seite_spitze','duo_spitze','duo_neu','duell_gleichauf','duell_wende','gesamt_tafel',
  'gesamt_wettlauf','gesamt_prestige','saison_stand','saison_vormonat','liga_ergebnisse','liga_tempo','auszeichnung_monat',
  'titel_meister','form_gipfel','partner_netz','duo_lauf','duo_saison','prestige_quellen','laufbahn_tempo','laufbahn_weg','knapp_monat',
  'tag_stelle','wochentag','reaktion','partner_skala','elo_schwankung','liga_abstand',
  'liga_ergebnis','liga_kalender','liga_duos','spieler_dabei','duell_oft'];
const ffs = J(`(()=>{const pm=pmap(), nameOf=pid=>(pm[pid]||{}).name||'?';
  const falsch=[], countdown=[], absolut=[], gesehen=new Set(), pool=new Set(), karte_satz=[], doppelt=[], blatt=[], ohneWeg=[], ecken=[], formen={}; let karten=0;
  // Eine Linie durch drei und mehr Punkte aus lauter Strecken ist eckig.
  // Gezählt werden Pfade mit Klasse: die Wappen der Leiter sind gezeichnete
  // Gegenstände mit Kanten [§C30], keine Linien durch Werte. Ebenso ein Symbol des
  // Katalogs (24er-Feld): der Pfeil einer Chronik zählte als Ecke.
  const eckig=g=>{ const h=g.replace(/<svg viewBox="0 0 24 24"[^>]*>.*?<[/]svg>/g,''); return /<polyline[^>]*points="[^"]*\\d[ ,]\\S+ \\S+ \\S/.test(h)
    || [...h.matchAll(/<path\\b([^>]*)>/g)].some(m=>/ class="/.test(m[1]) && /^M[\\d. -]+(L[\\d. -]+){2,}Z?$/.test(((m[1].match(/ d="([^"]*)"/)||[])[1]||'').trim())); };
  // Über die ganze Testliga, März bis August: „Über der Erwartung“ zieht
  // nur an gut jedem sechsten Tag, die letzten zwei Monate allein trafen keinen.
  // Der Tag nach dem letzten Satz dazu: die Prestige-Spitze steht nur,
  // wenn nach dem Slot noch kein Satz gespielt ist.
  for(let t=0;t<=90;t++){
    const now=new Date(t ? ${ms('2026-08-15', 15, 30)} - t*1.7*86400000 : ${ms('2026-08-26', 15, 30)}); now.setHours(15,30,0,0);
    _ambientTemplatePool(now, pm, nameOf).forEach(x=>{ pool.add(x.key); let c=null; try{ c=x.make(_ambientRng(t)); }catch(e){ c=null; }
      if(!c) return; gesehen.add(x.key);
      const ti=String(c.title||''), de=String(c.desc||'');
      if(/^[^„"]*: /.test(ti)) falsch.push(x.key+' Titel mit Etikett: '+ti);
      if(/^[^„".]*: [+\\-−]?\\d/.test(de)) falsch.push(x.key+' Text mit Etikett: '+de);
      // Kein Countdown auf einen Anlass, den die Karte eines Satzes selbst
      // feiert: „steht vor dem 200. Sieg" stand zwei Sätze vor der Karte,
      // die den 200. Sieg feierte; „braucht noch zwei Siege zur eigenen
      // Bestmarke" zwei Sätze vor der Karte der Serie.
      if(/\\b(fehl(t|en)|steht (kurz )?vor (dem|der|einem)|braucht noch)\\b/.test(ti)) countdown.push(x.key+': '+ti);
      // Eine Form vergleicht, statt zu zählen: „holt in 14 Tagen 287 Elo",
      // „dreht 2 Matches" und „gewinnen zusammen 6 Sätze in Folge" sagten
      // nicht, ob das viel ist; die Zahl steht im Bild.
      if(/\\b(holt in 14 Tagen \\d+ Elo|dreht \\d+ Matches|gewinnen zusammen \\d+ Sätze in Folge)\\b/.test(ti)) absolut.push(x.key+': '+ti);
      if(/ vs\\.? /i.test(ti+' '+de)) falsch.push(x.key+' mit vs: '+ti);
      if(/\\bmit \\d+ (Siege|Niederlagen)\\b/.test(de)) falsch.push(x.key+' Dativ: '+de);
      if(de && !/[.)“]$/.test(de.trim())) falsch.push(x.key+' ohne Punkt: '+de);
      // Ein Fun Fact liest sich beim ersten Mal: ein einfacher Hauptsatz als
      // Titel, höchstens zwei kurze Sätze darunter, Alltagswörter. „Kein Duo
      // spielt deutlicher über der Erwartung als …" und „die Elo der vier
      // ließ 43,7 erwarten" musste man zweimal lesen.
      if(/^(Kein|Keine|Niemand)\\b/.test(ti) || /\\b(Kein|Keine|Niemand)\\b[^.]*\\b(deutlicher|öfter|mehr|besser) als\\b/.test(ti)) falsch.push(x.key+' verneinte Steigerung: '+ti);
      if(/über der Erwartung|ließ[^.]*erwarten|Prozentpunkt|Überleistung/.test(ti+' '+de)) falsch.push(x.key+' Rechenwort: '+ti+' | '+de);
      if(/\\d,\\d+ (zu )?erwart/.test(de)) falsch.push(x.key+' erwartete Siege mit Komma: '+de);
      if(ti.split(/\\s+/).length > 12) falsch.push(x.key+' Titel zu lang: '+ti);
      if((de.replace(/\\d\\.\\d|\\d{2}\\.\\d{2}\\.(\\d{2,4}\\.?)?/g, '').match(/[.]( |$)/g) || []).length > 2) falsch.push(x.key+' mehr als zwei Sätze: '+de);
      // Die Karte zeigt, das Blatt erklärt: auf der Karte stehen Titel und
      // Grafik ohne Satz, und keine Zahl steht dort zweimal. „13 Siege aus
      // 19" stand unter „13 von 19 · erwartet 10" und über „+3".
      // Ein Stand („6:4") ist ein Name an der Achse, keine Zahl der Aussage.
      const s={id:'ambient_t', cat:c.cat, ic:c.ic, title:ti, desc:de, when:now, dataRef:Object.assign({type:'ambient', sub:x.key}, c.dataRef)};
      const karte=_newsCardHtmlM2(s,false,false,'')||'';
      if(/class="nf-d"/.test(karte)) karte_satz.push(x.key);
      const bildTxt=(_faktBild(s,false)||'').replace(/<svg[\\s\\S]*?<\\/svg>/g,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|\\u00a0/g,' ');
      const zahlen=t=>{ t=String(t).replace(/(\\d)\\.(\\d{3})/g,'$1$2').replace(/\\d+:\\d+|\\d{1,2}\\.\\d{1,2}\\.(\\d{2,4})?/g,' '); return t.match(/\\d+(,\\d+)?/g)||[]; };
      const zt=new Set(zahlen(ti)), dop=[...new Set(zahlen(bildTxt).filter(z=>zt.has(z)))];
      karten++; if(dop.length) doppelt.push(x.key+' '+dop.join(',')+': '+ti);
      const bf=(c.dataRef.bild||{}).f; if(bf){ (formen[bf]=formen[bf]||{})[x.key]=1; }
      const bl=_ndFaktBlatt(s)||{}, k=String(bl.kopf||'');
      if(de && !(k.indexOf('nd-buehne')>=0 && k.indexOf('nd-ff-erkl')>k.indexOf('nd-buehne'))) blatt.push(x.key);
      if(!(_newsWeiterKnoepfe(s)||[]).filter(Boolean).length) ohneWeg.push(x.key);
      if(eckig((_faktBild(s,false)||'')+(bl.mitte||''))) ecken.push(x.key);
    });
  }
  return {falsch:[...new Set(falsch)], countdown:[...new Set(countdown)], absolut:[...new Set(absolut)], n:gesehen.size, gesehen:[...gesehen], pool:[...pool],
    karten, karte_satz:[...new Set(karte_satz)], doppelt:[...new Set(doppelt)], blatt:[...new Set(blatt)], ohneWeg:[...new Set(ohneWeg)], ecken:[...new Set(ecken)],
    geteilt:Object.keys(formen).filter(f=>Object.keys(formen[f]).length>1).map(f=>f+': '+Object.keys(formen[f]).join(', ')),
    podest:[...new Set(Object.keys(formen).filter(f=>((typeof FF_FAMILIE==='object' && FF_FAMILIE[f]) || (/^(ewig|seite|duos|prestige)$/.test(f) ? 'podest' : f))==='podest').flatMap(f=>Object.keys(formen[f])))]};})()`);
ok(Array.isArray(ffs.pool) && ffs.pool.filter(k => !/^rueckblick_/.test(k)).sort().join() === FF_FRAGEN.slice().sort().join(),
  `Der Pool der Fun Facts trägt genau die ${FF_FRAGEN.length} Fragen, dazu Halbzeit und Jahresrückblick (${(ffs.pool || []).join(', ')})`);
ok(FF_FRAGEN.every(k => (ffs.gesehen || []).includes(k)),
  `Jede der ${FF_FRAGEN.length} Fragen zieht an der Testliga (${FF_FRAGEN.filter(k => !(ffs.gesehen || []).includes(k)).join(', ') || 'alle'})`);
ok(ffs.n >= FF_FRAGEN.length && Array.isArray(ffs.falsch) && !ffs.falsch.length,
  `Jeder Fun Fact spricht in ganzen, einfachen Sätzen (Hauptsatz als Titel, höchstens zwei Sätze, keine Rechenwörter) und nennt einen Platz nur auf dem Podest: ${(ffs.falsch || []).slice(0, 3).join(' · ') || ffs.fehler || ffs.n + ' Vorlagen'}`);
ok(Array.isArray(ffs.absolut) && !ffs.absolut.length,
  `Eine Form vergleicht, statt eine bloße Zahl zu nennen (${(ffs.absolut || []).slice(0, 3).join(' · ') || 'keine'})`);
ok(Array.isArray(ffs.countdown) && !ffs.countdown.length,
  `Kein Fun Fact zählt auf eine Marke oder einen Rekord hin, die ein Satz selbst feiert (${(ffs.countdown || []).slice(0, 3).join(' · ') || 'keiner'})`);

ok(ffs.karten > 100 && !ffs.karte_satz.length,
  `Die Karte eines Fun Facts trägt Titel und Grafik ohne Satz darunter (${ffs.karte_satz.join(', ') || ffs.karten + ' Karten'})`);
ok(!ffs.doppelt.length, `Keine Zahl steht auf der Karte zweimal, in Titel und Grafik (${ffs.doppelt.slice(0, 3).join(' · ') || 'keine'})`);
// Jede Frage hat ihr eigenes Bild: vier Vorlagen trugen ein Podest.
ok(!ffs.geteilt.length && ffs.podest.length <= 1,
  `Keine Bildform gehört zwei Vorlagen, das Podest höchstens einer (${ffs.geteilt.concat(ffs.podest.length > 1 ? ['Podest: ' + ffs.podest.join(', ')] : []).join(' · ') || 'keine'})`);
ok(!ffs.blatt.length, `Das Blatt trägt den erklärenden Satz unter der Grafik (${ffs.blatt.join(', ') || 'alle'})`);
// Neben „Schließen“ steht in jedem Blatt ein Weg zu dem, wovon der Fun Fact
// erzählt: Profil, Laufbahn, Tafel, Duo, Rückblick oder Rangliste. Zehn
// Bildformen hatten keinen Eintrag in `_ND_FF_WEGE` und endeten vorher in
// einer Sackgasse.
ok(!ffs.ohneWeg.length, `Jedes Blatt eines Fun Facts führt neben „Schließen“ weiter (${ffs.ohneWeg.join(', ') || 'alle'})`);
// Jede Linie ist eine glatte Kurve [`glattPfad`], keine Folge von Ecken
// und keine Treppe: das Rennen um das Team der Saison stieg in Stufen, jede
// Elo-Kurve knickte an jedem Satz. Die Kurve bleibt monoton zwischen zwei
// Punkten — sie erfindet keinen Gipfel über dem Höchststand und kein Tal
// unter dem Tiefstand. Geprüft an jedem Fun Fact des Pools und an den
// Linien von Profil, Duo, Rückblick, Spieltag-Karten und Positionsverlauf.
const glatt = J(`(()=>{
  const eckig=h=>/<polyline[^>]*points="[^"]*\\d[ ,]\\S+ \\S+ \\S/.test(h)
    || [...h.matchAll(/<path\\b([^>]*)>/g)].some(m=>/ class="/.test(m[1]) && /^M[\\d. -]+(L[\\d. -]+){2,}Z?$/.test(((m[1].match(/ d="([^"]*)"/)||[])[1]||'').trim()));
  const pid=Object.keys(pmap())[0], ms=(matches||[]).filter(m=>[m.a1,m.a2,m.b1,m.b2].includes(pid)).slice(-30), aus=[];
  const proben={
    bahn:()=>rcpEloBahnHtml(ms,pid),
    posv:()=>'<path class="posv" d="'+_posvPfad([{x:0,y:5},{x:10,y:2},{x:20,y:8},{x:30,y:3}])+'"/>',
    beleg:()=>belegVerlaufHtml({labels:['Mai','Jun','Jul','Aug'],reihen:[{name:'a',werte:[3,5,5,9]},{name:'b',werte:[1,4,6,7]}]}),
    tag:()=>_spTagBild({pid,art:'tagweg',elo:34,partien:[{w:1,e:8},{w:0,e:-3},{w:1,e:9},{w:1,e:20}]}),
    hang:()=>_spOccasionBild({key:'hoehe',data:{pid,ref:0,verlauf:[0,22,45,38,61,88]}}),
    wasser:()=>_spOccasionBild({key:'plus',data:{pid,ref:0,verlauf:[0,-12,-28,-9,-22,-3,18]}}),
    fluss:()=>_spOccasionBild({key:'kippt',data:{w:pid,l:Object.keys(pmap())[1],s:3,n:5,ab:0,verlauf:[0,-1,-2,-1,0,1]}}),
    hoch:()=>_spOccasionBild({key:'hoch',data:{pid,kurve:[100,120,115,140,150],elo:150,alt:130,seit:2,monat:''}})
  };
  Object.keys(proben).forEach(k=>{ let h=''; try{ h=proben[k]()||''; }catch(e){ aus.push(k+' Fehler '+e.message); return; }
    if(!h) aus.push(k+' leer'); else if(eckig(h)) aus.push(k+' eckig'); });
  // Kein Überschwingen: jeder Stützpunkt einer Kurve liegt zwischen den
  // Werten ihrer beiden Enden.
  const ueber=[];
  [[0,10,10,10,50,51,51,20],[5,4,30,2,2,60,0],[1,1,1,9]].forEach((v,j)=>{
    const d=glattPfad(v.map((y,i)=>[i*10,y]));
    let y0=v[0]; d.split('C').slice(1).forEach((c,i)=>{ const z=c.trim().split(/[ ,]+/).map(Number), y1=v[i+1];
      const lo=Math.min(y0,y1)-1e-6, hi=Math.max(y0,y1)+1e-6;
      if(z[1]<lo||z[1]>hi||z[3]<lo||z[3]>hi) ueber.push(j+':'+i); y0=y1; });
  });
  return {aus,ueber};})()`);
ok(Array.isArray(ffs.ecken) && !ffs.ecken.length && Array.isArray(glatt.aus) && !glatt.aus.length,
  `Jede Linie ist eine glatte Kurve, keine Ecken und keine Treppe (${(ffs.ecken || []).concat(glatt.aus || [glatt.fehler]).join(' ') || 'alle'})`);
ok(Array.isArray(glatt.ueber) && !glatt.ueber.length, `Die Kurve schwingt zwischen zwei Punkten nicht über sie hinaus (${(glatt.ueber || [glatt.fehler]).join(' ') || 'keine'})`);

// ── Der Stand des Monats als Verlauf der Plätze ─────────────────────
// Die Karte zeigt die Vorschau des Positionsverlaufs, nicht die Tabelle,
// die man beim Öffnen der App ohnehin sieht. Jede Linie reicht über die
// Tage des Monats bis zur Karte, die erste endet bei dem, den der Titel
// nennt, auf Platz 1, und wer genannt ist, hat eine Linie und einen Namen.
const stv = J(`(()=>{const pm=pmap(), nameOf=pid=>(pm[pid]||{}).name||'?', f=[]; let n=0;
  for(let t=new Date(2026,2,8,15,30).getTime(); t<=new Date(2026,7,26,15,30).getTime(); t+=86400000){
    const now=new Date(t);
    _ambientTemplatePool(now, pm, nameOf).filter(x=>x.key==='saison_stand').forEach(x=>{
      const r=x.make(_ambientRng(1)); if(!r) return; n++;
      const b=r.dataRef.bild, tag=now.toISOString().slice(0,10);
      const s={id:'ambient_t', cat:r.cat, ic:r.ic, title:r.title, desc:r.desc, when:now, dataRef:Object.assign({type:'ambient', sub:x.key}, r.dataRef)};
      const html=_faktBild(s,false)||'';
      if(b.f!=='posv' || !/posv-mini/.test(html)) { f.push(tag+': kein Verlauf'); return; }
      if(b.D!==now.getDate() || b.r.some(z=>z[1].length!==b.D)) f.push(tag+': Linie nicht über den Monat');
      const ende=b.r.map(z=>z[1][b.D-1]);
      if(ende[0]!==1 || ende.some((p,i)=>i && p<=ende[i-1])) f.push(tag+': Plätze am Ende nicht 1, 2, 3');
      if(b.r[0][0]!==r.dataRef.ambientPid) f.push(tag+': vorn steht nicht '+nameOf(r.dataRef.ambientPid));
      (b.hl||[]).forEach(id=>{ if(!b.r.some(z=>z[0]===id) || html.indexOf('>'+nameOf(id)+'<')<0) f.push(tag+': '+nameOf(id)+' ohne Linie oder Namen'); });
    });
  }
  return {f, n};})()`);
ok(Array.isArray(stv.f) && !stv.f.length && stv.n > 0,
  `Der Stand des Monats zeigt den Verlauf der Plätze bis zum Tag der Karte, vorn den Genannten (${stv.n} Karten${(stv.f || []).length ? ' — ' + stv.f.slice(0, 3).join(' · ') : ''})`);

// ── Die Gewohnheiten, nachgezählt ────────────────────────────────────
// Sechs Fragen: die Stelle im Spieltag, der Wochentag, nach Siegen und
// nach Niederlagen, zwei Partner im Vergleich, das Auf und Ab der Elo und
// der Abstand vorn. Jede Zahl der Bilder wird aus den Sätzen selbst neu
// gezählt, an jedem zweiten Tag, in beiden Richtungen.
const gewohnt = J(`(function(){
  // Unabhängig von der Rechnung im Generator: jede Zahl der sechs Bilder
  // noch einmal aus den Sätzen selbst.
  const pm = pmap(), nameOf = id => (pm[id] || {}).name || '?', TAG = 864e5, f = [], n = {};
  const KEYS = ['tag_stelle', 'wochentag', 'reaktion', 'partner_skala', 'elo_schwankung', 'liga_abstand'];
  const sieger = m => partie(m).winner;
  const vier = m => [m.a1, m.a2, m.b1, m.b2];
  const gew = (m, id) => (sieger(m) === 'A') === (m.a1 === id || m.a2 === id);
  const mit = (m, id) => m.a1 === id ? m.a2 : m.a2 === id ? m.a1 : m.b1 === id ? m.b2 : m.b1;
  const q = z => z[0] ? z[1] / z[0] : 0, gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for(let t = new Date(2026, 3, 10, 15, 30).getTime(); t <= new Date(2026, 7, 26, 15, 30).getTime(); t += 2 * TAG){
    const alle = matches.filter(m => mts(m) <= t && (sieger(m) === 'A' || sieger(m) === 'B')).sort((a, b) => mts(a) - mts(b));
    _ambientTemplatePool(new Date(t), pm, nameOf).filter(x => KEYS.includes(x.key)).forEach(x => [false, true].forEach(neg => {
      let r = null; try { r = x.make(() => neg ? 0 : .99, () => false, !neg); } catch(e){ f.push(x.key + ': ' + e.message); return; }
      if(!r) return;
      const b = r.dataRef.bild, tag = x.key + ' ' + new Date(t).toISOString().slice(0, 10) + ' ' + nameOf(b.p), rot = !!b.neg;
      n[x.key + (rot ? ' tief' : '')] = (n[x.key + (rot ? ' tief' : '')] || 0) + 1;
      const mein = b.p ? alle.filter(m => vier(m).includes(b.p)) : [], halb = mein.filter(m => mts(m) >= t - 182 * TAG);
      const tage = [...new Set(halb.map(m => tagKey(m.created_at)))].map(k => halb.filter(m => tagKey(m.created_at) === k));
      const zaehl = l => [l.length, l.filter(m => gew(m, b.p)).length];
      if(x.key === 'tag_stelle'){
        const z = [0, 1, 2, 3].map(i => zaehl(tage.flatMap(d => i < 3 ? d.slice(i, i + 1) : d.slice(3))));
        const vz = rot ? -1 : 1, rest = z.filter((_, i) => i !== b.hl).map(y => vz * (q(z[b.hl]) - q(y)));
        if(!gleich(z, b.z) || b.q !== Math.round(q(zaehl(halb)) * 100)) f.push(tag + ': ' + JSON.stringify(b.z) + ' statt ' + JSON.stringify(z));
        if(Math.min(...rest) < .08 - 1e-9 || z.some(y => y[0] < 8)) f.push(tag + ' hebt sich nicht ab');
      }
      if(x.key === 'wochentag'){
        const wd = m => (new Date(mts(m)).getDay() + 6) % 7, zeile = i => { const l = halb.filter(m => wd(m) === i); return [i].concat(zaehl(l), new Set(l.map(m => tagKey(m.created_at))).size); };
        if(!b.z.every(y => gleich(y, zeile(y[0])))) f.push(tag + ': ' + JSON.stringify(b.z));
        const d = q(zaehl(halb.filter(m => wd(m) === b.hl))) - q(zaehl(halb.filter(m => wd(m) !== b.hl)));
        if((rot ? -d : d) < .1) f.push(tag + ' ohne Abstand ' + d.toFixed(2));
      }
      if(x.key === 'reaktion'){
        const nach = w => { const l = tage.flatMap(d => d.filter((m, i) => i && gew(d[i - 1], b.p) === w)); return zaehl(l); };
        if(!gleich(b.n, nach(false)) || !gleich(b.s, nach(true))) f.push(tag + ': ' + JSON.stringify([b.n, b.s]) + ' statt ' + JSON.stringify([nach(false), nach(true)]));
        if((q(b.n) > q(b.s)) !== (b.hl === 0) || /^Nach einer Niederlage/.test(r.title) !== (b.hl === 0)) f.push(tag + ' Titel passt nicht zum Bild');
      }
      if(x.key === 'partner_skala'){
        if(!b.z.every(y => gleich(y.slice(1), zaehl(mein.filter(m => mit(m, b.p) === y[0]))))) f.push(tag + ': ' + JSON.stringify(b.z));
        const v = id => q(b.z.find(y => y[0] === id).slice(1));
        if(v(b.a) - v(b.b) < .25 || !r.title.startsWith('Mit ' + nameOf(b.a)) || !r.title.endsWith(nameOf(b.b))) f.push(tag + ': ' + r.title);
        if(/mehr als doppelt/.test(r.title) && v(b.a) < 2 * v(b.b)) f.push(tag + ' übertreibt: ' + r.title);
      }
      if(x.key === 'elo_schwankung'){
        const l = tage.filter(d => mts(d[d.length - 1]) >= t - 30 * TAG).slice(-12).map(d => Math.round(d.reduce((s, m) => s + (Number((m.deltas || {})[b.p]) || 0), 0)));
        if(!gleich(b.t.map(y => y[1]), l)) f.push(tag + ': ' + JSON.stringify(b.t) + ' statt ' + JSON.stringify(l));
        if(!l.some(v => v > 0) || !l.some(v => v < 0)) f.push(tag + ' geht nur in eine Richtung');
      }
      const s = {id:'ambient_t', cat:r.cat, ic:r.ic, title:r.title, desc:r.desc, when:new Date(t), dataRef:Object.assign({type:'ambient', sub:x.key}, r.dataRef)};
      if(!(_faktBild(s, false) || '').includes('ff-' + b.f)) f.push(tag + ' ohne Bild');
    }));
  }
  return {f:[...new Set(f)].slice(0, 6), n};
})()`);
ok(Array.isArray(gewohnt.f) && !gewohnt.f.length && ['tag_stelle', 'tag_stelle tief', 'wochentag', 'wochentag tief', 'reaktion', 'partner_skala', 'elo_schwankung', 'liga_abstand'].every(k => gewohnt.n[k] > 0),
  `Die Gewohnheiten zählen richtig: Stelle, Wochentag, Reaktion, Partner und Schwankung (${(gewohnt.f || [gewohnt.fehler]).join(' · ') || JSON.stringify(gewohnt.n)})`);
// Der Abstand vorn vergleicht mit demselben Tag der Monate davor, an
// einer gebauten Liga mit bekannten Abständen.
const abstand = J(`(function(){
  const alt = matches, f = [];
  try {
    const ids = players.filter(p => !p.hidden).slice(0, 4).map(p => p.id);
    // Vier Spieler, vier Monate, je fünf Sätze bis zum 10.: der Abstand am
    // selben Tag ist 40, 50, 40 zum Zweiten und 60, 80, 50 zum Dritten. Was im
    // März nach dem Tag der Karte kam, zählt nicht mit.
    const bau = april => { let i = 0; const ms = [];
      const monat = (mo, d, je) => { for(let j = 0; j < 5; j++) ms.push(Object.assign({}, alt[0], {id:'ab' + i++, a1:ids[0], a2:ids[1], b1:ids[2], b2:ids[3],
        created_at:new Date(2025, mo, d, 18, j * 10).toISOString(), deltas:Object.fromEntries(ids.map((id, k) => [id, je[k]]))})); };
      monat(0, 10, [12, 4, 0, -16]); monat(1, 10, [14, 4, -2, -16]); monat(2, 10, [10, 2, 0, -12]); monat(2, 25, [-9, -1, 0, 10]); monat(3, 10, april);
      matches = ms; invalidateCache();
      const pm = pmap(), nameOf = id => (pm[id] || {}).name || '?';
      return tag => { const x = _ambientTemplatePool(new Date(2025, 3, tag, 15, 5), pm, nameOf).find(y => y.key === 'liga_abstand'); return x ? x.make(() => 0) : 'fehlt'; }; };
    const eng = bau([5, 4, 3, -12])(12), b = eng && eng.dataRef && eng.dataRef.bild || {};
    if(b.f !== 'abstand' || b.art !== 'eng' || JSON.stringify(b.hl) !== JSON.stringify(ids.slice(0, 3))) f.push('eng: ' + JSON.stringify(eng));
    if(JSON.stringify((b.mon || []).map(x => x.slice(1))) !== '[[40,60],[50,80],[40,50],[5,10]]') f.push('Abstände ' + JSON.stringify(b.mon));
    if(b.f){ const h = _faktBild({id:'ab', title:eng.title, when:new Date(2025, 3, 12), dataRef:Object.assign({type:'ambient', sub:'liga_abstand'}, eng.dataRef)}, false) || '';
      if(ids.slice(0, 3).some(id => h.indexOf('data-pid="' + id + '"') < 0)) f.push('Gesichter fehlen'); }
    const weit = bau([30, 4, 0, -34]);
    if(!/^So klar wie .+ führte /.test((weit(12) || {}).title || '') || (weit(12).dataRef.bild || {}).art !== 'weit') f.push('weit: ' + JSON.stringify(weit(12)));
    if(weit(28) || weit(5)) f.push('Karte am Rand des Monats');
    if(bau([10, 2, 0, -12])(12)) f.push('zieht ohne Abweichung');
  } catch(e){ f.push(e.message); }
  finally { matches = alt; invalidateCache(); }
  return {f};
})()`);
ok(Array.isArray(abstand.f) && !abstand.f.length, `Der Abstand vorn vergleicht jeden Monat bis zum selben Tag und steht nur, wenn er auffällt (${(abstand.f || [abstand.fehler]).join(' · ') || 'stimmt'})`);

// ── Die Meister nach Jahren der Liga ────────────────────────────────
// Das Bild zeigt die letzten sechs Monate und fasst die davor in einem
// Satz zusammen. Nach vierzig Monaten stand „holte fünf der vierzig
// Meistertitel“ über sechs Monaten, von den übrigen war nichts zu sehen.
const msAlt = J(`(()=>{const ps=players.filter(p=>!p.hidden).slice(0,3), sids=['2026-03','2026-04','2026-05','2026-06','2026-07','2026-08'];
  const m=sids.map((sid,i)=>[sid, ps[i%3].id, 1100, ps[(i+1)%3].id, 1080]);
  const mit=_faktBild({id:'a', dataRef:{type:'ambient', sub:'titel_meister', bild:{f:'meister', hl:ps[0].id, m, alt:[34,3]}}},false)||'';
  const ohne=_faktBild({id:'b', dataRef:{type:'ambient', sub:'titel_meister', bild:{f:'meister', hl:null, m, alt:[1,0]}}},false)||'';
  const kurz=_faktBild({id:'c', dataRef:{type:'ambient', sub:'titel_meister', bild:{f:'meister', hl:ps[0].id, m, alt:null}}},false)||'';
  return {mit:mit.indexOf('Davor 34 Monate, 3 Titel für '+esc(ps[0].name))>=0, ohne:ohne.indexOf('Davor ein Monat<')>=0, kurz:kurz.indexOf('Davor')<0};})()`);
ok(msAlt.mit && msAlt.ohne && msAlt.kurz,
  `Die Meister zeigen sechs Monate und fassen die davor in einem Satz zusammen (${JSON.stringify(msAlt)})`);

// ── Laufbahn und Prestige als Fun Fact ──────────────────────────────
// Drei Fragen erzählen die Laufbahn selbst [§C33]: woher das Prestige der
// vierzehn Tage kam (`prestige_quellen`), wer in den ersten Sätzen am
// schnellsten Siege sammelte (`laufbahn_tempo`) und wie weit jemand in
// hundert Tagen, einem halben oder einem ganzen Jahr stieg (`laufbahn_weg`).
// Ihre Bilder werden gegen die Quelle nachgerechnet: die Teile gegen die
// Summe, die Siege nach N gegen die Sätze selbst, das Ende der Kurve gegen
// das Prestige von heute.
const lb = J(`(()=>{const pm=pmap(), nameOf=pid=>(pm[pid]||{}).name||'?', f=[], n={};
  const seq=id=>matches.filter(m=>{const p=partie(m); return (p.winner==='A'||p.winner==='B') && [m.a1,m.a2,m.b1,m.b2].includes(id);}).sort((a,b)=>mts(a)-mts(b));
  for(let t=new Date(2026,2,20,15,30).getTime(); t<=new Date(2026,7,20,15,30).getTime(); t+=86400000){
    const now=new Date(t);
    _ambientTemplatePool(now, pm, nameOf).filter(x=>/^(prestige_quellen|laufbahn_tempo|laufbahn_weg)$/.test(x.key)).forEach(x=>{
      let r=null; try{ r=x.make(_ambientRng(now.getDate()), ()=>false); }catch(e){ f.push(x.key+': '+e.message); return; }
      if(!r) return; n[x.key]=(n[x.key]||0)+1;
      const b=r.dataRef.bild, tag=x.key+' '+now.toISOString().slice(0,10);
      const s={id:'ambient_t', cat:r.cat, ic:r.ic, title:r.title, desc:r.desc, when:now, dataRef:Object.assign({type:'ambient', sub:x.key}, r.dataRef)};
      let html=''; try{ html=_faktBild(s,false)||''; }catch(e){ f.push(tag+' Bild: '+e.message); }
      if(x.key==='prestige_quellen'){
        const D={}; rcpLaufbahnDaten(t-FF_MIN.tage*864e5, t).forEach(d=>{ D[d.pid]=d; });
        if(b.f!=='quellen' || !b.z.some(z=>z[0]===b.hl)) f.push(tag+': der Genannte fehlt im Bild');
        b.z.forEach(z=>{ const d=D[z[0]];
          if(z[1]!==z[2]+z[3]+z[4]) f.push(tag+': Teile ergeben nicht die Summe');
          if(!d || Math.abs(Math.round(d.delta)-z[1])>2) f.push(tag+': '+nameOf(z[0])+' '+z[1]+' statt '+(d&&Math.round(d.delta))); });
        if(b.z.some(z=>z[1]>b.z.find(y=>y[0]===b.hl)[1])) f.push(tag+': der Genannte steht nicht vorn');
        if(b.z.find(z=>z[0]===b.hl)[1] < FF_MIN.quellen) f.push(tag+': unter der Schwelle');
        if(!/rcp-lb/.test(html)) f.push(tag+': keine Bahn');
      }
      if(x.key==='laufbahn_tempo'){
        if(b.f!=='tempolauf' || !/ff-tp/.test(html)) f.push(tag+': kein Tempo-Bild');
        b.z.forEach(z=>{ const k=z[2], w=seq(z[0]).slice(0,b.n).filter(m=>(partie(m).winner==='A')===[m.a1,m.a2].includes(z[0])).length;
          if(w!==z[1]) f.push(tag+': '+nameOf(z[0])+' '+z[1]+' Siege statt '+w);
          if(k[0]!==0 || k[k.length-1]!==z[1] || k.some((v,i)=>i && v<k[i-1])) f.push(tag+': Kurve passt nicht '+nameOf(z[0]));
          if(html.indexOf('data-pid="'+z[0]+'"')<0) f.push(tag+': '+nameOf(z[0])+' fehlt im Bild'); });
        const w0=b.z.find(z=>z[0]===b.hl)[1];
        if(b.z.some(z=>z[1]>w0)) f.push(tag+': der Genannte steht nicht vorn');
      }
      if(x.key==='laufbahn_weg'){
        const P=prestigeOf(b.p, t);
        if(b.v.length!==13 || b.v[0]!==0 || b.v[12]!==Math.round(P.punkte)) f.push(tag+': Kurve endet nicht beim Prestige von heute');
        if(r.title.indexOf(P.insignie.name)<0 || !b.st.some(z=>z[0]===P.insignie.key)) f.push(tag+': Stufe im Titel fehlt im Bild');
        if(!/ff-wg/.test(html) || html.indexOf('data-pid="'+b.p+'"')<0) f.push(tag+': kein Weg-Bild');
      }
    });
  }
  return {f, n};})()`);
ok(Array.isArray(lb.f) && !lb.f.length && lb.n.prestige_quellen > 0 && lb.n.laufbahn_tempo > 0 && lb.n.laufbahn_weg > 0,
  `Laufbahn und Prestige: Teile, Siege nach N und Weg durch die Leiter passen zu ihrer Quelle, und wer genannt ist, steht vorn (${(lb.f || []).slice(0, 3).join(' · ') || JSON.stringify(lb.n || lb)})`);
const zwei = J(`['Henry holt in vierzehn Tagen das zweitmeiste Prestige','Leon holte in den ersten 50 Sätzen die zweitmeisten Siege der Liga',
  'Henry holt in vierzehn Tagen das meiste Prestige'].map(title=>_storyAbgemeldet({id:'ambient_2026-08-10_15', title, when:new Date(2026,7,10,15), dataRef:{type:'ambient', sub:'prestige_quellen'}}))`);
ok(zwei.join() === 'true,true,false', 'Eine gespeicherte Karte über einen zweiten Platz tritt zurück, eine über die Spitze bleibt: ' + zwei.join());

// Die Liga in ihren ersten Tagen, nur mit vier Spielern und groß mit
// dreißig: jede Frage läuft ohne Fehler, und kein Satz nennt einen Tag vor
// dem ersten Satz der Liga. In der ersten Woche stand „Gezählt sind die
// Sätze seit dem 22.02." über einer Liga, die am 05.03. begann.
const ligen = J(`(()=>{const alt=matches, altP=players, f=[], n={}, TAG=864e5;
  const lauf=(art, ms, ps, tage)=>{
    players=ps; matches=ms.slice().sort((a,b)=>mts(a)-mts(b)); invalidateCache();
    const h=new Map(simulateEloWithSliders(matches).history.map(x=>[x.matchId,x]));
    matches.forEach(m=>{const x=h.get(m.id); m.deltas=x?x.deltas:{}; m.exp_a=x?x.expA:.5;}); invalidateCache();
    const pm=pmap(), nameOf=pid=>(pm[pid]||{}).name||'?', start=mts(matches[0]), z=n[art]={karten:0};
    const s0=new Date(start); const tag0=new Date(s0.getFullYear(), s0.getMonth(), s0.getDate()).getTime();
    tage.forEach(d=>{ const now=new Date(start+d*TAG); now.setHours(15,30,0,0);
      _ambientTemplatePool(now, pm, nameOf).forEach(x=>{
        let r=null; try{ r=x.make(_ambientRng(1), ()=>false); }catch(e){ f.push(art+' '+x.key+': '+e.message); return; }
        if(!r) return; z.karten++;
        const txt=r.title+' '+r.desc;
        if(/undefined|NaN|\\[object/.test(txt)) f.push(art+' '+x.key+': '+txt);
        (txt.match(/\\b\\d{2}\\.\\d{2}\\.(?!\\d)/g)||[]).forEach(dm=>{ const [tt,mm]=dm.split('.').map(Number);
          const ms0=new Date(now.getFullYear(), mm-1, tt).getTime();
          if(ms0<tag0 && ms0>now.getTime()-200*TAG) f.push(art+' '+x.key+' nennt '+dm+' vor dem ersten Satz'); });
      });
    });
  };
  try {
    const tage=[...new Set(alt.map(m=>tagKey(m.created_at)))];
    lauf('jung', alt.filter(m=>tage.slice(0,4).includes(tagKey(m.created_at))), altP, [1,3,6,9,12]);
    const vier=altP.slice(0,4).map(p=>p.id), AUF=[[0,1,2,3],[0,2,1,3],[0,3,1,2]];
    lauf('vier', alt.slice(0,120).map((m,i)=>{ const o=AUF[i%3];
      return Object.assign({}, m, {id:'v'+i, a1:vier[o[0]], a2:vier[o[1]], b1:vier[o[2]], b2:vier[o[3]]}); }), altP.slice(0,4), [2,10,20,35]);
    const gid=(id,k)=>k ? String(k)+id.slice(1) : id, gp=[], gm=[];
    [0,1,2].forEach(k=>altP.forEach(p=>gp.push(Object.assign({}, p, {id:gid(p.id,k), name:k ? p.name+' '+'ABC'[k] : p.name}))));
    alt.forEach((m,i)=>[0,1,2].forEach(k=>{ const mix=i%3 ? k : (k+1)%3;
      gm.push(Object.assign({}, m, {id:m.id+'g'+k, a1:gid(m.a1,k), a2:gid(m.a2,mix), b1:gid(m.b1,k), b2:gid(m.b2,mix),
        created_at:new Date(mts(m)+k*7*60000).toISOString()})); }));
    lauf('gross', gm, gp, [40,100]);
  } finally { matches=alt; players=altP; invalidateCache(); }
  return {f, n};})()`);
ok(Array.isArray(ligen.f) && !ligen.f.length && ligen.n.jung.karten > 0 && ligen.n.vier.karten > 0 && ligen.n.gross.karten > 0,
  `Junge Liga, vier Spieler, große Liga: jede Frage läuft, kein Tag vor dem ersten Satz (${(ligen.f || []).slice(0, 3).join(' · ') || JSON.stringify(ligen.n || ligen)})`);

// Ein Tag aus einem anderen Jahr trägt sein Jahr („22.03.26"), und mitten
// im Satz steht danach kein Punkt: „Zuletzt gewann Ella am 22.03.26. mit
// 10:6" stand da, sobald die Uhr im nächsten Jahr lief (`tagImSatz` gehört
// ans Ende eines Satzes, mitten hinein `datumFmt(…, 'tmx')`).
setNow(ms('2027-06-01', 12, 0));
const imJahr = J(`(()=>{const pm=pmap(), nameOf=pid=>(pm[pid]||{}).name||'?', falsch=[]; let mitJahr=0;
  for(let t=new Date(2026,2,20,15,30).getTime(); t<=new Date(2026,7,20,15,30).getTime(); t+=2*86400000)
    _ambientTemplatePool(new Date(t), pm, nameOf).forEach(x=>{ let r=null; try{ r=x.make(_ambientRng(1), ()=>false); }catch(e){ return; }
      if(!r) return; const txt=r.title+' | '+r.desc;
      if(/\\d{2}\\.\\d{2}\\.\\d{2}/.test(txt)) mitJahr++;
      if(/\\d{2}\\.\\d{2}\\.\\d{2}\\.\\s+[a-zäöü]/.test(txt)) falsch.push(x.key+': '+txt); });
  return {mitJahr, falsch:[...new Set(falsch)]};})()`);
setNow(ms('2026-08-26', 21, 0));
ok(imJahr.mitJahr > 0 && Array.isArray(imJahr.falsch) && !imJahr.falsch.length,
  `Ein Tag aus einem anderen Jahr steht mitten im Satz ohne Punkt dahinter (${(imJahr.falsch || []).slice(0, 2).join(' · ') || imJahr.mitJahr + ' Sätze mit Jahr'})`);

// ── Keine These über dieselbe Person zweimal in 30 Tagen ────────────
// Mit acht Fragen kommt dieselbe These eher wieder, und der letzte
// Durchgang der Ziehung liess die Paar-Sperre fallen: dieselbe These über
// dieselbe Person stand nach wenigen Tagen wieder da. Nachgespielt wird die
// ganze Testliga Tag für Tag, mit dem Bestand der Tage davor.
const thesen = J(`(()=>{const pm=pmap(), nameOf=id=>(pm[id]||{}).name||'?';
  const bestand=[], wann={}, falsch=[], frage={}, wieder=[], person=[]; let karten=0, folge=0, famVor=null, pidsVor=[];
  for(let t=new Date('2026-04-01T19:00:00').getTime(); t<=new Date('2026-08-15T19:00:00').getTime(); t+=86400000){
    _cache._stories=bestand.map(s=>Object.assign({}, s));
    let neu=[]; try{ neu=_buildAmbientStories(new Date(t), pm, nameOf) || []; }catch(e){ neu=[]; }
    neu.forEach(x=>{
      if(bestand.some(b=>b.id===x.id)) return;
      karten++;
      const d=x.dataRef||{}, pids=d.ambientPids||(d.ambientPid?[d.ambientPid]:['']), tag=Math.round(new Date(x.when).getTime()/864e5);
      // Halbzeit und Jahresblick haben ihren Tag (AMBIENT_TERMIN): sie lagen
      // auch im gewöhnlichen Losverfahren, und „Der November ist zur Hälfte
      // gespielt" stand am 26.11. im Feed.
      const tagKey=String(x.id).slice(8, 18);
      // Jede Frage höchstens einmal in 30 Tagen, über wen auch immer, und nie
      // zweimal dieselbe Bildfamilie hintereinander (FF_FAMILIE): am 27. und
      // 28.11. standen zwei Podeste hintereinander im Feed.
      if(!/^rueckblick_/.test(d.sub)){ if(frage[d.sub]!=null && tag-frage[d.sub]<30) wieder.push(d.sub+' nach '+(tag-frage[d.sub])+' Tagen'); frage[d.sub]=tag; }
      const bf=(d.bild||{}).f, fam=bf ? ((typeof FF_FAMILIE==='object' && FF_FAMILIE[bf]) || bf) : null;
      if(fam && fam===famVor) folge++; famVor=fam;
      // Nie zweimal hintereinander dieselbe Person, auch nicht im Duo. Halbzeit
      // und Jahresblick haben ihren Tag und nennen niemanden.
      if(!/^rueckblick_/.test(d.sub)) pids.filter(p=>p && pidsVor.includes(p)).forEach(p=>person.push(nameOf(p)+' am '+tagKey+' ('+d.sub+')'));
      pidsVor=pids;
      if((d.sub==='rueckblick_halbzeit' && tagKey.slice(8)!=='15') || (d.sub==='rueckblick_jahr' && tagKey.slice(5)!=='01-01')) falsch.push(d.sub+' am '+tagKey);
      if(!/^rueckblick_/.test(d.sub)) pids.forEach(pid=>{ const k=d.sub+'|'+pid;
        if(wann[k]!=null && tag-wann[k]<30) falsch.push(k.split('|')[0]+' '+((pm[pid]||{}).name||'')+' nach '+(tag-wann[k])+' Tagen'); wann[k]=tag; });
      bestand.push({id:x.id, when:x.when, title:x.title, desc:x.desc, prio:20, cat:x.cat, ic:x.ic, dataRef:d});
    });
  }
  _cache._stories=[];
  return {karten, falsch, wieder, folge, person};})()`);
ok(Array.isArray(thesen.person) && !thesen.person.length && thesen.karten >= 55,
  `Nie zweimal hintereinander dieselbe Person im Fun Fact (${(thesen.person || []).slice(0, 4).join(' · ') || thesen.karten + ' Karten'})`);
ok(thesen.karten >= 55 && Array.isArray(thesen.falsch) && !thesen.falsch.length,
  `Keine These über dieselbe Person zweimal in 30 Tagen, auch wenn ein Slot dafür leer bleibt (${thesen.karten} Karten${(thesen.falsch || []).length ? ' — ' + thesen.falsch.slice(0, 3).join(' · ') : ''})`);

ok(Array.isArray(thesen.wieder) && !thesen.wieder.length && thesen.folge === 0,
  `Jede Frage höchstens einmal in 30 Tagen, nie dieselbe Bildfamilie hintereinander (${(thesen.wieder || []).slice(0, 3).join(' · ') || 'keine Wiederholung'}, ${thesen.folge} Folgen)`);

// ── Kein fälliger Tag ohne Fun Fact [§C33] ────────────────────────────
// In den ersten Wochen einer Liga antworten nur wenige Fragen, oft alle mit
// demselben Namen: an den echten Sätzen blieben zwölf von achtzehn Tagen
// leer. Nachgespielt werden die ersten 60 Tage der Testliga und eine Liga
// aus vier Spielern mit kurzen Sätzen, Tag für Tag mit dem Bestand davor: an
// jedem der drei Tage nach einem Spieltag steht genau ein Fun Fact, nie
// zweimal dieselbe Frage oder Person in Folge.
const immer = J(`(()=>{const altM=matches, altP=players, aus={};
  const spiele=(alleM, tage)=>{ const best=[], leer=[], folge=[]; let vor=null, soll=0;
    const T=new Set(alleM.map(m=>tagKey(mts(m)))), t0=new Date(mts(alleM[0]));
    for(let i=1;i<=tage;i++){
      const tag=new Date(t0.getFullYear(), t0.getMonth(), t0.getDate()+i, 19);
      if(T.has(tagKey(tag)) || ![1,2,3].some(n=>T.has(tagKey(new Date(tag.getFullYear(), tag.getMonth(), tag.getDate()-n))))) continue;
      soll++; matches=alleM.filter(m=>mts(m)<=tag.getTime()); invalidateCache(); _cache._stories=best.map(s=>Object.assign({}, s));
      const pm=pmap(); (_buildAmbientStories(tag, pm, id=>(pm[id]||{}).name||'?')||[]).forEach(x=>{ if(!best.some(b=>b.id===x.id)) best.push(Object.assign({}, x, {prio:20})); });
      const x=best.find(b=>b.id==='ambient_'+tagKey(tag)+'_15');
      if(!x){ leer.push(tagKey(tag)); vor=null; continue; }
      const d=x.dataRef, pids=d.ambientPids||(d.ambientPid?[d.ambientPid]:[]);
      if(vor && !/^rueckblick_/.test(d.sub) && (vor.sub===d.sub || pids.some(p=>vor.pids.includes(p)))) folge.push(tagKey(tag)+' '+d.sub);
      vor={sub:d.sub, pids}; }
    return {soll, leer, folge}; };
  try{
    const erste=altM.slice().sort((a,b)=>mts(a)-mts(b)); aus.liga=spiele(erste, 60);
    const v=altP.slice(0,4).map(p=>p.id); players=altP.filter(p=>v.includes(p.id));
    const klein=[]; [0,3,6,10,13,17,20].forEach((tg,n)=>{ for(let k=0;k<3;k++) klein.push({id:'vier'+n+k, a1:v[0], a2:v[1+(n+k)%3], b1:v[1+(n+k+1)%3], b2:v[1+(n+k+2)%3],
      a1_side:'reves', a2_side:'drive', b1_side:'reves', b2_side:'drive', ...partieFelder([n<2 ? {a:2,b:k%2,art:'n'} : {a:6,b:(n+k)%5,art:'n'}]),
      deltas:{[v[0]]:5,[v[1]]:-5}, exp_a:.5, created_at:new Date(2026,3,1+tg,18,k*20).toISOString()}); });
    aus.vier=spiele(klein, 23);
  } finally { matches=altM; players=altP; invalidateCache(); _cache._stories=[]; }
  return aus;})()`);
ok(immer.liga && immer.liga.soll >= 15 && immer.vier.soll >= 12 && !immer.liga.leer.length && !immer.vier.leer.length && !immer.liga.folge.length && !immer.vier.folge.length,
  `An jedem der drei Tage nach einem Spieltag steht ein Fun Fact, auch in den ersten Wochen und zu viert (${JSON.stringify(immer)})`);

// ── Derselbe Stand kommt nicht wieder ─────────────────────────────────
// Eine Karte, die zeigt, wer vorn steht (`stand`), steht erst wieder, wenn
// die letzte Karte derselben Frage einen anderen vorn zeigte. Über neun
// Jahre stand „Clara holte 39 der 107, 108, 109, 110 Meistertitel" jeden
// Monat, nur mit einer Zahl mehr. Geprüft mit einem Topf aus einer Frage:
// dazu zwölf Grundfragen, die einspringen: bei demselben Stand wie zuletzt
// steht eine von ihnen, bei einem anderen die Frage selbst. Mit nur einer
// kam die Frage trotzdem: ein Tag fällt nie aus, und die letzte Runde fragt
// nur noch nach den Nachbarn. Davor steht eine dritte
// Karte, denn die Frage der Karte direkt davor ist ohnehin gesperrt.
const standSperre = J(`(()=>{const pm=pmap(), nameOf=id=>(pm[id]||{}).name||'?', pid=Object.keys(pm)[0], alt=_ambientTemplatePool;
  const letzt=new Date(Math.max(...matches.map(m=>new Date(m.created_at).getTime())));
  const tag=new Date(letzt.getFullYear(), letzt.getMonth(), letzt.getDate()+1, 15, 30), vor=new Date(tag.getTime()-60*86400000), davor=new Date(tag.getTime()-40*86400000);
  const ersatz=Array.from({length:12}, (_, i)=>({key:'probe_'+i, grund:true, make:()=>({cat:'history', ic:'trophy', prio:3, title:'Ersatz '+i, desc:'Probe.', dataRef:{ambientPids:[], bild:{f:'probe'+i}}})}));
  const vk='ambient_'+tagKey(vor)+'_15';
  const karte=()=>({cat:'history', ic:'trophy', prio:4, title:'Probe', desc:'Probe.',
    dataRef:{ambientPids:[pid], stand:'titel#'+pid, bild:{f:'meister', hl:pid, m:[]}}});
  const lauf=wer=>{ _cache._stories=[{id:vk, when:vor, title:'Probe', desc:'', prio:20, cat:'history', ic:'trophy',
      dataRef:{type:'ambient', sub:'titel_meister', ambientRubrik:'liga', ambientPids:[wer], stand:'titel#'+wer}},
      {id:'ambient_'+tagKey(davor)+'_15', when:davor, title:'Probe', desc:'', prio:20, cat:'history', ic:'trophy', dataRef:{type:'ambient', sub:'liga_marke', ambientRubrik:'liga', ambientPids:[]}}];
    let neu=[]; try{ neu=_buildAmbientStories(tag, pm, nameOf)||[]; }catch(e){ return String(e); }
    return neu.filter(x=>(x.dataRef||{}).sub==='titel_meister').length; };
  let gleich=null, anders=null;
  try{ _ambientTemplatePool=()=>[{key:'titel_meister', make:karte}, ...ersatz]; gleich=lauf(pid); anders=lauf('niemand'); }
  finally{ _ambientTemplatePool=alt; _cache._stories=[]; }
  return {gleich, anders};})()`);
ok(standSperre.gleich === 0 && standSperre.anders > 0,
  `Derselbe Stand wie auf der letzten Karte der Frage kommt nicht wieder, ein anderer schon (${JSON.stringify(standSperre)})`);
// Die Meistertitel und die Reihe der Chronik tragen ihren Stand: ohne ihn
// fand die Sperre darüber nichts, und beide standen jeden Monat wieder.
const standTraeger = J(`(()=>{const pm=pmap(), nameOf=id=>(pm[id]||{}).name||'?', l={titel_meister:[], chronik_reihe:[]};
  for(let t=new Date(2026,5,1,15,30).getTime(); t<=new Date(2026,7,14,15,30).getTime(); t+=86400000)
    _ambientTemplatePool(new Date(t), pm, nameOf).filter(x=>l[x.key]).forEach(x=>{ let r=null; try{ r=x.make(_ambientRng(t), ()=>false); }catch(e){ r={fehler:String(e)}; }
      if(r) l[x.key].push(r.fehler || (r.dataRef||{}).stand || 'ohne'); });
  return l;})()`);
ok(standTraeger.titel_meister && standTraeger.titel_meister.length && standTraeger.chronik_reihe.length
    && standTraeger.titel_meister.every(x => /^titel#/.test(x)) && standTraeger.chronik_reihe.every(x => /^(serie|neu|meiste)#/.test(x)),
  `Meistertitel und Reihe der Chronik tragen ihren Stand (${[...new Set([].concat(standTraeger.titel_meister || [], standTraeger.chronik_reihe || []))].slice(0, 4).join(' · ')})`);

// ── Fun Facts nach unten [§C33] ──────────────────────────────────────
// Zehn Fragen tragen beide Richtungen mit demselben Bild (`zweiseitig`).
// Vorher zeigte der Feed nur, wer zulegt: wer die meiste Elo verlor, stand
// nie da. Geprüft an jedem Tag der Testliga mit einem Los, das die Richtung
// nach unten nimmt, wo es sie gibt: jede der zehn zieht, rot (Karte, Bild,
// `_newsIstNegativ`) und mit einem Titel nach unten; mit `ohneNeg` nie.
const NEG_FRAGEN = ['form_aufwind','form_erwartung','form_laufbahn','duo_chemie','form_wende','spieler_knapp','saison_vormonat','knapp_monat','tag_stelle','wochentag'];
const negR = J(`(()=>{const pm=pmap(), nameOf=id=>(pm[id]||{}).name||'?', gesehen={}, falsch=[], gesperrt=[], beispiele=[];
  for(let t=new Date(2026,2,10,15,30).getTime(); t<=new Date(2026,7,26,15,30).getTime(); t+=86400000)
    _ambientTemplatePool(new Date(t), pm, nameOf).forEach(x=>{ let r=null, z=null;
      try{ r=x.make(()=>0, ()=>false, false); z=x.make(()=>0, ()=>false, true); }catch(e){ falsch.push(x.key+' '+e); return; }
      if(z && (z.dataRef||{}).neg) gesperrt.push(x.key);
      if(!r || !(r.dataRef||{}).neg) return;
      gesehen[x.key]=(gesehen[x.key]||0)+1;
      const s={id:'ambient_n', cat:r.cat, ic:r.ic, title:r.title, desc:r.desc, when:new Date(t), dataRef:Object.assign({type:'ambient', sub:x.key}, r.dataRef)};
      if(!_newsIstNegativ(s)) falsch.push(x.key+' nicht negativ');
      if(!/class="ff [^"]*\\bneg\\b/.test(_faktBild(s,false)||'')) falsch.push(x.key+' Bild ohne neg');
      if(!/nf-neg/.test(_newsCardHtmlM2(s,false,false,'')||'')) falsch.push(x.key+' Karte ohne nf-neg');
      if(/mehr als erwartet|\\bholt\\b|\\bdreht\\b|gewinnt die knappen|verbessert/.test(r.title)) falsch.push(x.key+' Titel nach oben: '+r.title);
      if(gesehen[x.key]===1) beispiele.push(r.title);
    });
  return {gesehen, falsch:[...new Set(falsch)].slice(0,5), gesperrt:[...new Set(gesperrt)], beispiele};})()`);
ok(NEG_FRAGEN.every(k => (negR.gesehen || {})[k] > 0) && Object.keys(negR.gesehen || {}).every(k => NEG_FRAGEN.includes(k)),
  `Zehn Fragen ziehen auch nach unten, sonst keine (${JSON.stringify(negR.gesehen)})`);
ok(negR.falsch && !negR.falsch.length && negR.gesperrt && !negR.gesperrt.length,
  `Ein Fun Fact nach unten ist rot, sagt es im Titel und bleibt aus, wenn die Richtung gesperrt ist (${(negR.falsch || []).concat(negR.gesperrt || []).join(' · ') || (negR.beispiele || []).slice(0, 2).join(' · ')})`);
// ── Die knappen der dreißig Tage, nachgezählt ────────────────────────
// `knapp_monat` zählt, wie viele der Siege (nach unten der Niederlagen)
// in dreißig Tagen knapp waren, gegen den Anteil knapper Sätze der Liga.
// Nachgezählt an der Testliga, unabhängig von `basis`, mit `partie(m)`:
// die Zahlen im Titel und im Bild, die Kacheln nur knappe Sätze aus Sicht
// des Genannten, und die Schwelle (acht, drei, 15 Punkte über der Liga).
const k30 = J(`(()=>{const pm=pmap(), nameOf=id=>(pm[id]||{}).name||'?', TAG=864e5, falsch=[], gesehen={hoch:0, tief:0};
  for(let t=new Date(2026,3,10,15,30).getTime(); t<=new Date(2026,7,26,15,30).getTime(); t+=2*TAG){
    const x=_ambientTemplatePool(new Date(t), pm, nameOf).find(q=>q.key==='knapp_monat');
    [false, true].forEach(neg=>{ const r=x.make(()=>neg ? 0 : .99, ()=>false, !neg); if(!r || !!(r.dataRef||{}).neg !== neg) return;
      const b=r.dataRef.bild; gesehen[neg ? 'tief' : 'hoch']++;
      const bis=matches.filter(m=>mts(m)<=t).map(m=>({m, p:partie(m)})).filter(z=>z.p.winner==='A'||z.p.winner==='B');
      const ligaQ=bis.filter(z=>z.p.knapp).length/bis.length;
      const mein=bis.filter(z=>mts(z.m)>t-30*TAG && [z.m.a1,z.m.a2,z.m.b1,z.m.b2].includes(b.p)).filter(z=>{
        const aufA=z.m.a1===b.p||z.m.a2===b.p, w=(z.p.winner==='A')===aufA; return neg ? !w : w; });
      const kn=mein.filter(z=>z.p.knapp), wort=String(r.title).toLowerCase();
      if(b.n!==mein.length || b.k!==kn.length) falsch.push(nameOf(b.p)+' zählt '+b.k+'/'+b.n+' statt '+kn.length+'/'+mein.length);
      if(!(mein.length>=8 && kn.length>=3 && kn.length/mein.length>=ligaQ+.15)) falsch.push(r.title+' unter der Schwelle');
      if(!wort.includes(neg ? 'niederlagen' : 'siege') || !wort.includes(nameOf(b.p).toLowerCase())) falsch.push(r.title);
      if((b.kn||[]).some(z=>{ const [a,c]=String(z[1]).split(':').map(Number); return neg ? a>c : a<c; })) falsch.push('Kacheln '+JSON.stringify(b.kn));
      if(b.liga!==Math.round(ligaQ*100)) falsch.push('Liga '+b.liga+' statt '+Math.round(ligaQ*100));
      const h=_faktBild({id:'k', cat:r.cat, title:r.title, when:new Date(t), dataRef:Object.assign({type:'ambient', sub:'knapp_monat'}, r.dataRef)}, false)||'';
      if(((h.match(/class="ff-kr"[\\s\\S]*?<\\/div>/)||[''])[0].split('<span').length-1)!==(b.kn||[]).length) falsch.push('Bild ohne Kacheln');
    }); }
  return {falsch:[...new Set(falsch)].slice(0,4), gesehen};})()`);
ok(k30.falsch && !k30.falsch.length && k30.gesehen && k30.gesehen.hoch > 0 && k30.gesehen.tief > 0,
  `Die knappen der dreißig Tage stimmen nachgezählt in beiden Richtungen: Titel, Bild, Kacheln, Schwelle (${(k30.falsch || []).join(' · ') || JSON.stringify(k30.gesehen)})`);
// Nie zwei nach unten hintereinander: ohne die Sperre standen an zwei
// stillen Tagen zwei Formtiefs untereinander. Geprüft mit einem Topf aus
// einer Frage, die nur nach unten zeigt: nach einer Karte nach unten bleibt
// der Slot leer, nach einer anderen wird gezogen.
const negFolge = J(`(()=>{const pm=pmap(), nameOf=id=>(pm[id]||{}).name||'?', alt=_ambientTemplatePool;
  /* Jemand vom letzten Spieltag: wer fehlt, steht in keinem Fun Fact. */
  const pid=matches.reduce((l,m)=>mts(m)>mts(l)?m:l).a1;
  const letzt=new Date(Math.max(...matches.map(m=>new Date(m.created_at).getTime())));
  const tag=new Date(letzt.getFullYear(), letzt.getMonth(), letzt.getDate()+1, 15, 30), vor=new Date(tag.getTime()-86400000);
  const vk='ambient_'+tagKey(vor)+'_15';
  const karte=()=>({cat:'personal', ic:'trendDown', prio:5, title:'Probe', desc:'Probe.',
    dataRef:{ambientPid:pid, neg:1, bild:{f:'aufwind', p:pid, v:[0,-10,-120], ab:1}}});
  const lauf=neg=>{ _cache._stories=[{id:vk, when:vor, title:'Probe', desc:'', prio:20, cat:'league', ic:'chartBar',
      dataRef:Object.assign({type:'ambient', sub:'liga_tempo', ambientRubrik:'liga'}, neg ? {neg:1} : {})}];
    let neu=[]; try{ neu=_buildAmbientStories(tag, pm, nameOf)||[]; }catch(e){ return String(e); }
    return neu.filter(x=>(x.dataRef||{}).sub==='form_aufwind').length; };
  let nachNeg=null, nachPos=null;
  try{ _ambientTemplatePool=()=>[{key:'form_aufwind', make:karte}]; nachNeg=lauf(true); nachPos=lauf(false); }
  finally{ _ambientTemplatePool=alt; _cache._stories=[]; }
  return {nachNeg, nachPos};})()`);
ok(negFolge.nachNeg === 0 && negFolge.nachPos > 0,
  `Nach einem Fun Fact nach unten folgt keiner nach unten, nach einem anderen schon (${JSON.stringify(negFolge)})`);

// ── Die Halbzeit zeigt die beiden Seiten ────────────────────────────
// Sie zeigte nur die Tafel der Monatschroniken, und ihr Blatt die letzten
// Sätze des Tabellenführers, als wären es die der Liga.
const HZ = ms('2026-08-15', 15, 30);
stand(HZ, ms('2026-08-15', 15, 31));
const hz = J(`(()=>{const pm=pmap(), nameOf=pid=>(pm[pid]||{}).name||'?';
  const t=_ambientTemplatePool(new Date(${HZ}), pm, nameOf).find(x=>x.key==='rueckblick_halbzeit');
  const c=t&&t.make(_ambientRng(7)); if(!c) return {fehlt:true};
  const b=(c.dataRef||{}).bild||{}, falsch=[];
  ['reves','drive'].forEach(k=>{ const l=b[k]||[];
    if(!l.length||l.length>3) falsch.push(k+' hat '+l.length+' Zeilen');
    l.forEach((x,i)=>{ if(x[2]<HALBZEIT_MIN_SAETZE) falsch.push(k+' '+nameOf(x[0])+' mit '+x[2]+' Sätzen');
      if(!sichtbar(x[0])) falsch.push(k+' '+nameOf(x[0])+' im Ruhestand');
      if(i && x[1]/x[2] > l[i-1][1]/l[i-1][2]) falsch.push(k+' nicht nach Quote'); }); });
  const s={id:'ambient_hz', cat:c.cat, ic:c.ic, title:c.title, desc:c.desc, when:new Date(${HZ}),
    dataRef:Object.assign({type:'ambient', sub:t.key}, c.dataRef)};
  const karte=_faktBild(s,false)||'', bl=_ndFaktBlatt(s)||{};
  return {f:b.f, falsch, desc:c.desc, karte:/class="ff-hz"/.test(karte)&&/Revés/.test(karte)&&/Drive/.test(karte),
    blatt:/Die Spitze des Monats/.test(bl.mitte||'')&&/Die Monatschroniken/.test(bl.mitte||'')&&!/Die letzten zehn/.test(bl.mitte||'')};})()`);
ok(!hz.fehlt && hz.f === 'halbzeit' && Array.isArray(hz.falsch) && !hz.falsch.length,
  `Die Halbzeit zeigt Revés und Drive des Monats, je bis zu drei nach Siegquote ab ${J('HALBZEIT_MIN_SAETZE')} Sätzen auf der Seite: ${hz.fehlt ? 'keine Karte' : (hz.f + ' ' + (hz.falsch || []).join(' · '))}`);
ok(!!hz.karte && !!hz.blatt, 'Ihre Karte zeichnet beide Seiten nebeneinander, ihr Blatt zeigt die Spitze des Monats und die Chroniken');
ok(!hz.fehlt && typeof hz.desc === 'string' && !/\d %/.test(hz.desc) && hz.desc.length <= 140,
  `Ihr Satz passt auf die Karte, und „%" bricht nicht allein um (${hz.desc && hz.desc.length} Zeichen)`);

// ── Ein Fun Fact nennt nur, wer noch dabei ist [§C33] ────────────────
// Eine Serie bleibt stehen, wenn jemand aufhört zu kommen, und las sich
// Wochen später wie von heute; so kam es in der Kicker-Liga.
// Gestellt: ein Spieler (`fehlt`) hört mit zwölf Siegen in Folge auf und
// die Liga spielt fünfundzwanzig Tage ohne ihn weiter, ein anderer (`da`)
// gewinnt bis zuletzt. Dazu die ganze Liga Tag für Tag mit wachsendem
// Bestand nachgespielt, und der Rückzug gespeicherter Karten.
stand(Infinity, ms('2026-08-27', 12, 0));
const dabeiR = J(`(function(){
  const vorher = _cache._stories, vorM = matches, pm = pmap(), nameOf = id => pname(id), TAG = 864e5;
  const drin = (m, p) => [m.a1, m.a2, m.b1, m.b2].includes(p);
  const poolAlt = _ambientTemplatePool;
  const letzt = (p, ms) => matches.reduce((l, m) => drin(m, p) && mts(m) <= ms && mts(m) > l ? mts(m) : l, -Infinity);
  const fern = (s, ms) => { const x = s.dataRef; if(['chronik_reihe', 'titel_meister', 'rueckblick_halbzeit', 'rueckblick_jahr'].includes(x.sub)) return false;
    const pids = x.ambientPids || (x.ambientPid ? [x.ambientPid] : []), weg = pids.filter(p => !(ms - letzt(p, ms) <= 14 * TAG));
    return pids.length > 0 && (x.pairKind ? weg.length > 0 : weg.length === pids.length); };
  const spiele = (von, bis) => { const bestand = [], alt = [];
    for(let t = von; t <= bis; t += TAG){ const d = new Date(t); d.setHours(15, 30, 0, 0);
      _cache._stories = bestand.slice();
      (_buildAmbientStories(d, pm, nameOf, []) || []).forEach(s => { bestand.push(s);
        if(fern(s, new Date(s.when).getTime())) alt.push(s.id.slice(8, 18) + ' ' + s.title); }); }
    return {n:bestand.length, alt}; };
  try {
    const t0 = Math.min(...matches.map(mts)), t1 = Math.max(...matches.map(mts));
    const ganz = spiele(t0 + 10 * TAG, t1 + 4 * TAG);
    const jetztD = new Date(t1 + TAG); jetztD.setHours(15, 30, 0, 0); const jetzt = jetztD.getTime(), ende = jetzt - 25 * TAG;
    // Die zwei mit den meisten Partien vor der Pause, die bis zuletzt spielten.
    const viel = Object.keys(pm).filter(p => jetzt - letzt(p, jetzt) <= 5 * TAG)
      .sort((a, b) => vorM.filter(m => drin(m, b)).length - vorM.filter(m => drin(m, a)).length || (a < b ? -1 : 1));
    const fehlt = viel[0];
    matches = vorM.filter(m => !(drin(m, fehlt) && mts(m) > ende)).map(m => Object.assign({}, m));
    const da = viel.slice(1).find(p => jetzt - letzt(p, jetzt) <= 5 * TAG);
    const gewinne = p => matches.filter(m => drin(m, p)).slice(-12).forEach(m => { const A = m.a1 === p || m.a2 === p;
      if((m.winner === 'A') !== A) Object.assign(m, partieFelder(partieSaetze(m).map(z => ({a:z.b, b:z.a, art:z.art})))); });
    gewinne(da); gewinne(fehlt); invalidateCache();
    const topf = _ambientTemplatePool(jetztD, pm, nameOf), genannt = new Set();
    for(let i = 0; i < 12; i++){ const r = topf.find(x => x.key === 'form_serie').make(() => i / 12, () => false, false); if(r) genannt.add(r.dataRef.ambientPid); }
    const pause = spiele(ende + 14 * TAG, jetzt);
    // Der Rückzug: gespeicherte Karten vom Tag nach der letzten Partie, die
    // ohne ihn übrig ist.
    const tagD = new Date(Math.max(...matches.map(mts))); tagD.setDate(tagD.getDate() + 1); tagD.setHours(15, 30, 0, 0);
    const karte = (sub, d) => _storyAbgemeldet({id:'ambient_' + tagKey(tagD) + '_15', when:tagD, dataRef:Object.assign({type:'ambient', sub}, d)});
    const rueck = [karte('form_serie', {ambientPid:fehlt}), karte('duo_chemie', {ambientPids:[da, fehlt], pairKind:'team'})];
    const bleibt = [karte('form_serie', {ambientPid:da}), karte('gesamt_wettlauf', {ambientPids:[fehlt, da]}), karte('titel_meister', {ambientPids:[fehlt]}),
      karte('liga_tempo', {ambientPids:[]}), karte('form_serie', {ambientPid:'unbekannt'})];
    // Der Slot der zurückgezogenen Karte wird frei, der einer gültigen nicht.
    // Mit einem festen Topf: in der ausgedünnten Liga nimmt jeder stille Tag seine
    // Frage, und für den letzten blieb keine übrig.
    _ambientTemplatePool = () => Array.from({length:20}, (_, i) => ({key:'probe' + i, make:() => ({cat:'history', ic:'calendar', prio:4,
      title:'Ersatz ' + i, desc:'Ersatz.', dataRef:{ambientPids:[], bild:{f:'probe' + i}}})}));
    const slot = pid => { const s = {id:'ambient_' + tagKey(tagD) + '_15', when:tagD, title:'Probe', desc:'', prio:20, cat:'personal', ic:'flame',
        dataRef:{type:'ambient', sub:'form_serie', ambientRubrik:'form', ambientPid:pid}};
      _cache._stories = [s]; return (_buildAmbientStories(tagD, pm, nameOf, []) || []).map(x => x.id).filter(x => x.startsWith(s.id)); };
    return {ganz, pause, fehlt:genannt.has(fehlt), da:genannt.has(da), rueck, bleibt, frei:slot(fehlt), belegt:slot(da), serie:matches.filter(m => drin(m, fehlt)).length};
  } catch(e){ return {fehler:String(e && e.stack || e).slice(0, 300)}; }
  finally { matches = vorM; _ambientTemplatePool = poolAlt; _cache._stories = vorher; invalidateCache(); _cache._snapshotConsolFrom = null; }
})()`);
ok(dabeiR.ganz && dabeiR.ganz.n >= 40 && !dabeiR.ganz.alt.length && !dabeiR.pause.alt.length && dabeiR.pause.n > 0,
  `Kein Fun Fact nennt, wer seit über vierzehn Tagen nicht gespielt hat, und die Liga hat trotzdem welche (${dabeiR.fehler || dabeiR.ganz.n + ' / ' + dabeiR.pause.n + ' Karten ' + dabeiR.ganz.alt.concat(dabeiR.pause.alt).slice(0, 3).join(' · ')})`);
ok(dabeiR.fehlt === false && dabeiR.da === true,
  `Eine Serie läuft nur, solange jemand spielt: wer fehlt, steht nicht darin, wer spielt, schon (${JSON.stringify([dabeiR.fehlt, dabeiR.da])})`);
ok((dabeiR.rueck || []).length === 2 && dabeiR.rueck.every(Boolean) && dabeiR.bleibt.length === 5 && !dabeiR.bleibt.some(Boolean),
  `Eine gespeicherte Karte über jemanden, der fehlt, tritt zurück; Vergleich, Monatsschluss und Liga bleiben (${JSON.stringify([dabeiR.rueck, dabeiR.bleibt])})`);
ok((dabeiR.frei || []).length === 1 && /_15_2$/.test(dabeiR.frei[0]) && !dabeiR.belegt.length,
  `Ihr Slot wird frei und bekommt einen anderen Fun Fact, der einer gültigen Karte nicht (${JSON.stringify([dabeiR.frei, dabeiR.belegt])})`);

// ── Fun Facts nur, solange die Liga spielt ──────────────────────────
// An den drei Kalendertagen nach dem letzten Spieltag steht je einer,
// am vierten keiner. Der letzte Satz liegt um 15:00: mit 72 Stunden fiel
// der dritte Tag aus, weil sein Slot genau auf die Grenze traf.
setNow(ms('2026-08-27', 16, 0));
const ruhe = J(`(()=>{players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
  const t=${ms('2026-08-23', 15, 0)};
  matches=Array.from({length:12},(_,i)=>({id:'r'+i,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:6,b:i%3,art:'n'}]),deltas:{p1:5,p2:5,p3:-5,p4:-5},exp_a:.5,created_at:new Date(t-(11-i)*3600000).toISOString()}));
  invalidateCache();_cache._stories=[];
  const ids=_buildStories().filter(s=>String(s.id).startsWith('ambient_')).map(s=>s.id);
  const da=t=>ids.some(x=>x.startsWith('ambient_2026-08-'+t));
  return {a24:da('24'), a25:da('25'), a26:da('26'), a27:da('27')};})()`);
ok(ruhe.a24 && ruhe.a25 && ruhe.a26 && ruhe.a27 === false,
  `An den drei Tagen nach dem letzten Spieltag steht je ein Fun Fact, am vierten keiner (${JSON.stringify(ruhe)})`);

// ── Die Monatschronik bis zum letzten Satz ändert sich mit dem Schluss nicht
// Die Spieltage zählten bis zum Stand, die Spieler des Tages und der Woche
// bis zur Uhr: nach 23:59 kam ein Tagessieg ohne seinen Tag dazu, und die
// Tafel des letzten Satzes bekam „Der Tagesregent" nachträglich — in der
// Kicker-Liga am 19.11. um 01:16 für 17:15. Geprüft an jedem Spieltag der
// Testliga, am Tag danach mittags; montags ist damit auch die Woche zu.
{
  const letzte = {};
  L.matches.forEach(m => { const t = new Date(m.created_at).getTime(), d = new Date(t);
    const k = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); letzte[k] = Math.max(letzte[k] || 0, t); });
  const tage = Object.values(letzte).sort((a, b) => a - b);
  const halter = (t, jetzt) => { stand(t, jetzt);
    // Halter UND die Zählung darunter: eine Liga, in der niemand die
    // Schwelle des Tagesregenten erreicht, ändert keinen Halter, und der
    // Fehler bliebe unsichtbar, bis er es tut.
    return J(`(()=>{const sid=seasonOf(new Date(${t})).id, h=seasonTitleHalter(sid, ${t}), C=_seasonTitleCtx(sid, ${t});
      return Object.keys(h).sort().map(k=>k+':'+[].concat(h[k].halter||h[k].pids||h[k]).join('+'))
        .concat(Object.keys(C.P).sort().map(id=>id+' Tage '+C.P[id].tagN+' Tagessiege '+C.P[id].potd+' Wochen '+C.P[id].potwG+' Wochensiege '+C.P[id].potw));})()`); };
  const anders = [];
  tage.forEach(t => {
    const morgen = new Date(t); morgen.setDate(morgen.getDate() + 1); morgen.setHours(12, 0, 0, 0);
    const vor = halter(t, t + 60000), nach = halter(t, morgen.getTime());
    if(JSON.stringify(vor) !== JSON.stringify(nach)){
      const a = [].concat(vor), b = [].concat(nach);
      anders.push(new Date(t).toISOString().slice(0, 10) + ': ' + b.filter(x => !a.includes(x)).concat(a.filter(x => !b.includes(x)).map(x => '−' + x)).join(' '));
    }
  });
  ok(tage.length > 10 && !anders.length,
    `Die Monatschronik bis zum letzten Satz eines Tages ändert sich mit dem Schluss um 23:59 nicht (${tage.length} Spieltage)` + (anders.length ? ' — ' + anders.slice(0, 3).join(' | ') : ''));
}

// ── Die Sätze des Feeds ─────────────────────────────────────────────
// Gelesen über die ganze Ligageschichte standen dort Wendungen, die keinen
// Satz ergeben oder etwas Falsches sagen: „Hanness 6er-Serie", „31 vor
// Hannes" (31 wovon), „zum 1. Mal", „Vorher Ben auch.", „mit −2 %-Punkte",
// „52 % gespielt, 50 % erwartet" für eine Siegquote, zweimal „Für … heißt der
// Spieltag …" hintereinander und „Die Halterlage ändert sich". Geprüft an
// allem, was der Generator an den letzten zwanzig Tagen der Testliga bildet.
{
  const muster = {
    genitiv:/\b[A-ZÄÖÜ]\w*ss \d+er-Serie/, einsMal:/zum 1\. Mal/, ziffernMal:/\b\d+-mal\b/,
    ohneEinheit:/\b\d+ vor [A-ZÄÖÜ]/, vorherAuch:/Vorher [^.]* auch\./, mechanik:/Halterlage/,
    dativ:/mit [−+-]?[\d,]+ %-Punkte\./, fragment:/(^|\. )Auf \d+ Sätze/, gespielt:/% gespielt, /,
    doppelt:/Für [^.]* heißt der Spieltag [^.]*\. Für [^.]* heißt der Spieltag/,
  };
  const ende = Math.max(...L.matches.map(m => new Date(m.created_at).getTime()));
  const treffer = [];
  let n = 0;
  for(let d = 20; d >= 0; d--){
    const t = ende - d * 86400000 + 3600000;
    stand(t, t);
    const r = J(`__roh.map(s => (s.title || '') + ' || ' + (s.desc || ''))`);
    (Array.isArray(r) ? r : []).forEach(x => {
      n++;
      Object.keys(muster).forEach(k => { if(muster[k].test(x)) treffer.push(k + ': ' + x.slice(0, 140)); });
    });
  }
  ok(n > 500 && !treffer.length, `Jeder Satz des Feeds ist ein Satz und sagt, was er meint (${n} Karten)`
    + (treffer.length ? ' — ' + treffer.length + ' Treffer, ' + treffer.slice(0, 3).join(' | ') : ''));
}

// ── Der Text unter dem Player of the Day und der letzte Tag ──────────
// „Mehr Siege hat am 08.12. niemand geholt" stand unter Matti, als Fabio,
// Leon und Niggo ebenso zwei Sätze gewonnen hatten. Bei Gleichstand nennt der
// Text die anderen und was entschied, sonst sagt er, dass niemand so viele
// hat. Und der Knopf „Letzter Tag" suchte einen Tag mit drei Siegen, während
// die Liga ab zwei wertet: er zeigte den 11.11., als seitdem vier Tage einen
// Player of the Day hatten.
{
  stand(Infinity, ms('2026-08-27', 12, 0));
  const r = J(`(()=>{const tage=[...new Set(matches.map(m=>tagKey(m.created_at)))].sort();
    return tage.map(dk=>{const res=_newsPeriodWinner(matches.filter(m=>tagKey(m.created_at)===dk),'tag');
      if(!res) return null;
      return {dk, gleich:(res.gleich||[]).map(pname), durch:res.durch, text:_potdSatz(res.winners.map(w=>pname(w.id)), res.main, (res.gleich||[]).map(pname), res.durch)};
    }).filter(Boolean);})()`);
  const liste = Array.isArray(r) ? r : [];
  const mitG = liste.filter(x => x.gleich.length), ohne = liste.filter(x => !x.gleich.length);
  const falsch = liste.filter(x => x.gleich.length
    ? !(/, so viele wie /.test(x.text) && x.gleich.every(n => x.text.indexOf(n) >= 0) && !/Niemand sonst/.test(x.text)
        && (x.durch !== 'verdient' || / Die Elo des Tages und die Stärke der Gegner entscheiden\.$/.test(x.text)))
    : !/ Niemand sonst gewinnt an diesem Tag so viele\.$/.test(x.text));
  ok(mitG.length > 0 && mitG.some(x => x.durch === 'verdient') && ohne.length > 0 && !falsch.length
     && !liste.some(x => /Mehr Siege|niemand mehr|das sind/i.test(x.text)),
    `Unter dem Player of the Day steht bei Gleichstand, wer ebenso viele Sätze hat und was entschied, sonst, dass niemand so viele hat (${mitG.length} Gleichstände: ${(mitG[0] || {}).text}${falsch.length ? ' — falsch: ' + falsch[0].text : ''})`);
  const t = '2026-08-27';
  const neu = [[0, 1, 2, 3, 'A'], [0, 2, 1, 3, 'A'], [1, 3, 0, 2, 'A']].map(([a, b, c, d, w], i) => ({
    id:'letzter' + i, a1:L.ids[a], a2:L.ids[b], b1:L.ids[c], b2:L.ids[d], winner:w, sets:[[6, 3]], set_kind:['normal'],
    games_a:6, games_b:3, created_at:new Date(ms(t, 18, i)).toISOString(), deltas:{}}));
  stand(Infinity, ms('2026-08-28', 10, 0), neu);
  const l = J(`(()=>{const d=_potdLastDayData(), r=d?_periodeRangliste(d.dayMatches,'tag',true):[];
    return {dk:d&&d.dayKey, siege:r.length?r[0].wins:null};})()`);
  ok(l.dk === t && l.siege === 2,
    `„Letzter Tag" zeigt den letzten Tag mit einem Player of the Day, auch wenn er mit ${l.siege} Siegen gewann (${l.dk})`);
}

// ── Ein Satz ohne Nachsatz ───────────────────────────────────────────
// Die Ehrung hängte die Klasse an („…zum 17. Mal, eine seltene
// Auszeichnung."), die der Fuß der Karte je Klasse zeigt; Jubiläum und
// Siegmarke rechneten aus zwei Zahlen daneben die Quote vor („das sind
// 47 %"); unter „5. Mal" stand an der Medaille „noch 5 bis zur 10.".
{
  stand(Infinity, ms('2026-08-28', 10, 0));
  const r = J(`(()=>{const n = re => __roh.filter(s => re.test(s.id)).length;
    const p = players.filter(x => sichtbar(x)).map(x => x.id), b = BADGES.find(x => rarityOf(x.id) === 'rare' && !badgeEinmalig(x.id));
    // Das Bild zeigt das Zeichen und das wievielte Mal, mehr nicht: wie die
    // Auszeichnung heißt, sagt die Zeile über ihm.
    const med = [null, 'gross', 'sockel'].map(art => _spOccasionBild({key:'medaille', data:{id:b.id, name:b.name, ic:b.ic, klasse:'rare', alle:[{pid:p[0], rang:5, naechste:10}],
      ids:p, traeger:p.slice(0, 3), wiederholung:true, rang:5, wer:p[0], art}})).map(h => [...h.matchAll(/<text[^>]*>([^<]*)</g)].map(x => x[1]).join('+')).join(' ');
    return {eh:__roh.filter(s => (s.dataRef||{}).type === 'ehrung').length, ju:n(/^jubilee_/), mw:n(/^milestone_wins_/), med,
      falsch:__roh.filter(s => /, eine (seltene|legendäre) Auszeichnung|das sind \\d+ %/.test(String(s.desc || ''))).map(s => s.id + ': ' + s.desc)};})()`);
  ok(r.eh > 0 && r.ju > 0 && Array.isArray(r.falsch) && !r.falsch.length && r.med === '5× 5× 5×',
    `Ehrung, Jubiläum, Siegmarke und Medaille enden ohne Nachsatz über Klasse, Quote oder nächste Marke (${(r.falsch || []).slice(0, 1).join('') || r.fehler || 'keine'}${/ bis zur /.test(r.med || '') ? ' — Medaille: ' + r.med.trim().slice(0, 120) : ''})`);
}

// ── Nie ein Rest von eins ────────────────────────────────────────────
// „und 1 weitere" unter einer Tafel-Karte war so hoch wie der Anlass, den
// es zählte. Wo eine Liste kürzt, steht ein einzelner Rest mit da; erst ab
// zwei zählt eine Zeile oder ein Knopf [allgemein].
{
  stand(Infinity, ms('2026-08-28', 10, 0));
  const r = J(`(function(){
    const z = n => Array.from({length:n}, (_, i) => ({ic:'award', titel:'Anlass ' + (i + 1), id:'z' + i}));
    const zeilen = h => (h.match(/class="nf-sam-z/g) || []).length;
    const rest = h => (h.match(/und (\\d+) weitere/) || [])[1] || '';
    const ts = n => Array.from({length:n}, (_, i) => ({text:'Matti holt ' + (i + 1), art:'chronik', ic:'award'}));
    const pids = players.map(p => p.id);
    const saeulen = n => rekordSaeulenHtml(Array.from({length:n}, (_, i) => ({pid:pids[i % pids.length], n:n - i, fueg:0})));
    const knopf = n => _chronRestHtml('tplates', '<i></i>', n);
    return {
      hilfe: [mitEinzelRest([1], [1, 2]).length, mitEinzelRest([1], [1, 2, 3]).length, mitEinzelRest([1, 2], [1, 2]).length],
      band4: {z:zeilen(_newsSammelBand(z(4), [])), r:rest(_newsSammelBand(z(4), []))},
      band5: {z:zeilen(_newsSammelBand(z(5), [])), r:rest(_newsSammelBand(z(5), []))},
      schluss4: {z:zeilen(_ehrungSchlussHtml(ts(4), {max:3})), r:rest(_ehrungSchlussHtml(ts(4), {max:3}))},
      schluss5: {z:zeilen(_ehrungSchlussHtml(ts(5), {max:3})), r:rest(_ehrungSchlussHtml(ts(5), {max:3}))},
      saeulen13: {s:(saeulen(13).match(/class="rek-sl"/g) || []).length, w:/weitere/.test(saeulen(13))},
      saeulen14: {s:(saeulen(14).match(/class="rek-sl"/g) || []).length, w:(saeulen(14).match(/(\\d+) weitere/) || [])[1] || ''},
      knopf1: {k:/data-chron-more/.test(knopf(1)), offen:/chron-rest open/.test(knopf(1))},
      knopf2: {k:/data-chron-more="2 weitere anzeigen"/.test(knopf(2)), offen:/chron-rest open/.test(knopf(2))},
      serie13: {p:(_newsSerienBand(13).match(/<i><\\/i>/g) || []).length, em:/<em>/.test(_newsSerienBand(13))},
      serie14: {p:(_newsSerienBand(14).match(/<i><\\/i>/g) || []).length, em:(_newsSerienBand(14).match(/<em>\\+(\\d+)/) || [])[1] || ''}
    };
  })()`);
  ok(String(r.hilfe) === '2,1,2'
     && r.band4.z === 4 && !r.band4.r && r.band5.z === 3 && r.band5.r === '2'
     && r.schluss4.z === 4 && !r.schluss4.r && r.schluss5.z === 3 && r.schluss5.r === '2'
     && r.saeulen13.s === 13 && !r.saeulen13.w && r.saeulen14.s === 12 && r.saeulen14.w === '2'
     && !r.knopf1.k && r.knopf1.offen && r.knopf2.k && !r.knopf2.offen
     && r.serie13.p === 13 && !r.serie13.em && r.serie14.p === 12 && r.serie14.em === '2',
    `Nie ein Rest von eins: Sammelband, Ende des Tages, Säulen der Halter, Aufklappen und Serienlauf zeigen den einen mit, ab zwei zählt die Zeile (${r.fehler || JSON.stringify(r).slice(0, 220)})`);
}

// ── Eine einmalige Auszeichnung wird freigeschaltet ──────────────────
// Die Ehrung schrieb für eine Laufbahn-Auszeichnung „holt ‚Stammgast‘ zum
// ersten Mal", als gäbe es ein zweites [allgemein]. „Allwetter" zählt seine
// Runden und gehört nicht mehr dazu.
{
  const r = J(`(function(){
    const pid = players[0].id, nm = pname(pid), eB = BADGES.find(b => b.id === 'games25');
    const mk = (id, name, bis) => (_ehrungKarte([{pid, summe:5, posten:[{id, name, ic:'medal', klasse:'legendary', mal:1, bis, p:5}]}],
      'probe_' + id, Date.now(), {}) || {}).desc;
    return {nm, frei:mk('games25', eB.name, 1), einmal:badgeEinmalig('games25') && !badgeEinmalig('allwetter'), eName:eB.name, erst:mk('potd', 'Player of the Day', 1), dritt:mk('potd', 'Player of the Day', 3)};
  })()`);
  ok(r.einmal && r.frei === r.nm + ' schaltet „' + r.eName + '“ frei.' && r.erst === r.nm + ' holt „Player of the Day“ zum ersten Mal.'
     && r.dritt === r.nm + ' holt „Player of the Day“ zum 3. Mal.',
    `Die Ehrung schaltet eine einmalige Auszeichnung frei und zählt nur, was sich wiederholt (${r.fehler || r.frei + ' / ' + r.erst + ' / ' + r.dritt})`);
}

// ── Die Tabelle der Woche vergleicht ─────────────────────────────────
// Unter „übernimmt die Woche, 5 von 6 gewonnen" stand eine Tabelle mit dem
// einen allein, und ihre Schwelle war eine Fünf aus der Kicker-Liga, nicht
// die drei Siege der Woche. Gezeichnet wird ab zwei über der Schwelle,
// höchstens die besten drei.
{
  const r = J(`(function(){
    const pids = players.map(p => p.id), zeilen = h => (h.match(/class="sz-w"/g) || []).length;
    const bild = n => _spOccasionBild({key:'woche', data:{pid:pids[0], liste:pids.slice(0, n).map((id, i) => ({id, s:9 - i, n:12, q:75 - i}))}});
    const out = {eins:bild(1) === '', fuenf:zeilen(bild(5)), zwei:zeilen(bild(2)),
      kopf:[...bild(2).matchAll(/>(\\d+ %)</g)].map(x => x[1]).join() === '75 %,74 %', daten:{null:0, ok:0, falsch:[]}};
    matches.forEach(m => {
      const d = _spWocheDaten({m, x:{pid:m.a1}});
      if(!d){ out.daten.null++; return; }
      if(d.liste.length < 2 || d.liste.length > 3 || d.liste.some(q => q.s < PERIODE_MIN_SIEGE.woche)) out.daten.falsch.push(m.id);
      else out.daten.ok++;
    });
    return out;
  })()`);
  ok(r.eins && r.fuenf === 3 && r.zwei === 2 && r.kopf && r.daten && r.daten.ok > 0 && r.daten.null > 0 && !r.daten.falsch.length,
    `Die Säulen der Woche stehen erst ab zwei über der Schwelle, höchstens die besten drei, jede mit ihrer Quote (${r.fehler || JSON.stringify(r).slice(0, 200)})`);
}

// ── Der Schluss der Woche: das Zeichen in ihrer Ehrung ──────────────
// Am Montag um 00:00 stand eine eigene Zeichen-Karte („Clara steigt auf
// Reif II"), eine Minute über der Ehrung der Woche, und nannte als Grund den
// Spieler der Woche, den die Karte davor als Schlagzeile trug. Die Zeile
// steht jetzt in der Ehrung unter „Am Ende der Woche".
stand(ms('2026-03-08', 23, 59, 59) + 999, ms('2026-03-09', 8, 0));
const wz = J(`(()=>{const e=__roh.find(x=>x.id==='ehrung_der_woche_2026-03-02'), d=(e&&e.dataRef)||{};
  const l=(d.wochenschluss||[])[0]||{};
  return {karte:__roh.some(x=>/^instag_woche/.test(x.id)||(x.dataRef||{}).schluss==='woche'), zeile:l.art+':'+l.fall, text:l.text||'',
    html:e?/Am Ende der Woche[\\s\\S]*nf-sam-insignium/.test(_newsCardHtmlM2(e,false,false,'')):false,
    weg:e?/eh-ins"><span class="rcp-av[\\s\\S]*?Clara<\\/b> steigt auf[\\s\\S]*?ni-z-z alt[\\s\\S]*?ni-z-pf[\\s\\S]*?class="ni-z-z"/.test(_newsCardHtmlM2(e,false,false,'')):false,
    blatt:e?/Am Ende der Woche[\\s\\S]*Reif II/.test(String((_ndEhrungBlatt(e)||{}).mitte||'')):false, desc:e?e.desc:'',
    gross:e?(b=>/Am Ende der Woche<\\/div><div class="eh-zb"><div class="ni-b ni-grad"[\\s\\S]*?ni-sz[\\s\\S]*?ni-spur[\\s\\S]*?Clara steigt auf Reif II[\\s\\S]*?Prestige<\\/span><\\/div><div class="nd-is-g"/.test(b)
      && !/BREAKING/.test(b) && b.indexOf('Am Ende der Woche')>b.indexOf('Wer was geholt hat'))(String((_ndEhrungBlatt(e)||{}).mitte||'')):false,
    brk:e?(()=>{const e2=Object.assign({},e,{dataRef:JSON.parse(JSON.stringify(d))}), q=e2.dataRef.wochenschluss[0];
      q.fall='auf'; delete q.wieder; q.nach.stufe+=1; q.nach.grad=0; q.text='Clara erreicht den '+INSIGNIEN[q.nach.stufe].name;
      const b=String((_ndEhrungBlatt(e2)||{}).mitte||'');
      return /^<div class="nd-section">Am Ende der Woche<\\/div><div class="eh-zb brk brk-viol"><div class="ni-b ni-auf[\\s\\S]*?<div class="eh-zb-s"><b><span class="nf-brk-m">/.test(b)
        && b.indexOf('Wer was geholt hat')>b.indexOf('eh-zb brk') && !_isBreaking(e2) && !/nf-brk/.test(_newsCardHtmlM2(e2,false,false,''));})():false};})()`);
ok(!wz.karte && wz.zeile === 'insignium:grad' && /^Clara steigt auf Reif II/.test(wz.text) && wz.html && wz.blatt,
  `Der neue Grad aus dem Schluss der Woche steht in Karte und Blatt ihrer Ehrung, ohne eigene Zeichen-Karte (${wz.fehler || wz.text || JSON.stringify(wz)})`);
// Wie im Rückblick des Monats: links das Gesicht, rechts das alte und das
// neue Zeichen. Vorher trug die Zeile das Symbol einer Auszeichnung.
ok(wz.weg, `Auf der Karte steht die Zeile mit Gesicht und dem Weg vom alten zum neuen Zeichen (${wz.fehler || JSON.stringify(wz)})`);
// Im Blatt steht das Zeichen groß wie auf der Insignium-Karte, mit Satz,
// Prestige und Weg durch die Stufe; vorher eine Zeile wie ein Rekord. Eine
// erste volle Stufe trägt dort Band und Rahmen des Breaking in Violett und
// steht zuoberst, die Karte im Feed bleibt ruhig.
ok(wz.gross, `Im Blatt steht der neue Grad groß: Bühne mit Verwandlung und Spur, Satz, Prestige und Weg durch die Stufe, ohne Breaking, unter den Auszeichnungen (${wz.fehler || JSON.stringify(wz)})`);
ok(wz.brk, `Eine erste volle Stufe am Ende der Woche steht im Blatt zuoberst mit violettem Breaking-Band, die Ehrung selbst ist nicht Breaking (${wz.fehler || JSON.stringify(wz)})`);

// ── Der Satz einer Ehrung sagt nichts zum zweiten Mal ───────────────
// Woche und Monat nannten den Spieler der Woche oder das Podest, das die
// Karte darüber trägt, und danach dieselbe Auszeichnung wie die Ehrung
// eines ihrer Tage. Über die ganze Testliga: kein Satz nennt eine
// Auszeichnung der Schlagzeile darüber, und keiner wiederholt den Satz
// einer kleineren Ehrung seines Zeitraums.
{
  stand(Infinity, ms('2026-09-30', 12, 0));
  const r = J(`(()=>{const saetze=[], kopf=[], doppelt=[];
    [...new Set(matches.map(m=>tagKey(mts(m))))].forEach(tg=>{const t=new Date(tg+'T23:59:00').getTime();
      if(_ehrungGroessere(t)) return;
      const k=_ehrungKarte(_ehrungDesTages(t),'tagesehrung_'+tg,t,{periode:'tag',tag:tg});
      if(k) saetze.push({ms:t, art:'tag', desc:k.desc});});
    const zr=new Map();
    for(let t=Date.parse('2026-03-01');t<Date.parse('2026-10-01');t+=NEWS_FENSTER_TAGE*864e5*0.9)
      _newsZeitraumEhrungen(t).forEach(s=>zr.set(s.id,s));
    zr.forEach(s=>{const d=s.dataRef, von=d.periode==='woche'?d.von:rcpMonatGrenzen(d.sid).von, bis=d.periode==='woche'?d.bis:rcpMonatGrenzen(d.sid).bis;
      if([...EHRUNG_KOPF].some(id=>{const b=BADGES.find(x=>x.id===id);return b&&s.desc.indexOf('„'+b.name+'“')>=0;})) kopf.push(s.id);
      const klein=saetze.filter(x=>x.ms>=von&&x.ms<=bis&&(d.periode==='monat'||x.art==='tag'));
      if(klein.some(x=>x.desc===s.desc)) doppelt.push(s.id+': '+s.desc);
      if(d.periode==='woche') saetze.push({ms:d.bis, art:'woche', desc:s.desc});});
    return {n:zr.size, kopf, doppelt};})()`);
  ok(r.n > 5 && r.kopf && !r.kopf.length && r.doppelt && !r.doppelt.length,
    `Der Satz von Woche und Monat nennt weder die Schlagzeile darüber noch, was eine Ehrung ihres Zeitraums schon nannte (${r.fehler || (r.kopf.concat(r.doppelt).slice(0, 3).join(' | ') || r.n + ' Ehrungen')})`);
}

// ── Der Bonus einer Monatschronik nach den eigenen Spieltagen ───────
// Über einen oder zwei Spieltage liegt ein Wert leichter weit draußen: zehn
// Sätze an einem Nachmittag brachten denselben Bonus wie ein Monat über vier
// Spieltage. Er zählt voll ab drei eigenen Spieltagen, darunter nach der
// Wurzel ihres Anteils [§C39].
{
  stand(Infinity, ms('2026-09-30', 12, 0));
  const r = J(`(()=>{
    const sids = seasons.map(s => s.id).reverse();
    const a = sids.map(sid => seasonTitles(sid).awarded.find(x => chronikBonus(x.titleId, x.wert) >= 10)).find(Boolean);
    const roh = t => chronikBonus(a.titleId, a.wert, t), m = _chronikMonat(a.titleId);
    const sid = sids.find(id => seasonTitles(id).awarded.length), T = seasonTitles(sid);
    const eigen = pid => new Set(matches.filter(x => seasonOf(x.created_at).id === sid
      && [x.a1, x.a2, x.b1, x.b2].includes(pid)).map(x => tagKey(mts(x)))).size;
    const frei = {v:SEASON_TITLES_FREEZE_V, days:T.days, matches:T.matches, champ:T.champ,
      awarded:T.awarded.map(x => { const y = Object.assign({}, x); delete y.tage; return y; }), empty:T.empty, zuWenig:T.zuWenig};
    const s0 = seasons; let eingefroren = null;
    try { seasons = [{id:sid, titles:frei}]; _cache._seasonTitles = {}; eingefroren = seasonTitles(sid).awarded; }
    finally { seasons = s0; _cache._seasonTitles = {}; }
    return {voll:roh(undefined), drei:roh(3), sieben:roh(7), zwei:roh(2), eins:roh(1),
      soll2:Math.max(1, Math.round(Math.sqrt(2 / 3) * 10 * chronikHalbierungenJeSigma(m.aus) * chronikUeber(a.titleId, a.wert))),
      punkte:chronikPunkte(a.titleId, a.wert, 1) === CHRONIK_GRUNDWERT + roh(1),
      tafel:T.awarded.every(x => x.tage === eigen(x.pid)),
      frost:!!eingefroren && eingefroren.every(x => x.tage === eigen(x.pid))};})()`);
  ok(r.voll === r.drei && r.drei === r.sieben && r.zwei === r.soll2 && r.eins < r.zwei && r.zwei < r.voll && r.punkte,
    `Der Bonus einer Monatschronik zählt ab drei eigenen Spieltagen voll, darunter nach der Wurzel ihres Anteils (${r.fehler || JSON.stringify(r)})`);
  ok(r.tafel && r.frost,
    `Jeder Eintrag der Tafel trägt die eigenen Spieltage seines Halters, auch aus einer Tafel, die ohne sie eingefroren wurde (${r.fehler || JSON.stringify(r)})`);
}

// Der Satz nennt, wer vorn liegt. Stand der Führende in Team B, nannte er
// den anderen.
{ const letzte = Math.max(...L.matches.map(m => new Date(m.created_at).getTime())); stand(Infinity, letzte + 36e5); }
const duellS = J(`(function(){
  const alt = matches, l = [...alt].sort((x, y) => mts(x) - mts(y)), ende = mts(l[l.length - 1]), [a, c, e, b] = activePlayers().map(x => x.id).sort().slice(0, 4);
  const vorlage = {A:l.filter(m => m.winner === 'A').pop(), B:l.filter(m => m.winner === 'B').pop()};
  try {
    matches = l.filter(m => !(matchOf(a, m) && matchOf(b, m))).concat(Array.from({length:50}, (_, i) => ({...vorlage[i % 5 < 3 ? 'B' : 'A'], id:'duell' + i,
      a1:b, a2:c, b1:a, b2:e, deltas:{}, created_at:new Date(ende - (50 - i) * 6e4).toISOString()}))).sort((x, y) => mts(x) - mts(y));
    invalidateCache();
    const s = _buildStories().find(x => x.id === 'rivalry_milestone_' + a + '|' + b + '_50');
    return {satz:s ? s.desc : '', soll:'30:20 für ' + pmap()[a].name + '.'};
  } finally { matches = alt; invalidateCache(); }
})()`);
ok(String(duellS.satz).endsWith(duellS.soll), 'Der Satz eines runden Duells nennt den, der vorn liegt, egal in welchem Team: ' + JSON.stringify(duellS));

// Die Bilanz unter einem runden Duell zählt bis zu diesem Satz, auch wenn
// die beiden seitdem weiter gegeneinander spielten.
const duellK = J(`(function(){
  const p = activePlayers().map(x => x.id), gegen = (a, b) => matches.filter(m => matchOf(a, m) && matchOf(b, m) && won(a, m) !== won(b, m)).sort((x, y) => mts(x) - mts(y));
  let paar = null; p.forEach((a, i) => p.slice(i + 1).forEach(b => { const l = gegen(a, b); if(!paar || l.length > paar.l.length) paar = {a, b, l}; }));
  const n = Math.floor(paar.l.length / 2), html = _newsCardHtmlM2({id:'duell_probe', cat:'rivalry', ic:'swords', title:'Duell', desc:'', when:new Date(mts(paar.l[n - 1])),
    dataRef:{type:'rivalry_milestone', a:paar.a, b:paar.b, n}}, false, false, '');
  const z = ((html.match(/class="nf-bil-z">([^]*?)<\\/div>/) || [])[1] || '').match(/<b>\\d+/g) || [];
  return {n, heute:paar.l.length, summe:z.reduce((s, x) => s + +x.slice(3), 0)};
})()`);
ok(duellK.n > 3 && duellK.heute > duellK.n && duellK.summe === duellK.n,
    'Die Karte eines runden Duells zählt die Bilanz bis zu diesem Satz, nicht bis heute: ' + JSON.stringify(duellK));

console.log(fails ? `\n${fails} von ${checks} CHECKS FEHLGESCHLAGEN` : `\nALLE ${checks} CHECKS BESTANDEN`);
process.exit(fails ? 1 : 0);
