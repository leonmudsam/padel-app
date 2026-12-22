// Eicht die Schwellen der Liga: erfindet Ligen mit dem Pensum der echten und
// zählt, was darin vergeben wird [§C39].
//
//   node tools/eichen.cjs            40 Ligen, je sechs Monate
//   node tools/eichen.cjs 150 --mass dazu je Chronik `mitte`, `n0`, `echt`,
//                                    `streu` und `aus`, wie sie im Katalog
//                                    stehen sollen
//
// Die Schwellen waren nach einem einzigen Spieltag und nach der Kicker-Liga
// gesetzt, und 41 von 108 Chroniken konnte niemand holen. Die echte Liga hat
// für eine Messung zu wenige Sätze; die Testliga (`fixture-padel.mjs`) spielt
// viel längere Tage. Gemessen wird das gebaute Ergebnis (tests/ziel.js).
'use strict';

// Zehn Spieler, sechs davon oft da; vier bis sechs Spieltage im Monat, drei
// bis vier Sätze je Spieler und Tag, Viererrunden mit wechselnden Partnern.
// Ein fester Startwert je Liga: zweimal messen ergibt dasselbe.
function zufall(a){
  a >>>= 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function erfundeneLiga(nr, monate = 6){
  const R = zufall(nr * 7919 + 13);
  const mix = l => { const a = l.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const leute = Array.from({length:10}, (_, i) => ({id:'p' + i, name:'Spieler' + i, staerke:(R() - .5) * .18,
    drive:R() < .5 ? .3 : .7, da:i < 6 ? .65 + R() * .3 : .15 + R() * .25, form:0}));
  // Ein Satz Game für Game, bei 6:6 der Tiebreak.
  const satz = p => { let a = 0, b = 0;
    for(;;){ if(R() < p) a++; else b++;
      if((a >= 6 || b >= 6) && Math.abs(a - b) >= 2) return {a, b, art:'n'};
      if(a === 6 && b === 6) return R() < .5 + (p - .5) * .7 ? {a:7, b:6, art:'tb'} : {a:6, b:7, art:'tb'}; } };
  const seiten = (x, y) => x.drive + (R() - .5) * .4 >= y.drive + (R() - .5) * .4 ? [y, x] : [x, y];
  const kraft = p => p.staerke + p.form;
  const matches = [];
  for(let mo = 0; mo < monate; mo++){
    const anzahl = 4 + Math.floor(R() * 3);
    const tage = mix([...Array(28).keys()].map(d => d + 1)).slice(0, anzahl).sort((x, y) => x - y);
    for(const tag of tage){
      leute.forEach(p => { p.form = p.form * .7 + (R() - .5) * .05; });
      let zeit = Date.UTC(2026, 2 + mo, tag, 16, 0);
      const heute = mix(leute).filter(p => R() < p.da);
      while(heute.length < 4){ const x = leute[Math.floor(R() * 10)]; if(!heute.includes(x)) heute.push(x); }
      const rest = mix(heute), runden = [];
      while(rest.length >= 4) runden.push(rest.splice(0, 4));
      for(const vier of runden){
        const ziel = R() < .12 ? 2 : R() < .55 ? 3 : R() < .8 ? 4 : 5;
        for(let i = 0; i < ziel;){
          const [w, x, y, z] = mix(vier);
          const p = Math.max(.25, Math.min(.75, .5 + (kraft(w) + kraft(x) - kraft(y) - kraft(z)) / 2));
          const k = Math.min(ziel - i, R() < .6 ? 3 : R() < .5 ? 2 : 1);
          const [a1, a2] = seiten(w, x), [b1, b2] = seiten(y, z);
          for(let q = 0; q < k; q++, i++){
            const r = satz(p); zeit += 30 * 60000;
            const winner = r.a > r.b ? 'A' : 'B';
            matches.push({id:'m' + String(matches.length).padStart(4, '0'), created_at:new Date(zeit).toISOString(),
              a1:a1.id, a2:a2.id, b1:b1.id, b2:b2.id, a1_side:'reves', a2_side:'drive', b1_side:'reves', b2_side:'drive',
              sets:[[r.a, r.b]], set_kind:[r.art], sets_a:winner === 'A' ? 1 : 0, sets_b:winner === 'B' ? 1 : 0,
              games_a:r.a, games_b:r.b, winner, deltas:{}, exp_a:.5});
          }
        }
      }
    }
  }
  matches.sort((x, y) => x.created_at < y.created_at ? -1 : 1);
  const seasons = [...new Set(matches.map(m => m.created_at.slice(0, 7)))].map(id => ({id, start_date:id + '-01', end_date:id + '-28'}));
  return {players:leute.map(p => ({id:p.id, name:p.name, elo:0, drive:.5, hidden:false, avatar_id:null, created_at:'2026-03-01T08:00:00Z'})), matches, seasons};
}
// Die Regler, mit denen die Liga rechnet: Elo und Erwartung hängen an ihnen.
const REGLER = {k_factor:30, start_elo:0, risk_split:0, pos_swing:.1, win_boost:1.08, mov_max_boost:.7, mov_loss_damp:.5,
  match_bonus:0, low_elo_loss_damp:.2, exp_protect_max:.1, underdog_elo_max:.5, underdog_games_max:.5, new_player_mult:1.5,
  new_player_mid_mult:1.2, veteran_damp:.5, gewicht_eins:.17, gewicht_drei:.5, gewicht_ueber6:.15, tb_ausgleich:.5};

// Setzt eine erfundene Liga in die Laufzeit der App und rechnet ihre Elo.
function einsetzen(laufzeit, nr, monate = 6){
  const L = erfundeneLiga(nr, monate);
  laufzeit.setNow(Date.UTC(2026, 2 + monate, 2, 12));
  laufzeit.K(`players=${JSON.stringify(L.players)};matches=${JSON.stringify(L.matches)};seasons=${JSON.stringify(L.seasons)};
    cfg=Object.assign({},cfg,${JSON.stringify(REGLER)});
    (()=>{const h=new Map(simulateEloWithSliders(matches).history.map(x=>[x.matchId,x]));
      matches.forEach(m=>{const x=h.get(m.id);m.deltas=x?x.deltas:{};m.exp_a=x?x.expA:.5;});})();invalidateCache();0`);
  return L;
}
// Was jeder Monat der Liga an Chroniken vergibt: `[titel, spieler]`, dazu wie
// viele gewertet sind und wie viele zu wenig gespielt haben.
const monatstafeln = laufzeit => JSON.parse(laufzeit.K(`JSON.stringify(seasons.map(s=>{const T=seasonTitles(s.id);
  const h=new Set(T.awarded.map(a=>a.pid));
  return {vergeben:T.awarded.map(a=>[a.titleId,a.pid]),gewertet:h.size+T.empty.length,zuWenig:T.zuWenig.length};}))`));
module.exports = {einsetzen, monatstafeln};
if(require.main !== module) return;

const {createRuntime} = require('../tests/runtime.js');
const N = Number(process.argv[2]) || 40, MASS = process.argv.includes('--mass');
const laufzeit = createRuntime(), {K} = laufzeit;
const chronik = {}, auszeichnung = {}, roh = {};
let monate = 0, gewertet = 0, spieler = 0, saetze = 0, rekorde = 0;
for(let nr = 1; nr <= N; nr++){
  einsetzen(laufzeit, nr);
  for(const t of monatstafeln(laufzeit)){
    monate++; gewertet += t.gewertet; spieler += t.gewertet + t.zuWenig;
    t.vergeben.forEach(([id]) => { chronik[id] = (chronik[id] || 0) + 1; });
  }
  const b = JSON.parse(K('JSON.stringify(BADGES.map(b=>[b.id,players.reduce((n,p)=>n+(b.count(p.id,matches)||0),0)]))'));
  b.forEach(([id, n]) => { auszeichnung[id] = (auszeichnung[id] || 0) + n; });
  saetze += K('matches.length');
  rekorde += K('CHRONICLES.filter(k=>chronicleRang(k.id).length>0).length');
  if(!MASS) continue;
  const m = JSON.parse(K(`JSON.stringify(seasons.map(s=>{const C=_seasonTitleCtx(s.id);
    const L=Object.values(C.P).filter(p=>p.games>=CHRONIK_MIN_SPIELE);
    return DISZIPLINEN.filter(d=>d.monat).map(d=>[d.id,L.map(p=>{if(!d.monat.mind(p,C))return null;
      const v=d.monat.roh(p,C);if(v==null||!isFinite(v))return null;
      return [v,typeof d.monat.stichprobe==='function'?d.monat.stichprobe(p,C):null];}).filter(Boolean)]);}))`));
  m.forEach(je => je.forEach(([id, l]) => (roh[id] = roh[id] || []).push(...l)));
}
const katalog = JSON.parse(K('JSON.stringify(DISZIPLINEN.filter(d=>d.monat).map(d=>({id:d.id,name:d.name,klasse:d.monat.klasse,ab:d.monat.ab,mitte:d.monat.mitte})))'));
console.log(`${N} Ligen, ${monate} Monate, ${(saetze * 4 / 10 / monate).toFixed(1)} Sätze je Spieler und Monat`);
console.log(`gewertet ${(gewertet / monate).toFixed(1)} von ${(spieler / monate).toFixed(1)} Spielern, ${(Object.values(chronik).reduce((a, b) => a + b, 0) / monate).toFixed(1)} Chroniken im Monat, ${(rekorde / N).toFixed(1)} von ${K('CHRONICLES.length')} Rekorden nach sechs Monaten`);
const nie = katalog.filter(d => !chronik[d.id]);
console.log(`nie vergeben: ${nie.length} von ${katalog.length}${nie.length ? ' (' + nie.map(d => d.name).join(', ') + ')' : ''}`);
katalog.sort((a, b) => (chronik[b.id] || 0) - (chronik[a.id] || 0))
  .forEach(d => console.log(`  ${d.name.padEnd(28)} ${d.klasse.padEnd(11)} ${(100 * (chronik[d.id] || 0) / monate).toFixed(0).padStart(3)} % der Monate`));
console.log('Auszeichnungen je Spieler in sechs Monaten');
Object.entries(auszeichnung).sort((a, b) => b[1] - a[1]).forEach(([id, n]) => console.log(`  ${id.padEnd(20)} ${(n / N / 10).toFixed(2)}`));
if(MASS){
  // Wie in §C39: (roh − Lage)² = τ² + B/n, die Lage als Gerade in ln n;
  // danach Ausschlag und Streuung am gewerteten Wert.
  const mittel = a => a.reduce((x, y) => x + y, 0) / a.length;
  const gerade = (x, y) => { const mx = mittel(x), my = mittel(y); let o = 0, u = 0;
    x.forEach((v, i) => { o += (v - mx) * (y[i] - my); u += (v - mx) ** 2; }); return u ? o / u : 0; };
  console.log('Maß je Chronik');
  for(const d of katalog){
    const l = roh[d.id] || []; if(l.length < 30){ console.log(`  ${d.id}: ${l.length} Werte, zu wenige`); continue; }
    let v = l.map(x => x[0]), teil = '';
    if(l[0][1] != null){
      const n = l.map(x => x[1]), ln = n.map(Math.log), mv = mittel(v), ml = mittel(ln), mitte = d.mitte === 0 ? 0 : mv;
      const n0 = n.slice().sort((a, b) => a - b)[Math.floor(n.length / 2)], steig = gerade(ln, v);
      const q = v.map((y, i) => (y - mv - steig * (ln[i] - ml)) ** 2), inv = n.map(x => 1 / x);
      let B = gerade(inv, q), t = mittel(q) - B * mittel(inv);
      if(B < 0){ B = 0; t = mittel(q); }
      if(t < 0){ t = 0; B = mittel(q) / mittel(inv); }
      const echt = Math.round(t / (t + B / n0) * 20) / 20;
      v = v.map((y, i) => mitte + (y - mitte) / Math.sqrt(echt + (1 - echt) * n0 / n[i]));
      teil = `mitte:${mitte.toFixed(4)}, n0:${n0}, echt:${echt}, `;
    }
    const m = mittel(v), sd = Math.sqrt(mittel(v.map(x => (x - m) ** 2)));
    console.log(`  ${d.id}: ${teil}streu:${sd.toFixed(3)}, aus:${((d.ab - m) / sd).toFixed(2)}`);
  }
}
