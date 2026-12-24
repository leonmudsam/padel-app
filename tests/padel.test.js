// Die Padel-Logik [§1.3]: Sätze, Games, Sieger, Zu Null, Tiebreak, das
// Gewicht einer Partie in der Elo, die Satz-Eingabe und die Regeln, wann der
// Feed überhaupt etwas erzählt. Rechnet ohne Browser (tests/runtime.js) und
// mit gebauten Fällen, nicht mit der Testliga: jede Zusicherung soll eine
// Regel festhalten, die man in einem Satz sagen kann.
const {K, setNow} = require('./runtime.js').createRuntime();
let checks = 0, fails = 0;
const ok = (c, msg) => { checks++; if(!c) fails++; console.log((c ? '  ok  ' : '  ✗   ') + msg); };
const J = s => JSON.parse(K(`JSON.stringify(${s})`));
const aus = (saetze) => J(`(()=>{const p=saetzeAuswerten(${JSON.stringify(saetze)});return {w:p.winner,sa:p.setsA,sb:p.setsB,ga:p.gamesA,gb:p.gamesB,
  zn:p.zuNull,db:p.doppelBagel,wende:p.wende,tb:p.entscheidTb,knapp:p.knapp,deutlich:p.deutlich,f:p.fehler,bA:p.bagelsA};})()`);
const S = (a, b, art = 'n') => ({a, b, art});

// ── Sieger, Sätze, Games ──────────────────────────────────────────────
let p = aus([S(6,4), S(6,3)]);
ok(p.w === 'A' && p.sa === 2 && p.sb === 0 && p.ga === 12 && p.gb === 7, '6:4 6:3 → A gewinnt 2:0, 12:7 Games');
ok(p.zn === false && p.deutlich === false, 'Zu Null heißt ein Satz 6:0: 6:4 6:3 ist es nicht und auch nicht deutlich');
p = aus([S(6,0)]);
ok(p.w === 'A' && p.zn === true && p.db === false && p.bA === 1, 'Ein einzelner Satz 6:0 ist zu Null, aber kein Doppel-Bagel');
p = aus([S(6,0), S(6,0)]);
ok(p.db === true && p.zn === true, '6:0 6:0 ist ein Doppel-Bagel');
p = aus([S(3,0), S(3,0), S(3,0)]);
ok(p.w === 'A' && p.sa === 3 && p.zn === false && p.db === false, 'Kurzsätze 3:0 3:0 3:0: 3:0 in Sätzen, aber kein Satz zu Null');
p = aus([S(6,4)]);
ok(p.knapp === true && aus([S(1,0)]).knapp === false && aus([S(6,2)]).deutlich === true,
  'Je Satz: 6:4 ist knapp, ein kurzer 1:0 nicht, 6:2 ist deutlich');
p = aus([S(4,6), S(6,4), S(10,8,'mtb')]);
ok(p.w === 'A' && p.ga === 11 && p.gb === 10 && p.wende && p.tb && p.knapp,
  '4:6 6:4 10:8 (Match-Tiebreak): A gewinnt, der MTB zählt als ein Game, Wende und Tiebreak-Krimi');
p = aus([S(7,6,'tb')]);
ok(p.w === 'A' && p.tb === true, 'Ein einziger Satz 7:6 ist im Tiebreak entschieden');
p = aus([S(6,4), S(3,3,'open')]);
ok(p.w === 'A' && p.sa === 1 && !p.f, 'Ein offener Satz zählt nicht als Satz, die Partie ist trotzdem entschieden');
p = aus([S(5,6,'open'), S(4,2,'open')]);
ok(p.w === 'A' && p.sa === 0 && p.sb === 0 && !p.f, 'Nur offene Sätze (die Zeit war um): es entscheiden die Games, 9:8 für A');
p = aus([S(3,3,'open')]);
ok(p.w === null && !!p.f, 'Ein einzelner offener Satz im Gleichstand hat keinen beendeten Satz und lässt sich nicht speichern');
// 2:2 in Sätzen und 19:19 in Games: vier Sätze derselben Teams, nur zum
// Spaß. Die Eingabe wies das als Fehler ab, und der vierte Satz musste
// einzeln nachgetragen werden.
p = aus([S(6,2), S(2,6), S(7,5), S(4,6)]);
ok(p.w === null && p.sa === 2 && p.sb === 2 && p.ga === 19 && p.gb === 19 && !p.f,
  `Ein Gleichstand in Sätzen und Games lässt sich speichern, ohne Sieger (${p.f || 'kein Fehler'})`);
// Gleich viele Sätze heißt unentschieden, auch wenn die Games einen
// Vorsprung haben: vorher entschieden bei 1:1 oder 2:2 die Games, und ein
// 6:2 4:6 hieß „gewinnen das Match 1:1". Erst 2:1 oder 3:2 hat einen Sieger.
p = aus([S(6,2), S(4,6)]);
ok(p.w === null && p.sa === 1 && p.sb === 1 && p.ga === 10 && p.gb === 8 && !p.f,
  `1:1 in Sätzen bleibt ohne Sieger, auch bei 10:8 Games (${p.w})`);
p = aus([S(6,2), S(2,6), S(7,5), S(4,6), S(5,2,'open')]);
ok(p.w === null && p.sa === 2 && p.sb === 2 && !p.f,
  `2:2 und ein offener Satz mit Vorsprung bleibt ohne Sieger (${p.w})`);
p = aus([S(6,2), S(2,6), S(7,5), S(4,6), S(6,4)]);
ok(p.w === 'A' && p.sa === 3 && p.sb === 2, 'Erst ein 3:2 in Sätzen hat wieder einen Sieger');
p = aus([S(1,6), S(6,4), S(6,4)]);
ok(p.w === 'A' && p.wende, 'Ein 2:1 nach verlorenem ersten Satz ist ein Sieg und eine Wende');

// ── Die Satz-Eingabe liest die Art selbst ────────────────────────────
const liste = st => J(`satzListe(${JSON.stringify(st)}).map(s=>s.art).join(',')`);
ok(liste({saetze:[{a:'6',b:'4'},{a:'4',b:'6'},{a:'10',b:'7'}]}) === 'n,n,mtb', 'Nach 1:1 ist ein Satz ab 10 ein Match-Tiebreak');
ok(liste({saetze:[{a:'10',b:'8'}]}) === 'n', 'Ein erster Satz bis 10 bleibt ein normaler (langer) Satz');
ok(liste({saetze:[{a:'7',b:'6'},{a:'3',b:'3'},{a:'',b:''}]}) === 'tb,open', '7:6 ist ein Tiebreak, Gleichstand offen, leere Zeilen fallen weg');
ok(J(`satzAuswertung({saetze:[{a:'4',b:'2'}]}).winner`) === 'A', 'Jedes Ergebnis lässt sich eintragen, auch ein Kurzsatz 4:2');

// ── Das Gewicht: der Weg bis zum Sieg ────────────────────────────────
const gw = sets => J(`partieGewicht({sets:${JSON.stringify(sets)},set_kind:${JSON.stringify(sets.map(() => 'n'))},winner:'A'})`);
ok(gw([[6,4]]) > gw([[3,0]]) && gw([[6,0]]) > gw([[2,0]]), 'Ein Satz bis 6 wiegt mehr als ein Kurzsatz bis 3 oder 2');
ok(Math.abs(gw([[6,0]]) - gw([[6,4]])) < 1e-9, '6:0 und 6:4 wiegen gleich lang — wie knapp, sagt die MoV');
ok(Math.abs(gw([[6,4]]) - 1) < 1e-9 && gw([[7,6]]) > 1, 'Ein Satz bis 6 ist das volle Gewicht, ein 7:6 etwas mehr');

// ── Elo: längere Partien geben mehr ──────────────────────────────────
K(`players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];0`);
const delta = sets => J(`(()=>{const m={id:'x',a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
  ...partieFelder(${JSON.stringify(sets.map(([a, b]) => ({a, b, art:'n'})))}),created_at:'2026-08-10T18:00:00Z'};
  matches=[m];invalidateCache();return simulateEloWithSliders([m]).history[0].deltas.p1;})()`);
const d64 = delta([[6,4]]), d30 = delta([[3,0]]), d60 = delta([[6,0]]), d2 = delta([[6,4],[6,3]]);
ok(d64 > d30, `6:4 bringt mehr Elo als 3:0 (${d64} gegen ${d30})`);
ok(d60 >= d64, `6:0 bringt mindestens so viel wie 6:4 (${d60} gegen ${d64})`);
ok(d2 > d64, `Zwei Sätze bringen mehr als einer (${d2} gegen ${d64})`);

// ── Der Feed in einer leeren und einer ruhenden Liga ─────────────────
setNow(new Date(2026, 7, 26, 16, 0).getTime());
ok(J(`(()=>{matches=[];invalidateCache();return _buildStories().length;})()`) === 0, 'Eine Liga ohne Partie bekommt keine einzige Story');
const ambient = tageHer => J(`(()=>{const t=Date.now()-${tageHer}*86400000;
  matches=Array.from({length:12},(_,i)=>({id:'a'+i,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:6,b:i%3,art:'n'}]),deltas:{p1:5,p2:5,p3:-5,p4:-5},exp_a:.5,created_at:new Date(t-(11-i)*3600000).toISOString()}));
  invalidateCache();_cache._stories=[];return _buildStories().filter(s=>String(s.id).startsWith('ambient_')).map(s=>s.id);})()`);
// Letzte Partie am 21.08.; Fun Facts gibt es bis drei Tage danach (22.–24.),
// am 25. und 26. nicht mehr.
const ruhig = ambient(5);
ok(ruhig.length > 0 && ruhig.every(id => id < 'ambient_2026-08-25'),
  'Mehr als drei Tage nach der letzten Partie kommt kein Fun Fact mehr: ' + ruhig.join(', '));
ok(J(`AMBIENT_RUHE_TAGE`) === 3, 'Die Ruhezeit der Fun Facts sind drei Tage');

// ── Auszeichnungen ───────────────────────────────────────────────────
const zaehl = (id, sets) => J(`(()=>{const m={id:'b',a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
  ...partieFelder(${JSON.stringify(sets)}),exp_a:.5,created_at:'2026-08-10T18:00:00Z'};
  return BADGES.find(b=>b.id==='${id}').count('p1',[m]);})()`);
ok(zaehl('perfect_win', [S(6,0)]) === 1 && zaehl('perfect_win', [S(6,1)]) === 0 && zaehl('perfect_loss', [S(0,6)]) === 1,
  'Bagel serviert heißt ein Satz zu Null (6:0), 6:1 reicht nicht; 0:6 ist Bagel kassiert');
ok(J(`BG.serien.join(',')`) === '5,7,10,15' && J(`BG.elo.join(',')`) === '75,150,300',
  'Serien 5/7/10/15 Sätze, Saison-Elo 75/150/300 für Aufsteiger, Dominator und Dynastie');
ok(J(`['dynasty_600','dominator_400','streak15','streak20'].every(id=>rarityOf(id)==='legendary') && rarityOf('perfect_win')==='rare'
  && RARITY_ORDER.every(k=>BADGES.filter(b=>rarityOf(b.id)===k).length===RARITY_META[k].total)`),
  'Die Klassen stimmen mit den Zählern überein, Dynastie und Dominator sind legendär');
ok(J(`BADGES.every(b=>!/Partie/.test(b.desc))`), 'Keine Auszeichnung spricht noch von Partien');
ok(J(`(()=>{rankMetric='elo';return /data-postoggle="reves" class="on"/.test(vPositions());})()`),
  'Der Seiten-Reiter öffnet auf Revés, der linken Seite');
ok(J(`(()=>{const m={id:'mx',a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
  ...partieFelder([{a:6,b:4,art:'n'}]),exp_a:.5,created_at:'2026-08-10T18:00:00Z'};
  matches=[m,{...m,id:'my',...partieFelder([{a:3,b:6,art:'n'}]),created_at:'2026-08-10T18:30:00Z'},
    {...m,id:'mz',...partieFelder([{a:6,b:2,art:'n'}]),created_at:'2026-08-10T19:00:00Z'}];invalidateCache();
  const s=playerStats('p1',matches);return s.matchW===1&&s.matchL===0&&s.wins===2&&s.losses===1;})()`),
  'Drei Sätze derselben Paare sind ein Match: 2:1 in Sätzen, 1:0 in Matches');
ok(J(`(()=>{const m={id:'r1',a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
  ...partieFelder([{a:4,b:6,art:'n'}]),exp_a:.5,created_at:'2026-08-10T18:00:00Z'};
  const w=x=>({...m,...partieFelder([{a:6,b:3,art:'n'}]),...x});
  matches=[m,w({id:'r2',created_at:'2026-08-10T18:30:00Z'})];invalidateCache();
  const inEinem=BADGES.find(b=>b.id==='revanchist').count('p1',matches);
  matches=[m,w({id:'r3',created_at:'2026-08-12T18:00:00Z'})];invalidateCache();
  const naechstes=BADGES.find(b=>b.id==='revanchist').count('p1',matches);
  return inEinem===0&&naechstes===1;})()`),
  'Revanchist heißt das nächste Match gegen dasselbe Paar gewonnen, ein 1:1 im selben Match zählt nicht');
ok(zaehl('nail_biter', [S(4,6), S(6,4), S(10,8,'mtb')]) === 1, 'Ein Sieg im Match-Tiebreak ist ein Zittersieg');
ok(zaehl('wall_badge', [S(4,6), S(6,3), S(6,2)]) === 1 && zaehl('wall_badge', [S(4,6), S(6,3)]) === 0,
  'Satzrückstand gedreht ist „Die Wende", ein 1:1 nicht');

// ── Das Insignium auf Padel-Volumen ──────────────────────────────────
ok(J(`INSIGNIEN.map(x=>x.min).join(',')`) === '0,400,800,1200,1700,2500,3200',
  'Die Stufen: Reif 0, Schildring 400, Volutenkranz 800, Zierkranz 1200, Lorbeerreif 1700, Kronenreif 2500, Ordensstern 3200');
ok(J(`insigniumGradSchwellen(4).join(',')`) === '1700,1900,2200' && J(`insigniumGradSchwellen(6).join(',')`) === '3200,3600,4000',
  'Die Grade: Lorbeerreif 1700/1900/2200, Ordensstern 3200/3600/4000');
ok(J('insigniumStufeVon(399)') === 0 && J('insigniumStufeVon(400)') === 1 && J('insigniumStufeVon(3199)') === 5,
  'Die Grenzen liegen genau auf den Schwellen');

// ── Das Blatt der Auszeichnungen: Paare, die einmaligen oben ─────────
// Jede Reihe des Blatts ist ein Paar derselben Klasse, das zusammengehört
// (Drive neben Revés, Player of the Day neben Comeback-Tag), und oben in
// jeder Klasse stehen die einmaligen. Vorher folgte das Blatt der
// Reihenfolge, in der eine Auszeichnung in BADGES ergänzt wurde: Allwetter
// stand ganz unten bei den seltenen, Einmaliges zwischen Mehrfachem. Jede
// Klasse hat ihr eigenes Raster, sonst verschöbe eine ungerade Klasse alle
// Paare darunter.
const _folge = J(`(()=>{
  const alle = BADGES.map(b => b.id), flach = BADGE_FOLGE.flat(), f = [];
  alle.forEach(id => { const n = flach.filter(x => x === id).length; if(n !== 1) f.push(id + ' steht ' + n + '×'); });
  flach.forEach(id => { if(alle.indexOf(id) < 0) f.push(id + ' gibt es nicht'); });
  BADGE_FOLGE.forEach(p => { if(p.length !== 2 || rarityOf(p[0]) !== rarityOf(p[1])) f.push(p.join('/') + ' ist kein Paar einer Klasse'); });
  RARITY_ORDER.forEach(r => {
    const reihen = BADGE_FOLGE.filter(p => rarityOf(p[0]) === r);
    const e = reihen.map(p => p.filter(id => badgeEinmalig(id)).length);
    e.forEach((n, i) => { if(n && e.slice(0, i).some(m => m < 2)) f.push(r + ': ' + reihen[i].join('/') + ' steht unter Mehrfachem'); });
    reihen.forEach(p => { if(badgeEinmalig(p[1]) && !badgeEinmalig(p[0])) f.push(p.join('/') + ': die einmalige rechts'); });
  });
  const _p = players, _m = matches, _s = seasons;
  players = [{id:'b1', name:'Leon', hidden:false, elo:0, drive:.5}]; matches = []; seasons = []; invalidateCache();
  let h = ''; const _os = openSheet; openSheet = x => { h = String(x); };
  try { showPlayerBadges('b1'); } finally { openSheet = _os; players = _p; matches = _m; seasons = _s; invalidateCache(); }
  const ids = [...h.matchAll(/data-bid="([^"]*)"/g)].map(m => m[1]);
  if(ids.join() !== flach.join()) f.push('Blatt: ' + ids.slice(0, 6).join());
  const gitter = (h.match(/class="bsh-grid"/g) || []).length;
  if(gitter !== RARITY_ORDER.length) f.push('Blatt: ' + gitter + ' Raster statt ' + RARITY_ORDER.length);
  return f;
})()`);
ok(_folge.length === 0, 'Im Blatt der Auszeichnungen je Klasse ein Raster, jede Reihe ein Paar derselben Klasse, die einmaligen oben, keine fehlt: '
  + (_folge.join(' · ') || 'alle'));

// ── Der erste Tag: keine Woche, keine leere Ansicht ──────────────────
// Eine Liga mit einem Spieler und ohne Partie, wie nach dem Anlegen. Jede
// Ansicht trägt dann eine Vorschau statt „noch keine Daten".
K(`players=[{id:'p1',name:'Leon',hidden:false,elo:0,drive:.5}];matches=[];seasons=[];invalidateCache();0`);
const ANSICHTEN = {
  'Liga Saison': "period='season';_vRankingCore()", 'Liga Tag': "period='day';_vRankingCore()",
  'Ewige Tafel': "period='all';_vRankingCore()", 'Awards': "awView='awards';vAwards()",
  'Rekorde': "awView='rekorde';vAwards()", 'Chronik': "awView='chronik';vAwards()",
  'Seiten': "rankMetric='drive';vPositions()", 'Teams': 'vTeams()', 'Verlauf': 'vHistory()',
};
const html = {};
for(const [n, c] of Object.entries(ANSICHTEN)) html[n] = K(c);
const ohne = Object.keys(html).filter(n => !html[n].includes('class="erklaer"'));
ok(!ohne.length, 'Jede Ansicht der leeren Liga trägt eine Vorschau' + (ohne.length ? ': fehlt in ' + ohne.join(', ') : ''));
ok(!/data-awperiod="week"/.test(html['Awards']), 'Ohne Spieltag bieten die Awards nur die Saison');
ok(/data-period="season"[\s\S]*data-period="week"[\s\S]*data-period="day"[\s\S]*data-period="all"/.test(html['Liga Saison']),
  'Die Liga bietet Saison, Woche, Tag und Gesamt in dieser Reihenfolge');
ok((html['Awards'].match(/class="aw-trophy/g) || []).length >= 30,
  'Die Awards zeigen ohne Partie die ganze Vitrine, jede Kachel noch niemandes');
ok((html['Rekorde'].match(/class="rek offen"/g) || []).length === J('CHRONICLES.length'),
  'Die Rekorde zeigen ohne Halter jeden Rekord als offene Karte');
ok((html['Chronik'].match(/class="rek offen"/g) || []).length === J('SEASON_TITLES.length'),
  'Die Chronik zeigt vor dem ersten Monat jede Monatschronik mit ihrer Bedingung');
ok(!/id="addPlayerBtn" style="margin-top:14px"/.test(html['Liga Saison'] + html['Ewige Tafel'])
  && html['Liga Saison'].includes('knopf-wort'), '„Spieler anlegen" ist nur so breit wie sein Wort und liegt nicht unter dem Plus');
ok(J(`(()=>{period='day';players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));
  const m={id:'d',a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:6,b:3,art:'n'}]),deltas:{p1:5,p2:5,p3:-5,p4:-5},exp_a:.5,created_at:new Date(Date.now()-3600000).toISOString()};
  matches=[m,{...m,id:'e',created_at:new Date(Date.now()-1800000).toISOString()},{...m,id:'f',created_at:new Date(Date.now()-900000).toISOString()}];invalidateCache();
  const h=_vRankingCore();return h.includes('Player of the Day') && h.includes('nw-name');})()`),
  'Spieler des Tages mit gewonnenen Sätzen, dieselbe Schwelle wie die Auszeichnung');
ok(J(`(()=>{matches=matches.slice(0,2);invalidateCache();const zwei=_vRankingCore().includes('nw-name');
  matches=matches.slice(0,1);invalidateCache();return zwei && !_vRankingCore().includes('nw-name');})()`),
  'Zwei gewonnene Sätze reichen für den Spieler des Tages, einer nicht: an einem Tag mit drei langen Sätzen hätte sonst niemand drei');


// ── Jeder Satz ist eine eigene Rechnung ──────────────────────────────
// Drei Sätze als eine Partie gegen dieselben drei Sätze einzeln. Gleich bis
// auf den Seitenbonus: das Seitenprofil zählt Partien und lernt zwischen
// zwei einzeln eingetragenen Sätzen dazu, innerhalb einer Partie nicht.
const satzLauf = liste => J(`(()=>{players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
  matches=${JSON.stringify(liste)}.map((s,i)=>({id:'s'+i,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder(s.map(([a,b])=>({a,b,art:satzArt([a,b])}))),created_at:new Date(Date.UTC(2026,7,10,18,i)).toISOString()}));
  invalidateCache();const sim=simulateEloWithSliders(matches);
  return {elo:sim.elo, je:((sim.history[0].breakdowns.p3||{}).saetze||[]).map(b=>b.delta)};})()`);
const eine = satzLauf([[[5,7],[6,4],[7,5]]]), drei = satzLauf([[[5,7]],[[6,4]],[[7,5]]]);
ok(['p1','p2','p3','p4'].every(id => Math.abs(eine.elo[id] - drei.elo[id]) <= 2),
  `Drei Sätze als eine Partie geben die Elo von drei einzeln eingetragenen (${eine.elo.p1}/${eine.elo.p3} gegen ${drei.elo.p1}/${drei.elo.p3})`);
ok(eine.je.length === 3 && eine.je[0] > 0 && eine.je[1] < 0 && eine.je[2] < 0,
  `Wer einen Satz gewinnt, bekommt dafür Elo, auch in der verlorenen Partie (${eine.je.join(' ')})`);
ok(J(`(()=>{const t=partieTeile({sets:[[6,4],[3,3]],set_kind:['n','open']});return t.length===1&&t[0].winner==='A';})()`),
  'Ein offener Satz im Gleichstand hat keinen Sieger und bewegt keine Elo');
ok(J(`(()=>{players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));matches=[];invalidateCache();
  const c=computeMatch([{id:'p1',pos:'reves'},{id:'p2',pos:'drive'}],[{id:'p3',pos:'reves'},{id:'p4',pos:'drive'}],
    partieFelder([{a:5,b:7,art:'n'},{a:6,b:4,art:'n'},{a:7,b:5,art:'n'}]));
  return c.saetze.p1.length===3 && c.saetze.p1.reduce((x,y)=>x+y,0)===c.res.p1;})()`),
  'Die Vorschau beim Eintragen nennt die Elo je Satz, und sie ergibt die Summe');

// ── Die Staffel der Liga und der Ausgleich im Tiebreak ───────────────
const st = sets => Math.round(gw(sets) * 1000) / 10;
ok(st([[1,0]]) === 10 && st([[2,0]]) === 25 && st([[3,1]]) === 40 && st([[5,4]]) === 80 && st([[6,0]]) === 100 && st([[6,4]]) === 100,
  `Staffel nach der Spielzeit: 1:0 10 %, bis 2 25 %, 3:x 40 %, 5:x 80 %, 6:x 100 % (${st([[1,0]])}, ${st([[2,0]])}, ${st([[3,1]])}, ${st([[5,4]])}, ${st([[6,4]])})`);
ok(st([[7,5]]) === 130 && st([[7,6]]) === 130 && st([[8,6]]) === 150 && st([[12,10]]) === 150,
  `Über sechs: 7:5 und 7:6 130 %, ab 8:6 höchstens 150 % (${st([[7,5]])}, ${st([[8,6]])}, ${st([[12,10]])})`);
// Eine Stunde mit langen Sätzen bringt so viel wie eine mit kurzen. Die
// zwei Spieltage der Liga mit ihren Reglern, nur die Staffel aus dem Code:
// am 11.11. zwanzig Sätze bis 2 in zwei Stunden, am 19.11. 7:6, 7:5 und
// 6:1 in anderthalb. Mit der alten Staffel bekam der Sieger auf dem Platz
// am zweiten 1,35 Elo je Minute, am ersten 2,27.
const _stunde = J(`(()=>{const _m=matches,_p=players,_s=seasons,_c=cfg;
  cfg={k_factor:40,start_elo:0,risk_split:0,pos_swing:0.1,win_boost:1.08,mov_max_boost:0.5,mov_loss_damp:0.5,match_bonus:0,
    low_elo_loss_damp:0,exp_protect_max:0.1,underdog_elo_max:0.5,underdog_games_max:0.3,new_player_mult:1.5,
    new_player_mid_mult:1.2,veteran_damp:0.5,tb_ausgleich:0.5};
  players=['P1','P2','P3','P4','P5','P6','P7'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
  const A=(a1,a2,b1,b2,s,t,art)=>({a1,a2,b1,b2,s,t,art:art||'n'});
  const l=[A('P6','P2','P7','P5',[1,2],'11T15:42'),A('P6','P2','P7','P5',[1,2],'11T15:58'),A('P6','P2','P7','P5',[2,0],'11T15:59'),
    A('P6','P2','P7','P5',[1,2],'11T16:00'),A('P6','P2','P7','P5',[0,2],'11T16:01'),A('P6','P2','P1','P4',[0,2],'11T16:18'),
    A('P6','P2','P1','P4',[0,2],'11T16:19'),A('P6','P2','P1','P4',[2,1],'11T16:20'),A('P7','P5','P1','P4',[0,2],'11T16:21'),
    A('P7','P5','P1','P4',[2,1],'11T16:22'),A('P7','P5','P1','P4',[0,2],'11T16:23'),A('P7','P5','P1','P4',[2,1],'11T16:24'),
    A('P7','P5','P1','P4',[1,2],'11T16:25'),A('P6','P2','P1','P4',[2,1],'11T16:37'),A('P6','P2','P7','P5',[2,1],'11T16:53'),
    A('P6','P2','P1','P4',[0,2],'11T16:54'),A('P6','P2','P1','P4',[2,1],'11T16:55'),A('P6','P2','P1','P4',[2,1],'11T16:56'),
    A('P5','P7','P1','P4',[0,2],'11T16:58'),A('P6','P2','P1','P4',[4,5],'11T17:27'),
    A('P7','P5','P3','P4',[7,6],'19T18:46','tb'),A('P7','P5','P3','P4',[5,7],'19T18:47'),A('P7','P5','P3','P4',[1,6],'19T18:48')];
  matches=l.map((x,i)=>Object.assign({id:'h'+i,a1:x.a1,a2:x.a2,b1:x.b1,b2:x.b2,a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    created_at:'2026-11-'+x.t+':00Z'},partieFelder([{a:x.s[0],b:x.s[1],art:x.art}])));
  invalidateCache();
  const h=simulateEloWithSliders(matches).history;
  const sieger=(von,bis)=>{const v=h.slice(von,bis).flatMap(x=>Object.values(x.deltas).filter(d=>d>0));return v.reduce((a,b)=>a+b,0)/v.length;};
  const r={kurz:sieger(0,20)/(120/20), lang:sieger(20,23)/(90/3)};
  matches=_m;players=_p;seasons=_s;cfg=_c;invalidateCache();
  return r;})()`);
const _quote = _stunde.lang / _stunde.kurz;
ok(_quote >= 0.8 && _quote <= 1.25,
  `Eine Minute auf dem Platz bringt dem Sieger in langen Sätzen so viel wie in kurzen (${_stunde.lang.toFixed(2)} gegen ${_stunde.kurz.toFixed(2)} Elo je Minute, ${Math.round(_quote * 100)} %)`);
// Der Zuschlag für weniger Gespielte lässt sich bis 100 % stellen: der
// Regler endete bei 30 %, und mehr ließ sich in der Liga nicht einstellen,
// obwohl die Rechnung keine Grenze kennt.
const _udRegler = String(K(`(()=>{const _m=matches,_p=players,_s=seasons;players=[];matches=[];seasons=[];invalidateCache();
  settingsUnlocked=true;const h=vSettings();settingsUnlocked=false;matches=_m;players=_p;seasons=_s;invalidateCache();return h;})()`)).match(/id="cfgUdGames"[^>]*/);
ok(!!_udRegler && /\smin="0"/.test(_udRegler[0]) && /\smax="100"/.test(_udRegler[0]),
  `Der Regler „Weniger gespielt“ reicht von 0 bis 100 % (${_udRegler ? _udRegler[0] : 'fehlt'})`);
// Das Zahnrad öffnet die Einstellungen ohne Passwort: Sicherung,
// Erklärkarten und der Stand der App gehören jedem Gerät. Nur das
// Feintuning (Regler, Neuberechnen, Einblenden) steht hinter dem Schloss.
// Vorher führte das Zahnrad direkt zur Passwortabfrage.
const _einst = J(`(()=>{const f=h=>({sich:/Sicherung und Export/.test(h), erkl:/Erklärkarten/.test(h), stand:/Stand der App/.test(h),
    tuer:/id="feintuningBtn"/.test(h), regler:/id="cfgK"/.test(h), neu:/id="recalcBtn"/.test(h),
    folge:h.indexOf('Stand der App') >= 0 && h.indexOf('Stand der App') < h.indexOf('Feintuning')});
  settingsUnlocked=false; const zu=f(vSettings()); settingsUnlocked=true; const auf=f(vSettings()); settingsUnlocked=false;
  return {zu, auf, zahnrad:!/openSettingsLock/.test(String(document.getElementById('settingsBtn').onclick))};})()`);
ok(_einst.zu && _einst.zu.sich && _einst.zu.erkl && _einst.zu.stand && _einst.zu.tuer && !_einst.zu.regler && !_einst.zu.neu && _einst.zu.folge
   && _einst.auf.regler && _einst.auf.neu && !_einst.auf.tuer && _einst.auf.folge && _einst.zahnrad,
  `Das Zahnrad öffnet Sicherung, Erklärkarten und Stand der App ohne Passwort, darunter das Feintuning hinter dem Schloss (${JSON.stringify(_einst)})`);
const satzDelta = (a, b) => J(`(()=>{players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
  const m={id:'t',a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:${a},b:${b},art:satzArt([${a},${b}])}]),created_at:'2026-08-10T18:00:00Z'};
  matches=[m];invalidateCache();const d=simulateEloWithSliders([m]).history[0].deltas;return [d.p1,d.p3];})()`);
const [w64, l64] = satzDelta(6, 4), [w76, l76] = satzDelta(7, 6);
ok(w76 > w64, `Der Sieger eines 7:6 bekommt mehr als der eines 6:4 (${w76} gegen ${w64})`);
ok(l76 > l64, `Der Verlierer eines 7:6 verliert weniger als der eines 6:4, der Ausgleich im Tiebreak (${l76} gegen ${l64})`);

// ── Ein Satz ist eine Partie, mehrere Sätze sind eine Begegnung [§1.3] ─
// Drei Sätze auf einmal geben drei Zeilen, wie drei einzeln gespeicherte.
// B gewinnt den ersten, A den zweiten und dritten: drei Partien in Verlauf
// und Statistik, und über alle drei eine Begegnung 2:1 für A mit Wende —
// gewertet einmal, an ihrem letzten Satz. Die Datenbank ist eine Attrappe.
K(`(()=>{const ok=()=>{const c=new Proxy(function(){},{get(_,p){if(p==='then')return (a,b)=>Promise.resolve({error:null,data:null}).then(a,b);return c;},apply(){return c;}});return c;};
  sb.from=()=>ok();toast=()=>{};neuZeichnen=()=>{};0})()`);
K(`players=['p1','p2','p3','p4','p5'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];matches=[];invalidateCache();0`);
setNow(new Date(2026, 7, 26, 18, 0).getTime());
const eintrag = J(`(()=>{const c=computeMatch([{id:'p1',pos:'reves'},{id:'p2',pos:'drive'}],[{id:'p3',pos:'reves'},{id:'p4',pos:'drive'}],
  partieFelder([{a:4,b:6,art:'n'},{a:6,b:3,art:'n'},{a:3,b:3,art:'open'},{a:6,b:2,art:'n'}]));
  return c.je.map(x=>({s:x.zeile.sets.length,w:x.zeile.winner,d:x.res.p1}));})()`);
ok(eintrag.length === 3 && eintrag.every(x => x.s === 1) && eintrag.map(x => x.w).join('') === 'BAA',
  'Drei Sätze auf einmal werden drei Zeilen mit je einem Satz; ein offener Satz im Gleichstand fällt weg');
const zeile = (id, min, a1, a2, b1, b2, a, b) => `{id:'${id}',a1:'${a1}',a2:'${a2}',b1:'${b1}',b2:'${b2}',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
  ...partieFelder([{a:${a},b:${b},art:'n'}]),deltas:{},exp_a:.5,created_at:new Date(2026,7,26,18,${min}).toISOString()}`;
// Einzeln gespeichert, der zweite Satz mit den Teams andersherum eingetragen.
K(`matches=[${zeile('s1', 0, 'p1', 'p2', 'p3', 'p4', 4, 6)},${zeile('s2', 40, 'p3', 'p4', 'p1', 'p2', 3, 6)},${zeile('s3', 80, 'p1', 'p2', 'p3', 'p4', 6, 2)}];invalidateCache();0`);
const bg = J(`(()=>{const b=begegnungAm(matches[2]);return {n:b.n,st:b.setsA+':'+b.setsB,w:b.winner,wende:b.wende,
  erste:begegnungAm(matches[0]).n,zweite:begegnungAm(matches[1]).wende};})()`);
ok(bg.n === 3 && bg.st === '2:1' && bg.w === 'A' && bg.wende,
  `Drei Sätze derselben Paare hintereinander sind eine Begegnung, 2:1 mit Wende (${bg.st}), auch andersherum eingetragen`);
ok(bg.erste === 0 && bg.zweite === false, 'Gewertet wird die Begegnung nur an ihrem letzten Satz, sonst zählte die Wende je Satz');
const r = J(`(()=>{const s=playerStats('p1');return {g:s.games,w:s.wins,wenden:s.wenden,abz:BADGES.find(b=>b.id==='wall_badge').count('p1',matches)};})()`);
ok(r.g === 3 && r.w === 2 && r.wenden === 1 && r.abz === 1,
  `Drei Partien, zwei Siege, eine Wende, einmal „Die Wende" (${r.g}/${r.w}/${r.wenden}/${r.abz})`);
K(`matches=[${zeile('t1', 0, 'p1', 'p2', 'p3', 'p4', 4, 6)},${zeile('t2', 10, 'p1', 'p5', 'p3', 'p4', 6, 1)},${zeile('t3', 20, 'p1', 'p2', 'p3', 'p4', 6, 2)}];invalidateCache();0`);
ok(J(`begegnungAm(matches[2]).n`) === 1, 'Eine andere Partie dazwischen beendet die Begegnung');
K(`matches=[${zeile('u1', 0, 'p1', 'p2', 'p3', 'p4', 4, 6)}];invalidateCache();0`);
setNow(new Date(2026, 7, 26, 18, 40).getTime());
ok(J(`(()=>{const h=anschlussHtml({A1:'p3',A2:'p4',B1:'p1',B2:'p2',saetze:[{a:'3',b:'6'}]});return h.includes('Satz 2')&&h.includes('1:1');})()`),
  'Die Eingabe nennt den Satz der Partie und den Stand danach');
ok(J(`_mergeStorySnapshots([{id:'spiel_weg',dataRef:{matchId:'weg'},when:new Date()},{id:'spiel_u1',dataRef:{matchId:'u1'},when:new Date()}],[],new Date()).map(s=>s.id).join()`)
  === 'spiel_u1', 'Die Story einer gelöschten Partie verschwindet aus dem Feed');

const ANSCHLUSS = (async () => {
  // Eine alte Zeile mit drei Sätzen wird beim Neuberechnen geteilt.
  K(`(()=>{const ok=()=>{const c=new Proxy(function(){},{get(_,p){if(p==='then')return (a,b)=>Promise.resolve({error:null,data:[]}).then(a,b);return c;},apply(){return c;}});return c;};
    sb.from=t=>({update:()=>({eq:async()=>({error:null})}),insert:z=>({select:async()=>({error:null,data:z.map((x,i)=>({...x,id:'neu'+i}))})})});0})()`);
  K(`matches=[{id:'alt',a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:5,b:7,art:'n'},{a:6,b:4,art:'n'},{a:7,b:5,art:'n'}]),deltas:{},exp_a:.5,created_at:new Date(2026,7,26,9,57).toISOString()}];invalidateCache();0`);
  await K(`partienAufteilen()`);
  const t = J(`(()=>{const l=matches.slice().sort((x,y)=>mts(x)-mts(y));return {n:l.length,s:l.map(m=>standFuer(m,true)).join(' '),eins:l.every(m=>partieSaetze(m).length===1),bg:begegnungAm(l[2]).setsA+':'+begegnungAm(l[2]).setsB};})()`);
  ok(t.n === 3 && t.eins && t.bg === '2:1',
    `Eine alte Partie mit drei Sätzen wird in drei Sätze geteilt, als Begegnung weiter 2:1 (${t.n} Zeilen, ${t.bg})`);
})();

// ── Kurze Sätze wiegen nach ihrer Länge, auch in der Neulingsphase ──
ok(J(`(()=>{const _m=matches,_p=players,_s=seasons;players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
  const mk=(i,a,b)=>({id:'k'+i,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a,b,art:'n'}]),created_at:new Date(Date.UTC(2026,7,10,16,i)).toISOString()});
  matches=Array.from({length:8},(_,i)=>mk(i,2,1));invalidateCache();
  const kurz=simulateEloWithSliders(matches).saetzeSeason.p1;
  matches=Array.from({length:2},(_,i)=>mk(i,6,4));invalidateCache();
  const lang=simulateEloWithSliders(matches).saetzeSeason.p1;
  matches=_m;players=_p;seasons=_s;invalidateCache();
  return Math.abs(kurz-2)<0.01 && lang===2;})()`),
  'Acht Sätze bis 2 zählen für die Neulingsphase wie zwei volle Sätze, ein Viertel je Satz');
// Der Zittersieg ist jeder knapp gewonnene Satz: im Tiebreak, mit einem
// Game Vorsprung ab 4:3 oder in der Verlängerung. Vorher nur der Tiebreak,
// und ein 5:4 zählte nicht. Die Verlängerung (ab 8 Games des Siegers)
// ersetzt den Wiederholungstäter und ist selten; Unschlagbar gibt es ab
// drei Sätzen am Tag statt ab fünf.
const zitter = J(`(()=>{const mk=(i,a,b,art)=>({id:'z'+i,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a,b,art:art||satzArt([a,b])}]),exp_a:.5,created_at:new Date(Date.UTC(2026,7,10,16,i)).toISOString()});
  const P=(a,b,art)=>partie(mk(0,a,b,art));
  const zs=[[4,3],[5,4],[6,5],[7,6],[8,6],[3,2],[2,1],[6,4],[7,5],[9,6]].map(([a,b])=>a+':'+b+'='+(P(a,b).zittersieg?1:0)+(P(a,b).lang?'L':'')).join(' ');
  const c=(bid,ms,bis)=>{const b=BADGES.find(x=>x.id===bid);return b?b.count('p1',ms,bis):-1;};
  const verloren=mk(9,4,5);
  const tag=[0,1,2].map(i=>mk(20+i,2,1)).map((m,i)=>({...m,created_at:new Date(Date.UTC(2026,7,3,15,i)).toISOString()}));
  return {zs, nail:c('nail_biter',[mk(1,4,3),mk(2,5,4),mk(3,2,1),mk(4,6,4),verloren]),
    lang:c('long_set',[mk(5,8,6),mk(6,9,7),mk(7,6,4),mk(8,6,8)]),
    unschlagbar:c('unbeatable',tag,Date.UTC(2026,7,5)),
    klasse:rarityOf('long_set'), alt:BADGES.some(x=>x.id==='repeat_score'),
    selten:RARITY_META.rare.total===BADGES.filter(x=>rarityOf(x.id)==='rare').length};})()`);
ok(zitter.zs === '4:3=1 5:4=1 6:5=1 7:6=1 8:6=1L 3:2=0 2:1=0 6:4=0 7:5=0 9:6=0L',
  'Zittersieg ab 4:3 mit einem Game Vorsprung, im Tiebreak und in der Verlängerung; 3:2, 6:4 und 9:6 nicht: ' + zitter.zs);
ok(zitter.nail === 2, `Zittersieg zählt 4:3 und 5:4, nicht 2:1, 6:4 oder ein verlorenes 4:5 (${zitter.nail})`);
ok(zitter.lang === 2 && zitter.klasse === 'rare' && zitter.alt === false && zitter.selten === true,
  `Die Verlängerung zählt gewonnene Sätze ab 8 Games (8:6, 9:7), ist selten und ersetzt den Wiederholungstäter (${zitter.lang}, ${zitter.klasse})`);
ok(zitter.unschlagbar === 1, `Unschlagbar gibt es ab drei Sätzen am Tag ohne Satzverlust (${zitter.unschlagbar})`);

// ── Chronik und Rekorde: jede Schwelle der Rechnung steht im Text ────
// Seit eine Zeile ein Satz ist, stehen die Schwellen in Sätzen; vorher
// nannten die Texte oft andere Zahlen als die Rechnung („die letzten 40"
// bei einem Fenster von zwanzig, „ab 3" bei einem Tor von fünf). Gelesen
// werden die Vergleiche in der eigenen Bedingung, der Stichprobe und der
// Wertfunktion, mit aufgelösten Konstanten (ST_TEIL, ST_TAG, RF …); eine
// Schwelle, die als Bruch im Text steht („zwei Drittel", „3 Siege mehr"
// von fünf), ist ausgenommen.
const _schwelle = J(`(()=>{
  const KONST={ST_TEIL,ST_TAG,ST_TAG_LANG,CHRONIK_MIN_SPIELE,TITLE_MIN_GAMES};
  Object.keys(RF).forEach(k=>KONST['RF.'+k]=RF[k]);
  const aufloesen=src=>{let x=src.replace(/2\\s*\\*\\s*(ST_TEIL|ST_TAG|RF\\.\\w+)/g,(m,k)=>String(2*KONST[k]));
    Object.keys(KONST).sort((a,b)=>b.length-a.length).forEach(k=>{x=x.split(k).join(String(KONST[k]));});return x;};
  const WORT={2:'zwei',3:'drei',4:'vier',5:'fünf',6:'sechs',7:'sieben',8:'acht',9:'neun',10:'zehn',11:'elf',12:'zwölf'};
  const hat=(txt,n)=>{const k=[String(n),String(n).replace('.',',')];if(WORT[n])k.push(WORT[n]);
    if(n>0&&n<1){k.push(String(Math.round(n*1000)/10).replace('.',','));k.push(String(Math.round(n*100)));}
    return k.some(v=>/^[0-9]/.test(v)?new RegExp('(^|[^0-9.,])'+v.replace(/[.]/g,'\\\\.')+'([^0-9]|$)').test(txt):txt.toLowerCase().indexOf(v)>=0);};
  const fehlt=[];
  const pruef=(name,txt,src)=>{const z=new Set();const re=/(?:>=|<=|>|<)\\s*([0-9]+(?:\\.[0-9]+)?)/g;let m;
    const s=aufloesen(src);while((m=re.exec(s)))z.add(parseFloat(m[1]));
    txt=txt.replace(/\\u00a0/g,' ');
    [...z].forEach(n=>{if(n!==0&&n!==1&&!hat(txt,n))fehlt.push(name+': '+n);});};
  const BRUCH=['wochenkrone','nachzuegler','strohfeuer'];
  let monate=0;
  DISZIPLINEN.forEach(d=>{const m=d.monat;if(!m||!m.mind)return;monate++;
    pruef(d.name,(m.cond||'')+' '+(m.wie||''),String(m.mind.eigen||'')+' '+String(m.stichprobe||''));
    // Eine Wahrscheinlichkeit steht als Logarithmus in der Schwelle und als
    // Prozent im Text: 0,699 heißt „höchstens 20 %“.
    const c=String(m.cond||'').replace(/\\u00a0/g,' ');
    const w=/log10|_stUnwahr/.test(String(m.wert)+String(m.roh))||/wahrscheinlich/.test(m.wie||'');
    if(w&&/höchstens (zu )?[0-9,]+ %/.test(c)){if(!hat(c,Math.round(Math.pow(10,-m.ab)*1000)/1000))fehlt.push(d.name+' höchstens '+Math.pow(10,-m.ab));}
    else if(m.ab>0&&m.ab<1&&!BRUCH.includes(d.id)&&!hat(c,m.ab))fehlt.push(d.name+' ab '+m.ab);});
  CHRONICLES.forEach(c=>pruef(c.name,(c.cond||'')+' '+(c.wie||'')+' '+(c.mind||''),String(c.raw||c.val||'')));
  return {fehlt, monate, rekorde:CHRONICLES.length,
    alt:DISZIPLINEN.filter(d=>/Partie|Tor\\b|Tore\\b/.test(JSON.stringify([d.name,d.monat&&d.monat.cond,d.monat&&d.monat.wie,d.allzeit&&d.allzeit.cond,d.allzeit&&d.allzeit.wie,d.allzeit&&d.allzeit.mind]))).map(d=>d.id)};})()`);
ok(_schwelle.fehlt.length === 0 && _schwelle.monate > 50 && _schwelle.rekorde > 50,
  'Jede Schwelle der Chronik und der Rekorde steht auch in ihrem Text: ' + (_schwelle.fehlt.slice(0, 6).join(' · ') || _schwelle.monate + ' Monatschroniken, ' + _schwelle.rekorde + ' Rekorde'));
ok(_schwelle.alt.length === 0, 'Kein Chronik-Text spricht noch von Partien oder Toren: ' + _schwelle.alt.join(', '));
ok(J('[CHRONIK_MIN_SPIELE, ST_TEIL, ST_TAG, CHRON_MIN_GAMES, RF.lauf]').join(',') === '8,3,3,40,25',
  'Chronik in Sätzen: 8 im Monat, Teilmengen ab 3, ein Spieltag ab 3, Rekorde ab 40, der Lauf über 25');
// Die Schwellen tragen beim Pensum der Liga: drei bis vier Sätze je Spieler
// und Spieltag, vier bis sechs Spieltage im Monat. Gesetzt nach einem Tag mit
// zwölf kurzen Sätzen je Spieler gingen 42 der 108 Chroniken an niemanden,
// und von neun Spielern eines Monats wurden vier gewertet. Gemessen an
// erfundenen Ligen (`tools/eichen.cjs`), in einer eigenen Laufzeit.
{
  const {einsetzen, monatstafeln} = require('../tools/eichen.cjs');
  const lz = require('./runtime.js').createRuntime();
  const zahl = {}, art = {}, einzahl = []; let monate = 0, gewertet = 0;
  for(let nr = 1; nr <= 30; nr++){
    einsetzen(lz, nr);
    einzahl.push(...JSON.parse(lz.K(`JSON.stringify([].concat(...seasons.map(s=>seasonTitles(s.id).awarded.map(a=>String(a.ev)))).concat(...CHRONICLES.map(k=>chronicleRang(k.id).map(r=>String(r.ev||'')))))`))
      .map(e => e.replace(/<[^>]*>/g, '').replace(/\u00a0/g, ' ')).filter(e => /(^|[^0-9.,+\-−×a-zäöü])1 (Sätze|Siege|Pleiten|Spieltage|Tage|Wochen|Partner|Matches|Kantersiege|langen)/.test(e) && !/1 Partner$/.test(e)));
    monatstafeln(lz).forEach(t => { monate++; gewertet += t.gewertet; t.vergeben.forEach(([id]) => { zahl[id] = (zahl[id] || 0) + 1; }); });
    JSON.parse(lz.K(`JSON.stringify(['streak5','streak10','streak15','streak20','mr_perfect','award_collector','potw','potd'].map(id=>[id,players.reduce((n,p)=>n+BADGES.find(b=>b.id===id).count(p.id,matches),0)]))`))
      .forEach(([id, n]) => { art[id] = (art[id] || 0) + n; });
  }
  // Mit kleineren Mindestmengen steht in einem Beleg öfter eine Eins:
  // „an 1 langen Spieltagen", „1 Siege in Folge".
  ok(einzahl.length === 0, 'Ein Beleg mit einer Eins steht in der Einzahl: ' + einzahl.slice(0, 4).join(' · '));
  const namen = JSON.parse(lz.K(`JSON.stringify(DISZIPLINEN.filter(d=>d.monat).map(d=>[d.id,d.name]))`));
  const nie = namen.filter(([id]) => !zahl[id]).map(x => x[1]), oft = namen.filter(([id]) => zahl[id] / monate > .4).map(x => x[1]);
  ok(namen.length > 100 && nie.length === 0 && oft.length === 0 && gewertet / monate >= 4.3,
    `Bei drei bis vier Sätzen am Tag ist jede Monatschronik erreichbar und keine geschenkt: ${(gewertet / monate).toFixed(1)} gewertet je Monat, nie ${nie.length}${nie.length ? ' (' + nie.slice(0, 5).join(', ') + ')' : ''}, zu oft ${oft.join(', ') || '0'}`);
  ok(Object.values(art).every(n => n > 0) && art.streak5 > art.streak10 && art.streak10 > art.streak15 && art.streak15 > art.streak20,
    'Die Serien sind eine Treppe, und jede Stufe, der Bagel-Bäcker und der Award-Sammler kommen vor: ' + JSON.stringify(art));
}

// ── Die Rekorde öffnen sich mit der Liga, nicht je Spieler ──────────
// Nach dem ersten Spieltag (bis 14 Sätze je Spieler) trug jede Rekordkarte
// „noch niemand", das Blatt des Unaufhaltsamen nannte „Mindestbasis: Ein
// Sieg", und dass erst ab CHRON_MIN_GAMES Sätzen gewertet wird, stand
// nirgends. Das Tor galt außerdem je Spieler; es gilt für die Liga. Ein
// Satz unter dem Tor, genau auf ihm, und dort ein fünfter Spieler mit nur
// zwei Sätzen, der trotzdem im Rennen steht.
const _tor = J(`(()=>{const _m=matches,_p=players,_s=seasons;
  players=['p1','p2','p3','p4','p5'].map((id,i)=>({id,name:['Leon','Domi','Fabio','Niggo','Matti'][i],hidden:false,elo:0,drive:.5}));seasons=[];
  const mk=n=>Array.from({length:n},(_,i)=>({id:'q'+i,a1:'p1',a2:'p2',b1:'p3',b2:i>=CHRON_MIN_GAMES-2?'p5':'p4',
    a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:6,b:i%5,art:'n'}]),exp_a:.5,created_at:new Date(Date.UTC(2026,7,10,8,i)).toISOString()}));
  const sicht=()=>{awView='rekorde';rekKammer='';const reiter=vAwards();showChronicle('unstoppable');
    return {reiter,blatt:document.getElementById('sheet').innerHTML};};
  matches=mk(CHRON_MIN_GAMES-1);invalidateCache();
  const a=sicht();
  const vor={tor:rekordTor(),rated:allChronicles().rated,halter:Object.keys(chronicleHolders()).length,
    leiste:a.reiter.includes('sobald die Liga <b>'+CHRON_MIN_GAMES+' Sätze</b> gespielt hat')
      &&(a.reiter.match(/<i class="an"><\\/i>/g)||[]).length===CHRON_MIN_GAMES-1&&a.reiter.includes('noch 1<'),
    karte:a.reiter.includes('Vergeben werden die Rekorde, sobald die Liga <b>'+CHRON_MIN_GAMES+' Sätze</b>'),
    blatt:a.blatt.includes('sobald die Liga '+CHRON_MIN_GAMES+' Sätze gespielt hat. Bisher sind es '+(CHRON_MIN_GAMES-1)+'.'),
    kopf:(a.reiter.match(/<h2>Awards[\\s\\S]*?<p>([^<]*)<\\/p>/)||[])[1]};
  matches=mk(CHRON_MIN_GAMES);invalidateCache();
  const b=sicht();
  const nach={tor:rekordTor(),rated:allChronicles().rated,p5:!!_chronicleCtx().P.p5,leiste:/class="rek-tor"/.test(b.reiter),
    halter:!!chronicleHolders().unstoppable,blatt:!b.blatt.includes('Bisher sind es'),
    kopf:(b.reiter.match(/<h2>Awards[\\s\\S]*?<p>([^<]*)<\\/p>/)||[])[1]};
  matches=_m;players=_p;seasons=_s;invalidateCache();
  return {vor,nach};})()`);
ok(!_tor.vor.tor.offen && _tor.vor.tor.n === 39 && _tor.vor.rated === 0 && _tor.vor.halter === 0 && _tor.vor.leiste && _tor.vor.karte,
  `Unter ${J('CHRON_MIN_GAMES')} Sätzen der Liga ist kein Rekord vergeben, und der Reiter sagt, ab wann und wie weit die Liga ist (${_tor.vor.tor.n})`);
ok(_tor.vor.blatt, 'Das Rekord-Blatt nennt das Tor der Liga und ihre Sätze bisher');
ok(_tor.nach.tor.offen && _tor.nach.rated === 5 && _tor.nach.halter && !_tor.nach.leiste && _tor.nach.blatt,
  'Mit dem 40. Satz der Liga sind die Rekorde vergeben, die Zeile zum Tor fällt weg');
ok(_tor.nach.p5, 'Das Tor gilt für die Liga: wer erst zwei Sätze hat, steht trotzdem im Rennen');

// ── Jede volle Strecke zählt [§7.3] ──────────────────────────────────
// Wer sechs Saisons in Folge unter den Top 3 steht, holt Untouchable
// zweimal; das galt nur für einen Teil der Serien. Zehn Sätze in Folge waren
// eine 5er Serie, zehn Niederlagen gegen denselben Gegner ein Angstgegner,
// und das Blatt zählte über das Ziel hinaus („10 · erreicht"). Der Zähler
// im Profil und der Auslöser je Satz geben überall dieselbe Zahl.
setNow(Date.UTC(2026,8,28,20,0));
const strecken=J(`(() => {
  const _m=matches,_p=players,_s=seasons,_r=getSeasonRankingsCache,_d=countDayWins,_w=countPeriodWins;
  const ids=['streak5','streak10','streak15','streak20','losing5','krimi','krimi_loser','nerves_of_steel','mr_perfect','mr_disaster','nemesis'];
  players=Array.from({length:5},(_,i)=>({id:'t'+i,name:'Serie '+i,hidden:false,elo:0,drive:.5}));
  const ungleich=[];
  const spiel=folge=>{
    matches=folge.map((f,i)=>({id:'s'+i,a1:f[2]||'t0',a2:f[3]||'t1',b1:'t2',b2:'t3',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',exp_a:.5,deltas:{},...partieFelder([{a:f[0],b:f[1],art:'n'}]),created_at:f[4]||new Date(Date.UTC(2026,8,1+Math.floor(i/4),10,i%4*10)).toISOString()}));
    seasons=[];invalidateCache();
    const ev={};Object.values(getBadgeEarnedCache()).flat().forEach(e=>{const s=e.playerId+' '+e.badge.id;ev[s]=(ev[s]||0)+1;});
    const n=(pid,id)=>BADGES.find(b=>b.id===id).count(pid,matches);
    ids.forEach(id=>players.forEach(p=>{if(n(p.id,id)!==(ev[p.id+' '+id]||0)) ungleich.push(folge.length+'× '+folge[0].slice(0,2).join(':')+' '+p.id+' '+id+' '+n(p.id,id)+'≠'+(ev[p.id+' '+id]||0));}));
    return n;
  };
  const oft=(f,n)=>Array.from({length:n},()=>f);
  const blatt=(id,pid)=>_badgeStreakSectionHtml(id,pid,'rare').replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim();
  const out={};
  try {
    let n=spiel(oft([6,3],10));
    out.zehn=['streak5','streak10','streak15'].map(id=>n('t0',id)).concat(n('t2','losing5'),n('t2','nemesis'));
    out.zehnBlatt=blatt('streak5','t0');
    out.gegner=Object.values(getBadgeEarnedCache()).flat().filter(e=>e.badge.id==='nemesis'&&e.playerId==='t2').map(e=>(e.meta||{}).n);
    n=spiel([...oft([6,3],7),[4,6],...oft([6,3],5)]);
    out.bruch=['streak5','streak10'].map(id=>n('t0',id));
    n=spiel(oft([6,3],7));out.siebenBlatt=blatt('streak5','t0');out.angstBlatt=blatt('nemesis','t2');
    n=spiel(oft([4,6],6));out.knapp=n('t0','krimi_loser');
    n=spiel(oft([6,0],4));out.null=[n('t0','mr_perfect'),n('t2','mr_disaster')];
    n=spiel(oft([6,0],5));out.nullBlatt=blatt('mr_perfect','t0');
    // Zehn Spieltage, an jedem gewinnt t0 vier Sätze, eine davon mit t4: kein Gleichstand.
    n=spiel(Array.from({length:10},(_,t)=>[0,1,2,3].map(j=>[...[6,3],'t0',j===3?'t4':'t1',new Date(Date.UTC(2026,8,7+t,10,j*10)).toISOString()])).flat());
    out.tage=[n('t0','allwetter'),n('t0','godly_streak'),_badgeStreakState('allwetter','t0').weekdays.size,_badgeStreakState('godly_streak','t0').cur,badgeEinmalig('allwetter')];
    const top=folge=>{getSeasonRankingsCache=()=>Object.fromEntries([...folge].map((x,i)=>['2025-'+String(i+1).padStart(2,'0'),{top3:new Set(x==='x'?['t0']:[])}]));
      return [countUntouchable('t0'),_badgeStreakState('untouchable','t0').cur];};
    out.top3=['xx','xxx','xxxxxx','xxxxxxxx','xxxx-xx'].map(top);
    getSeasonRankingsCache=_r;
    const sammler=(d,w)=>{countDayWins=()=>d;countPeriodWins=()=>w;return countAwardCollector('t0',matches);};
    out.sammler=[[4,2],[4,1],[5,9],[1,9]].map(x=>sammler(...x));
  } finally { getSeasonRankingsCache=_r;countDayWins=_d;countPeriodWins=_w;matches=_m;players=_p;seasons=_s;invalidateCache(); }
  out.ungleich=ungleich;
  return out;
})()`);
ok(strecken.zehn.join()==='2,1,1,2,2'&&strecken.bruch.join()==='2,1'&&strecken.knapp===2&&strecken.null.join()==='2,2',
  'Zehn Sätze in Folge sind zweimal die 5er Serie, je einmal die 7er und die 10er, für die Gegner zweimal Talfahrt und Angstgegner; sechs knappe Niederlagen und vier 6:0 zählen zweimal: '+JSON.stringify([strecken.zehn,strecken.bruch,strecken.knapp,strecken.null]));
ok(!strecken.ungleich.length&&strecken.gegner.join()==='5,10',
  'Jede Vergabe im Verlauf steht auch im Profil, und der Angstgegner nennt die ganze Reihe: '+(strecken.ungleich.slice(0,4).join(' · ')||strecken.gegner.join(', ')));
ok(strecken.top3.map(x=>x.join('/')).join(' ')==='0/2 1/0 2/0 2/2 1/2'&&strecken.sammler.join()==='2,1,2,0'&&strecken.tage.join()==='2,3,2,1,false',
  'Sechs Saisons in Folge unter den Top 3 sind zweimal Untouchable, vier Tage und zwei Wochen zweimal Award-Sammler, eine zweite Runde Wochentage ein zweites Allwetter: '+JSON.stringify([strecken.top3,strecken.sammler,strecken.tage]));
ok(/ 0 \/ 5 .*Die Serie steht bei 10, alle sind schon gezählt\./.test(strecken.zehnBlatt)&&/ 2 \/ 5 .*Die Serie steht bei 7, 5 davon sind schon gezählt\./.test(strecken.siebenBlatt)
  &&/Niederlagen in Folge gegen Serie [01] /.test(strecken.angstBlatt)&&/^Aktuelle Saison .*In dieser Saison sind es 5, 4 davon sind schon gezählt\./.test(strecken.nullBlatt),
  'Das Blatt beginnt nach jeder vollen Strecke neu und sagt, was schon gezählt ist: '+strecken.siebenBlatt+' | '+strecken.nullBlatt);

// ── Die Rekorde sind eröffnet ─────────────────────────────────────────
// Am Tag, an dem das Tor aufging, stand eine Sammelkarte mit Dutzenden
// Zeilen „Erstmals vergeben", und dass die Tafel erst jetzt gilt, sagte
// keine davon. Jetzt eine einzige Breaking-Karte mit fester ID, am Satz,
// der das Tor öffnet; die Rekordmeldungen dieses Tages treten zurück. Eine
// Liga, deren Tor vor dem Fenster des Feeds aufging, bekommt sie nicht.
setNow(new Date(2026, 7, 10, 20, 0).getTime());
const _auf = J(`(()=>{const _m=matches,_p=players,_s=seasons;
  players=['p1','p2','p3','p4','p5'].map((id,i)=>({id,name:['Leon','Domi','Fabio','Niggo','Matti'][i],hidden:false,elo:0,drive:.5}));seasons=[];
  const mk=n=>Array.from({length:n},(_,i)=>({id:'q'+i,a1:i%3?'p1':'p3',a2:'p2',b1:i%3?'p3':'p1',b2:i>=CHRON_MIN_GAMES-2?'p5':'p4',
    a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:6,b:i%5,art:'n'}]),exp_a:.5,created_at:new Date(2026,7,10,8,i).toISOString()}));
  const lauf=n=>{matches=mk(n);invalidateCache();const sim=simulateEloWithSliders(matches);
    matches.forEach((m,i)=>{m.deltas=sim.history[i].deltas;});invalidateCache();_cache._stories=[];return _buildStories();};
  const st=lauf(CHRON_MIN_GAMES+3);
  const auf=st.filter(x=>(x.dataRef||{}).type==='rekorde_eroeffnet');
  const a=auf[0]||{}, d=a.dataRef||{};
  const kons=_consolidateStories(st).filter(x=>(x.dataRef||{}).type==='rekorde_eroeffnet'||(x.dataRef||{}).type==='sammel'&&(x.dataRef.teile||[]).some(t=>/^rekord_/.test(String(t.type||(t.dataRef||{}).type||''))));
  let karte='',blatt='',kopf='';
  try{ karte=_newsCardHtmlM2(a,false,false,''); }catch(e){ karte='FEHLER '+e.message; }
  try{ blatt=_newsDetailMitte(a); kopf=(_ndEigenesBlatt(a)||{}).kopf||''; }catch(e){ blatt='FEHLER '+e.message; }
  const r={n:auf.length,id:a.id,brk:_isBreaking(a),wann:a.when?new Date(a.when).getMinutes():-1,desc:a.desc||'',title:a.title||'',
    rekord:st.filter(x=>/^rekord_/.test(String((x.dataRef||{}).type||''))).length,
    vergeben:d.vergeben,liste:(d.rekorde||[]).length,vorn:(d.spitze||[])[0]?pname(d.spitze[0].pid):'',
    kons:kons.map(x=>(x.dataRef||{}).type),
    karte:/class="nf-tor/.test(karte)&&(karte.match(/<i class="an"/g)||[]).length===CHRON_MIN_GAMES&&/class="rek-saeulen"/.test(karte)&&!/data-tplayer/.test(karte),
    blatt:(blatt.match(/data-chron=/g)||[]).length,kopf:/nf-tor gross/.test(kopf)&&/data-tplayer/.test(kopf)};
  r.vorher=lauf(CHRON_MIN_GAMES-1).filter(x=>(x.dataRef||{}).type==='rekorde_eroeffnet').length;
  matches=_m;players=_p;seasons=_s;invalidateCache();_cache._stories=[];
  return r;})()`);
setNow(new Date(2026, 8, 5, 20, 0).getTime());
const _aufSpaet = J(`(()=>{const _m=matches,_p=players,_s=seasons;
  players=['p1','p2','p3','p4','p5'].map((id,i)=>({id,name:'S'+i,hidden:false,elo:0,drive:.5}));seasons=[];
  matches=Array.from({length:CHRON_MIN_GAMES+3},(_,i)=>({id:'q'+i,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:6,b:i%5,art:'n'}]),exp_a:.5,created_at:new Date(2026,7,10,8,i).toISOString()}));
  invalidateCache();_cache._stories=[];const n=_buildStories().filter(x=>(x.dataRef||{}).type==='rekorde_eroeffnet').length;
  matches=_m;players=_p;seasons=_s;invalidateCache();_cache._stories=[];return n;})()`);
setNow(new Date(2026, 7, 26, 18, 40).getTime());
const _TOR = J('CHRON_MIN_GAMES');
ok(_auf.n === 1 && _auf.id === 'rekorde_eroeffnet' && _auf.brk && _auf.wann === _TOR - 1 && _auf.title === 'Die Rekorde sind eröffnet',
  `Mit dem ${_TOR}. Satz der Liga steht genau eine Breaking-Karte „Die Rekorde sind eröffnet", an diesem Satz (${_auf.n}, ${_auf.wann})`);
ok(_auf.rekord === 0 && _auf.kons.length === 1 && _auf.kons[0] === 'rekorde_eroeffnet',
  `Die Rekordmeldungen des Eröffnungstags treten hinter die Eröffnung zurück (${_auf.rekord} Rekordkarten, ${_auf.kons.join(',')})`);
ok(_auf.vergeben > 0 && _auf.vergeben === _auf.liste && _auf.desc.startsWith('Mit dem ' + _TOR + '. Satz der Liga werden die Rekorde vergeben, und ' + _auf.vergeben + ' haben einen Halter.')
  && _auf.desc.includes(_auf.vorn),
  `Der Text nennt die Zahl der vergebenen und wer die meisten hält (${_auf.desc})`);
ok(_auf.karte && _auf.kopf && _auf.blatt === _auf.liste,
  `Karte und Blatt zeigen das volle Tor, die Säulen der Halter und jeden vergebenen Rekord (${_auf.blatt} von ${_auf.liste})`);
ok(_auf.vorher === 0 && _aufSpaet === 0,
  `Vor dem Tor und nach dem Fenster des Feeds gibt es die Karte nicht (${_auf.vorher}, ${_aufSpaet})`);
// Der Kopf des Reiters zählte vor dem Tor „0 von 58 vergeben", was sich als
// Fehler las; die Zahl steht erst, wenn vergeben wird.
ok(_tor.vor.kopf === 'Alle Saisons' && /^Alle Saisons · [1-9]\d* von \d+ vergeben$/.test(_tor.nach.kopf || ''),
  `Der Kopf der Rekorde zählt die vergebenen erst ab dem Tor der Liga (${_tor.vor.kopf} | ${_tor.nach.kopf})`);

// ── Player of the Week erst ab zwei Spieltagen ──────────────────────
// Mit einem einzigen Spieltag in der Woche war der Player of the Week fast
// immer der Player of the Day desselben Tages. Eine Woche (3. bis 9. August)
// mit sechs Sätzen am Dienstag, die p1 alle gewinnt, und einmal dieselbe
// Woche mit einem Satz am Donnerstag dazu.
const _potw = J(`(()=>{const _m=matches,_p=players,_s=seasons;
  players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
  const mk=(id,tag,std)=>({id,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:6,b:3,art:'n'}]),deltas:{p1:5,p2:5,p3:-5,p4:-5},exp_a:.5,created_at:new Date(2026,7,tag,std).toISOString()});
  const dienstag=Array.from({length:6},(_,i)=>mk('w'+i,4,17+i%4));
  const lauf=ms=>{matches=ms;invalidateCache();const wk=_wochenKey(ms[0].created_at);
    return {woche:_periodWinnerMap(matches,'week')[wk]||null,zahl:countPeriodWins('p1',matches,'week'),tag:countDayWins('p1',matches),
      news:!!_newsPeriodWinner(matches,'woche'),gewertet:_gewerteteWochen(matches).has(wk)};};
  const ein=lauf(dienstag), zwei=lauf(dienstag.concat([mk('w9',6,18)]));
  matches=_m;players=_p;seasons=_s;invalidateCache();
  return {ein,zwei};})()`);
ok(_potw.ein.woche === null && _potw.ein.zahl === 0 && !_potw.ein.news && !_potw.ein.gewertet && _potw.ein.tag === 1,
  'Eine Woche mit einem einzigen Spieltag hat keinen Player of the Week, nur den Player of the Day, und zählt nicht für die Wochenkrone');
ok(_potw.zwei.woche === 'p1' && _potw.zwei.zahl === 1 && _potw.zwei.news && _potw.zwei.gewertet,
  'Mit einem zweiten Spieltag in der Woche gibt es ihn, egal wie viele dort spielen');
// Das Rennen um die Woche im Feed („übernimmt die Woche") auch erst ab dem
// zweiten Spieltag: am 11.11. standen neun solche Karten neben dem Spieler
// des Tages. Dienstag gewinnt A fünf von sechs Sätzen (p1 führt), Donnerstag
// gewinnt B sechs (p3 zieht vorbei).
setNow(new Date(2026, 7, 6, 23, 30).getTime());
const _spitze = J(`(()=>{const _m=matches,_p=players,_s=seasons;
  players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
  const mk=(id,tag,i,a)=>({id,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([a?{a:6,b:3,art:'n'}:{a:3,b:6,art:'n'}]),exp_a:.5,created_at:new Date(2026,7,tag,17,i*10).toISOString()});
  matches=Array.from({length:6},(_,i)=>mk('d'+i,4,i,i<5)).concat(Array.from({length:6},(_,i)=>mk('t'+i,6,i,false)));
  invalidateCache();_cache._stories=[];
  const st=_buildStories().filter(s=>String(s.id).startsWith('wochenspitze_'));
  const tag=s=>String(s.dataRef.matchId).charAt(0);
  const r={dienstag:st.filter(s=>tag(s)==='d').length, donnerstag:st.filter(s=>tag(s)==='t').length,
    widerrufen:_storyWiderrufen({id:'wochenspitze_p1_d4',dataRef:{type:'woche_spitze',matchId:'d4'}}),
    gilt:!_storyWiderrufen({id:'wochenspitze_p3_t4',dataRef:{type:'woche_spitze',matchId:'t4'}}),
    tagNr:[_spieltagDerWoche(matches[0]),_spieltagDerWoche(matches[11])].join(',')};
  matches=_m;players=_p;seasons=_s;invalidateCache();_cache._stories=[];
  return r;})()`);
setNow(new Date(2026, 7, 26, 18, 40).getTime());
ok(_spitze.dienstag === 0 && _spitze.donnerstag >= 1 && _spitze.tagNr === '1,2',
  `Die Wochenspitze im Feed erst ab dem zweiten Spieltag der Woche (${_spitze.dienstag} am ersten, ${_spitze.donnerstag} am zweiten)`);
ok(_spitze.widerrufen && _spitze.gilt,
  'Eine schon gespeicherte Wochenspitze vom ersten Spieltag gilt nicht mehr, eine vom zweiten bleibt');

// Der Reiter „Woche" in der Liga steht immer da; bis zum zweiten Spieltag
// nennt seine Karte die Zahl der Spieltage und keinen Spieler der Woche,
// danach denselben wie die Auszeichnung. Heute ist Mittwoch,
// der 26. August; die Woche begann am Montag. Am Montag gewinnen p1 und p2
// fünf Sätze, am Mittwoch p5 und p6 sechs von sieben mit mehr Elo: die
// Woche geht nach der Quote an p1, der Tag nach den Siegen an p5.
const _wochenReiter = J(`(()=>{const _m=matches,_p=players,_s=seasons,_per=period;
  players=['p1','p2','p3','p4','p5','p6'].map(id=>({id,name:id.toUpperCase(),hidden:false,elo:0,drive:.5}));seasons=[];
  const mk=(id,tag,std,[a1,a2,b1,b2],d)=>({id,a1,a2,b1,b2,a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:6,b:3,art:'n'}]),deltas:{[a1]:d,[a2]:d,[b1]:-d,[b2]:-d},exp_a:.5,created_at:new Date(2026,7,tag,std,0).toISOString()});
  const montag=Array.from({length:5},(_,i)=>mk('m'+i,24,10+i,['p1','p2','p3','p4'],1));
  const mittwoch=Array.from({length:6},(_,i)=>mk('w'+i,26,9+i,['p5','p6','p3','p4'],5)).concat([mk('w9',26,15,['p3','p4','p5','p6'],5)]);
  const lauf=(ms,per)=>{matches=ms;period=per;invalidateCache();const h=_vRankingCore();
    const name=(h.match(/class="nw-name">([^<]*)</)||[])[1]||null;
    return {reiter:/data-period="week"/.test(h), folge:/data-period="season"[\\s\\S]*data-period="week"[\\s\\S]*data-period="day"[\\s\\S]*data-period="all"/.test(h),
      potw:h.includes('Player of the Week'), name, nachher:period,
      wocheAn:/data-period="week" class="on"/.test(h), zeilen:(h.match(/class="rrow/g)||[]).length,
      leiste:(h.match(/data-period="week"[^>]*>(.*?)<\\/button>/)||[])[1], karte:(h.match(/class="nw-leer">([^<]*)</)||[])[1]||null,
      knopf:((h.match(/id="potwRecapWeekBtn"[^>]*data-woche="([^"]*)"/)||[])[1]||'')+'|'+((h.match(/id="potwRecapWeekBtn"[\\s\\S]*?<b>([^<]*)<[\\s\\S]*?<i>([^<]*)</)||[]).slice(1).join('|')),
      auszeichnung:(_periodeRangliste(matchesInPeriod('week'),'woche',true)[0]||{}).id||null};};
  const null_=lauf([],'week'), ein=lauf(montag,'season'), einWoche=lauf(montag,'week');
  const zwei=lauf(montag.concat(mittwoch),'season'), zweiWoche=lauf(montag.concat(mittwoch),'week');
  const vor=(ms,tage)=>ms.map(m=>({...m,id:m.id+'v'+tage,created_at:new Date(mts(m)-tage*864e5).toISOString()}));
  const voll=montag.concat(mittwoch), pause=lauf(vor(voll,14).concat(montag),'week').knopf,
    einTag=lauf(vor(voll,14).concat(vor(montag,7),montag),'week').knopf, direkt=lauf(vor(voll,14).concat(vor(voll,7)),'week').knopf, nie=lauf(vor(montag,7),'week').knopf;
  matches=_m;players=_p;seasons=_s;period=_per;invalidateCache();
  return {null_,ein,einWoche,zwei,zweiWoche,pause,einTag,direkt,nie};})()`);
ok(_wochenReiter.ein.reiter && _wochenReiter.ein.folge && _wochenReiter.ein.leiste === 'Woche' && _wochenReiter.null_.karte === 'noch offen · 0 von 2 Spieltagen',
  `Die Woche steht immer in der Leiste, zwischen Saison und Tag, ohne Zeichen daneben; die Karte nennt die Spieltage (${_wochenReiter.ein.leiste}, ${_wochenReiter.null_.karte})`);
ok(_wochenReiter.zwei.reiter && _wochenReiter.zwei.folge && _wochenReiter.zweiWoche.karte === null,
  'Ab dem zweiten Spieltag zählt die Woche, und die Karte nennt den Sieger statt der Spieltage');
ok(_wochenReiter.einWoche.nachher === 'week' && _wochenReiter.einWoche.wocheAn && !_wochenReiter.einWoche.name && !_wochenReiter.einWoche.auszeichnung && _wochenReiter.einWoche.zeilen === 4
  && _wochenReiter.einWoche.karte === 'noch offen · 1 von 2 Spieltagen',
  `Mit einem Spieltag zeigt die Woche ihre Tabelle, aber keinen Player of the Week (${_wochenReiter.einWoche.zeilen} Zeilen, ${_wochenReiter.einWoche.name})`);
ok(_wochenReiter.zweiWoche.potw && _wochenReiter.zweiWoche.nachher === 'week'
  && _wochenReiter.zweiWoche.auszeichnung === 'p1' && _wochenReiter.zweiWoche.name === 'P1',
  `Die Woche nennt denselben Player of the Week wie die Auszeichnung (${_wochenReiter.zweiWoche.name}, Auszeichnung ${_wochenReiter.zweiWoche.auszeichnung})`);
// Der Knopf zum Rückblick: nach einer Woche ohne Sätze, oder mit einem
// einzigen Spieltag, führt er zur Woche davor und nennt sie; ohne jede
// gewertete Woche fehlt er.
ok(_wochenReiter.pause === '2026-08-10|Letzte gewertete Woche|Rückblick ansehen · KW 33' && _wochenReiter.einTag === _wochenReiter.pause
  && _wochenReiter.direkt === '2026-08-17|Letzte Woche|Rückblick ansehen · KW 34' && _wochenReiter.nie === '|',
  `Der Knopf zum Wochenrückblick geht über eine Pause zurück (${[_wochenReiter.pause, _wochenReiter.einTag, _wochenReiter.direkt, _wochenReiter.nie].join(' · ')})`);
// Die Wochenkrone zählt im Nenner nur Wochen, die jemand gewinnen konnte.
// p1 gewinnt die Woche vom 3. August (zwei Spieltage) und spielt in der vom
// 10. August nur an einem Tag: ein Titel aus einer Woche, nicht aus zwei.
const _krone = J(`(()=>{const _m=matches,_p=players,_s=seasons;
  players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
  const mk=(id,tag,std)=>({id,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a:6,b:3,art:'n'}]),deltas:{p1:6,p2:4,p3:-5,p4:-5},exp_a:.5,created_at:new Date(2026,7,tag,std).toISOString()});
  matches=Array.from({length:5},(_,i)=>mk('a'+i,4,10+i)).concat([mk('b0',6,10)],Array.from({length:3},(_,i)=>mk('c'+i,11,10+i)));
  invalidateCache();const k=(_awardRankingsUncached('all').weekKingList||[]).find(x=>x.id==='p1')||{};
  matches=_m;players=_p;seasons=_s;invalidateCache();
  return {v:k.v,n:k.n};})()`);
ok(_krone.v === 1 && _krone.n === 1,
  `Die Wochenkrone zählt eine Woche mit einem Spieltag nicht mit (${_krone.v} von ${_krone.n})`);

// ── Keine Zeichnung aus der Kicker-Liga ─────────────────────────────
// Das Zeichen des Spieltags war ein Fußballfeld mit Mittelkreis und
// Strafräumen und stand als Wasserzeichen auf jeder Karte einer Partie; die
// Verteilung zählte nach Abstand bis „10 und mehr" (die Kicker-Leiter bis
// 10:0) und warf ein 2:0 und ein 6:4 in eine Säule; „Der Tag" schrieb einen
// Match-Tiebreak als „1:0"; das Zählwerk der Liga trug einen Ball mit
// Kreuzlinien, „Der
// Dauer-Revés" die hintere Hälfte des Kickertischs und „Der Dauer-Drive"
// den Dauerstürmer auf seinem Sockel.
const _kicker = J(`(()=>{const _m=matches,_p=players,_s=seasons;
  players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
  const mk=(id,i,a,b,art)=>({id,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    ...partieFelder([{a,b,art:art||'n'}]),exp_a:.5,created_at:new Date(2026,7,4,10,i*10).toISOString()});
  const liga=l=>{matches=l.map(([a,b,art],i)=>mk('k'+i,i,a,b,art));invalidateCache();return matches[matches.length-1];};
  // Die Säulen der Karte: aus den Daten ihres Bilds, wie sie stehen; das Bild
  // hebt eine hervor und nennt zu jeder Ergebnis und Anzahl.
  const saeulen=d=>_szFrontListe(d).map(x=>x.t||'andere').join(',');
  const hell=h=>[...h.matchAll(/<text[^>]*fill="var\\(--acid\\)"[^>]*>([^<]*)</g)].map(x=>x[1]).join('|');
  // Kurze Sätze, ein 6:4 und ein 7:5 (derselbe Abstand), ein Match-Tiebreak.
  let m=liga([[6,4],[7,5],[6,4],[2,1],[2,0],[2,1],[10,8,'mtb'],[6,1]]);
  const kd=_spVerteilungDaten({m}), karte=_spOccasionBild({key:'verteilung',data:kd}), blatt=_ndVerteilung(m), tag=_ndTagLeiste(m);
  const r1={karte:saeulen(kd), hell:hell(karte), fuss:kd.so+' von '+kd.gesamt, balken:(karte.match(/class="sz-hoch"/g)||[]).length,
    blatt:(blatt.match(/<b class="num">[^<]*<\\/b><\\/span>/g)||[]).map(x=>x.replace(/<[^>]+>/g,'')).join(','),
    blattHell:/<span class="dies"[^>]*><em class="num">13 %<\\/em><i[^>]*><\\/i><b class="num">6:1</.test(blatt),
    abstand:/Abstand|und mehr/.test(karte+blatt), tagMtb:tag.includes('>10:8<')&&!tag.includes('>1:0<')};
  // Mehr Ergebnisse als Säulen: die seltenen stehen als „andere", dieses bleibt.
  m=liga([[6,4],[6,3],[7,5],[6,1],[3,0],[6,2],[6,0]]);
  const r2v=saeulen(_spVerteilungDaten({m}));
  const feld=icPfad('spielfeld'), r=feld.match(/<rect[^>]*width="([\\d.]+)" height="([\\d.]+)"/)||[];
  const disz=id=>(DISZIPLINEN.find(d=>d.id===id)||{}).ic;
  const r2={feldQuer:+r[1]>+r[2], feldKreis:/<circle/.test(feld),
    vert:r1, andere:r2v,
    zaehler:_spOccasionBild({key:'zaehlwerk',data:{wert:100,sieg:false}}).replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim(),
    alt:['ball','abwehrFenster','roleFix'].every(k=>!ICONS[k]&&icPfad(k)&&icPfad(k)===ICONS[ZEICHEN_ALT[k]]),
    seiten:disz('abwehrmauer')+','+disz('dauersturm'),
    formen:['mosaik','pucks'].filter(k=>k in SP_FORM).join(',')};
  matches=_m;players=_p;seasons=_s;invalidateCache();
  return r2;})()`);
ok(_kicker.feldQuer && !_kicker.feldKreis,
  'Das Zeichen des Spieltags ist ein Padel-Court im Querformat, kein Fußballfeld mit Mittelkreis');
ok(_kicker.vert.karte === '6:4,2:1,10:8,7:5,6:1,2:0' && _kicker.vert.blatt === _kicker.vert.karte && _kicker.vert.hell === '1|6:1' && _kicker.vert.balken === 6
  && _kicker.vert.blattHell && !_kicker.vert.abstand,
  `Die Verteilung zeigt in Karte und Blatt die Ergebnisse der Liga, das häufigste zuerst, 6:4 und 7:5 getrennt, dieses hell (${_kicker.vert.karte})`);
ok(_kicker.vert.fuss === '1 von 8' && _kicker.andere === '7:5,6:0,6:1,6:2,6:3,andere',
  `Die Karte kennt, wie oft die Liga so endete; mehr als sechs Ergebnisse stehen als „andere" (${_kicker.vert.fuss.trim()} · ${_kicker.andere})`);
ok(_kicker.vert.tagMtb, '„Der Tag" schreibt einen Match-Tiebreak mit seinen Punkten (10:8), nicht als „1:0"');
ok(/Sätze der Liga$/.test(_kicker.zaehler) && _kicker.alt,
  'Das Zählwerk der Liga zählt Sätze (' + _kicker.zaehler + '); die alten Kicker-Zeichen gibt es nur noch als Verweis auf ihr Padel-Zeichen');
ok(_kicker.seiten === 'revesFenster,driveFenster',
  `„Der Dauer-Revés" und „Der Dauer-Drive" zeigen den halben Court mit ihrer Seite (${_kicker.seiten})`);
ok(_kicker.formen === '',
  'Das Mosaik der Endstände 10:0 bis 10:9 und die Pucks bis zehn Tore gibt es nicht mehr' + (_kicker.formen ? ': ' + _kicker.formen : ''));

// ── Das Match statt der Runde, Sätze statt Treffen ──────────────────
// Die zwei Spieltage der Liga (die Sätze aus der Elo-Prüfung oben): am
// 19.11. dieselben zwei Teams in drei Sätzen 7:6, 5:7, 1:6. Die Kicker-Liga
// nannte das „gewinnen die Runde … 2:1" unter „3 Sätze zwischen 19:46 und
// 19:46 Uhr", ihr Satz zum 1:1 hieß „holen sich die Revanche", fünf Sätze
// eines Matches „5 Treffen dieser beiden Duos", und die Woche mit einem
// Spieltag stand als Wochenkarte und Ehrung der Woche ein zweites Mal da.
setNow(new Date('2026-11-20T12:00:00Z').getTime());
const _feed = J(`(()=>{const _m=matches,_p=players,_s=seasons,_c=cfg;
  cfg={k_factor:40,start_elo:0,risk_split:0,pos_swing:0.1,win_boost:1.08,mov_max_boost:0.5,mov_loss_damp:0.5,match_bonus:0,
    low_elo_loss_damp:0,exp_protect_max:0.1,underdog_elo_max:0.5,underdog_games_max:0.3,new_player_mult:1.5,
    new_player_mid_mult:1.2,veteran_damp:0.5,tb_ausgleich:0.5};
  players=['P1','P2','P3','P4','P5','P6','P7'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
  const A=(a1,a2,b1,b2,s,t,art)=>({a1,a2,b1,b2,s,t,art:art||'n'});
  const l=[A('P6','P2','P7','P5',[1,2],'11T15:42'),A('P6','P2','P7','P5',[1,2],'11T15:58'),A('P6','P2','P7','P5',[2,0],'11T15:59'),
    A('P6','P2','P7','P5',[1,2],'11T16:00'),A('P6','P2','P7','P5',[0,2],'11T16:01'),A('P6','P2','P1','P4',[0,2],'11T16:18'),
    A('P6','P2','P1','P4',[0,2],'11T16:19'),A('P6','P2','P1','P4',[2,1],'11T16:20'),A('P7','P5','P1','P4',[0,2],'11T16:21'),
    A('P7','P5','P1','P4',[2,1],'11T16:22'),A('P7','P5','P1','P4',[0,2],'11T16:23'),A('P7','P5','P1','P4',[2,1],'11T16:24'),
    A('P7','P5','P1','P4',[1,2],'11T16:25'),A('P6','P2','P1','P4',[2,1],'11T16:37'),A('P6','P2','P7','P5',[2,1],'11T16:53'),
    A('P6','P2','P1','P4',[0,2],'11T16:54'),A('P6','P2','P1','P4',[2,1],'11T16:55'),A('P6','P2','P1','P4',[2,1],'11T16:56'),
    A('P5','P7','P1','P4',[0,2],'11T16:58'),A('P6','P2','P1','P4',[4,5],'11T17:27'),
    A('P7','P5','P3','P4',[7,6],'19T18:46','tb'),A('P7','P5','P3','P4',[5,7],'19T18:46'),A('P7','P5','P3','P4',[1,6],'19T18:46')];
  matches=l.map((x,i)=>Object.assign({id:'f'+i,a1:x.a1,a2:x.a2,b1:x.b1,b2:x.b2,a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
    created_at:'2026-11-'+x.t+':'+String(i % 60).padStart(2,'0')+'Z'},partieFelder([{a:x.s[0],b:x.s[1],art:x.art}])));
  invalidateCache();const sim=simulateEloWithSliders(matches);matches.forEach((m,i)=>{m.deltas=sim.history[i].deltas;});invalidateCache();
  _cache._stories=[];const st=_buildStories();
  const typ=t=>st.filter(x=>(x.dataRef||{}).type===t), karte=id=>st.find(x=>(x.dataRef||{}).matchId===id&&(x.dataRef||{}).type==='spiel')||{};
  const match=typ('match').find(x=>x.id==='match_f20')||{};
  const text=st.map(x=>x.title+' '+x.desc).join(' | ');
  const allein=(()=>{const mm=matches;matches=[mm[20],mm[21]].map(x=>Object.assign({},x,{created_at:'2026-11-22T18:00:00Z'}));
    matches[1].created_at='2026-11-22T18:20:00Z';invalidateCache();const g=_ehrungGroessere(new Date('2026-11-22T12:00:00').getTime());
    matches=mm;invalidateCache();return g;})();
  const r={match:match.title||'', matchDesc:match.desc||'', matchWann:match.when?new Date(match.when).toISOString().slice(11,16):'',
    runden:typ('runde').length, satz2:karte('f21').title||'', satz3:karte('f22').title||'', revanche:!!_spFakten(matches[21]).revanche,
    woche:typ('woche').length, wochenEhrung:st.filter(x=>/^ehrung_der_woche/.test(x.id)).length, tagEhrung:st.filter(x=>x.id==='tagesehrung_2026-11-11').length,
    potd:typ('potd').map(x=>x.title+'|'+(x.dataRef.playerIds||[]).length).join(' / '),
    pleite:(typ('team_loss_streak')[0]||{}).desc||'', kicker:(text.match(/Treffen|direkte Duelle|Duellen|die Runde gegen|und 18:46 Uhr/)||[''])[0],
    alt:[{type:'runde',paarungen:1},{type:'woche',woche:'2026-W46'},{type:'ehrung',periode:'woche',woche:'2026-11-09'},{type:'runde',paarungen:3}]
      .map(d=>_storyWiderrufen({dataRef:d})).join(','), allein};
  matches=_m;players=_p;seasons=_s;cfg=_c;invalidateCache();_cache._stories=[];
  return r;})()`);
setNow(new Date(2026, 7, 26, 18, 40).getTime());
ok(_feed.match === 'P3 und P4 drehen das Match gegen P7 und P5 und gewinnen 2:1'
  && _feed.matchDesc === '6:7, 7:5 und 6:1, zusammen 19:13 Games. Der erste Satz ging an P7 und P5.' && _feed.matchWann === '20:16' && _feed.runden === 0,
  `Drei Sätze derselben Teams sind ein Match mit eigener Karte, die Sätze aus Sicht der Sieger, die Games nicht als vierter Satz, 90 Minuten nach dem letzten; keine Runde (${_feed.match} / ${_feed.matchDesc} / ${_feed.matchWann})`);
ok(_feed.satz2 === 'P3 und P4 gleichen im Match zum 1:1 aus' && _feed.satz3 === 'P3 und P4 holen den 3. Satz zum 2:1' && !_feed.revanche,
  `Ein Satz im Match erzählt den Stand im Match, und der Ausgleich ist keine Revanche (${_feed.satz2} / ${_feed.satz3})`);
ok(_feed.woche === 0 && _feed.wochenEhrung === 0 && _feed.tagEhrung === 1 && _feed.allein === '',
  'Eine Woche mit einem Spieltag hat weder Wochenkarte noch Ehrung der Woche, der Tag behält seine, auch als Sonntag');
ok(/^Ohne gemeinsamen Sieg seit \d\d:\d\d Uhr\.$/.test(_feed.pleite) && _feed.kicker === '',
  `Am selben Tag nennt die Pleitenserie die Uhrzeit, und kein Text zählt Sätze als Treffen oder Duelle (${_feed.pleite}${_feed.kicker ? ' · ' + _feed.kicker : ''})`);
// Am 19.11. gewannen P3 und P4 zwei Sätze mit derselben Elo; früher hieß es
// „P3 und P4: Spieler des Tages". Jetzt gibt es einen, und am 11.11. auch.
ok(/^P\d ist Player of the Day\|1 \/ P\d ist Player of the Day\|1$/.test(_feed.potd),
  `Jeder Tag hat genau einen Player of the Day, im Feed unter demselben Namen wie im Profil (${_feed.potd})`);
// ── Die Liga mit ihren eigenen Sätzen erzählt richtig ────────────────
// Die 32 Sätze der Liga vom 11.11. bis 8.12., die Namen ersetzt (Q1 bis Q9),
// mit ihren Reglern. Gelesen im Feed nach jedem Spieltag:
// „Q4 verliert zum 5. Mal in Folge … Der letzte Sieg liegt vor dem 19.11.",
// obwohl der Sieg am 19.11. war; „Q1 gewinnt mit Q2 44 % der Sätze … Mit
// allen Partnern sind es 47 %" als bester Partner, obwohl Q2 der einzige war;
// „Q5 übernimmt die Tabellenspitze" über „gleichauf mit Q6"; ein 6:2 zum 2:1
// im Match mit „Im Match steht es 15:12 in Games." ohne den Stand in Sätzen;
// „Q3 und Q4 bilden ein neues Duo" zehn Tage nach dem ersten Satz der Liga;
// „Verglichen wird mit dem Stand vor einer Woche." am zweiten Tag der Liga;
// „Für die Laufbahn zählt der Wechsel wirklich" unter einer Chronik, die
// vorher niemand hielt.
const _LIGA = `11-11T15:42:33.521 Q1 Q2 Q3 Q4 1:2 n 0b4549fe\n11-11T15:58:30.186 Q1 Q2 Q3 Q4 1:2 n d3f0d69a\n11-11T15:58:37.840 Q1 Q2 Q3 Q4 2:0 n 9bfed1fd\n11-11T15:58:37.850 Q1 Q2 Q3 Q4 1:2 n a2506764\n11-11T15:58:37.860 Q1 Q2 Q3 Q4 0:2 n 4d9e9b2e\n11-11T16:18:48.187 Q1 Q2 Q5 Q6 0:2 n 975d3101\n11-11T16:18:49.187 Q1 Q2 Q5 Q6 0:2 n 4be99601\n11-11T16:18:50.187 Q1 Q2 Q5 Q6 2:1 n 08ca01d4\n11-11T16:19:20.266 Q3 Q4 Q5 Q6 0:2 n 73c945a7\n11-11T16:19:20.276 Q3 Q4 Q5 Q6 2:1 n da55cbfe\n11-11T16:19:21.266 Q3 Q4 Q5 Q6 0:2 n 6b609446\n11-11T16:19:21.276 Q3 Q4 Q5 Q6 2:1 n 4217537d\n11-11T16:19:22.266 Q3 Q4 Q5 Q6 1:2 n 0d408f8f\n11-11T16:37:39.612 Q1 Q2 Q5 Q6 2:1 n e525b362\n11-11T16:53:01.010 Q1 Q2 Q3 Q4 2:1 n 9f0a0f01\n11-11T16:53:17.265 Q1 Q2 Q5 Q6 0:2 n f2a73925\n11-11T16:53:17.275 Q1 Q2 Q5 Q6 2:1 n cd192adf\n11-11T16:53:17.275 Q1 Q2 Q5 Q6 2:1 n f28b8496\n11-11T16:58:00.226 Q4 Q3 Q5 Q6 0:2 n 478ab380\n11-11T17:27:47.271 Q1 Q2 Q5 Q6 4:5 n e5644b51\n11-19T18:46:00.073 Q3 Q4 Q7 Q6 7:6 tb 584e5a78\n11-19T18:46:01.073 Q3 Q4 Q7 Q6 5:7 n 702ff78c\n11-19T18:46:02.073 Q3 Q4 Q7 Q6 1:6 n 0c538c09\n11-25T18:12:44.211 Q3 Q2 Q8 Q4 7:5 n b2e741b6\n11-25T18:12:45.211 Q3 Q2 Q8 Q4 6:2 n ab46614d\n12-03T22:40:48.187 Q3 Q4 Q1 Q9 5:6 n 96fb9382\n12-03T22:42:07.345 Q1 Q9 Q4 Q3 2:6 n 54f34fad\n12-03T22:42:26.743 Q1 Q9 Q4 Q3 6:2 n e8cf4073\n12-08T16:31:26.791 Q1 Q2 Q3 Q6 3:6 n 7f04158d\n12-08T16:31:27.791 Q1 Q2 Q3 Q6 6:4 n 18ab688c\n12-08T16:31:28.791 Q1 Q2 Q3 Q6 6:2 n 91ad55b7\n12-08T16:31:34.078 Q1 Q2 Q3 Q6 3:6 n c4adea70`.split('\n').map(z => z.split(' '));
const _ligaStories = (() => {
  const cfgLiga = {k_factor:30,start_elo:0,risk_split:0,pos_swing:0.1,win_boost:1.08,mov_max_boost:0.7,mov_loss_damp:0.5,match_bonus:0,
    low_elo_loss_damp:0.2,exp_protect_max:0.1,underdog_elo_max:0.5,underdog_games_max:0.5,new_player_mult:1.5,new_player_mid_mult:1.2,
    veteran_damp:0.5,gewicht_eins:0.17,gewicht_drei:0.5,gewicht_ueber6:0.15,tb_ausgleich:0.5};
  const zeilen = _LIGA.map(z => ({id:z[7], created_at:'2026-' + z[0] + 'Z', a1:z[1], a2:z[2], b1:z[3], b2:z[4],
    a1_side:'reves', a2_side:'drive', b1_side:'reves', b2_side:'drive', s:z[5].split(':').map(Number), art:z[6]}));
  const alle = new Map();
  ['2026-11-11T20:00:00Z', '2026-11-25T21:00:00Z', '2026-11-30T22:00:00Z', '2026-12-04T10:00:00Z', '2026-12-08T20:00:00Z', '2026-12-19T20:00:00Z'].forEach(t => {
    setNow(new Date(t).getTime());
    J(`(()=>{const _m=matches,_p=players,_s=seasons,_c=cfg;cfg=${JSON.stringify(cfgLiga)};
      players=['Q1','Q2','Q3','Q4','Q5','Q6','Q7','Q8','Q9'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5,created_at:'2026-11-11T09:00:00Z'}));seasons=[];
      matches=${JSON.stringify(zeilen.filter(z => z.created_at <= t))}.map(z=>{const r=Object.assign({},z,partieFelder([{a:z.s[0],b:z.s[1],art:z.art}]));delete r.s;delete r.art;return r;});
      invalidateCache();const sim=simulateEloWithSliders(matches);matches.forEach(m=>{const h=sim.history.find(x=>x.matchId===m.id);m.deltas=h?h.deltas:{};m.exp_a=h?h.expA:.5;});
      invalidateCache();_cache._stories=[];
      globalThis.__liga=_buildStories().map(s=>({id:s.id,t:(s.dataRef||{}).type,title:s.title,desc:s.desc,d:s.dataRef||{}}));
      matches=_m;players=_p;seasons=_s;cfg=_c;invalidateCache();_cache._stories=[];return 0;})()`);
    J(`globalThis.__liga`).forEach(s => { if(!alle.has(s.id)) alle.set(s.id, s); });
  });
  setNow(new Date(2026, 7, 26, 18, 40).getTime());
  return [...alle.values()];
})();
const _ls = (typ, f) => _ligaStories.filter(s => s.t === typ && (!f || f(s)));
const _verlust = _ls('loss_streak', s => s.d.pid === 'Q4')[0] || {};
ok(_verlust.desc === 'Der letzte Sieg war am 19.11.',
  `Eine Pleitenserie nennt den Tag des letzten Siegs, nicht den der ersten Niederlage (${_verlust.desc})`);
const _partner = _ls('partner_best');
ok(_partner.every(s => s.d.s / s.d.n * 100 > s.d.allg) && !_partner.some(s => s.d.pid === 'Q1' && s.d.mit === 'Q2'),
  `Der beste Partner ist besser als der Schnitt mit allen und einer von mindestens zwei (${_partner.map(s => s.title).join(' / ') || 'keiner'})`);
ok(J(`[_storyWiderrufen({dataRef:{type:'partner_best',s:7,n:16,allg:47}}),_storyWiderrufen({dataRef:{type:'partner_best',s:2,n:8,allg:25}}),_storyWiderrufen({dataRef:{type:'partner_best',s:6,n:8,allg:50}})].join()`) === 'true,true,false',
  'Gespeicherte Karten vom besten Partner ohne Vorsprung treten zurück');
// Der erste Aufstieg in eine Stufe ist Breaking und steht auf einer eigenen
// Karte, in jeder Stufe; dieselbe Stufe wieder bleibt still auf der Karte
// des Tages, ein Grad und ein neuer Tabellenführer sind kein Breaking.
// Vorher war nur der erste Aufstieg in die oberen zwei Stufen Breaking, und
// die Tabellenspitze war es jedes Mal.
const _insErst = J(`(()=>{const original=prestigeOf, bestand=_cache._stories, pid=activePlayers()[0].id;
  const letzte=mts(matches[matches.length-1]), t0=new Date(letzte); t0.setHours(0,0,0,0);
  const tag=matches.filter(m=>mts(m)>=t0.getTime()).sort((a,b)=>mts(a)-mts(b));
  const kreuz=mts(tag[Math.min(1,tag.length-1)]||matches[matches.length-1]);
  const stand=s=>({pid,punkte:insigniumGradSchwellen(s)[0]+10,stufe:s,grad:0,insignie:INSIGNIEN[s],naechste:INSIGNIEN[s+1]||null,fehlt:100,
    teile:{auszeichnung:80,monat:40,rekord:20},zahlen:{auszeichnung:1,monat:1,rekord:1},quellen:[],platz:1,von:players.length});
  const reihe=(vor,nach)=>(id,bisMs)=>id!==pid?original(id,bisMs):(bisMs!=null&&bisMs<kreuz)?stand(vor):stand(nach);
  const alt=best=>{const b={};b[pid]=best;return [{id:'instag_2026-08-12',when:new Date(2026,7,12,20),dataRef:{type:'insignium_tag',tag:'2026-08-12',best:b,zuege:[]}}];};
  const lauf=(f,bst)=>{prestigeOf=f;_cache._stories=bst;_cache._buildStoriesKey=null;_cache._buildStoriesResult=null;
    const l=_buildStories().filter(s=>(s.dataRef||{}).type==='insignium_tag'&&!s.dataRef.schluss&&(s.dataRef.zuege||[]).some(z=>z.pid===pid));
    return l.map(s=>({id:s.id,brk:_isBreaking(s)}));};
  try{
    const k=z=>_isBreaking({dataRef:{type:'insignium_tag',zuege:[z]}});
    return {erst:lauf(reihe(0,2),[]),wieder:lauf(reihe(0,2),alt(2*INSIGNIUM_GRADE+1)),
      tief:k({art:'auf',wieder:false,nach:{stufe:1}}),grad:k({art:'grad',nach:{stufe:INSIGNIEN.length-1}}),
      spitze:_isBreaking({dataRef:{type:'lead_change'}})};
  } finally { prestigeOf=original;_cache._stories=bestand;_cache._buildStoriesKey=null;_cache._buildStoriesResult=null; }})()`);
ok(_insErst.erst.length===1 && /^instag_erst_/.test(_insErst.erst[0].id) && _insErst.erst[0].brk
  && _insErst.wieder.length===1 && /^instag_(?!erst_)/.test(_insErst.wieder[0].id) && !_insErst.wieder[0].brk
  && _insErst.tief && !_insErst.grad && !_insErst.spitze,
  `Eine Stufe zum ersten Mal ist Breaking auf eigener Karte, in jeder Stufe; wieder, ein Grad und ein neuer Tabellenführer nicht (${JSON.stringify(_insErst)})`);
// Was am Ende eines Zeitraums hervorsticht, steht in seiner Zeile statt als
// ── Ein Satz 6:0 ist Breaking ─────────────────────────────────────────
// „Bagel serviert" ist selten und nicht legendär, deshalb war das 6:0 kein
// Breaking, und beim zweiten Mal stand es gar nicht im Feed: über einem 6:0
// hieß die Karte „Domi feiert den 20. Satz". Drei 6:0 derselben zwei, dazu
// ein 6:1 und eine andere seltene Auszeichnung. Klasse und Prestige bleiben.
setNow(new Date(2026, 7, 20, 22, 0).getTime());
const _bagel = J(`(()=>{const _m=matches,_p=players,_s=seasons;
  players=['p1','p2','p3','p4','p5','p6'].map((id,i)=>({id,name:['Leon','Domi','Fabio','Niggo','Matti','Alex'][i],hidden:false,elo:0,drive:.5}));seasons=[];
  const paar=[['p1','p2','p3','p4'],['p1','p3','p2','p4'],['p5','p6','p1','p2'],['p1','p4','p5','p3']], erg={'14-0':[6,0],'16-1':[6,1],'16-3':[6,0],'18-2':[6,0]};
  matches=[];
  for(let d=6;d<=18;d+=2) for(let j=0;j<4;j++){const e=erg[d+'-'+j]||[6,3+(j+d)%2], t=paar[e[1]===0?0:(j+d/2)%4];
    matches.push({id:'z'+d+'_'+j,a1:t[0],a2:t[1],b1:t[2],b2:t[3],a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
      ...partieFelder([{a:e[0],b:e[1],art:'n'}]),exp_a:.5,created_at:new Date(2026,7,d,18,j*30).toISOString()});}
  invalidateCache();const sim=simulateEloWithSliders(matches);matches.forEach((m,i)=>{m.deltas=sim.history[i].deltas;});invalidateCache();_cache._stories=[];
  const feed=_consolidateStories(_buildStories());
  const lies=id=>{const s=feed.find(x=>(x.dataRef||{}).matchId===id)||{dataRef:{}}, h=_newsCardHtmlM2(s,false,false,'');
    const kopf=(h.match(/<div class="nf-gr[^"]* brk brk-gold"/)||[]).length, b=(s.dataRef.teile||[]).filter(t=>/kassiert|Disaster/.test(t.titel||''));
    return {titel:s.title||'',brk:_isBreaking(s),marken:(h.match(/class="nf-brk-m"/g)||[]).length,kopf,verlierer:b.length,verliererBrk:b.some(t=>t.brk),bild:/szk-zunull/.test(h),ball:(h.match(/url\\(#szBu\\)/g)||[]).length,worte:h.replace(/<[^>]+>/g,' ')};};
  const k=(badgeId,rarity)=>_isBreaking({dataRef:{type:'badge_unlocked',badgeId,rarity}});
  const r={null6:['z14_0','z16_3','z18_2'].map(lies),eins:lies('z16_1'),
    art:[k('perfect_win','rare'),k('perfect_win'),k('streak20','legendary'),k('krimi','rare'),k('perfect_loss','negative')],
    klasse:rarityOf('perfect_win'),prestige:(PRESTIGE_AUSZEICHNUNG_SPEZIAL.perfect_win||{}).basis};
  matches=_m;players=_p;seasons=_s;invalidateCache();_cache._stories=[];return r;})()`);
ok(_bagel.null6.every(x => x.brk && x.marken === 1 && x.kopf === 1 && x.bild) && _bagel.null6.every(x => x.titel === 'Leon und Domi lassen kein Game zu' && x.ball === 6 && !/bagel serviert/i.test(x.worte)),
  `Jeder Satz 6:0 ist Breaking, auch der dritte derselben zwei: er führt die Karte mit dem, was geschah, trägt sein eigenes Bild und die Marke einmal (${_bagel.null6.map(x => x.titel + ' ' + x.marken).join(' / ')})`);
ok(!_bagel.eins.brk && _bagel.eins.marken === 0 && _bagel.null6[0].verlierer > 0 && !_bagel.null6.some(x => x.verliererBrk)
  && _bagel.art.join() === 'true,true,true,false,false' && _bagel.klasse === 'rare' && _bagel.prestige === 20,
  `Ein 6:1, eine andere seltene Auszeichnung und „Bagel kassiert" sind es nicht; „Bagel serviert" bleibt selten und bringt 20 Prestige (${JSON.stringify([_bagel.eins.brk, _bagel.art, _bagel.klasse, _bagel.prestige])})`);

// Breaking über der ganzen Ehrung: die erste volle Stufe am Ende des Tages
// vorn und hervorgehoben (ein Grad und ein Wiedererreichen nicht), und die
// Karte zählt unter „Zeichen" mit; der Monat hebt seine legendären hervor,
// die keine Schlagzeile sind.
const _schlussHoch = J(`(()=>{const pid=activePlayers()[0].id;
  const z=(fall,wieder)=>Object.assign({art:'insignium',id:'ins_'+pid,name:'',ic:'award',kammer:'',fall,wer:[pid],namen:'Q',
    text:'Q '+fall+(wieder?' wieder':''),nach:{stufe:4,grad:1,punkte:0}},wieder?{wieder:true}:{});
  const ts=[{art:'rekord',id:'r',name:'R',ic:'award',kammer:'',fall:'gesteigert',wer:[pid],namen:'Q',text:'Q baut R aus'},z('grad'),z('auf',true),z('auf')];
  const e={id:'tagesehrung_x',when:new Date(2026,7,20,23,59),title:'T',desc:'',cat:'badge',
    dataRef:{type:'ehrung',periode:'tag',tag:'2026-08-20',breaking:false,spieler:[],tagesschluss:ts}};
  const html=_ehrungSchlussHtml(_ehrungSchlussZeilen(e),{max:3,kopf:true});
  // eh-ins sagt nur, dass die Zeile ein Gesicht statt eines Symbols trägt; hier zählen Art und Hervorhebung.
  const zeilen=html.split('<div class="nf-sam-z ').slice(1).map(x=>x.split('"')[0].replace(' eh-ins','')+'|'+(x.split('<span>')[1]||'').split('</span>')[0].replace(/<[^>]+>/g,''));
  const ohne=Object.assign({},e,{dataRef:Object.assign({},e.dataRef,{tagesschluss:[z('grad'),z('auf',true)]})});
  return {zeilen,brk:_isBreaking(e),zeichen:_newsZeichenAuch(e),seite:_newsSeite(e),ohne:_newsZeichenAuch(ohne)};})()`);
ok(_schlussHoch.zeilen[0]==='nf-sam-insignium hoch|Q auf' && _schlussHoch.zeilen.filter(x=>x.indexOf(' hoch|')>=0).length===1 && !_schlussHoch.brk
  && _schlussHoch.zeichen && _schlussHoch.seite==='ehrung' && !_schlussHoch.ohne,
  `Die erste volle Stufe am Ende des Tages steht vorn und hervorgehoben, ein Grad und ein Wiedererreichen nicht; die Ehrung ist nicht Breaking und steht auch unter „Zeichen" (${JSON.stringify(_schlussHoch.zeilen)})`);
{
  // Der Monat an der Testliga: ihre Monate sind vorbei, wenn die Uhr nach
  // der letzten Partie steht.
  const L = require('./fixture.js').ladeLiga();
  K(`window.__alt2={m:matches,p:players,s:seasons};players=${JSON.stringify(L.players)};seasons=${JSON.stringify(L.seasons)};
    matches=${JSON.stringify(L.matches)};invalidateCache();_cache._stories=[];0`);
  setNow(Math.max(...L.matches.map(m => new Date(m.created_at).getTime())) + 864e5);
  let monat = [];
  try {
    monat = J(`(()=>{const sids=[...new Set(matches.map(m=>(seasonOf(m.created_at)||{}).id))].filter(Boolean)
      .filter(sid=>seasonEnd(sid).getTime()<Date.now());
    return sids.map(sid=>{const ms=seasonEnd(sid).getTime(), l=_ehrungSchlussLegendaer('monat',ms);
      const m={id:'ehrung_des_monats_'+sid,when:new Date(ms+1),title:'M',desc:'',dataRef:{type:'ehrung',periode:'monat',sid,breaking:false,spieler:[]}};
      const h=_ehrungSchlussHtml(_ehrungSchlussZeilen(m),{max:3,kopf:EH_ENDE.monat});
      return {sid,ids:l.map(q=>q.id),kopf:h.indexOf('Am Ende des Monats')>=0,hoch:h.split('nf-sam-legendaer hoch').length-1,grp:new Set(l.map(q=>q.id+'|'+q.bis)).size};});})()`);
  } finally {
    K(`players=window.__alt2.p;matches=window.__alt2.m;seasons=window.__alt2.s;invalidateCache();_cache._stories=[];0`);
    setNow(new Date(2026, 7, 26, 18, 40).getTime());
  }
  ok(monat.length>0 && monat.some(m=>m.ids.length>0)
    && monat.every(m=>!m.ids.some(id=>['champion','vice_champion','team_of_season'].includes(id)) && m.kopf===(m.ids.length>0) && m.hoch===Math.min(3,m.grp)),
    `Die Ehrung des Monats hebt unter „Am Ende des Monats" ihre legendären hervor, nicht die Titel der Schlagzeile, dieselbe zum selben Mal in einer Zeile (${JSON.stringify(monat)})`);
}
const _ligaSpitze = _ls('lead_change', s => /^2026-11-11/.test(s.d.dayKey || '') || s.id.indexOf('2026-11-11') > 0)[0] || {};
ok(/^(Q5 und Q6|Q6 und Q5) teilen sich die Tabellenspitze$/.test(_ligaSpitze.title || '') && /^Beide stehen mit \d+ Elo oben\. Vorher stand dort Q\d\./.test(_ligaSpitze.desc || ''),
  `Gleichauf oben ist eine geteilte Spitze (${_ligaSpitze.title} / ${_ligaSpitze.desc})`);
const _klar = _ligaStories.find(s => s.id === 'spiel_91ad55b7') || {};
// Die Schlagzeile wechselt je Tag, der Satz darunter bleibt der Stand.
ok(/^(Q1 und Q2 setzen ein klares Zeichen|Klarer Satz für Q1 und Q2|Q1 und Q2 geben nur (ein Game|\d Games) ab)$/.test(_klar.title || '') && _klar.desc === 'Im Match steht es 2:1 für Q1 und Q2, 15:12 in Games.',
  `Unter einem besonderen Ausgang steht der Stand im Match in Sätzen (${_klar.title} / ${_klar.desc})`);
const _neuDuo = _ls('ambient', s => /bilden ein neues Duo/.test(s.title) && s.id < 'ambient_2026-12-09');
const _stand = _ls('ambient', s => s.id.indexOf('ambient_2026-11-12') === 0)[0] || {};
ok(!_neuDuo.length && !/Verglichen wird/.test(_ligaStories.map(s => s.desc).join(' ')),
  `In den ersten Wochen der Liga ist kein Duo neu, und der Monat vergleicht nur mit einer Tabelle, die es gab (${_neuDuo.map(s => s.title).join(' / ') || _stand.desc || 'kein Monatsstand'})`);
const _chron = _ls('chronik_geholt');
ok(_chron.some(s => /Das bringt Prestige: Q\d \+\d+/.test(s.desc)) && !_chron.some(s => /Wechsel/.test(s.desc)),
  `Die Chronik nennt das Prestige ohne einen Wechsel, den es nicht gab (${(_chron.find(s => /Prestige/.test(s.desc)) || {}).desc})`);

// Die Pause meldet sich erst ab zehn Tagen und als Satz: mit fünf stand
// „5 Tage Pause" nach dem 25.11. im Feed, bei einer Liga, die etwa fünf
// Tage im Monat spielt und deren Spieltage sechs bis acht Tage auseinander
// liegen.
// Storys über Plätze gibt es ab zehn Sätzen im Monat, von denen jeder der
// nötigen Spieler drei gespielt hat. Mit zwanzig blieb der halbe Monat ohne
// sie. Eine Karte, die das meldet, gibt es nicht; eine gespeicherte tritt
// zurück.
{
  const r = J(`(()=>{ const alt = matches, sid = currentSeason().id, m0 = matchesInSeason(sid)[0] || matches[0], t0 = +new Date(seasonOf(m0.created_at).start || m0.created_at);
    const p = players.slice(0, 6).map(x => x.id), satz = i => ({...m0, id:'rf' + i, a1:p[i % 6], a2:p[(i + 1) % 6], b1:p[(i + 2) % 6], b2:p[(i + 3) % 6], created_at:new Date(+new Date(m0.created_at) + i * 6e4).toISOString()});
    const frei = n => { matches = Array.from({length:n}, (_, i) => satz(i)); invalidateCache(); return _storyRangFrei(seasonOf(m0.created_at).id).frei; };
    try { return {neun:frei(9), zehn:frei(10)}; } finally { matches = alt; invalidateCache(); } })()`);
  ok(r.neun === false && r.zehn === true && !_ls('season_start').length && J(`_storyWiderrufen({dataRef:{type:'season_start'}})`) === true,
    `Storys über Plätze gibt es ab dem zehnten Satz, und keine Karte meldet es (${JSON.stringify(r)})`);
}
const _pausen = _ls('dry_spell').map(s => s.title);
ok(_pausen.join() === 'Die Liga pausiert seit 11 Tagen',
  `Die Pause meldet sich erst ab zehn Tagen, als Satz (${_pausen.join(' / ') || 'keine'})`);
ok(J(`[5,9,10].map(t=>_storyWiderrufen({dataRef:{type:'dry_spell',daysSince:t}})).join()`) === 'true,true,false',
  'Gespeicherte Pausen unter zehn Tagen treten zurück');

// ── Ein Match ohne Sieger ────────────────────────────────────────────
// Vier Sätze auf einmal, 6:2 2:6 7:5 4:6: die Eingabe nennt das
// Unentschieden, gespeichert werden vier Zeilen mit je einem Sieger, das
// Match hat keinen, der Verlauf trägt „Match 2:2 · unentschieden", und
// 90 Minuten nach dem letzten Satz erzählt eine Karte den Gleichstand.
setNow(new Date('2026-12-08T20:00:00Z').getTime());
const _remis = J(`(()=>{const _m=matches,_p=players,_s=seasons;
  players=['R1','R2','R3','R4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];matches=[];invalidateCache();
  const st={saetze:[{a:'6',b:'2'},{a:'2',b:'6'},{a:'7',b:'5'},{a:'4',b:'6'}]};
  const stand=_satzStandHtml(st);
  const tA=[{id:'R1',pos:'reves'},{id:'R2',pos:'drive'}], tB=[{id:'R3',pos:'reves'},{id:'R4',pos:'drive'}];
  const t0=new Date('2026-12-08T16:31:00Z').getTime();
  const c=computeMatch(tA,tB,partieFelder(satzListe(st)),t0);
  matches=c.je.map((x,i)=>Object.assign({},x.zeile,{id:'r'+i,deltas:x.res,exp_a:x.expA}));invalidateCache();
  const letzte=matches[3], bg=begegnungVon(letzte);
  const story=_newsMatchStories(Date.now())[0]||{};
  const zuFrueh=_newsMatchStories(t0+60*60000).length;
  const verlauf=vHistory();
  const abz=matches.reduce((n,m)=>n+badgesEarnedInMatch(m.id).length,0),
    gewoehnlich=matches.reduce((n,m)=>n+badgesEarnedInMatch(m.id).filter(e=>rarityOf(e.badge.id)==='common').length,0),
    chips=[...verlauf.matchAll(/<span class="mrow-bd" title="([^"]*)"/g)].reduce((k,t)=>k+t[1].split(', ').length,0);
  const r={ok:stand.ok, html:stand.html.replace(/<[^>]+>/g,''), zeilen:matches.length, sieger:matches.map(m=>m.winner).join(''),
    elo:Object.keys(c.res).length, bg:bg.winner, sa:bg.setsA, sb:bg.setsB, title:story.title||'', desc:story.desc||'',
    ohne:(story.dataRef||{}).sieger===null, zuFrueh, verlauf, abz, gewoehnlich, chips};
  matches=_m;players=_p;seasons=_s;invalidateCache();_cache._stories=[];
  return r;})()`);
setNow(new Date(2026, 7, 26, 18, 40).getTime());
// Der Chip des Matches im Verlauf: sein Text hinter dem Zeichen.
_remis.chip = ((_remis.verlauf.match(/<span class="mrow-match">.*?<\/svg><\/span>([^<]*)<\/span>/) || [])[1]) || '';
ok(_remis.ok && _remis.html === 'Unentschieden 2:2 in Sätzen · 19:19 Games' && _remis.zeilen === 4 && _remis.sieger === 'ABAB' && _remis.elo === 4,
  `Die Eingabe nimmt ein 2:2 an und speichert vier Sätze mit je einem Sieger und Elo (${_remis.html} / ${_remis.zeilen} Zeilen ${_remis.sieger})`);
// Das Match steht in einer eigenen Zeile unter den beiden Paaren; in einer
// Reihe mit den Auszeichnungen lief es als erste Pille zwischen ihnen mit.
ok((_remis.verlauf.match(/<span class="mrow-match">/g) || []).length === 1 && /<\/div>\s*<span class="mrow-match">[\s\S]*?<\/span>\s*<\/div>/.test(_remis.verlauf)
  && !/class="mrow-bd"[^>]*><span class="mrow-match"/.test(_remis.verlauf),
  'Im Verlauf steht das Match in einer eigenen Zeile unter den beiden Paaren');
ok(_remis.bg === null && _remis.sa === 2 && _remis.sb === 2 && _remis.chip === 'Match 2:2 · unentschieden',
  `Das Match hat keinen Sieger, der Verlauf nennt es unentschieden (${_remis.bg} / ${_remis.chip})`);
ok(_remis.title === 'R1 und R2 trennen sich von R3 und R4 2:2' && _remis.desc === '6:2, 2:6, 7:5 und 4:6, zusammen 19:19 Games.'
  && _remis.ohne && _remis.zuFrueh === 0,
  `Nach 90 Minuten erzählt eine Karte das Unentschieden, ohne Sieger (${_remis.title} / ${_remis.desc})`);
// Im Verlauf stand unter einem Satz nur, was selten war: fast jede
// Auszeichnung eines Satzes ist gewöhnlich, und unter vier Sätzen mit
// vierzehn Auszeichnungen stand keine. Jetzt jede, wie in der Kicker-Liga.
// Je Spieler eine Marke mit allen Zeichen; gezählt werden die Namen darin.
ok(_remis.gewoehnlich > 0 && _remis.chips === _remis.abz,
  `Der Verlauf zeigt jede Auszeichnung eines Satzes, auch die gewöhnlichen (${_remis.chips} von ${_remis.abz}, ${_remis.gewoehnlich} gewöhnlich)`);
// Die Erklärkarten holt man in den Einstellungen zurück, auch wenn keine
// geschlossen ist: der Abschnitt hieß „Hinweise" und fehlte dann ganz.
ok(J(`(()=>{const h=vSettings();return /Erklärkarten/.test(h)&&/id="hinweiseZurueckBtn"/.test(h)&&!/>Hinweise</.test(h);})()`),
  'Die Einstellungen nennen die Erklärkarten immer, unter diesem Namen');
ok(_feed.alt === 'true,true,true,false',
  'Gespeicherte Runden fester Teams und Wochenkarten mit einem Spieltag treten zurück, eine Runde mit wechselnden Partnern bleibt');

// ── Der Schlusssprint ────────────────────────────────────────────────
// „Noch 6 Tage um den Monat" war kein Satz, „liegt 17 dahinter" ließ offen,
// 17 wovon, und bei gleicher Elo stand „liegt 0 dahinter".
// Eine kleine Liga aus sechs Spielern und 24 Sätzen im August, damit die
// Rangliste belastbar ist; die Elo setzt die Attrappe von getGlobalSim.
const _sprint = J(`(()=>{const _m=matches,_p=players,orig=getGlobalSim;
  players=['P1','P2','P3','P4','P5','P6'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));
  const r=[['P1','P2','P3','P4'],['P5','P6','P1','P3'],['P2','P4','P5','P6'],['P1','P4','P2','P5'],['P3','P6','P1','P5'],['P2','P3','P4','P6']];
  matches=Array.from({length:24},(_,i)=>{const t=r[i%6];return Object.assign({id:'s'+i,a1:t[0],a2:t[1],b1:t[2],b2:t[3],
    a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',created_at:'2026-08-'+String(3+(i>>2)).padStart(2,'0')+'T18:'+String(10+i).padStart(2,'0')+':00Z'},
    partieFelder([{a:6,b:i%3}]));});
  invalidateCache();
  const ids=players.map(p=>p.id), sid=currentSeason().id;
  const bau=d=>{const elo={}, g={};ids.forEach((id,i)=>{elo[id]=1000-(i===0?0:d+i*5);g[id]=20;});return {elo,seasonPlayed:{[sid]:g},seasonEndElos:{[sid]:elo}};}; // der Monatsstand trägt die Rangliste (saisonRang)
  const hol=()=>{_cache._buildStoriesKey=null;_cache._buildStoriesResult=null;
    return _buildStories().filter(s=>(s.dataRef||{}).type==='season_endgame')[0]||{};};
  try { getGlobalSim=()=>bau(12); const eng=hol(); getGlobalSim=()=>bau(-5); const gleich=hol();
    return {titel:eng.title||'', text:eng.desc||'', gleich:gleich.desc||'', frei:_storyRangFrei(sid).frei}; }
  finally { getGlobalSim=orig; matches=_m; players=_p; invalidateCache(); _cache._stories=[]; }})()`);
ok(/^Noch \d+ Tage? bis zum Monatsende$/.test(_sprint.titel) && / liegt 17 Elo dahinter\.$/.test(_sprint.text)
  && / liegen mit \d+ Elo gleichauf\.$/.test(_sprint.gleich),
  `Der Schlusssprint nennt die Frist als Satz und den Abstand in Elo, gleichauf ohne Führenden (${_sprint.titel} | ${_sprint.text} | ${_sprint.gleich})`);

// ── Die Profilbilder ─────────────────────────────────────────────────
// 99 Bilder und die Initialen füllen die Auswahl in zwanzig Reihen zu fünf.
// Die ID steht in der Liga; was ein Spieler trägt, darf nie wegfallen.
const _bilder = J(`({n:AVATAR_OPTIONS.length, ids:new Set(AVATAR_OPTIONS.map(x=>x.id)).size, em:new Set(AVATAR_OPTIONS.map(x=>x.em)).size,
  liga:['eye','alien','butterfly','eggplant','twoface','beer','frog','hedgehog'].every(id=>avatarEmoji(id)),
  ohne:AVATAR_OPTIONS.filter(x=>/🔥|⭐|👑/.test(x.em)).length})`);
ok(_bilder.n === 99 && _bilder.ids === 99 && _bilder.em === 99 && _bilder.liga && _bilder.ohne === 0,
  `99 Profilbilder, jedes mit eigener ID und eigenem Zeichen, jedes Bild der Liga bleibt, keins mit Feuer, Stern oder Krone (${_bilder.n})`);

// ── Ein Beiname heißt nicht wie eine Auszeichnung ──────────────────
// „Der Revanchist" (Die Revanche) und „Der Aufsteiger" (Der Aufstieg)
// standen im Profilkopf, während „Revanchist" und „Aufsteiger" zugleich
// Auszeichnungen mit eigener Bedingung sind: ein Name für zwei Dinge.
const _beiAusz = J(`(()=>{const a=new Set(BADGES.map(b=>b.name.toLowerCase()));
  return SEASON_TITLES.filter(t=>a.has(String(t.beiname||'').replace(/^(Der|Die|Das) /,'').toLowerCase())).map(t=>t.id+': '+t.beiname);})()`);
ok(_beiAusz.length === 0, 'Kein Beiname einer Chronik heißt wie eine Auszeichnung' + (_beiAusz.length ? ': ' + _beiAusz.join(', ') : ''));

// ── Erklärkarten lassen sich schließen ─────────────────────────────
ok(J(`(()=>{const a=vorschauHtml('info','Probe','Satz',null,'','<i>Ersatz</i>');
  hinweiseWeg().add('Probe');const b=vorschauHtml('info','Probe','Satz',null,'','<i>Ersatz</i>');
  const c=vorschauHtml('info','Probe','Satz');hinweiseWeg().delete('Probe');
  return /data-hinweis-zu/.test(a)&&/data-hinweis="Probe"/.test(a)&&b==='<i>Ersatz</i>'&&c==='';})()`),
  'Jede Erklärkarte trägt ein Kreuz; geschlossen steht nur noch ihr Ersatz oder nichts');
ok(J('[REKORD_GRUNDWERT.koennen, REKORD_GRUNDWERT.fuegung, CHRONIK_GRUNDWERT]').join(',') === '30,20,30',
  'Rekorde beginnen bei 30 (Können) und 20 (Fügung), Chroniken bei 30');

// ── Der Feed an einem Tag mit kurzen Sätzen ─────────────────────────
// Am ersten Spieltag (Sätze bis 2, bis 14 je Spieler) stand „0 vor Domi",
// jeder feierte sein „Jubiläum" zum 10. Satz und zwei holten eine
// gewöhnliche Auszeichnung „zum 5. Mal". Die Marken standen danach bei 50
// und bei der zehnten Vergabe, und an gewöhnlichen Tagen (zwei bis drei
// Sätze bis sechs) trugen 21 von 32 Matchkarten nichts als ihr Ergebnis.
// Den ersten Tag hält jetzt der Tag fern, nicht die Zahl.
ok(J(`_vorText(0,'Domi')`) === 'gleichauf mit Domi' && J(`_vorText(7,'Domi')`) === '7 Elo vor Domi',
  'Ein Abstand von null Elo heißt „gleichauf", nicht „0 vor", und ein Abstand nennt seine Einheit');
const _jub = _ls('jubilee').map(s => s.d.pid + ':' + s.d.total + '@' + (_LIGA.find(z => z[7] === s.d.matchId) || [''])[0].slice(0, 5)).sort();
ok(_jub.join() === 'Q1:20@12-08,Q2:20@12-08,Q3:20@12-03,Q4:20@12-03,Q6:20@12-08',
  `Ein Jubiläum gibt es ab dem 10. Satz, aber nicht am ersten eigenen Spieltag (${_jub.join(' / ') || 'keins'})`);
const _marken11 = _ls('badge_marken', s => s.d.tag === '2026-11-11');
ok(J(`[1].every(n=>!_badgeTakt('common',n)) && [5,10,25].every(n=>_badgeTakt('common',n))`) === true && !_marken11.length,
  `Eine gewöhnliche Auszeichnung wird ab der fünften Vergabe erzählt, aber nicht, wenn alle vom selben Tag sind (${_marken11.map(s => s.title).join(' / ') || 'am 11.11. keine'})`);

// ── Der lange Tag und die Rückkehr einer Gruppe ─────────────────────
// Eine Gruppe von vier spielt den Tag zusammen und pausiert zusammen:
// unter einem Satz standen viermal „bestreitet den 6. Satz des Tages" und
// viermal „spielt nach 18 Tagen wieder". Zehn kurze Sätze sind dagegen kein
// langer Tag.
setNow(new Date('2026-11-20T20:00:00Z').getTime());
const _gruppeStories = liga => J(`(()=>{const _m=matches,_p=players,_s=seasons;
  players=['G1','G2','G3','G4','K1','K2','K3','K4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5,created_at:'2026-11-01T09:00:00Z'}));seasons=[];
  const z=(id,t,a,b,s)=>Object.assign({id,created_at:t,a1:a[0],a2:a[1],b1:b[0],b2:b[1],a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',deltas:{},exp_a:.5},partieFelder([{a:s[0],b:s[1],art:'n'}]));
  const G1=['G1','G2'],G2=['G3','G4'],K1=['K1','K2'],K2=['K3','K4'];
  matches=[z('g0','2026-11-01T17:00:00Z',G1,G2,[6,4]),z('k0','2026-11-19T17:00:00Z',K1,K2,[6,4])];
  [[6,3],[6,4],[3,6],[6,2],[4,6],[7,5]].forEach((s,i)=>matches.push(z('g'+(i+1),'2026-11-20T1'+(i+2)+':00:00Z',G1,G2,s)));
  for(let i=0;i<10;i++) matches.push(z('k'+(i+1),'2026-11-20T17:'+String(10+i*4).padStart(2,'0')+':00Z',K1,K2,i%2?[1,2]:[2,1]));
  // Eine Pause ist es erst, wenn die Liga währenddessen weiterspielt.
  if(${liga}) matches.push(z('kv','2026-11-10T17:00:00Z',K1,K2,[6,4]));
  invalidateCache();_cache._stories=[];
  const st=_buildStories().map(s=>({t:(s.dataRef||{}).type,title:s.title,desc:s.desc,mid:(s.dataRef||{}).matchId}));
  matches=_m;players=_p;seasons=_s;invalidateCache();_cache._stories=[];
  return st.filter(s=>s.t==='tagesmarathon'||s.t==='rueckkehr');})()`);
const _gruppe = _gruppeStories(true), _ligaPause = _gruppeStories(false).filter(s => s.t === 'rueckkehr');
setNow(new Date(2026, 7, 26, 18, 40).getTime());
const _lang = _gruppe.filter(s => s.t === 'tagesmarathon');
ok(_lang.length === 1 && _lang[0].mid === 'g6' && _lang[0].title === 'G1, G2, G3 und G4 bestreiten den 6. Satz des Tages'
  && _lang[0].desc === 'Davon gewonnen haben G1 und G2 je 4, G3 und G4 je 2.',
  `Erreichen vier den 6. Satz zusammen, steht das in einer Meldung, und zehn kurze Sätze sind kein langer Tag (${_lang.map(s => s.title + ' / ' + s.desc).join(' · ') || 'keine'})`);
const _zurueck = _gruppe.filter(s => s.t === 'rueckkehr').map(s => s.title).sort();
ok(_zurueck.join(' / ') === 'G1 und G2 gewinnen nach 18 Tagen Pause / G3 und G4 spielen nach 18 Tagen wieder',
  `Wer zusammen pausiert, kehrt in einer Meldung zurück (${_zurueck.join(' / ') || 'keine'})`);
ok(!_ligaPause.length, `Hat die Liga in der Zeit nur an einem Tag gespielt, ist es keine Rückkehr (${_ligaPause.map(s => s.title).join(' / ') || 'keine Meldung'})`);

// ── Was die Liga betrifft, steht in der Liga, nicht auf einem Gerät ──
// Ein Profilbild und die Regler lagen bei einem abgelehnten Speichern still
// in localStorage: das Bild sah nur das eine Gerät, und die Regler ließen es
// mit anderen Gewichten rechnen als alle anderen.
const GERAET = ANSCHLUSS.then(async () => {
  K(`window.__vorher={p:players,m:matches,c:cfg,se:seasons,f:sb.from};
    localStorage.setItem('padel_playerEdit_p9',JSON.stringify({avatar_id:'wolf'}));
    localStorage.setItem('padel_playerEdit_p8',JSON.stringify({avatar_id:'clown'}));
    localStorage.setItem('padel_cfg_overrides',JSON.stringify({k_factor:99}));0`);
  const roh = `[{id:'p9',name:'Neun',avatar_id:null},{id:'p8',name:'Acht',avatar_id:'alien'}]`;
  K(`window.__roh=${roh};_overridesVerwerfen();_datenEinbauen({p:__roh,m:[],c:{id:1,k_factor:40},se:[]});0`);
  const e = J(`({bild:players[0].avatar_id,liga:players[1].avatar_id,k:cfg.k_factor,ov:localStorage.getItem('padel_cfg_overrides')})`);
  ok(e.bild === 'wolf' && e.liga === 'alien' && e.k === 40 && e.ov === null,
    `Ein Gerätewert der Regler gilt nicht und wird verworfen; ein Profilbild nur dieses Geräts bleibt sichtbar, das der Liga geht vor (${e.bild}/${e.liga}/${e.k})`);
  // Die Spalte nimmt kein Bild an: es bleibt auf dem Gerät, bis sie es tut.
  K(`window.__upd=[];sb.from=()=>({update:o=>({eq:(k,id)=>({is:async()=>{__upd.push(id+':'+o.avatar_id);return {error:{message:'invalid input syntax for type integer'}};}})})});
    _avatareNachziehen([{id:'p9',avatar_id:null},{id:'p8',avatar_id:'alien'}]);0`);
  await new Promise(r => setImmediate(r));
  const a = J(`({u:__upd.join(','),p9:localStorage.getItem('padel_playerEdit_p9'),p8:localStorage.getItem('padel_playerEdit_p8')})`);
  K(`window.__upd=[];sb.from=()=>({update:o=>({eq:(k,id)=>({is:async()=>{__upd.push(id+':'+o.avatar_id);return {error:null};}})})});
    _avatareNachziehen([{id:'p9',avatar_id:null}]);0`);
  await new Promise(r => setImmediate(r));
  const b = J(`({u:__upd.join(','),p9:localStorage.getItem('padel_playerEdit_p9')})`);
  ok(a.u === 'p9:wolf' && a.p9 !== null && a.p8 === null && b.u === 'p9:wolf' && b.p9 === null,
    'Ein lokales Profilbild wird in die Liga nachgetragen und erst danach vergessen; hat die Liga schon eines, gewinnt die Liga');
  K(`players=__vorher.p;matches=__vorher.m;cfg=__vorher.c;seasons=__vorher.se;sb.from=__vorher.f;invalidateCache();0`);

// ── Alle Sätze, auch über der tausendsten ───────────────────────────
// Die Datenbank gibt höchstens 1000 Zeilen je Anfrage zurück. Die Attrappe
// tut dasselbe: ohne Seiten kämen von 2345 Sätzen die ältesten 1000 an.
{
  const lauf = (zahl, bekannt) => K(`(async()=>{
    const _f=sb.from,_m=matches;let auf=0,offen=0,max=0;const folge=[];
    const zeilen=Array.from({length:${zahl}},(_,i)=>({id:'s'+String(i).padStart(6,'0'),created_at:new Date(1.75e12+Math.floor(i/3)*60000).toISOString()}));
    sb.from=()=>{let von=0,bis=1e9;const q={select:()=>q,order:k=>{folge.push(k);return q;},range:(a,b)=>{von=a;bis=b;return q;},
      then:ja=>{auf++;offen++;max=Math.max(max,offen);Promise.resolve().then(()=>{offen--;ja({data:zeilen.slice(von,Math.min(bis+1,von+1000)),error:null});});}};return q;};
    matches=zeilen.slice(0,${bekannt});
    try{const r=await _partienLaden();return JSON.stringify({n:r.data.length,letzte:r.data[r.data.length-1]?.id||'',ids:new Set(r.data.map(m=>m.id)).size,auf,max,id:folge.includes('id')});}
    finally{sb.from=_f;matches=_m;}})()`).then(JSON.parse);
  const viele = await lauf(2345, 0), warm = await lauf(2345, 2344), voll = await lauf(1000, 0), wenig = await lauf(708, 700);
  ok(viele.n === 2345 && viele.ids === 2345 && viele.letzte === 's002344' && viele.id,
    'Eine Liga mit 2345 Sätzen kommt ganz an, bis zur neuesten: ' + JSON.stringify(viele));
  ok(warm.n === 2345 && warm.auf === 3 && warm.max === 3 && voll.n === 1000 && voll.auf === 2 && wenig.n === 708 && wenig.auf === 1,
    'Bekannte Seiten laden gleichzeitig, und unter tausend Sätzen bleibt es eine Abfrage: ' + JSON.stringify([warm, voll, wenig]));
  const fehler = await K(`(async()=>{const _f=sb.from;sb.from=()=>{const q={select:()=>q,order:()=>q,range:()=>q,then:ja=>ja({data:null,error:{message:'weg'}})};return q;};
    try{return (await _partienLaden()).error?.message||'';}finally{sb.from=_f;}})()`);
  ok(fehler === 'weg', 'Scheitert eine Seite, gilt der ganze Abruf als gescheitert');
}

// ── Ein Regler gilt für die ganze Liga oder gar nicht ─────────────────
{
  const e = JSON.parse(await K(`(async()=>{
    const _f=sb.from,_t=toast,_r=render,_tab=tab,_g=document.getElementById,_k=cfg.k_factor;const sl={value:'77'},an={textContent:''},m=[];
    document.getElementById=id=>id==='probe'?sl:id==='probev'?an:_g.call(document,id);
    toast=(t,a,o)=>m.push(t+'|'+((o||{}).sub||''));render=()=>m.push('gezeichnet');tab='settings';
    let fehler=true;sb.from=()=>({update:()=>({eq:async()=>({error:fehler?{message:'weg'}:null})})});
    localStorage.removeItem(REG_LS);
    bindSlider('probe','k_factor',v=>v,v=>v);
    await sl.onchange();const nein={k:cfg.k_factor===_k,ls:localStorage.getItem(REG_LS)};
    fehler=false;await sl.onchange();const ja=cfg.k_factor===77;
    sb.from=_f;toast=_t;render=_r;tab=_tab;document.getElementById=_g;cfg.k_factor=_k;invalidateCache();
    return JSON.stringify({nein,ja,m});})()`.replace(/REG_LS/g, "'padel_cfg_overrides'")));
  ok(e.nein.k && e.nein.ls === null && e.ja && e.m[0] === 'gezeichnet' && /^Nicht gespeichert\|/.test(e.m[1]) && /^Gespeichert\|/.test(e.m[2]),
    'Lehnt die Datenbank einen Regler ab, gilt er nirgends und die Meldung sagt es; gespeichert gilt er sofort: ' + JSON.stringify(e));
}
  const topf = J(`(()=>{const n=_monatsDeckel();_cache._awards={};for(let i=0;i<n;i++)_cache._awards['x'+i]=1;
    getCachedAwardRankings('season');const r=Object.keys(_cache._awards).length;invalidateCache();return {n,r};})()`);
  ok(topf.r === topf.n + 1, 'Der Topf der Awards hat Platz für jeden Monat der Liga: ' + JSON.stringify(topf));
});

// ── Das Titelband [§C26] ─────────────────────────────────────────────
// Fünf Plätze in einem Bogen [§C26]: bis fünf Titel ein Stern je Titel, ab
// sechs die Zahl auf dem mittleren Platz und vier Sterne daneben. Zuerst
// standen fünf Sterne und dahinter die Ziffer, breiter als der Reif, danach
// die Zahl zwischen zwei Sternen: mit dem sechsten Titel fielen drei Sterne
// weg, und sechs sahen nach weniger aus als fünf.
const band = J(`[1,2,3,4,5,6,9,12,25,48].map(n => {
  const s = _znSterneSvg(n);
  const pfad = k => (s.split('class="' + k + '" d="')[1]||'').split('"')[0];
  const t = s.match(/<text x="([0-9.]+)"[^>]*>([0-9]+)<[/]text>/);
  const P = _titelPlaetze(n, ZN_TI_GR, ZN_TI_R, 1.55, ZN_TI_BIS);
  return {n, sterne: pfad('zs').split('M').length - 1, facetten: pfad('zs-h').split('M').length - 1,
    breite: +((s.match(/width="([0-9.]+)"/)||[])[1] || 0), hoehe: +((s.match(/height="([0-9.]+)"/)||[])[1] || 0),
    zahl: t ? +t[2] : null, mitte: t ? +t[1] : null,
    gespiegelt: P.every((p, i) => Math.abs(p.w + P[P.length-1-i].w) < 1e-9 && p.f === P[P.length-1-i].f),
    luecke: P.slice(1).map((p, i) => (p.w - P[i].w) * ZN_TI_R - (p.f + P[i].f) * ZN_TI_GR * .8),
    aussen: P.length ? P[0].f : 0, innen: P.length ? P[(P.length - 1) >> 1].f : 0};
})`);
ok(band.every(b => b.n <= 5 ? b.sterne === b.n && b.zahl === null
     : b.sterne === 4 && b.zahl === b.n && Math.abs(b.mitte - b.breite/2) < .2),
  'Titelband: bis fünf ein Stern je Titel, ab sechs die Zahl in der Mitte und vier Sterne daneben: ' + JSON.stringify(band.map(b => b.n + ':' + b.sterne + '/' + b.zahl)));
ok(band.every(b => b.breite <= 43 && b.hoehe === 10) && band.find(b => b.n === 6).breite > band.find(b => b.n === 5).breite * .95
   && band.every(b => b.gespiegelt && b.luecke.every(l => l > .5) && b.innen >= b.aussen),
  'Titelband: im Bogen schmal, gespiegelt, ohne Berührung, bei jeder Titelzahl gleich hoch und beim sechsten Titel nicht kleiner: ' + JSON.stringify(band.map(b => b.n + ':' + b.breite)));
ok(band.every(b => b.facetten === 5 * b.sterne), 'Titelband: jeder Stern trägt fünf helle Facetten');
// Über dem Zeichen mit dunkler Kante: ab etwa sieben Titeln stand dort Gold
// auf dem goldenen Licht der Aura.
const bogen = J(`[3,8,25].map(n => {
  const s = _insSterne(n, 'b_');
  const d = (s.match(/<path d="([^"]*)"/)||[])[1] || '';
  const t = s.match(/<text x="([0-9.]+)"[^>]*>\\s*([0-9]+)<[/]text>/);
  return {n, sterne: d.split('M').length - 1, zahl: t ? +t[2] : null, x: t ? +t[1] : null,
    kante: s.split('stroke="' + INS_STERN_KANTE + '"').length - 1};
})`);
ok(bogen[0].sterne === 3 && bogen[0].zahl === null && bogen[0].kante === 1
   && bogen.slice(1).every(b => b.sterne === 4 && b.zahl === b.n && b.x === 50 && b.kante === 2),
  'Über dem Zeichen dieselbe Form, Sterne und Zahl mit dunkler Kante: ' + JSON.stringify(bogen));

// ── Tages- und Wochenkönig ohne Mindestzahl [§C28] ───────────────────
// Mit fünf Spieltagen und drei Wochen standen beide Awards einer Saison bis
// weit in den Monat leer, und ihr Blatt sagte „Keine Daten". An den ersten
// drei Spieltagen der Testliga hat jeder höchstens drei eigene Spieltage —
// und es gibt trotzdem einen Tageskönig.
{
  const {ladeLiga} = require('./fixture.js');
  const L = ladeLiga();
  const tage = [...new Set(L.matches.map(m => m.created_at.slice(0, 10)))].sort().slice(0, 3);
  const frueh = L.matches.filter(m => tage.includes(m.created_at.slice(0, 10)));
  setNow(new Date(tage[2] + 'T12:00:00Z').getTime() + 30 * 86400000);
  const k = J(`(()=>{const _m=matches,_p=players,_s=seasons;
    players=${JSON.stringify(L.players)};seasons=${JSON.stringify(L.seasons)};matches=${JSON.stringify(frueh)};invalidateCache();
    const R=awardRankings('all');
    const r={tag:awListe('dayKing',R).map(x=>x.n), satz:[AWARD_META.dayKing.why, AWARD_META.weekKing.why]};
    matches=_m;players=_p;seasons=_s;invalidateCache();return r;})()`);
  ok(k.tag.length > 0 && Math.max(...k.tag) <= 3 && k.satz.every(t => !/\bab \d/.test(t)),
    'Tages- und Wochenkönig zählen ohne Mindestzahl, nach drei Spieltagen steht ein Tageskönig: ' + JSON.stringify(k));
}
// Die Quoten passen zu dem, was gespielt wird: an einem Spieltag drei bis
// vier Sätze, in einer Woche selten mehr als acht. Die Woche
// verlangte fünf Siege für den Player of the Week, die Awards zehn Sätze für
// eine Quote — eine Woche mit zwei Spieltagen und fünf Sätzen, von denen p1
// und p2 vier gewinnen, hatte weder einen Player of the Week noch eine Beste
// Bilanz, einen Clutch-Player oder eine Schwächste Bilanz, weder in der
// Woche noch im Monat.
{
  setNow(new Date(2026, 7, 10, 12, 0).getTime());
  const q = J(`(()=>{const _m=matches,_p=players,_s=seasons;
    players=['p1','p2','p3','p4'].map(id=>({id,name:id,hidden:false,elo:0,drive:.5}));seasons=[];
    const mk=(id,tag,std,a,b)=>({id,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
      ...partieFelder([{a,b,art:'n'}]),deltas:a>b?{p1:5,p2:5,p3:-5,p4:-5}:{p1:-5,p2:-5,p3:5,p4:5},exp_a:.5,created_at:new Date(2026,7,tag,std).toISOString()});
    matches=[mk('q1',4,18,6,4),mk('q2',4,19,6,4),mk('q3',4,20,4,6),mk('q4',6,18,6,4),mk('q5',6,19,6,3)];invalidateCache();
    const wk=_wochenKey(matches[0].created_at);
    const _ws=awWeekStart; awWeekStart=new Date(2026,7,3);
    const woche=awardRankings('week'); awWeekStart=_ws;
    const saison=awardRankings('season', currentSeason().id);
    const hat=(R,k)=>awListe(k,R).length>0;
    const r={potw:_periodWinnerMap(matches,'week')[wk]||null,
      woche:['perfect','worstWr','clutch'].filter(k=>!hat(woche,k)),
      saison:['perfect','worstWr','clutch','concreteWall','worstTeam'].filter(k=>!hat(saison,k)),
      hoch:Object.keys(AW_MIN).filter(k=>AW_MIN[k]>5)};
    matches=_m;players=_p;seasons=_s;invalidateCache();return r;})()`);
  ok(q.potw === 'p1' || q.potw === 'p2',
    'Vier Siege aus fünf Sätzen an zwei Spieltagen tragen den Player of the Week: ' + JSON.stringify(q.potw));
  ok(!q.woche.length && !q.saison.length,
    'Fünf Sätze tragen die Quoten-Awards in Woche und Saison, leer blieb: ' + JSON.stringify({woche: q.woche, saison: q.saison}));
  ok(!q.hoch.length, 'Keine Mindestzahl der Awards über fünf: ' + JSON.stringify(q.hoch));
  setNow(new Date(2026, 7, 26, 18, 40).getTime());
}
// Dieselbe Sache hat einen Namen: kein „Spieler des Tages" neben „Player of
// the Day", kein „Duell" für Sätze gegeneinander — in keinem Text der App.
{
  const html = require('fs').readFileSync(require('./ziel.js'), 'utf8');
  const fund = (html.match(/Spieler des Tages|Spieler der Woche/gi) || []).concat(html.match(/\bDuell\w*|\bBegegnung\w*|Satzquote/g) || []);
  ok(fund.length === 0, 'Kein „Spieler des Tages", „Duell", „Begegnung" oder „Satzquote" in der App: ' + JSON.stringify([...new Set(fund)]));
}

// Eine Szene misst nicht in Container-Einheiten: mit Schrift und Abstand in
// `cqi` maß Safari eine Spalte, bevor die Schrift ihre Größe hatte, und der
// Stand lag als Ziffernknäuel über seiner Kapsel. Eine Szene ist eine
// Zeichnung mit eigenem Maßstab.
{
  const css = require('fs').readFileSync(require('./ziel.js'), 'utf8');
  const regeln = (css.match(/\.(?:sz|szk)[-\w. >:]*\{[^}]*\}/g) || []);
  ok(regeln.length >= 10 && !regeln.some(r => /font[^;]*cq[iwhb]/.test(r)),
    'Keine Szene setzt ihre Schrift in Container-Einheiten: ' + JSON.stringify(regeln.filter(r => /font[^;]*cq/.test(r)).slice(0, 3)));
}

// Ein Rückblick mit festem Termin gilt nur an seinem Tag (`AMBIENT_TERMIN`):
// die Halbzeit lag auch im gewöhnlichen Losverfahren, und am 26.11. stand
// „Der November 2026 ist zur Hälfte gespielt" im Feed.
{
  const t = J(`[['ambient_2026-11-26_15','rueckblick_halbzeit'], ['ambient_2026-11-15_15','rueckblick_halbzeit'],
    ['ambient_2027-03-02_15','rueckblick_jahr'], ['ambient_2027-01-01_15','rueckblick_jahr']]
    .map(([id, sub]) => _storyAbgemeldet({id, dataRef:{type:'ambient', sub}}))`);
  ok(t.join() === 'true,false,true,false',
    'Halbzeit nur am 15., Jahresblick nur am 1. Januar, an jedem anderen Tag tritt die Karte zurück: ' + t.join());
}

// Eine Karte über ein Duo zeigt ein Duo: darunter stand „dahinter X und Y
// mit +2", und was das zweite Duo mit der Aussage zu tun hatte, sagte
// nichts. Auch eine gespeicherte Karte mit Nachbarn (`z2`) zeichnet nur die
// beiden und die Bahn der Erwartung.
{
  const c = J(`(()=>{const _p=players;players=['p1','p2','p3','p4'].map(id=>({id,name:'N'+id,hidden:false,elo:0,drive:.5}));invalidateCache();
    const h=_faktBild({dataRef:{type:'ambient',sub:'duo_chemie',bild:{f:'chemie',a:'p1',b:'p2',g:19,w:13,e:10.1,v:12,z2:['p3','p4',2]}}})||'';
    players=_p;invalidateCache();return {fremd:/Np3|Np4|dahinter/.test(h), bahn:/ff-ew-b/.test(h)};})()`);
  ok(!c.fremd && c.bahn, 'Die Duo-Chemie zeigt nur ihr Duo und die Bahn der Erwartung: ' + JSON.stringify(c));
}

// Eine einmalige Auszeichnung (300 Siege, die erste Partie …) ist
// freigeschaltet, nicht „zum ersten Mal" geholt, und hat keine Abstufung:
// die Siegermaschine kam im Feed „zum ersten Mal" und trug im Prestige
// „3. + 4. Mal −18 %". Eine Liste für alle (`badgeEinmalig`).
{
  let e; try { e = J(`(()=>{const _p=players;players=[{id:'e1',name:'Eins',hidden:false,elo:0}];invalidateCache();
    try{const liste=_prestigeRegelListe(), zeile=(liste.split('data-id="wins200"')[1]||'').split('</div>')[0];
      const med=_spOccasionBild({key:'medaille',data:{id:'wins200',name:'Siegermaschine',ic:'trophy',klasse:'rare',ids:['e1'],traeger:['e1'],alle:[{pid:'e1',rang:1}]}})||'';
      const abs=_newsAbschlussHtml([{id:'wins200',name:'Siegermaschine',ic:'trophy',klasse:'rare',spieler:[{pid:'e1',mal:1}]}])||'';
      const ehr=_ehrungLegText({pid:'e1',id:'wins200',name:'Siegermaschine',bis:1})||'';
      return {fn:typeof badgeEinmalig==='function' && badgeEinmalig('wins200') && !badgeEinmalig('champion'),
        prestige:/einmalig/.test(zeile) && !/Mal −/.test(zeile), medaille:/szk-medaille/.test(med) && !/×|ersten|Mal/.test(med),
        abschluss:/frei/.test(abs) && !/ersten/.test(abs), ehrung:!/ersten Mal/.test(ehr)};}
    finally{players=_p;invalidateCache();}})()`); } catch(x) { e = {fehler:String(x).slice(0, 80)}; }
  ok(!!e.fn && !!e.prestige && !!e.medaille && !!e.abschluss && !!e.ehrung,
    'Einmalige Auszeichnungen heißen freigeschaltet und tragen keine Abstufung: ' + JSON.stringify(e));
}
// Der dritte und vierte Meistertitel zählen 10 % weniger, nicht 5 %.
ok(J(`_auszeichnungsRegel('champion').abnahme`) === 0.10, 'Meister der Saison: der dritte und vierte Titel zählen 10 % weniger');
// Die Tagesmuster greifen ab drei Sätzen an einem Tag: ein Spieler kommt
// meist auf drei bis vier, und mit fünf gab es den Schwarzen Tag, den
// Comeback-Tag und den Zusammenbruch fast nie.
{
  const t = J(`(()=>{const mk=(i,a,b)=>({id:'t'+i,a1:'p1',a2:'p2',b1:'p3',b2:'p4',a1_side:'reves',a2_side:'drive',b1_side:'reves',b2_side:'drive',
      ...partieFelder([{a,b,art:'n'}]),created_at:new Date(2026,7,4,18,i*20).toISOString()});
    const ms=[mk(0,3,6),mk(1,4,6),mk(2,2,6)], bis=new Date(2026,7,6).getTime();
    return {tag:BG.tag, schwarz:BADGES.find(b=>b.id==='black_day').count('p1',ms,bis)};})()`);
  ok(t.tag === 3 && t.schwarz === 1, 'Die Tagesmuster greifen ab drei Sätzen: drei verlorene Sätze an einem Tag sind ein Schwarzer Tag: ' + JSON.stringify(t));
}

// ── Eine lange Liga: Leitern ohne Ende, Zahlen mit Punkt ─────────────
// Nachgespielt über sechs Jahre und 11.000 Sätze: die Meilensteine endeten
// bei festen Stufen (die Rivalität bei 500 Begegnungen, die Games nach
// 10.000) oder kamen jede Woche (jedes 50. Game, jede 100. Satz der Liga),
// das Prestige stand fünfstellig ohne Punkt, und die Chronik jedes Spielers
// rechnete ab dem 61. Monat jeden Monat neu.
// Jede Rechnung in einem try: gegen eine Fassung ohne die Regel soll die
// Zusicherung fallen und nicht die Suite abbrechen.
const Jt = s => { try { return J(s); } catch(e){ return {fehler:String(e && e.message || e).slice(0, 120)}; } };
{
  const L = Jt(`(()=>{const m=[];for(let n=1;n<=300000;n++) if(_rundeMarke(n,50)) m.push(n);
    const g=[];for(let n=1;n<=300000;n++) if(_rundeMarke(n,500)) g.push(n);
    const luecke=a=>Math.min(...a.slice(1).map((x,i)=>x-a[i]));
    return {m3500:_rundeMarke(3500,50), m3700:_rundeMarke(3700,50), m1050:_rundeMarke(1050,50), m950:_rundeMarke(950,50),
      m15000:_rundeMarke(15000,50), m12000:_rundeMarke(12000,50), sLetzte:m[m.length-1], sLuecke:luecke(m),
      gLetzte:g[g.length-1], gLuecke:luecke(g), g12500:_rundeMarke(12500,500), g15000:_rundeMarke(15000,500), g9500:_rundeMarke(9500,500),
      zw:_rundeMarkeZwischen(2990,3020,500), zwNull:_rundeMarkeZwischen(3010,3400,500),
      l:[_ligaSchritt(500,100),_ligaSchritt(5000,100),_ligaSchritt(11000,100),_ligaSchritt(120000,100),_ligaSchritt(15000,1000),_ligaSchritt(120000,1000)],
      riv:[10,20,100,150,1000,1500,1750].map(n=>n%_markeSchritt(n,10)===0)};})()`);
  ok(L.m3500 === true && L.m3700 === false && L.m1050 === false && L.m950 === true && L.m15000 === true && L.m12000 === false,
    'Sätze und Siege: jede 50. Marke bis 999, ab 1.000 jede 500., ab 10.000 jede 5.000.: ' + JSON.stringify(L));
  ok(L.sLetzte >= 295000 && L.sLuecke >= 50 && L.gLetzte >= 290000 && L.gLuecke >= 500 && L.g12500 === false && L.g15000 === true && L.g9500 === true,
    'Die Leitern enden nie (Marken bis 300.000) und kommen nie öfter als alle 50 Sätze oder 500 Games; Games ab 10.000 je 5.000');
  ok(L.zw === 3000 && L.zwNull === null, 'Ein Satz mit mehreren Games überspringt keine Marke: zwischen 2.990 und 3.020 Games liegt die 3.000');
  ok(Array.isArray(L.l) && L.l.join() === '100,500,1000,10000,5000,10000',
    'Die Marken der Liga: je 100 Sätze, ab 1.000 je 500, ab 10.000 je 1.000; Games ab 10.000 je 5.000, ab 100.000 je 10.000: ' + JSON.stringify(L.l));
  ok(Array.isArray(L.riv) && L.riv.join() === 'true,true,true,true,true,true,false',
    'Rivalität: jede 10. Begegnung bis 100, jede 50. bis 1.000, danach jede 500.: ' + JSON.stringify(L.riv));
}
{
  // Die Leiste der Liga-Marken: Werte mit Punkt, jede Marke mit Monat und
  // Jahr, kein Monat zweimal, die Dauer zwischen zwei Marken, und eine
  // offene Marke heißt „in Sicht", nicht ein angebrochener Monat.
  const r = Jt(`(()=>{const t=(y,m,d)=>new Date(y,m,d,20).getTime();
    const a=_FF_FORM.ligaleiste({art:'saetze',m:11000,n:11012,erreicht:true,l:[[8000,t(2025,2,3)],[9000,t(2025,8,9)],[10000,t(2026,3,2)],[11000,t(2026,9,9)]]},{},v=>v===11000);
    const b=_FF_FORM.ligaleiste({art:'games',m:100000,n:99950,erreicht:false,l:[[80000,t(2025,8,1)],[90000,t(2026,3,1)],[100000,null]]},{},()=>false);
    const txt=h=>h.replace(/<[^>]+>/g,' ').replace(/\\u00a0/g,' ').replace(/\\s+/g,' ').trim();
    const mon=h=>(h.match(/<small[^>]*>([^<]*)<\\/small>/g)||[]).map(x=>x.replace(/<[^>]+>/g,''));
    return {a:txt(a), b:txt(b), ma:mon(a), mb:mon(b)};})()`);
  const ma = r.ma || [];
  ok(/8\.000 .* 9\.000 .* 10\.000/.test(r.a) && !/11\.000/.test(r.a) && ma.length === 4 && new Set(ma).size === 4 && ma.every(x => /^\S+\s20\d\d$/.test(x)) && /6 Mon\./.test(r.a),
    'Die Leiste der Liga-Marken: Werte mit Punkt, je Marke Monat und Jahr, keiner zweimal, die Dauer dazwischen; die Marke des Titels steht nicht noch einmal: ' + JSON.stringify(r));
  ok(/noch 50/.test(r.b || '') && (r.mb || []).slice(-1)[0] === 'in Sicht' && /80\.000/.test(r.b || ''),
    'Eine offene Marke zeigt, was fehlt, und „in Sicht" statt eines angebrochenen Monats: ' + r.b);
}
{
  // Am Ring des besten Duos stand „2" und „3": ein Rang für Duos, den es
  // nicht gibt, und bei fast gleicher Quote lagen die Ziffern übereinander.
  const r = Jt(`(()=>{const pm=pmap(), ids=Object.keys(pm).slice(0,4); if(ids.length<4) return {leer:true};
    const h=_FF_FORM.duoring({r:[[ids[0],ids[1],77],[ids[2],ids[3],73],[ids[0],ids[2],72]]},{});
    return {text:/<text/.test(h), dahinter:/dahinter 73/.test(h.replace(/\\u00a0/g,' '))};})()`);
  ok(r.leer || (r.text === false && r.dahinter === true), 'Am Ring des besten Duos steht keine Ziffer für einen Rang, die Quote des Duos dahinter als Zahl: ' + JSON.stringify(r));
}
{
  // Die Seiten heißen Drive und Revés, auch im Satz einer Chronik.
  const r = Jt(`DISZIPLINEN.filter(d=>d.monat).filter(d=>/(vorne|hinten) \\$\\{|% (vorne|hinten)|: vorne, hinten/.test(String(d.monat.ev)+' '+(d.monat.cond||''))).map(d=>d.id)`);
  ok(Array.isArray(r) && !r.length, 'Keine Chronik nennt die Seiten „vorne" und „hinten": ' + JSON.stringify(r));
}
{
  // Prestige wird mit den Jahren fünfstellig und trägt dann den Punkt.
  const r = Jt(`(()=>{const alt=prestigeOf, pid=Object.keys(pmap())[0];
    prestigeOf=()=>({punkte:13319, stufe:INSIGNIEN.length-1, grad:0, naechste:null});
    let h=''; try{ h=_newsLeiter(pid); } finally { prestigeOf=alt; }
    return h.replace(/<[^>]+>/g,' ');})()`);
  ok(typeof r === 'string' && /13\.319/.test(r) && !/13319/.test(r), 'Die Leiter auf der Karte schreibt 13.319 Prestige, nicht 13319');
}
{
  // Ein Topf mit einem Eintrag je Monat hält alle Monate. Mit Deckel 60
  // rechnete ab dem 61. Monat jede Laufbahn jeden Monat neu.
  const r = Jt(`(()=>{const sm=matches, sp=players;
    const ps=['q1','q2','q3','q4'].map(id=>({id,name:id}));
    const liste=[]; for(let i=0;i<80;i++){ const d=new Date(2019,i,10,19);
      liste.push({id:'mz'+i,a1:'q1',a2:'q2',b1:'q3',b2:'q4',a1_side:'drive',a2_side:'reves',b1_side:'drive',b2_side:'reves',...partieFelder([{a:6,b:4,art:'n'}]),created_at:d.toISOString()}); }
    players=ps; matches=liste; invalidateCache();
    const alt=_seasonTitleCtxRechnen; let n=0; _seasonTitleCtxRechnen=(...a)=>{n++;return alt(...a);};
    let erst=0, zweit=0;
    try { seasonTitleHistory('q1'); erst=n; seasonTitleHistory('q2'); zweit=n-erst; }
    finally { _seasonTitleCtxRechnen=alt; players=sp; matches=sm; invalidateCache(); }
    return {erst, zweit};})()`);
  ok(r.erst >= 60 && r.zweit === 0, 'Die Chronik des zweiten Spielers rechnet keinen Monat neu, auch nach 80 Monaten: ' + JSON.stringify(r));
}

// Der Anschluss läuft asynchron (Speichern); das Ergebnis erst danach.
{
  // Der Tabellensprung wächst mit dem Feld: mit zwanzig Spielern waren drei
  // Plätze Alltag, und derselbe Spieler sprang an einem Tag zweimal.
  setNow(Date.UTC(2026, 8, 26, 20));
  let S; try { S = JSON.parse(K(`JSON.stringify((() => {
    const _p = players, _m = matches, _s = seasons;
    try {
      let z = 7; const rnd = () => (z = (z * 48271) % 2147483647) / 2147483647;
      players = Array.from({length:20}, (_, i) => ({id:'p' + String(i).padStart(9, '0'), name:'Spieler ' + i, hidden:false, elo:0}));
      const l = [];
      for(let d = 1; d <= 25; d++) for(let k = 0; k < 10; k++){
        const ids = players.map(p => p.id).sort(() => rnd() - .5).slice(0, 4), a = rnd() < .5, v = Math.floor(rnd() * 5);
        const g = a ? [6, v] : [v, 6];
        l.push({id:'s' + d + '_' + k, a1:ids[0], a2:ids[1], b1:ids[2], b2:ids[3], a1_side:'reves', a2_side:'drive', b1_side:'reves', b2_side:'drive',
          sets:[g], set_kind:['n'], sets_a:a ? 1 : 0, sets_b:a ? 0 : 1, games_a:g[0], games_b:g[1], winner:a ? 'A' : 'B', exp_a:.5, deltas:{},
          created_at:new Date(Date.UTC(2026, 8, d, 12, k * 6)).toISOString()});
      }
      matches = l; seasons = []; invalidateCache();
      const d = {}; simulateEloWithSliders(matches).history.forEach(h => d[h.matchId] = h.deltas);
      matches.forEach(m => m.deltas = d[m.id] || {}); invalidateCache();
      const st = (_buildStories() || []).filter(s => s.dataRef && s.dataRef.type === 'tabellensprung');
      const tage = {}; let klein = 0;
      st.forEach(s => { const k = s.dataRef.pid + tagKey(s.when); tage[k] = (tage[k] || 0) + 1; if(s.dataRef.pre - s.dataRef.post < 4) klein++; });
      return {n:st.length, doppelt:Object.values(tage).filter(v => v > 1).length, klein};
    } finally { players = _p; matches = _m; seasons = _s; invalidateCache(); }
  })())`)); } catch(e){ S = {fehler:String(e).slice(0, 80)}; }
  ok(S.n > 0 && S.klein === 0 && S.doppelt === 0,
    'Bei zwanzig Spielern braucht der Tabellensprung vier Plätze, je Spieler und Tag einmal: ' + JSON.stringify(S));
}
{
  // Der Jahresrückblick zeigt das Gesicht dessen, den sein Satz nennt. Vorher
  // stand immer die Prestige-Spitze auf der Karte, auch wenn der Satz den
  // Spieler mit den meisten Meistertiteln nannte.
  const {ladeLiga} = require('./fixture.js');
  const L = ladeLiga();
  setNow(new Date(2027, 0, 1, 15, 5).getTime());
  let r; try { r = J(`(() => {
    const _m=matches,_p=players,_s=seasons;
    players=${JSON.stringify(L.players)};seasons=${JSON.stringify(L.seasons || [])};matches=${JSON.stringify(L.matches)};invalidateCache();
    try {
    const pm = pmap(), nameOf = pid => (pm[pid]||{}).name || '?';
    // Die Spitze im Prestige ist hier ein anderer als der mit den meisten
    // Titeln: nur dann sieht man, wessen Gesicht die Karte trägt.
    const _pt = prestigeTabelle, echt = _pt();
    prestigeTabelle = () => Object.assign({}, echt, {rang:echt.rang.slice(1).concat(echt.rang.slice(0, 1))});
    let t; try { t = _ambientTemplatePool(new Date(2027, 0, 1, 15, 5), pm, nameOf).find(x => x.key === 'rueckblick_jahr'); }
    finally {}
    const _make = t && t.make;
    if(t) t.make = rng => { try { return _make(rng); } finally { prestigeTabelle = _pt; } };
    const x = t ? t.make(_ambientRng(1)) : null;
    if(!x) return null;
    const id = (x.dataRef || {}).ambientPid, n = id ? nameOf(id) : '';
    return {gesicht:n, nennt:!!n && (x.title + ' ' + x.desc).indexOf(n) >= 0, punkt:!/\\d{5}/.test(x.desc), desc:x.desc};
    } finally { matches=_m;players=_p;seasons=_s;invalidateCache(); }
  })()`); } catch(e){ r = {fehler:String(e).slice(0, 80)}; }
  ok(!!r && r.nennt && r.punkt, 'Der Jahresrückblick zeigt das Gesicht dessen, den sein Satz nennt, und große Zahlen mit Punkt: ' + JSON.stringify(r));
}
// Die Schlagzeilen der Auszeichnung und des Serien-Rekords waren Etiketten
// mit Doppelpunkt („Clara: Dominator", „Serien-Rekord: Clara"). Über jeden
// zweiten Spieltag der Testliga, die Uhr jeweils am Ende des Tages: jede
// ist ein Satz, auch gebündelt.
{
  const L = require('./fixture.js').ladeLiga();
  const gesehen = {}, etikett = [];
  let fehler = null;
  K(`window.__alt={m:matches,p:players,s:seasons};players=${JSON.stringify(L.players)};seasons=${JSON.stringify(L.seasons)};0`);
  const tage = [...new Set(L.matches.map(m => String(m.created_at).slice(0, 10)))].sort().filter((_, i) => i % 2 === 0);
  for(const t of tage){
    const bis = new Date(t + 'T23:59:59').getTime();
    setNow(bis);
    try {
      JSON.parse(K(`matches=${JSON.stringify(L.matches.filter(m => new Date(m.created_at).getTime() <= bis))};
        invalidateCache();_cache._stories=[];(()=>{const r=_buildStories()||[];let f=[];try{f=_consolidateStories(r)||[];}catch(e){}
        return JSON.stringify(r.concat(f).map(x=>[/^badgegrp_/.test(x.id||'')?'badgegrp':(x.dataRef||{}).type, x.title]));})()`))
        .forEach(([ty, ti]) => {
          if(!['badge_unlocked', 'badgegrp', 'streak_record'].includes(ty)) return;
          gesehen[ty] = (gesehen[ty] || 0) + 1;
          if(/: /.test(ti || '')) etikett.push(ti);
        });
    } catch(e){ fehler = String(e).slice(0, 80); }
  }
  K(`matches=__alt.m;players=__alt.p;seasons=__alt.s;invalidateCache();0`);
  ok(!fehler && gesehen.badge_unlocked > 0 && gesehen.streak_record > 0 && etikett.length === 0,
     'Auszeichnung und Serien-Rekord sprechen als Satz, nicht als Etikett: '
     + JSON.stringify({gesehen, etikett:[...new Set(etikett)].slice(0, 4), fehler}));
}
// Das Gedächtnis der Schnitte: Prestige, Rekorde und Monatstitel an einem
// früheren Zeitpunkt überleben einen neuen Satz am Ende. Der Generator
// rechnete dieselben dreißig Schnitte nach jedem Satz von vorn, bei 10.000
// Sätzen 12 s. Ein geänderter alter Satz oder ein Karriereende gibt einen
// neuen Stand, und jeder gemerkte Stand ist der frisch gerechnete — auch
// mit einem Satz nach dem Schnitt: die Monatstabelle an einem Schnitt
// sortierte nach der Elo von heute. Dazu die Monate in einem Durchlauf und
// die Seitenzähler aller Spieler in einem: dieselben Werte wie je Monat und
// je Spieler.
{
  const L = require('./fixture.js').ladeLiga();
  setNow(new Date(L.matches[L.matches.length - 1].created_at).getTime() + 3600e3);
  let G; try { G = JSON.parse(K(`JSON.stringify((() => {
    const _p = players, _m = matches, _s = seasons;
    try {
      players = ${JSON.stringify(L.players)}; seasons = ${JSON.stringify(L.seasons)};
      const alle = ${JSON.stringify(L.matches)}, n = alle.length;
      // Mit Elo-Deltas wie aus der Datenbank: ohne sie hat die Monatstabelle
      // keine Reihenfolge, und die Elo von heute fiele nicht auf.
      matches = alle; invalidateCache();
      const deltas = new Map(simulateEloWithSliders(alle).history.map(h => [h.matchId, h.deltas]));
      alle.forEach(m => { m.deltas = deltas.get(m.id) || {}; });
      const schnitte = [200, 120, 60, 25, 5].map(k => [mts(alle[n - k]), seasonOf(alle[n - k].created_at).id]);
      const bis = schnitte[2][0];
      // Die Halter der Monatstafel an jedem Schnitt und die eines geschlossenen
      // Monats ohne Schnitt: der Generator fragt sie vor und nach jedem Spieltag.
      const zu = seasonOf(alle[0].created_at).id;
      const drei = () => schnitte.flatMap(([b, sid]) => [prestigeTabelle(b), allChronicles(b), seasonTitles(sid, b),
        seasonTitleHalter(sid, b)]).concat([seasonTitleHalter(zu)]);
      const json = l => JSON.stringify(l);
      matches = alle.slice(0, n - 1); invalidateCache(); _schnittGedaechtnis.clear();
      const a = drei();
      // Wie nach dem Speichern: der neue Satz und die Elo und Seitenstärke, die
      // er in jede Spielerzeile schreibt (_spielerSchreiben).
      matches = alle.slice(); players = players.map((p, i) => Object.assign({}, p, {elo:900 + 37 * i, drive:0.31 + 0.04 * i}));
      invalidateCache();
      const b = drei();
      const bleibt = a.every((x, i) => x === b[i]);
      _schnittGedaechtnis.clear(); invalidateCache();
      const frisch = json(drei()) === json(a);
      // Die Monatstitel am Schnitt ohne die Sätze danach und mit ihnen.
      const [b60, s60] = schnitte[2];
      matches = alle.slice(0, n - 59); _schnittGedaechtnis.clear(); invalidateCache();
      const ohne = json(seasonTitles(s60, b60));
      matches = alle.slice(); _schnittGedaechtnis.clear(); invalidateCache();
      const leck = ohne !== json(seasonTitles(s60, b60));
      // Ein alter Satz dreht sein Ergebnis: ein neuer Stand, wieder der frische.
      matches = alle.map((m, i) => i === 10 ? Object.assign({}, m, {games_a:m.games_b, games_b:m.games_a,
        sets:(m.sets || []).map(x => [x[1], x[0]]), sets_a:m.sets_b, sets_b:m.sets_a, winner:m.winner === 'A' ? 'B' : 'A'}) : m);
      invalidateCache();
      const c = drei(), cj = json(c);
      _schnittGedaechtnis.clear(); invalidateCache();
      const edit = c[0] !== a[0] && cj === json(drei());
      players = players.map((p, i) => i === 0 ? Object.assign({}, p, {retired_at:new Date(bis - 30 * 864e5).toISOString()}) : p);
      invalidateCache();
      const ruhe = drei()[0] !== c[0];
      players = ${JSON.stringify(L.players)}; matches = alle; invalidateCache();
      const monate = [...new Set(alle.map(m => seasonOf(m.created_at).id))];
      const faecher = monate.every(id => {
        const st = seasonStart(id), en = seasonEnd(id);
        return json(matchesInSeason(id).map(m => m.id)) === json(alle.filter(m => { const d = new Date(m.created_at); return d >= st && d <= en; }).map(m => m.id));
      });
      const teil = alle.slice(0, n - 30);
      const pos = players.every(p => json(posPerfFrom(p.id, teil))
        === json(posPerfFrom(p.id, teil.filter(m => [m.a1, m.a2, m.b1, m.b2].indexOf(p.id) >= 0))));
      return {bleibt, frisch, leck, edit, ruhe, faecher, monate:monate.length, pos};
    } finally { players = _p; matches = _m; seasons = _s; invalidateCache(); }
  })())`)); } catch(e){ G = {fehler:String(e).slice(0, 100)}; }
  ok(G.bleibt && G.frisch && G.leck === false, 'Prestige, Rekorde, Monatstitel und die Halter der Monatstafel eines früheren Schnitts und eines geschlossenen Monats überleben einen neuen Satz samt der Elo und Seitenstärke, die er in die Spielerzeilen schreibt, und sind der frisch gerechnete Stand: ' + JSON.stringify(G));
  ok(G.edit && G.ruhe, 'Ein geänderter alter Satz und ein Karriereende geben einen neuen Stand, gleich dem frisch gerechneten');
  ok(G.faecher && G.monate > 1 && G.pos, 'Die Monate in einem Durchlauf und die Seitenzähler aller Spieler in einem rechnen dasselbe wie je Monat und je Spieler');
}
// Ein neuer Kalendertag ohne neuen Satz ändert keinen Schnitt: der erste
// Lauf jedes Spieltags rechnete sonst alle dreißig Schnitte neu. Gemerkt am
// Abend, am nächsten Tag aus dem Gedächtnis — und gleich dem, was der neue
// Tag frisch rechnet.
{
  const L = require('./fixture.js').ladeLiga();
  const T = new Date(L.matches[L.matches.length - 1].created_at).getTime() + 3600e3;
  K(`window.__alt={m:matches,p:players,s:seasons};players=${JSON.stringify(L.players)};seasons=${JSON.stringify(L.seasons)};
    matches=${JSON.stringify(L.matches)};invalidateCache();
    const d=new Map(simulateEloWithSliders(matches).history.map(h=>[h.matchId,h.deltas]));
    matches.forEach(m=>{m.deltas=d.get(m.id)||{};});invalidateCache();0`);
  const ziehe = frisch => K(`(() => { if(${frisch}) _schnittGedaechtnis.clear(); invalidateCache();
    const n = matches.length;
    const l = [200, 60, 5].flatMap(k => { const b = mts(matches[n - k]);
      return [prestigeTabelle(b), allChronicles(b), seasonTitles(seasonOf(matches[n - k].created_at).id, b)]; });
    if(${frisch}) window.__tagA = l; else window.__tagB = l;
    return JSON.stringify(l); })()`);
  let T1 = null;
  try {
    setNow(T); const abend = ziehe(true);
    setNow(T + 30 * 3600e3); ziehe(false);
    const gleich = K(`window.__tagA.every((x, i) => x === window.__tagB[i])`);
    const frisch = ziehe(true);
    T1 = {gleich, frisch:frisch === abend};
  } catch(e){ T1 = {fehler:String(e).slice(0, 100)}; }
  K(`matches=__alt.m;players=__alt.p;seasons=__alt.s;invalidateCache();0`);
  ok(T1.gleich && T1.frisch, 'Ein neuer Kalendertag ohne neuen Satz ändert keinen gemerkten Schnitt: ' + JSON.stringify(T1));
}
// ── Das Ergebnis im Stand des Geräts [§3.1b] ──────────────────────────
// Der Schnellstart rechnete Prestige und die Tafel des laufenden Monats aus
// den rohen Antworten neu, bei jedem Start dasselbe. Der Stand trägt sie
// jetzt mit: eingesetzt sind sie, was die Rechnung ergäbe, sie ersetzen die
// Rechnung, und ein Ergebnis eines anderen Tages gilt nicht.
{
  const L = require('./fixture.js').ladeLiga();
  let E = null;
  try {
    E = JSON.parse(K(`(() => {
      window.__alt={m:matches,p:players,s:seasons};players=${JSON.stringify(L.players)};seasons=${JSON.stringify(L.seasons)};
      matches=${JSON.stringify(L.matches)};invalidateCache();
      const p0 = JSON.stringify(prestigeTabelle()), t0 = JSON.stringify(seasonTitles());
      const a = typeof _standAbgeleitet === 'function' ? _standAbgeleitet(_cache.version) : null;
      const vorbei = typeof _standAbgeleitet === 'function' ? _standAbgeleitet(_cache.version - 1) : 'fehlt';
      invalidateCache();
      const ein = typeof _standAbgeleitetEinsetzen === 'function' ? _standAbgeleitetEinsetzen(a) : null;
      let gerechnet = 0; const __gb = getCachedBadges;
      getCachedBadges = function(){ gerechnet++; return __gb.apply(this, arguments); };
      const p1 = JSON.stringify(prestigeTabelle()), t1 = JSON.stringify(seasonTitles());
      getCachedBadges = __gb;
      invalidateCache();
      const gestern = typeof _standAbgeleitetEinsetzen === 'function'
        ? _standAbgeleitetEinsetzen(Object.assign({}, a, {tag:'gestern'})) : null;
      matches=__alt.m;players=__alt.p;seasons=__alt.s;invalidateCache();
      return JSON.stringify({ein, gleich:p1 === p0 && t1 === t0, gerechnet, gestern, vorbei:vorbei === null});
    })()`));
  } catch(e){ E = {fehler:String(e).slice(0, 100)}; }
  ok(E.ein === true && E.gleich && E.gerechnet === 0 && E.gestern === false && E.vorbei,
    'Prestige und Monatstafel aus dem Stand ersetzen die Rechnung mit demselben Ergebnis, nur am selben Tag und nur zu den gespeicherten Antworten: ' + JSON.stringify(E));
}
// Ein Abruf, der bringt, was schon im Speicher steht — wie nach dem
// Speichern —, lässt Daten, Töpfe und Ansicht stehen. Die Datenbank
// liefert dabei die Spieler nach Elo und `deltas` in ihrer eigenen
// Schlüsselfolge; beides ist derselbe Inhalt. Vorher baute er neue Objekte
// ein und leerte alle Töpfe. Ein Abruf mit einem anderen Ergebnis geht
// weiter den vollen Weg, ebenso derselbe Inhalt an einem anderen Tag: um
// 23:59 geht der Tag zu, und dieselben Daten ergeben eine andere Ansicht.
const abrufLauf = (aendern, tag = '_standTag()') => K(`(async () => {
  if(typeof _spielerFolge === 'function') players = _spielerFolge(players);
  getGlobalSim();
  const roh = JSON.parse(JSON.stringify({players, matches, seasons, config: cfg}));
  roh.players.sort((a, b) => (b.elo || 0) - (a.elo || 0) || (a.id < b.id ? 1 : -1));
  const letzte = roh.matches[roh.matches.length - 1];
  letzte.deltas = Object.fromEntries(Object.entries(letzte.deltas || {}).reverse());
  ${aendern}
  const vorP = players, vorM = matches, vorV = _cache.version, fr = sb.from;
  sb.from = t => ({select: () => { const r = Promise.resolve({data: roh[t] || [], error: null});
    r.order = () => r; r.range = () => r; r.eq = () => ({single: () => r}); r.limit = () => r; return r; }});
  _lastLoadFingerprint = 'vorher'; _lastLoadDay = ${tag}; _standGezeigt = null; _standOffen = false;
  try {
    _loadAllDurchlauf();
    // Bis Einbau und Zeichnen entschieden sind; Archiv und Stories danach
    // warten in der Attrappe auf Zeitgeber, die nie feuern.
    for(let i = 0; i < 200; i++) await null;
  } finally { sb.from = fr; }
  return JSON.stringify({spieler: players === vorP, saetze: matches === vorM, toepfe: _cache.version === vorV});
})()`).then(JSON.parse);
// Erst nach den anderen Läufen: die Attrappe ersetzt `sb.from` für alle.
const ABRUF = async () => {
  const L = require('./fixture.js').ladeLiga();
  K(`players=${JSON.stringify(L.players)};seasons=${JSON.stringify(L.seasons)};matches=${JSON.stringify(L.matches)};invalidateCache();0`);
  let A;
  try {
    const gleich = await abrufLauf('');
    const anders = await abrufLauf('roh.matches[5].sets = [[7, 6]].concat((roh.matches[5].sets || []).slice(1));');
    const tag = await abrufLauf('', "'ein anderer Tag'");
    A = {gleich, anders, tag};
  } catch(e){ A = {fehler:String(e).slice(0, 100)}; }
  ok(A.gleich && A.gleich.spieler && A.gleich.saetze && A.gleich.toepfe && !A.anders.saetze && !A.anders.toepfe && !A.tag.toepfe,
    'Ein Abruf mit dem Inhalt des Speichers lässt Daten und Töpfe stehen, ein Abruf mit einem anderen Satz baut neu ein, auch derselbe Inhalt an einem anderen Tag: ' + JSON.stringify(A));
};
// Das Gedächtnis der Schnitte übersteht den Neustart: gesichert neben dem
// Stand des Geräts, geladen von einem leeren Gedächtnis mit neuen Objekten,
// und dann rechnet kein Schnitt mehr eine Auszeichnung — mit demselben
// Ergebnis wie frisch gerechnet. Ein Gedächtnis einer anderen Fassung gilt
// nicht, und ohne Neues wird nicht noch einmal geschrieben. IndexedDB ist
// hier eine Attrappe im Speicher; was sie ablegt, muss strukturiert
// klonbar sein wie in IndexedDB.
const sichernLauf = (setup) => K(`(async () => {
  const _p = players, _m = matches, _s = seasons, _db = window.indexedDB;
  const ablage = new Map();
  const anfrage = f => { const q = {}; Promise.resolve().then(() => { try { q.result = f(); q.onsuccess && q.onsuccess(); } catch(e){ q.error = e; q.onerror && q.onerror(); } }); return q; };
  window.indexedDB = {open(){ return anfrage(() => ({
    transaction(){ const tx = {objectStore:() => ({
      get:k => anfrage(() => ablage.has(k) ? window.__klon(ablage.get(k)) : undefined),
      put:(v, k) => { ablage.set(k, window.__klon(v)); Promise.resolve().then(() => tx.oncomplete && tx.oncomplete()); }})}; return tx; },
    close(){} })); }};
  try {
    ${setup}
    const alle = matches.slice(), n = alle.length;
    const schnitte = [120, 60, 25].map(k => [mts(alle[n - k]), seasonOf(alle[n - k].created_at).id]);
    const drei = () => schnitte.flatMap(([b, sid]) => [prestigeTabelle(b), allChronicles(b), seasonTitles(sid, b), seasonTitleHalter(sid, b)]);
    _schnittGedaechtnis.clear(); invalidateCache();
    const frisch = JSON.stringify(drei());
    const gesichert = typeof _schnittSichern === 'function' ? await _schnittSichern() : false;
    const nochmal = typeof _schnittSichern === 'function' ? await _schnittSichern() : null;
    const rec = ablage.get('schnitte');
    // Neustart: leeres Gedächtnis, neue Objekte.
    _schnittGedaechtnis.clear();
    matches = JSON.parse(JSON.stringify(alle)); players = JSON.parse(JSON.stringify(players)); invalidateCache();
    const geladen = typeof _schnittLaden === 'function' ? await _schnittLaden() : 0;
    let gerechnet = 0; const __gb = getCachedBadges;
    getCachedBadges = function(){ gerechnet++; return __gb.apply(this, arguments); };
    let danach; try { danach = JSON.stringify(drei()); } finally { getCachedBadges = __gb; }
    // Eine andere Fassung
    if(rec) ablage.set('schnitte', Object.assign({}, rec, {version:'andere'}));
    _schnittGedaechtnis.clear();
    const fremd = typeof _schnittLaden === 'function' ? await _schnittLaden() : -1;
    return JSON.stringify({gesichert, nochmal, eintraege:rec ? rec.eintraege.length : 0, geladen, gerechnet,
      gleich:danach === frisch, fremd});
  } finally { players = _p; matches = _m; seasons = _s; window.indexedDB = _db; _schnittGedaechtnis.clear(); invalidateCache(); }
})()`).then(JSON.parse);
const SICHERN = async () => {
  const L = require('./fixture.js').ladeLiga();
  setNow(new Date(L.matches[L.matches.length - 1].created_at).getTime() + 3600e3);
  // Der Klon von IndexedDB: Node hat ihn, der Kontext der App nicht.
  K('window').__klon = structuredClone;
  let G;
  try {
    G = await sichernLauf(`players = ${JSON.stringify(L.players)}; seasons = ${JSON.stringify(L.seasons)};
      matches = ${JSON.stringify(L.matches)}; invalidateCache();
      const d = new Map(simulateEloWithSliders(matches).history.map(h => [h.matchId, h.deltas]));
      matches.forEach(m => { m.deltas = d.get(m.id) || {}; }); invalidateCache();`);
  } catch(e){ G = {fehler:String(e).slice(0, 100)}; }
  ok(G.gesichert === true && G.nochmal === false && G.eintraege > 0 && G.geladen === G.eintraege && G.gerechnet === 0 && G.gleich && G.fremd === 0,
    'Das Gedächtnis der Schnitte übersteht den Neustart: gesichert, geladen, ohne neue Rechnung und gleich dem frischen Stand; eine andere Fassung gilt nicht, ohne Neues kein zweites Schreiben: ' + JSON.stringify(G));
};
// ── Zahlen und Beziehungen im Profil ──────────────────────────────────
// Eine negative Zahl trug in der Rangliste, der Ewigen Tafel und beim
// Formtief („Hoch 62, jetzt -74") den Bindestrich, jede andere Zahl daneben
// das Minuszeichen.
{
  const z = K(`typeof mitMinus === 'function' ? [mitMinus(-74), mitMinus(0), mitMinus(5)] : null`);
  ok(Array.isArray(z) && z[0] === '−74' && z[1] === '0' && z[2] === '5',
    'Eine negative Zahl trägt das Minuszeichen, null und positive bleiben, wie sie sind: ' + JSON.stringify(z));
  // Bester und schwächster Partner ab zwei gemeinsamen Partien ergaben
  // „100 % (2/2)", und mit nur einem Partner war derselbe Mensch der beste
  // und der schwächste.
  const b = K(`JSON.stringify([
    bestWorstMate('x', {mates:{a:{w:2,g:2}, b:{w:7,g:10}, c:{w:2,g:6}}}),
    bestWorstMate('x', {mates:{a:{w:1,g:3}, b:{w:7,g:10}}}),
    nemesis('x', {opps:{a:{w:1,g:6}, b:{w:5,g:6}, c:{w:3,g:3}}}),
    bestWorstMate('x', {mates:{a:{w:3,g:6}, b:{w:5,g:10}}})])`);
  const [b1, b2, n1, b3] = JSON.parse(b);
  ok(b1.best && b1.best.mid === 'b' && b1.worst && b1.worst.mid === 'c',
    'Bester und schwächster Partner erst ab fünf gemeinsamen: ' + JSON.stringify(b1));
  // Dasselbe Duo stand als drittbestes und als drittschlechtestes von fünf da [§C37].
  const plaetze = JSON.parse(K(`JSON.stringify([1, 2, 3, 4, 5, 6, 12].map(n => {
    const l = Array.from({length:n}, (_, i) => ({ids:['a' + i, 'b' + i], w:i, g:20}));
    return l.filter(x => awRang('worstTeam', {worstTeam:l}, y => y === x)).length; }))`));
  ok(plaetze.join() === '1,1,1,2,2,3,3', 'Platz 2 und 3 zählen nur in der vorderen Hälfte einer Wertung: ' + plaetze.join(' '));
  ok(!b2.best && !b2.worst && b2.n === 1, 'Mit nur einem Kandidaten gibt es weder besten noch schwächsten Partner: ' + JSON.stringify(b2));
  ok(n1.nemesis && n1.nemesis.oid === 'a' && n1.favorite && n1.favorite.oid === 'b',
    'Angstgegner und Lieblingsgegner nach derselben Schwelle: ' + JSON.stringify(n1));
  ok(!b3.best && !b3.worst && b3.n === 2, 'Mit gleicher Quote bei allen ist keiner der beste und keiner der schwächste: ' + JSON.stringify(b3));
  // Eine leere Karte zeigte nur „–“.
  const leer = require('fs').readFileSync(require('./ziel.js'), 'utf8');
  ok(leer.includes('noch keiner') && leer.includes('Einziger Partner') && leer.includes('Einziger Gegner') && leer.includes('const leerBez'),
    'Kommt nur einer in Frage, steht er mit Namen da; eine leere Beziehungskarte sagt, woran es liegt');
  // Der Rekord „makellose Spieltage" hielten mit 0 % acht Spieler gemeinsam.
  const m = K(`(() => { const d = DISZIPLINEN.find(x => x.allzeit && String(x.allzeit.val).includes('perfDays'));
    return d ? JSON.stringify([d.allzeit.val({bigDays:13, perfDays:0}), d.allzeit.val({bigDays:10, perfDays:2})]) : 'null'; })()`);
  ok(m === '[null,0.2]', 'Ohne einen makellosen Spieltag gibt es keinen Rekordwert: ' + m);
}
{
  const html = require('fs').readFileSync(require('./ziel.js'), 'utf8');
  // „51 % der Games" las sich als Anteil der Games, die auf dieser Seite
  // gespielt wurden; gemeint sind die, die das eigene Team dort holte.
  ok(html.includes('der Games geholt') && !/['"]der Games['"]/.test(html),
    'Das Seitenprofil sagt, dass die Games geholt wurden');
  // „offen" ist in Padel die Art eines Satzes (`set_kind`): „Auf Augenhöhe"
  // zählte „offene Sätze" und meinte ausgeglichene.
  ok(!html.includes('offenen Sätzen') && html.includes('ausgeglichenen Sätzen'),
    'Auf Augenhöhe zählt ausgeglichene Sätze, nicht offene');
  ok(html.includes("'Satz' : 'Sätzen'") && !/aus \$\{d\.games\} \$\{d\.games === 1 \? 'Satz' : 'Sätze'\}/.test(html)
    && html.includes('miteinander und gegeneinander') && !html.includes('gemeinsame Begegnungen'),
    'Duo und Direktvergleich: „aus 12 Sätzen", Sätze miteinander und gegeneinander');
}
{
  // Das Blatt eines Rekords zeigte als Bestwert nur „9", und gegen wen, wann
  // und woraus, stand nirgends; eine Schattenseite trug „0 P" in zwei
  // Kacheln. Die Grafik darunter hatte keine einzige Zahl und schräge
  // Linien zwischen Monatsenden, wo ein Rekordwert springt.
  const L = require('./fixture.js').ladeLiga();
  const f = J(`(() => { const _p = players, _m = matches, _s = seasons;
    players = ${JSON.stringify(L.players)}; seasons = ${JSON.stringify(L.seasons)}; matches = ${JSON.stringify(L.matches)}; invalidateCache();
    const dl = new Map(simulateEloWithSliders(matches).history.map(h => [h.matchId, h.deltas]));
    matches.forEach(m => { m.deltas = dl.get(m.id) || {}; }); invalidateCache();
    try { const f = [], H = chronicleHolders(), st = globalThis.setTimeout;
    const ohne = t => String(t).replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\\s+/g, '');
    globalThis.setTimeout = fn => fn();
    try { CHRONICLES.forEach(c => { const h = H[c.id]; if(!h) return;
      let out = ''; const echt = openSheet; openSheet = x => { out = x; };
      try { showChronicle(c.id); } catch(e){ f.push(c.id + ': ' + e.message); } finally { openSheet = echt; }
      if(out.indexOf('class="rek-halt') < 0) f.push(c.id + ': Blatt ohne Beleg des Halters');
      else (h.holders || []).slice(0, 3).forEach(x => { if(ohne(out).indexOf(ohne(x.ev)) < 0) f.push(c.id + ': Beleg fehlt im Blatt'); });
      if(c.neg && /class="rcp-z-v[^"]*">0 P/.test(out)) f.push(c.id + ': 0 P in einer Schattenseite');
      rekordVerlauf(c.id, v => { if(!v) return; const html = belegVerlaufHtml(v);
        // Eine Grafik ohne Bewegung fällt weg [§C45]; fehlen darf nur sie.
        if(!html){ if(v.reihen.some(r => new Set(r.werte.filter(x => x != null && isFinite(x))).size > 1)) f.push(c.id + ': Verlauf mit Bewegung fehlt'); return; }
        (html.match(/points="[^"]*"/g) || []).forEach(pl => { const pt = pl.slice(8, -1).split(' ').map(q => q.split(','));
          for(let i = 1; i < pt.length; i++) if(pt[i][0] !== pt[i - 1][0] && pt[i][1] !== pt[i - 1][1]){ f.push(c.id + ': schräge Linie'); break; } });
        v.reihen.forEach(r => { const t = (r.texte || [])[r.werte.length - 1];
          if(!t || html.indexOf('<b class="num">' + esc(t) + '</b>') < 0) f.push(c.id + ': Legende ohne Stand von heute'); });
      }); }); } finally { globalThis.setTimeout = st; }
    ['stammkunde', 'angstgegner', 'serienstopp'].forEach(id => { const h = H[id];
      if(!h) f.push(id + ': ohne Halter'); else if(/denselben Gegner|beim Gegner|einen einzelnen Gegner/.test(h.ev)) f.push(id + ': ' + h.ev); });
    if(!H.peak || !H.peak.zeit) f.push('peak: ohne Tag');
    return f; } finally { players = _p; matches = _m; seasons = _s; invalidateCache(); } })()`);
  ok(Array.isArray(f) && !f.length,
    'Das Rekord-Blatt nennt jeden Halter mit ganzem Beleg, Gegner und Tag, und der Verlauf ist eine Treppe mit Werten: ' + (f.slice(0, 4).join(' · ') || 'alle'));
  // Erst die Antwort, die Regel auf Abruf [§C45]. Ein Rekord-Blatt nannte
  // Bedingung, Halterkarte, Faktentabelle, Absatz, Punktstreifen „Wo im
  // Feld", Grafik und „Die Tafel · 11 von 11 in der Wertung", bevor die
  // Rangliste kam, und den Halter dreimal. Jedes Rekord-, Chronik- und
  // Award-Blatt wird geöffnet und nachgezählt.
  const ruhe = JSON.parse(J(`(() => { const _p = players, _m = matches, _s = seasons;
    players = ${JSON.stringify(L.players)}; seasons = ${JSON.stringify(L.seasons)}; matches = ${JSON.stringify(L.matches)}; invalidateCache();
    const dl = new Map(simulateEloWithSliders(matches).history.map(h => [h.matchId, h.deltas]));
    matches.forEach(m => { m.deltas = dl.get(m.id) || {}; }); invalidateCache();
    try { return (function(){
  const f = []; let rek = 0, mon = 0, aw = 0, team = 0, tafel = 0, plaketten = 0;
  const st = globalThis.setTimeout; globalThis.setTimeout = fn => fn();
  const fang = fn => { let out = ''; const echt = openSheet; openSheet = x => { out = x; };
    try { fn(); } catch(e){ out = 'FEHLER ' + e.message; } finally { openSheet = echt; } return out; };
  // „Liga-Titel · 2 Titel“ über zwei Pokalen im Duo-Blatt und „Nicht
  // vergeben · 19“ über neunzehn Zeilen in der Chronik der Saison zählten,
  // was darunter schon stand.
  const kopfZahl = (art, id, out) => { const w = art + ' ' + id + ': ';
    if(/^FEHLER/.test(out)) { f.push(w + out); return; }
    if(/<div class="blatt-abschn">(?:(?!<\\/div>)[\\s\\S])*<em class="num">/.test(out)
      || /<div class="pp-sec-title"[^>]*><div class="l"><h4>[^<]*<\\/h4><\\/div><div class="m">\\s*\\d/.test(out)) f.push(w + 'Zahl neben einer Überschrift'); };
  const pruef = (art, id, out, regelPflicht) => {
    const w = art + ' ' + id + ': ';
    if(/^FEHLER/.test(out)) { f.push(w + out); return; }
    if(/Wo im Feld|Dahinter: |in der Wertung|So wird gewertet|Monatsenden|insgesamt</.test(out)) f.push(w + 'zweite Rangliste, Zählung oder alter Name');
    if(/<div class="blatt-abschn">(?:(?!<\\/div>)[\\s\\S])*<em class="num">/.test(out)) f.push(w + 'Zahl neben einer Überschrift');
    if(/class="(tnote|rek-def|chron-fakten|bl-feld)"/.test(out)) f.push(w + 'Tabelle, Absatz oder Punktstreifen');
    const n = (out.match(/class="bl-regel"/g) || []).length;
    if(n > 1 || (regelPflicht && n !== 1)) f.push(w + n + '× „So wird gezählt“');
    if(n){ const nach = out.slice(out.indexOf('class="bl-regel"'));
      if(/blatt-abschn|class="bl-box|pod-karte|rek-halt|rek-verfolger|aw-li\\b/.test(nach)) f.push(w + 'Regel nicht am Ende');
      if(/<details class="bl-regel" open/.test(out)) f.push(w + 'Regel offen'); }
    const h = out.indexOf('class="rek-halt'), p = out.indexOf('pod-karte');
    if(h >= 0 && p >= 0 && h < p) f.push(w + 'Halter über dem Podest');
  };
  try {
    const H = chronicleHolders();
    CHRONICLES.forEach(c => { if(!H[c.id]) return; rek++; pruef('Rekord', c.id, fang(() => showChronicle(c.id)), true); });
    const sids = (seasons || []).slice().sort((a, b) => String(b.start || b.id).localeCompare(String(a.start || a.id))).slice(0, 3).map(s => s.id);
    sids.forEach(sid => { let T; try { T = seasonTitles(sid); } catch(e){ return; }
      [...new Set(((T && T.awarded) || []).map(a => a.titleId))].forEach(tid => { mon++; pruef('Chronik', tid + '@' + sid, fang(() => showDisziplin(tid, sid)), true); }); });
    Object.keys(AWARD_META).forEach(k => { aw++; pruef('Award', k, fang(() => showAward(k)), false); });
    const paare = new Set(); matches.forEach(m => [[m.a1, m.a2], [m.b1, m.b2]].forEach(p => { if(p[0] && p[1]) paare.add(p.slice().sort().join('|')); }));
    paare.forEach(k => { const [x, y] = k.split('|'); team++; const o = fang(() => showTeam(x, y)); kopfZahl('Duo', k, o);
      // „15 Siege · 15 Niederlagen“ an der Siegquote und darunter eine
      // Kachel „15:15 Sätze“: jeder Satz ist ein Sieg oder eine Niederlage.
      if(/>Sätze<\\/div>/.test(o)) f.push('Duo ' + k + ': die Bilanz zweimal'); });
    // Ein Duo mit Liga-Titel: die Testliga speichert keinen Sieger des
    // Teams der Saison, also bekommt ein Duo für die Dauer der Prüfung einen.
    { const s0 = seasons[0], alt = [s0.team_p1, s0.team_p2], [x, y] = [...paare][0].split('|');
      s0.team_p1 = x; s0.team_p2 = y; invalidateCache();
      try { const o = fang(() => showTeam(x, y)); team++;
        if(!/Liga-Titel/.test(o)) f.push('Duo mit Titel: ohne Abschnitt Liga-Titel'); kopfZahl('Duo mit Titel', x + '|' + y, o); }
      finally { s0.team_p1 = alt[0]; s0.team_p2 = alt[1]; invalidateCache(); } }
    // Die laufende Saison zuerst: nur dort steht „Nicht vergeben“.
    [...new Set([currentSeason().id].concat(sids))].forEach(sid => { tafel++;
      const o = fang(() => showSeasonTable(sid)); kopfZahl('Chronik der Saison', sid, o);
      // Wo viele Einträge untereinander stehen, steht der Kern des Belegs;
      // den ganzen Satz mit „gewertet …“ nennt das Blatt dahinter [§C45].
      const evs = [...o.matchAll(/<div class="tplate-e num">([^<]*)<\\/div>/g)].map(x => x[1]); plaketten += evs.length;
      evs.filter(x => / · |gewertet/.test(x)).forEach(x => f.push('Plakette ' + sid + ': ' + x.slice(0, 70)));
      if(/Am nächsten dran: <b>[^<]*<\\/b> · [^<]* · /.test(o)) f.push('Am nächsten dran ' + sid + ': ganzer Beleg');
      const bn = rcpBeinamenHtml(seasonTitles(sid)).html;
      if(/<small><b>[^<]*<\\/b> · [^<]* · /.test(bn) || /gewertet/.test(bn)) f.push('Beinamen im Rückblick ' + sid + ': ganzer Beleg'); });
  } finally { globalThis.setTimeout = st; }
  return JSON.stringify({rek, mon, aw, team, tafel, plaketten, f:f.slice(0, 8), n:f.length});
})(); } finally { players = _p; matches = _m; seasons = _s; invalidateCache(); } })()`));
  ok(ruhe.rek > 30 && ruhe.mon > 20 && ruhe.aw > 20 && ruhe.team > 10 && ruhe.tafel >= 3 && ruhe.plaketten > 20 && ruhe.n === 0,
    'Rekord, Chronik und Award antworten zuerst: keine zweite Rangliste, keine Zahl neben einer Überschrift (auch nicht im Duo-Blatt und in der Chronik der Saison), die Bilanz eines Duos einmal, keine Tabelle, in der Chronik der Saison und im Rückblick nur der Kern des Belegs, „So wird gezählt“ einmal, zugeklappt am Ende, der Halter unter dem Podest: '
    + (ruhe.f.slice(0, 4).join(' · ') || ruhe.rek + ' Rekorde, ' + ruhe.mon + ' Chroniken, ' + ruhe.aw + ' Awards, ' + ruhe.team + ' Duos, ' + ruhe.tafel + ' Saisons, ' + ruhe.plaketten + ' Plaketten'));
  // Aktuell, Spitze der Saison, Spitze aller Zeiten: wer auf seinem
  // Höchststand steht, las dreimal dieselbe Zahl nebeneinander [§C45].
  // Gleiche Werte stehen in einer Kachel, und die Zahl der Spalten passt.
  const tri = JSON.parse(J(`(() => { const _p = players, _m = matches, _s = seasons;
    players = ${JSON.stringify(L.players)}; seasons = ${JSON.stringify(L.seasons)}; matches = ${JSON.stringify(L.matches)}; invalidateCache();
    const dl = new Map(simulateEloWithSliders(matches).history.map(h => [h.matchId, h.deltas]));
    matches.forEach(m => { m.deltas = dl.get(m.id) || {}; }); invalidateCache();
    // Die Testliga speichert keinen Spieler der Saison; der erste aktive
    // bekommt zwei Titel, damit der Abschnitt Liga-Titel gezeigt wird.
    const _t0 = players.find(p => ligaAktiv(p.id));
    seasons.slice(0, 2).forEach(x => { x.player_id = _t0.id; }); invalidateCache();
    try { return JSON.stringify(players.filter(p => ligaAktiv(p.id)).map(p => {
      let h = ''; const echt = openSheet; openSheet = x => { h = x; };
      try { showPlayer(p.id); } finally { openSheet = echt; }
      if(!h) h = (document.getElementById('sheet') || {}).innerHTML || '';
      const i = h.indexOf('pp-elo-trinity'), teil = i < 0 ? '' : h.slice(i, h.indexOf('</header>', i));
      // Die Köpfe der Abschnitte: keiner zählt, was darunter steht [§C45].
      // „Liga Titel · 2 Titel“ über zwei Pokalen, „Liga-Rekorde · 5“ über
      // zwei Karten und „6 weitere“, „Saisonverlauf (6)“ über sechs Karten,
      // und die Gesamtbilanz nannte „58:73 Sätze“ unter „131 Sätze“ neben
      // „44 %“ und „23:25 Matches“ neben „48 % Matchquote“.
      const kopf = [...h.matchAll(/<div class="pp-sec-title">[\\s\\S]*?<h4>([\\s\\S]*?)<\\/h4>[\\s\\S]*?<\\/div>\\s*(?:<div class="m[^"]*">([\\s\\S]*?)<\\/div>)?/g)]
        .map(m => ({t:m[1].replace(/<[^>]+>/g, '').trim(), m:(m[2] || '').replace(/<[^>]+>/g, '').trim()}));
      // Rechts neben dem Saisonverlauf steht nur, wohin die Form zeigt.
      const k = kopf.filter(x => /\\d/.test(x.t) || (/Titel|Rekord|Schattenseite/.test(x.t) && /\\d/.test(x.m))
        || (/Saisonverlauf/.test(x.t) && x.m && !/^[↗↘→] (Form steigend|Form fallend|Form stabil|stabil top [35])$/.test(x.m)))
        .map(x => x.t + ' · ' + x.m);
      if(/<h4>Liga Titel</.test(h)) k.push('Liga Titel statt Liga-Titel');
      if(/<div class="l">(Sätze|Matches)<\\/div>/.test(h)) k.push('Gesamtbilanz doppelt');
      // Die Auszeichnungen stehen in der Ordnung des Blatts (BADGE_FOLGE), für jeden
      // Spieler gleich; „Noch nicht geholt“ trennte eine Zeit lang das Geholte
      // vom Rest, und jede Karte stand in jedem Profil woanders.
      let bh = ''; openSheet = x => { bh = x; };
      try { showPlayerBadges(p.id); } finally { openSheet = echt; }
      if(/Noch nicht geholt/.test(bh)) k.push('Auszeichnungen: „Noch nicht geholt“');
      const ids = [...bh.matchAll(/data-bid="([^"]*)"/g)].map(m => m[1]).join(',');
      return {name:p.name, ids, n:+((teil.match(/^pp-elo-trinity n(\\d)/) || [])[1] || 0), k,
        sub:[...teil.matchAll(/<div class="sub">([^<]*)<\\/div>/g)].map(m => m[1].trim()), kopf:kopf.length, titel:/<h4>Liga-?\\s?Titel</.test(h),
        v:[...teil.matchAll(/<div class="val">([^<]*)<\\/div>/g)].map(m => m[1].trim())}; }));
    } finally { players = _p; matches = _m; seasons = _s; invalidateCache(); } })()`));
  // Der Kopf des Profils zeigt immer drei Kacheln: Aktuell, Spitze, Allzeit.
  // Gleiche Werte lagen eine Zeit lang in einer Kachel, ohne Satz in der
  // Saison stand eine einzige mit „noch kein Satz in der Saison“ — das
  // Profil sah je nach Stand anders aus, und die Unterzeile sagte, was die
  // Striche zeigen.
  const triDoppelt = tri.filter(x => x.n || x.v.length !== 3 || x.sub.some(t => /noch kein/.test(t)));
  const kopfZaehlt = tri.filter(x => x.k.length);
  ok(tri.length > 4 && tri.every(x => x.kopf > 5) && tri.some(x => x.titel) && !kopfZaehlt.length && new Set(tri.map(x => x.ids)).size === 1 && tri[0].ids.length > 0,
    'Im Profil zählt kein Kopf, was darunter steht (Liga-Titel, Liga-Rekorde, Saisonverlauf), die Gesamtbilanz nennt Siege und Matchsiege statt der Bilanz neben ihrer Quote, und das Blatt der Auszeichnungen zeigt jede Karte in jedem Profil an derselben Stelle: '
    + (kopfZaehlt.slice(0, 3).map(x => x.name + ' ' + x.k.join(' / ')).join(' · ') || tri.length + ' Profile'));
  ok(tri.length > 4 && !triDoppelt.length && tri.some(x => new Set(x.v).size < 3),
    'Im Profil stehen immer drei Elo-Kacheln, auch bei gleichen Werten, und keine erklärt, dass noch kein Satz gespielt ist: '
    + ((triDoppelt.slice(0, 3).map(x => x.name + ' ' + x.v.join('/') + ' ' + x.sub.join('/')).join(' · ')) || tri.map(x => x.v.join('/')).slice(0, 6).join(' · ')));
  const html = require('fs').readFileSync(require('./ziel.js'), 'utf8');
  // „Spiel" ist in Padel ein Game: „80 % in 10 Startspielen" und
  // „Zitterpartien" waren Wörter der Kicker-Liga.
  const kicker = ['Zitterpartie', 'Startspiel', 'Schlussspiel', 'Rückkehrspiel', 'Favoritenspiel'].filter(w => html.includes(w));
  ok(!kicker.length, 'Die Rekorde zählen Sätze und Tiebreaks, keine Spiele und Zitterpartien: ' + (kicker.join(', ') || 'keins'));
  // Eine Zeile ist ein Satz. Erklärungen aus der Zeit, als eine Partie
  // mehrere Sätze trug, beschrieben Dinge, die ein Satz nicht hat: knapp
  // war „ein Satz für jeden", ein Kantersieg „6:1 6:3", lang „drei Sätze",
  // ein Tiebreak „der letzte Ballwechsel"; dazu „an dieser Seite" für einen
  // Partner, wo Seite in Padel Drive oder Revés heißt, und für „Der
  // Rollentausch" 15 und dreißig Sätze davor, wo der Code zehn verlangt;
  // „Der Quertreiber" las „höher als als Favorit".
  const kat = J(`(()=>{ const t=[]; DISZIPLINEN.forEach(d=>[d.monat,d.allzeit].filter(Boolean).forEach(x=>{
      t.push({id:d.id, s:[x.wie, x.cond, x.zeitraum, x.mind].filter(Boolean).join(' | ')});
      if(typeof x.ev==='function'){ try{ t.push({id:d.id+' ev', s:String(x.ev)}); }catch(e){} } }));
    const r=DISZIPLINEN.find(d=>d.id==='rollentausch').monat;
    return {t, roll:[r.wie, r.cond], min:CHRONIK_MIN_SPIELE}; })()`);
  const altSatz = /ein Satz für jeden|\d:\d \d:\d|drei Sätze oder|letzte Ballwechsel hat entschieden|an dieser Seite|gewonnene Auftritt|dieselben Gegner, dieselbe Woche|keine einzige gab|JEDE[MN] |als als /;
  const altFunde = kat.t.filter(x => altSatz.test(x.s)).map(x => x.id + ': ' + x.s.match(altSatz)[0]);
  ok(!altFunde.length && kat.roll.join(' ').includes(kat.min + ' Sätze') && !kat.roll.some(x => /dreißig|\b15\b/.test(x)),
    'Der Katalog erklärt Sätze und keine Matches, und „Der Rollentausch" nennt die Grenze, die der Code zieht: ' + (altFunde.slice(0, 4).join(' · ') || 'alle'));
  // ── Die Texte sind einfach, und die Bedingung zeigt ihre Zahl ─────────
  // Der Katalog erklärte sich in Sätzen wie „Zwei aufeinanderfolgende eigene
  // Spieltage nebeneinander. Gesucht ist der größte Sprung nach oben", die
  // Hilfe mit „gewichtet nach den … darin" und „die Leistung gegen die
  // Erwartung". Und im Blatt stand die Zahl, an der eine Bedingung hängt,
  // so leise wie jedes andere Wort darin.
  const einfach = JSON.parse(K(`JSON.stringify((function(){
    const steif = /Gefragt ist|Gesucht ist|Gewertet wird|Genannt wird|Gezählt sind|Rechnung|gewichtet|gewogen|gemittelt|Mitspieler|Pleite|nebeneinander|Leistung gegen die Erwartung|verschiebt|verbindet/;
    const f = [], bed = [];
    const satz = t => String(t).replace(/<[^>]*>/g, '').split(/(?<=[.:]) (?=[A-ZÄÖÜ„▲▼])/);
    const pruef = (wo, t, zeichen) => { const m = String(t).match(steif); if(m) f.push(wo + ' „' + m[0] + '“');
      satz(t).forEach(z => { if(z.length > zeichen) f.push(wo + ' Satz mit ' + z.length + ' Zeichen: ' + z); }); };
    DISZIPLINEN.forEach(d => [d.monat, d.allzeit].filter(Boolean).forEach(x => {
      if(x.wie){ pruef(d.id + '.wie', x.wie, 140); if(x.wie.length > 210) f.push(d.id + '.wie hat ' + x.wie.length + ' Zeichen'); }
      if(!x.cond) return;
      pruef(d.id + '.cond', x.cond, 210);
      const h = bedingungHtml(x.cond), n = (h.match(/<b>/g) || []).length;
      if(h.replace(/<\\/?b>/g, '') !== esc(x.cond).replace(/ %/g, '\\u00A0%')) bed.push(d.id + ' ändert den Text');
      if(n > 1 || (n === 0 && /\\d/.test(x.cond))) bed.push(d.id + ' ' + n + ' fette Stellen: ' + x.cond);
      if(/(mindestens|höchstens) \\d/i.test(x.cond) && !/(mindestens|höchstens) <b>/i.test(h)) bed.push(d.id + ' fett an der falschen Stelle: ' + h);
    }));
    Object.keys(HILFE).forEach(k => HILFE[k].absaetze.forEach((a, i) => pruef('Hilfe ' + k + ' ' + (i + 1), typeof a === 'function' ? a() : a, 180)));
    return {f, bed, bsp:bedingungHtml('Siegquote mindestens 20 Prozentpunkte unter der des Vormonats, ab 8 am Tag')};
  })())`));
  ok(!einfach.f.length, 'Katalog und Hilfe sprechen in kurzen Sätzen ohne steife Wendungen: ' + (einfach.f.slice(0, 5).join(' · ') || 'alle'));
  ok(!einfach.bed.length && /mindestens <b>20 Prozentpunkte<\/b> unter/.test(einfach.bsp),
    'Eine Bedingung trägt genau ihre wichtigste Zahl fett und bleibt sonst wörtlich: ' + (einfach.bed.slice(0, 4).join(' · ') || einfach.bsp));
  // Zu Null ist ein Satz 6:0 (`saetzeAuswerten` → `zuNull`), und so zählen
  // ihn Monatschronik und Rekord. Ihre Erklärung sagte „kein Satz gewonnen,
  // bei mindestens zwei Sätzen (0:2, 0:3)" — das Maß eines Matches, das der
  // Code nie gezählt hat.
  const zn = J(`DISZIPLINEN.filter(d => /zu Null/i.test(JSON.stringify([d.name, d.monat && d.monat.cond, d.allzeit && d.allzeit.cond])))
    .flatMap(d => [d.monat, d.allzeit].filter(Boolean).map(t => ({id:d.id, wie:t.wie || ''})))`);
  const znFalsch = zn.filter(t => !/6:0|0:6/.test(t.wie) || /mindestens zwei Sätze|[0-3]:[0-3]\b/.test(t.wie.replace(/6:0|0:6/g, '')));
  ok(zn.length >= 3 && !znFalsch.length,
    'Jede Erklärung zu „zu Null" nennt einen Satz 6:0 oder 0:6 und kein Match-Ergebnis: ' + (znFalsch.map(t => t.id + ': ' + t.wie.slice(0, 60)).join(' · ') || zn.length + ' Erklärungen'));

}
Promise.all([ANSCHLUSS, GERAET]).then(ABRUF).then(SICHERN).catch(e => ok(false, 'Anschluss abgebrochen: ' + (e && e.message))).then(() => {
  console.log(fails ? `\n${fails} von ${checks} CHECKS FEHLGESCHLAGEN` : `\nALLE ${checks} CHECKS BESTANDEN`);
  process.exit(fails ? 1 : 0);
});
