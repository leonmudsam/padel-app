// Jede Ansicht, jedes Blatt und jede Story einmal öffnen und den sichtbaren
// Text lesen: steht dort „undefined", „NaN", „[object" oder ein
// Zahlwert, der in einem Attribut der Grafik zu NaN wurde, ist eine Zahl
// oder ein Text unterwegs verloren gegangen. Die Elo-Analyse eines Satzes
// zeigte so unter jedem Spieler „undefined" statt ihrer Posten, und der
// Saison-Rückblick einer Saison ohne gespeicherten Titel „undefined" als
// Überschrift — beides rechnete fehlerfrei und warf nichts, also fing es
// keine andere Suite.
if(!require('./browser.js').ladeChromium()){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  process.exit(2);
}
const {createHarness} = require('../tools/performance.cjs');
let checks = 0, fails = 0;
const ok = (c, s) => { checks++; if(!c) fails++; console.log((c ? '  ok  ' : '  ✗   ') + s); };
// „null" ist auch ein deutsches Wort („setzt die Zählung auf null").
const KAPUTT = /\bundefined\b|\bNaN\b|(?<!(?:bei|auf|an|gegen|von) )\bnull\b(?! an)|\[object|Infinity|\$\{/;
const ATTR = /(?:style|d|width|height|x|y|cx|cy|r|points|transform|viewBox)="[^"]*(?:NaN|undefined|Infinity)[^"]*"/;

(async () => {
  const {browser, page, K, errors} = await createHarness();
  try {
    const lesen = async (code, nach) => {
      const vorher = errors.length;
      try { await K(code); if(nach) await K(nach); }
      catch(e){ return 'wirft: ' + e.message.split('\n')[0]; }
      const r = await page.evaluate(() => {
        const s = document.getElementById('sheet'), bg = document.getElementById('sheetBg');
        const nd = document.getElementById('nd'), ndBg = document.getElementById('ndBg');
        const main = document.getElementById('main');
        const teile = [main];
        if(bg && bg.classList.contains('show')) teile.push(s);
        if(ndBg && ndBg.classList.contains('show')) teile.push(nd);
        return {t:teile.map(e => e ? e.innerText : '').join('\n'), h:teile.map(e => e ? e.innerHTML : '').join('')};
      });
      const zeile = r.t.split('\n').find(z => KAPUTT.test(z));
      if(zeile) return zeile.trim().slice(0, 160);
      const a = r.h.match(ATTR);
      if(a) return a[0].slice(0, 160);
      if(errors.length > vorher) return 'Fehler: ' + errors.slice(vorher).join(' | ').slice(0, 160);
      return null;
    };
    // Eine Gruppe gilt als sauber, wenn keiner ihrer Fälle etwas zeigt; der
    // Text nennt den ersten Fund.
    const gruppe = async (name, faelle) => {
      let fund = null, n = 0;
      for(const [was, code, nach] of faelle){
        n++;
        const f = await lesen(`closeSheet(true);` + code, nach);
        if(f && !fund) fund = was + ': ' + f;
      }
      ok(!fund, `${name} (${n}) ${fund ? '— ' + fund : 'ohne kaputten Wert'}`);
    };
    const L = JSON.parse(await K(`JSON.stringify({p:activePlayers().map(p=>p.id), m:matches.map(m=>m.id),
      aw:Object.keys(AWARD_META), ch:CHRONICLES.map(c=>c.id), di:DISZIPLINEN.filter(d=>d.monat).map(d=>d.id),
      b:BADGES.map(b=>b.id), s:allPastSeasons()})`));

    const reiter = [['ranking', `period='season';rankMetric='elo'`], ['ranking', `period='all'`], ['ranking', `period='day'`],
      ['ranking', `period='season';rankMetric='winrate'`], ['ranking', `rankMetric='goaldiff'`], ['ranking', `rankMetric='prestige'`],
      ['positions', `rankMetric='drive'`], ['positions', `rankMetric='reves'`], ['awards', `awView='awards'`],
      ['awards', `awView='rekorde';rekKammer=''`], ['awards', `awView='chronik'`], ['teams', ''], ['history', `histFilter='all'`],
      ['match', `M=matchLeer()`], ['settings', '']];
    await gruppe('Reiter', reiter.map(([t, x]) => [t + ' ' + x, `${x};tab='${t}';render()`]));
    await K(`rankMetric='elo';period='season'`);
    await gruppe('Spielerprofile und ihre Blätter', L.p.flatMap(id => ['showPlayer', 'showPlayerBadges', 'showPlayerSeasons',
      'showLaufbahn', 'showPrestigeRegeln', 'showEditPlayer'].map(f => [f, `${f}('${id}')`])));
    const paare = [];
    for(let i = 0; i < L.p.length; i++) for(let j = i + 1; j < L.p.length; j += 3) paare.push([L.p[i], L.p[j]]);
    await gruppe('Duos und Duelle', paare.flatMap(([a, b]) => [['Duo', `showTeam('${a}','${b}')`], ['Duell', `showH2H('${a}','${b}')`]]));
    // ── Der Direkte Vergleich sagt jedes einmal ───────────────────────
    // Die Karte „Als Gegner“ nannte unter dem Kopf noch einmal „David vs
    // Ella“, neben „Als Team“ und „Als Gegner“ stand die Zahl der Sätze, die
    // Siege und Niederlagen darunter schon ergeben, und die Zeichnung trug an
    // ihren Enden dieselben zwei Zahlen wie die Leiste, auch wenn sie jeden
    // Satz zeigte. Jede Zeile einer Liste — im Vergleich, im Duo, in einem
    // Award-Blatt — trug Tag und Uhrzeit [§C45].
    const duell = await page.evaluate(paare => {
      const E = window.__perfEval;
      const f = [], uhr = /\d\d\.\d\d\.,? \d\d:\d\d/;
      let n = 0, mitZahl = 0, ohneZahl = 0, zeilen = 0;
      const blatt = () => document.getElementById('sheet');
      for(const [a, b] of paare){
        E(`closeSheet(true); showH2H('${a}','${b}')`);
        const s = blatt();
        if(!s || !s.querySelector('.paar-zeile')) continue;
        n++;
        const t = s.innerText, wer = E(`pname('${a}') + '/' + pname('${b}')`);
        if(t.replace(/\s+/g, ' ').split(E(`pname('${a}') + ' gegen ' + pname('${b}')`)).length !== 2) f.push(wer + ': die Namen zweimal');
        if([...s.querySelectorAll('.rcp-section')].some(k => /^Als (Team|Gegner)/.test(k.textContent.trim()) && /\d/.test(k.textContent))) f.push(wer + ': Zahl neben dem Kopf');
        if(uhr.test(t)) f.push(wer + ': Uhrzeit in der Liste');
        const g = E(`h2hDetail('${a}','${b}').asOppForA.g`), bg = s.querySelector('.h2h-bg');
        if(bg){
          const z = bg.querySelectorAll('.h2h-bg-n b').length;
          if(g > 40){ mitZahl++; if(z !== 2) f.push(wer + ': die letzten vierzig ohne Zahlen'); }
          else { ohneZahl++; if(z) f.push(wer + ': die Zeichnung wiederholt die Leiste'); }
        }
        E(`closeSheet(true); showTeam('${a}','${b}')`);
        const d = blatt();
        if(d && uhr.test(d.innerText)) f.push('Duo ' + wer + ': Uhrzeit in der Liste');
        // Jede Zeile eines Satzes nennt ihren Tag, auch die Überraschung.
        if(d) for(const r of d.querySelectorAll('[data-match]')){ zeilen++;
          if(!/\d\d\.\d\d\./.test(r.innerText)) f.push('Duo ' + wer + ': Zeile ohne Tag ' + r.innerText.replace(/\s+/g, ' ').slice(0, 40)); }
      }
      for(const k of E('Object.keys(AWARD_META)')){
        E(`closeSheet(true); showAward('${k}')`);
        const s = blatt();
        if(s && uhr.test(s.innerText)) f.push('Award ' + k + ': Uhrzeit');
      }
      E('closeSheet(true)');
      return {f: f.slice(0, 6), n, mitZahl, ohneZahl, zeilen};
    }, paare);
    ok(!duell.f.length && duell.n > 10 && duell.ohneZahl > 5 && duell.zeilen > 50,
      `Der Direkte Vergleich nennt die Namen einmal und keine Zahl neben „Als Team“ und „Als Gegner“, die Zeichnung Zahlen nur über die letzten vierzig (${duell.mitZahl} mit, ${duell.ohneZahl} ohne); Vergleich, Duo und Award-Blätter nennen den Tag ohne Uhrzeit, im Duo jede Zeile ${duell.f.length ? '— ' + duell.f.join(' | ') : '(' + duell.n + ' Vergleiche)'}`);
    const saetze = L.m.filter((_, i) => i % Math.ceil(L.m.length / 25) === 0);
    await gruppe('Sätze mit Elo-Analyse', saetze.map(id => ['Satz ' + id.slice(0, 8), `showMatchDetail('${id}')`,
      `document.getElementById('showBreakdownBtn').click()`]));
    await gruppe('Sätze bearbeiten', saetze.slice(0, 8).map(id => ['Bearbeiten ' + id.slice(0, 8), `showEditMatch('${id}')`]));
    await gruppe('Awards', L.aw.map(k => [k, `showAward('${k}')`]));
    await gruppe('Rekorde', L.ch.map(c => [c, `showChronicle('${c}')`]));
    await gruppe('Monatschroniken', L.di.map(d => [d, `showDisziplin('${d}')`]));
    await gruppe('Auszeichnungen', L.b.map(b => [b, `showBadgePopover('${b}','${L.p[0]}')`]));
    // ── Keine Formel auf dem Bildschirm ───────────────────────────────
    // Das Chronik-Blatt zeigte „Ausschlag 2,55 σ", dann „Seltenheit 1 von
    // 650" als vierte Kachel, in der „legendär" aus seiner Zelle lief; die
    // Laufbahn „für 0,8 σ weiter als verlangt · 3. Chronik ÷ √2", zuletzt
    // „+ 12 Bonus, weil weiter als verlangt"; das Rekord-Blatt „30 P
    // Grundwert", „Beitrag" und „Mindestbasis". Jetzt stehen Klasse, Art und
    // Prestige einer Chronik und Prestige, Zeitraum und „Gewertet ab" eines
    // Rekords als Zeilen unter „So wird gezählt" am Ende [§C45]; geprüft
    // wird zugeklappt und aufgeklappt. In der Laufbahn nur die Rechnung.
    const formel = await K(`(()=>{ const funde=[], kachel=[], rek=[], weil=[];
      const lies=(was)=>{ const t=(document.getElementById('sheet')||{}).innerText||'';
        const z=t.split('\\n').find(x=>/[σ√÷]|Seltenheit|Grundwert|Beitrag|Mindestbasis/.test(x)); if(z) funde.push(was+': '+z.trim().slice(0,90)); return t; };
      for(const id of ${JSON.stringify(L.p)}){ closeSheet(true); showLaufbahn(id);
        const t=(document.getElementById('sheet')||{}).innerText||''; if(/weil|verlangt/.test(t)) weil.push(id); }
      const auf=()=>{ const r=document.querySelector('#sheet details.bl-regel'); if(r) r.open=true; return !!r; };
      const zeilen=()=>[...document.querySelectorAll('#sheet .bl-regel-in dt')].map(e=>e.textContent.trim());
      for(const d of ${JSON.stringify(L.di)}){ closeSheet(true); showDisziplin(d); lies('Chronik '+d); auf(); lies('Chronik offen '+d);
        const l=zeilen(), zu=[...document.querySelectorAll('#sheet .bl-regel-in dd')].filter(e=>e.scrollWidth>e.clientWidth+1);
        if(l.length<2||l.length>3||l[l.length-1]!=='Prestige'||zu.length) kachel.push(d+' '+l.join('/')+(zu.length?' zu breit':'')); }
      for(const c of ${JSON.stringify(L.ch)}){ closeSheet(true); showChronicle(c); lies('Rekord '+c); auf(); lies('Rekord offen '+c);
        const l=zeilen(), v=(document.querySelector('#sheet .bl-regel-in dd')||{}).textContent||'';
        if(l[0]!=='Prestige'||!/^(\\+\\d+ für \\S|\\d+ für den, der ihn aufstellt|Keins\\.)/.test(v.trim())) rek.push(c+': '+l.join('/')+' '+v.slice(0,40)); }
      closeSheet(true); return JSON.stringify({funde:funde.slice(0,4), kachel:kachel.slice(0,4), rek:rek.slice(0,4), weil:weil.length}); })()`).then(JSON.parse);
    ok(!formel.funde.length && !formel.kachel.length && !formel.rek.length && !formel.weil,
      `Chronik- und Rekord-Blatt zeigen keine Rechengröße (σ, Seltenheit, Grundwert, Beitrag, Mindestbasis), auch aufgeklappt nicht; unter „So wird gezählt“ nennt die Chronik Klasse, Art und zuletzt Prestige, der Rekord sein Prestige zuerst; die Laufbahn nur die Rechnung ${JSON.stringify(formel)}`);
    // Im Raster der Chronik steht nur, wer in einer der Spalten einen Eintrag
    // hält. Wer gewertet wurde und leer ausging, stand als Zeile aus lauter
    // Strichen da — die Leiste der Rekorde zeigt auch nur, wer etwas hält.
    // Die Testliga hat keinen solchen Spieler; er wird gebaut: ein Halter
    // verliert seine Einträge und steht in jedem Monat nur als gewertet da.
    const raster = await K(`(()=>{ const cols=allSeasonTitles().slice(0,8).reverse();
      const x=(cols.find(T=>T.awarded.length)||{awarded:[{}]}).awarded[0].pid;
      const ohneX=cols.map(T=>Object.assign({}, T, {awarded:T.awarded.filter(a=>a.pid!==x), empty:(T.empty||[]).concat(x)}));
      const zeilen=_lchronZeilen(ohneX), echt=_lchronZeilen(cols);
      return JSON.stringify({x:pname(x), echt:echt.includes(x), drin:zeilen.includes(x), zeilen:zeilen.length}); })()`).then(JSON.parse);
    ok(raster.echt && !raster.drin && raster.zeilen > 0,
      `Im Raster der Chronik steht niemand ohne Eintrag: ${raster.x} mit Einträgen ${raster.echt ? 'in' : 'nicht in'} der Matrix, ohne ${raster.drin ? 'weiter drin' : 'nicht mehr'}`);
    // Die Game-Bilanz im Profil ist ein Schnitt je Satz wie in der Rangliste.
    // Dort stand die Summe („+38"), neben einer Rangliste, die den Schnitt zeigt.
    const prof = await K(`JSON.stringify(activePlayers().slice(0, 4).map(p => { closeSheet(true); showPlayer(p.id);
      const k=[...document.querySelectorAll('#sheet .pp-k')].find(e=>(e.querySelector('.l')||{}).textContent==='Game-Bilanz'), s=allPlayerStats()[p.id]||playerStats(p.id);
      const z=k ? k.textContent.replace('Game-Bilanz','').trim() : null; closeSheet(true);
      return {z, soll:AW_WERT.plusMinus.z({v:s.games ? s.gd/s.games : 0}).replace(/<[^>]+>/g,'').trim(), gd:s.gd, g:s.games}; }))`).then(JSON.parse);
    ok(prof.length === 4 && prof.every(x => x.z && x.z === x.soll && /,\d/.test(x.z)),
      `Das Profil zeigt die Game-Bilanz als Schnitt je Satz: ${prof.map(x => x.z + ' (' + x.gd + '/' + x.g + ')').join(' · ')}`);
    // Die Detailansicht einer Auszeichnung sagt, was sie zum Prestige des
    // Spielers beiträgt, und führt zur Laufbahn. Vorher stand dort nur, wie
    // oft sie kam; wie viel das wiegt, stand drei Blätter tiefer.
    const bpPrestige = await K(`(async()=>{
      for(const p of activePlayers()){
        const q=(prestigeOf(p.id).quellen||[]).find(x=>x.q==='auszeichnung'&&x.p>0);
        if(!q) continue;
        closeSheet(true);showBadgePopover(q.id,p.id);
        const z=document.querySelector('#bp .bp-status-p'), v=Math.round(q.p*10)/10;
        const soll='+'+(Number.isInteger(v)?String(v):v.toFixed(1)).replace('.',',')+' Prestige';
        const lb=document.getElementById('bpLaufbahnBtn');
        const r={zeile:z?z.textContent.trim():null,soll,knopf:!!lb};
        if(lb){lb.click();await new Promise(f=>setTimeout(f,400));
          const bg=document.getElementById('sheetBg'),bpBg=document.getElementById('bpBg');
          r.laufbahn=!!(bg&&bg.classList.contains('show')&&document.querySelector('#sheet #lbLeiter'));
          r.zu=!(bpBg&&bpBg.classList.contains('show'));}
        closeSheet(true);return JSON.stringify(r);
      }
      return 'null';})()`).then(JSON.parse);
    ok(bpPrestige && bpPrestige.zeile === bpPrestige.soll && bpPrestige.knopf && bpPrestige.laufbahn && bpPrestige.zu,
      `Die Detailansicht einer Auszeichnung nennt ihren Beitrag zum Prestige und öffnet die Laufbahn ${JSON.stringify(bpPrestige)}`);
    // Aus einer Auszeichnung führt ein Monat zu seinem Rückblick, auch ohne
    // gespeicherten Saison-Eintrag: `showSeasonRecap(undefined)` warf, und
    // der Tipp tat nichts.
    const bpMonat = await K(`(async()=>{
      for(const p of activePlayers()) for(const b of BADGES){
        closeSheet(true); showBadgePopover(b.id, p.id);
        const z=document.querySelector('#bp .bp-match[data-bp-zeit^="monat|"]');
        if(!z) continue;
        // Der Monat ohne Saison-Eintrag, wie vor dem ersten Abschluss.
        const sid=z.dataset.bpZeit.split('|')[1], vorher=seasons;
        seasons=(seasons||[]).filter(x=>x.id!==sid);
        try{ z.click(); }catch(e){}
        await new Promise(f=>setTimeout(f,500));
        seasons=vorher;
        const kopf=(document.querySelector('#sheet .rcp-head')||{}).innerText||'';
        const r={sid,rueckblick:!!document.querySelector('#sheet #closeRecapBtn'),kopf:kopf.replace(/\s+/g,' ').trim().slice(0,60)};
        closeSheet(true); return JSON.stringify(r);
      }
      return 'null';})()`).then(JSON.parse);
    ok(bpMonat && bpMonat.rueckblick && !/undefined/.test(bpMonat.kopf),
      `Ein Monat in der Detailansicht einer Auszeichnung öffnet seinen Rückblick ${JSON.stringify(bpMonat)}`);
    // „Eine der 3 Ergebnisse anders" (Ergebnis ist sächlich), „Eine der 1
    // Ergebnisse" und „Hannes & Ida liegt gleichauf" (ein Duo ist zwei).
    const lesbar = await K(`(()=>{
      const t = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\\s+/g, ' ').trim(); };
      return JSON.stringify({eins:t(belegLuftHtml({k:2, n:3}, {name:'Ida', q:0.5})),
        einsVonEins:t(belegLuftHtml({k:1, n:1}, {name:'Ida', q:0})),
        duo:t(belegLuftHtml({k:4, n:4}, {name:'Hannes & Ida', q:0.5})),
        duoGleich:t(belegLuftHtml({k:2, n:4}, {name:'Hannes & Ida', q:0.5}))}); })()`).then(JSON.parse);
    ok(/Eines der 3 Ergebnisse/.test(lesbar.eins) && /Das eine Ergebnis anders/.test(lesbar.einsVonEins)
      && /Hannes & Ida lägen gleichauf/.test(lesbar.duo) && /Hannes & Ida liegen mit 50 % gleichauf/.test(lesbar.duoGleich),
      `Beinahe-Sätze stimmen in Geschlecht und Zahl ${JSON.stringify(lesbar)}`);
    // Ein Lauf über dem Ziel hat die Auszeichnung schon gebracht: dort stand
    // „9 / 5 · 100 %", als liefe ein Zähler über.
    const ueber = await K(`(()=>{ const f=[];
      for(const p of activePlayers()) for(const b of BADGES){
        closeSheet(true); showBadgePopover(b.id, p.id);
        const t=(document.getElementById('bp')||{}).innerText||'';
        for(const m of t.matchAll(/(\\d+) \\/ (\\d+)/g)) if(+m[1] > +m[2]) f.push(p.name+' '+b.id+': '+m[0]);
      }
      closeSheet(true); return JSON.stringify(f); })()`).then(JSON.parse);
    ok(!ueber.length, `Kein Zähler einer Auszeichnung steht über seinem Ziel ${JSON.stringify(ueber.slice(0, 4))}`);
    // Eine fehlende Auszeichnung sagt, was das erste Mal an Prestige bringt
    // und wann sie kommen kann. Vorher stand rechts oben nichts, und bei
    // jeder ohne Balken „Möglich schon im nächsten Satz oder über die Saison
    // hinweg" — auch beim Untouchable, der drei abgeschlossene Saisons
    // verlangt. Die Notiz des Award-Sammlers stand in Schreibmaschinenschrift
    // und sagte „Reset".
    const offen = await K(`(()=>{ const f=[], z={};
      for(const p of activePlayers()) for(const b of BADGES){
        if(((getCachedBadges(p.id).find(e=>e.id===b.id)||{}).count||0) > 0) continue;
        closeSheet(true); showBadgePopover(b.id, p.id);
        const bp=document.getElementById('bp'), t=bp.innerText.replace(/\\s+/g,' ');
        const p1=auszeichnungsTeilwert(b.id,1), st=bp.querySelector('.bp-status.offen .bp-status-count');
        const soll=p1>0 ? '+'+String(Math.round(p1*10)/10).replace('.',',') : null, ist=st ? st.textContent.trim() : null;
        if(ist!==soll) f.push(p.name+' '+b.id+': '+ist+' statt '+soll);
        if(/über die Saison|Reset/.test(t)) f.push(p.name+' '+b.id+': allgemeiner Satz');
        if(!bp.querySelector('.bp-prog, .bp-weekdays, .bp-locked-hint')) f.push(p.name+' '+b.id+': ohne Stand');
        if(!z[b.id]) z[b.id]=t;
      }
      closeSheet(true); showBadgePopover('award_collector', activePlayers()[0].id);
      const h=document.querySelector('#bp .bp-run-hint');
      const sammler={schrift:h ? getComputedStyle(h).fontFamily : '', text:h ? h.textContent : ''};
      closeSheet(true);
      return JSON.stringify({f, sammler, unt:z.untouchable||'', god:z.godly_streak||'', mei:z.champion||z.vice_champion||'', potw:z.potw||''}); })()`).then(JSON.parse);
    ok(!offen.f.length && /Saisons in Folge in den Top 3/.test(offen.unt) && /Spieltage in Folge als Player of the Day/.test(offen.god)
      && /Vergeben am Ende einer Saison/.test(offen.mei) && (!offen.potw || /Ende einer Kalenderwoche/.test(offen.potw))
      && offen.sammler.text && !/Mono/.test(offen.sammler.schrift) && !/Reset/.test(offen.sammler.text),
      `Eine fehlende Auszeichnung nennt ihr erstes Prestige und wann sie kommt ${JSON.stringify({f:offen.f.slice(0, 4), unt:offen.unt.slice(0, 90), mei:offen.mei.slice(0, 90), sammler:offen.sammler})}`);
    // Die Duo-Zeile las „+0 Games" und „−1 Games", die Aufschlüsselung einer
    // Elo-Rechnung „1 Sätze weniger", der Wochenrückblick „Siegesserie von 5
    // Sätze", der Höchststand im Feed „vor eines Satzes" und „vor 3 Sätze".
    const zahlwort = await K(`(()=>{ tab='teams'; render();
      const t=(document.getElementById('main')||{}).innerText||'';
      const f=[...t.matchAll(/[+−]0 Games|[+−±]1 Games/g)].map(m=>m[0]);
      const h=document.documentElement.outerHTML;
      [' Sätze weniger', '</b> Sätze am Stück', "'eines Satzes'", '_spZahl(d.seit)}</b> Sätze' + String.fromCharCode(96)].forEach(x=>{ if(h.includes(x)) f.push(x); });
      tab='ranking'; render(); return JSON.stringify(f); })()`).then(JSON.parse);
    ok(!zahlwort.length, `Gleichstand heißt ±0, und Zahl und Fall stimmen ${JSON.stringify(zahlwort)}`);
    // Ein Monat hat eine Reihenfolge. Bei 46 gegen 46 Elo stand Matti in der
    // Tabelle auf drei (mehr Siege) und Leon in seinem Profil auch (die
    // ungerundete Elo lag um Zehntel vorn); Podest, Monatsabschluss und die
    // Auszeichnung für die ersten drei sortierten noch einmal anders. Hier
    // wird ein solcher Gleichstand gebaut: auf der Anzeige gleich, die
    // ungerundete Elo beim Spieler mit weniger Siegen vorn.
    const folge = await K(`(()=>{
      const sid = allPastSeasons().find(s => saisonRang(s).length >= 5);
      const r0 = saisonRang(sid);
      const k = r0.findIndex((e, j) => j >= 1 && j + 1 < r0.length && j < 3 && e.wins !== r0[j + 1].wins);
      const x = r0[k], y = r0[k + 1], mehr = x.wins > y.wins ? x : y, weniger = mehr === x ? y : x;
      const snap = getGlobalSim().seasonEndElos[sid], alt = {...snap};
      const E = Math.round(snap[x.id]);
      snap[weniger.id] = E + 0.3; snap[mehr.id] = E - 0.3;
      _cache._periodStatsKey = null; _cache._seasonRankingsKey = null;
      try {
        const platz = {};
        const rang = saisonRang(sid);
        platz.rueckblick = [mehr, weniger].map(e => rang.findIndex(z => z.id === e.id) + 1);
        platz.profil = [mehr, weniger].map(e => (computeSeasonHistory(e.id).find(h => h.id === sid) || {}).place);
        closeSheet(true); ligaSeasonId = sid; period = 'season'; rankMetric = 'elo'; tab = 'ranking'; render();
        const zeilen = [...document.querySelectorAll('#main .rrow[data-detail]')].map(z => z.dataset.detail);
        platz.tabelle = [mehr, weniger].map(e => zeilen.indexOf(e.id) + 1);
        const top3 = getSeasonRankingsCache()[sid].top3;
        platz.top3 = [mehr, weniger].map(e => top3.has(e.id));
        platz.erwartet = [mehr, weniger].map(e => rang.findIndex(z => z.id === e.id) < 3);
        platz.k = k;
        return JSON.stringify(platz);
      } finally { Object.assign(snap, alt); _cache._periodStatsKey = null; _cache._seasonRankingsKey = null; ligaSeasonId = null; render(); }
    })()`).then(JSON.parse);
    ok(folge.tabelle[0] && folge.tabelle[0] < folge.tabelle[1]
      && JSON.stringify(folge.profil) === JSON.stringify(folge.tabelle)
      && JSON.stringify(folge.rueckblick) === JSON.stringify(folge.tabelle)
      && JSON.stringify(folge.top3) === JSON.stringify(folge.erwartet),
      `Bei gleicher Elo auf der Anzeige nennen Tabelle, Profil, Rückblick und die ersten drei denselben Platz, mehr Siege vorn ${JSON.stringify(folge)}`);
    // Dasselbe für die Gesamtwertung: die Tabelle stand nach der gerundeten
    // Karriere-Elo in der Reihenfolge der Spielerliste, der Rang im Feed nach
    // der ungerundeten.
    const gesamt = await K(`(()=>{
      const c = getGlobalSim().careerElo, alt = {...c}, st = allPlayerStats();
      const ids = activePlayers().map(p => p.id).filter(id => c[id] != null && st[id] && st[id].games)
        .sort((a, b) => c[b] - c[a]);
      const k = ids.findIndex((id, j) => j + 1 < ids.length && st[id].wins !== st[ids[j + 1]].wins);
      const x = ids[k], y = ids[k + 1], mehr = st[x].wins > st[y].wins ? x : y, weniger = mehr === x ? y : x;
      const E = Math.round(c[x]); c[weniger] = E + 0.3; c[mehr] = E - 0.3;
      try {
        closeSheet(true); period = 'all'; rankMetric = 'elo'; tab = 'ranking'; render();
        const zeilen = [...document.querySelectorAll('#main .rlist .rrow[data-detail]')].map(z => z.dataset.detail);
        const r = {tabelle:[mehr, weniger].map(id => zeilen.indexOf(id) + 1), feed:[mehr, weniger].map(id => _newsGesamtrang(id))};
        return JSON.stringify(r);
      } finally { Object.assign(c, alt); period = 'season'; render(); }
    })()`).then(JSON.parse);
    ok(gesamt.tabelle[0] > 0 && gesamt.tabelle[0] < gesamt.tabelle[1] && gesamt.feed[0] < gesamt.feed[1],
      `Bei gleicher Karriere-Elo auf der Anzeige stehen in Tabelle und Feed mehr Siege vorn ${JSON.stringify(gesamt)}`);
    // Die Ewige Tafel ist alle Saisons zugleich: Positionsverlauf und
    // Rückblick eines Monats standen unter ihr, als gehörten sie zu ihr.
    // Unter Gesamt bleibt nur die Tafel der Ruheständler [§C40].
    const werkzeug = await K(`(()=>{ closeSheet(true); tab = 'ranking'; period = 'all'; render();
      const r = {karten: document.querySelectorAll('#main .seasontools .st-card').length,
        kopf: document.querySelectorAll('#main .st-sec').length,
        ruhe: !!document.querySelector('#main .seasontools [data-einblick="ruhe_liga"]'), ruheSoll: ruhestandSpieler().length > 0};
      period = 'season'; render(); r.saison = document.querySelectorAll('#main .seasontools .st-card').length;
      return JSON.stringify(r); })()`).then(JSON.parse);
    ok(werkzeug.karten === 0 && werkzeug.kopf === 0 && werkzeug.saison > 0 && werkzeug.ruhe === werkzeug.ruheSoll,
      `Unter der Ewigen Tafel stehen kein Positionsverlauf und kein Saison-Rückblick, nur die Ruheständler ${JSON.stringify(werkzeug)}`);
    // Jede Zahl einmal: über der Aufschlüsselung der Laufbahn standen die
    // drei Summen, die die Köpfe ihrer Gruppen tragen, am Sechseck jeder Wert,
    // den seine Zeile im Feld darunter trägt, und im Regel-Blatt sagten drei
    // Karten „1. und 2. Mal voll" und „nie 0" wie der Satz darüber.
    const einmal = await K(`(()=>{ closeSheet(true); showLaufbahn(prestigeTabelle().rang[0]);
      const sh = document.getElementById('sheet');
      sh.querySelector('[data-lbteil="finger"] .einblick-k').click();
      const r = {kacheln:sh.querySelectorAll('.lb-teil').length
          + [...sh.querySelectorAll('.pp-sec-title h4')].filter(h => /Woher es kommt/.test(h.textContent)).length,
        radar:[...sh.querySelectorAll('.fa-radar text')].map(t => t.textContent.trim()), feld:sh.querySelectorAll('.fa-feld .fa-v').length};
      // Kein Kopf zählt, was darunter steht („10 im Feld“, „Posten für Posten
      // · 17“), kein Posten trägt seine Rechnung, und die Regel steht nach
      // der Summe statt als erste Zeile im Buch [§C45].
      r.kopfZahl = [...sh.querySelectorAll('.pp-sec-title')].filter(t => /\\d/.test((t.querySelector('.m') || {}).textContent || '')).map(t => t.textContent.replace(/\\s+/g, ' ').trim());
      r.posten = sh.querySelectorAll('.lb-q:not(.leer) em').length;
      r.rechnung = [...sh.querySelectorAll('.lb-q em')].map(e => e.textContent).filter(t => /Grundwert|Startwert|zuletzt|Bonus|geteilt durch| P\\b|zählt \\d/.test(t)).slice(0, 3);
      const _sum = sh.querySelector('.lb-summe'), _reg = sh.querySelector('[data-prestige-regeln]');
      r.regelNachSumme = !!(_sum && _reg && (_sum.compareDocumentPosition(_reg) & 4) && !_reg.closest('.lb-buch'));
      showPrestigeRegeln(prestigeTabelle().rang[0]);
      r.karten = [...document.querySelectorAll('#sheet .lb-regeln span')].map(e => e.textContent.replace(/\\s+/g, ' ').trim());
      r.intro = (document.querySelector('#sheet .lb-regel-intro') || {}).textContent || '';
      closeSheet(true); return JSON.stringify(r); })()`).then(JSON.parse);
    ok(einmal.kacheln === 0 && einmal.radar.length === 6 && einmal.radar.every(t => !/\d/.test(t)) && einmal.feld === 6
       && einmal.karten.length === 3 && einmal.karten.every(t => /%/.test(t) && !/voll|nie 0/.test(t)) && /nie auf null/.test(einmal.intro)
       && !einmal.kopfZahl.length && einmal.posten > 3 && !einmal.rechnung.length && einmal.regelNachSumme,
      `Laufbahn und Regel-Blatt nennen jede Zahl und jede Regel einmal, kein Kopf zählt, kein Posten trägt seine Rechnung, die Regel steht nach der Summe ${JSON.stringify({k:einmal.kacheln, r:einmal.radar, kt:einmal.karten, kz:einmal.kopfZahl, re:einmal.rechnung, n:einmal.regelNachSumme})}`);
    // ── Alle Stufen, die Aura und der Fingerabdruck klappen auf ────────
    // Sie standen offen unter der Vitrine, einundzwanzig Felder, zehn Auren
    // und das Sechseck mit seinen Zeilen, und die Vitrine darüber zeigt die
    // Leiter schon. Frisch geöffnet stehen sie zu, als eine Zeile mit ihrer Zahl, ihr Inhalt entsteht erst
    // beim Aufklappen; wer aus einem Blatt darüber zurückkommt, findet sie,
    // wie er sie verließ.
    const teile = await K(`(async()=>{ closeSheet(true); showLaufbahn(prestigeTabelle().rang[0]);
      const warte = ms => new Promise(r => setTimeout(r, ms));
      // Bis das Blatt gewechselt hat, höchstens sechs Sekunden: eine feste
      // halbe war neben drei anderen Suiten zu kurz.
      const bis = async f => { for(let i = 0; i < 60 && !f(); i++) await warte(100); await warte(200); };
      const zeile = k => document.querySelector('#sheet [data-lbteil="' + k + '"]');
      const stand = () => ['stufen', 'aura', 'finger'].map(k => { const z = zeile(k);
        return z ? (z.classList.contains('auf') ? 'auf' : 'zu') + ':' + z.querySelector('.einblick-i').children.length : 'fehlt'; }).join(' ');
      const out = {frisch:stand(), em:['stufen', 'aura', 'finger'].map(k => { const z = zeile(k), e = z && z.querySelector('.einblick-k em'); return e ? e.textContent : ''; })};
      const _kaura = zeile('aura'); if(_kaura) _kaura.querySelector('.einblick-k').click();
      out.aura = stand();
      const r = document.querySelector('#sheet [data-prestige-regeln]');
      if(r){ r.click(); await bis(() => !zeile('stufen')); out.oben = !zeile('stufen');
        closeSheet(); await bis(() => zeile('stufen')); out.zurueck = stand(); }
      const _kstufen = zeile('stufen'); if(_kstufen) _kstufen.querySelector('.einblick-k').click();
      const _kfinger = zeile('finger'); out.radarZu = document.querySelectorAll('#sheet .fa-radar').length;
      if(_kfinger) _kfinger.querySelector('.einblick-k').click();
      out.radar = document.querySelectorAll('#sheet [data-lbteil="finger"] .fa-radar').length;
      out.beide = stand();
      out.feld = !!document.querySelector('#lbAlle [data-lbfeld]') && typeof document.querySelector('#lbAlle [data-lbfeld]').onclick === 'function';
      closeSheet(true); showLaufbahn(prestigeTabelle().rang[0]); out.neu = stand();
      closeSheet(true); return JSON.stringify(out); })()`).then(JSON.parse);
    ok(teile.frisch === 'zu:0 zu:0 zu:0' && /^\d+ von 21 erreicht$/.test(teile.em[0]) && /^\d+ Titel$/.test(teile.em[1])
       && /, Platz \d+$/.test(teile.em[2])
       && teile.aura === 'zu:0 auf:2 zu:0' && teile.oben && teile.zurueck === 'zu:0 auf:2 zu:0' && /^auf:1 auf:2 auf:[1-9]/.test(teile.beide) && teile.radarZu === 0 && teile.radar === 1
       && teile.feld && teile.neu === 'zu:0 zu:0 zu:0',
      `Alle Stufen, die Aura und der Fingerabdruck stehen zu mit ihrer Zahl, klappen auf, bleiben beim Zurück, wie sie waren, und ein neues Öffnen beginnt zu ${JSON.stringify(teile)}`);
    // ── Die Zeitleiste des Prestiges [§13.10b] ──────────────────────────
    // „Posten für Posten“ sagt, woraus die Laufbahn besteht, nicht, was zuletzt
    // dazukam. Die Ereignisse sind der Unterschied der Stände: über die ganze
    // Laufbahn ergeben sie das Prestige, über einen Zeitraum das des Endes
    // minus das des Anfangs. Der jüngste Tag steht vorn, und an einem Tag erst,
    // was mit seinem Schluss kam, dann von der letzten Partie zur ersten.
    // Der Block leert die Töpfe; die Stories der Suite kommen am Ende zurück.
    const pzSumme = await K(`(()=>{ closeSheet(true); window.__pzStories = [_cache._stories, _cache._consolFrom, _cache._frischVon]; const f = [], T = 864e5, ende = mts(matches.reduce((a, m) => mts(m) > mts(a) ? m : a));
      const R = prestigeTabelle().rang, n = [];
      const eins = (pid, von, bis) => { const Z = _pzRechnung(pid, von, bis);
        while(Z.i < Z.G.length) _pzSchritt(Z);
        if(Z.tage.some((x, i) => i && x.k >= Z.tage[i - 1].k)) f.push(pid + ': nicht der jüngste Tag zuerst');
        if(Z.tage.some(x => x.zeilen.some((z, i) => i && z.t > x.zeilen[i - 1].t))) f.push(pid + ': am Tag nicht das Jüngste zuerst');
        const an = Z.tage.flatMap(x => x.zeilen.filter(z => z.t < Infinity).map(z => tagKey(z.t) === x.k));
        n.push(_pzAlle(Z).length, an.length); if(!an.every(Boolean)) f.push(pid + ': Auszeichnung am falschen Tag');
        return Z.tage.flatMap(x => x.zeilen).reduce((a, x) => a + x.p, 0); };
      const gleich = (a, b) => Math.abs(a - b) <= 1;
      [R[0], R[R.length - 1]].forEach(pid => { const s = eins(pid, 0, 0), soll = prestigeOf(pid).punkte;
        if(!gleich(s, soll)) f.push(pid + ' ganz: ' + s + ' statt ' + soll); });
      const von = ende - 30 * T, d = prestigeOf(R[0], ende).punkte - prestigeOf(R[0], von - 1).punkte;
      if(!gleich(eins(R[0], von, ende), d)) f.push('30 Tage: nicht der Unterschied der Stände');
      const wort = p => { const x = document.createElement('div'); x.innerHTML = _pzHtml({q:'auszeichnung', id:BADGES[0].id, name:'X', p, text:''}, 0); return x.querySelector('strong').textContent.replace(/\\s/g, ' '); };
      const worte = [10.2, .31, .97, -32.4, -.4].map(wort).join('|'); if(worte !== '+10 P|+0,3 P|+1 P|\u221232 P|\u22120,4 P') f.push(worte);
      const p = players.find(x => x.id === R[0]), alt = p.retired_at; p.retired_at = new Date(ende).toISOString();
      const ruhe = prestigeZeitPlatz(p.id); p.retired_at = alt; if(alt === undefined) delete p.retired_at;
      if(ruhe !== '') f.push('Zeitleiste trotz Karriereende');
      if(!prestigeZeitPlatz(p.id)) f.push('keine Zeitleiste');
      return JSON.stringify({f, n}); })()`).then(JSON.parse);
    ok(!pzSumme.f.length && pzSumme.n[0] > 20 && pzSumme.n[1] > 5,
      'Die Zeitleiste ergibt über die ganze Laufbahn das Prestige, über einen Zeitraum den Unterschied der Stände, das Jüngste zuerst, und nach dem Karriereende gibt es keine ' + JSON.stringify(pzSumme));
    // Ein Strahl zum Schieben, links das Jüngste: je Ereignis Zeichen, Punkte und
    // Name, kein Datum und keine Summe. Zwanzig stehen da, „Mehr anzeigen“ holt
    // zwanzig dazu, ohne dass sich etwas verschiebt. In der Laufbahn führt ein
    // Tippen zum Ereignis, und zurück steht der Strahl, wo er war; neu geöffnet
    // beginnt er links.
    const pzBlatt = await K(`(async()=>{ closeSheet(true); const pid = prestigeTabelle().rang[0]; showLaufbahn(pid);
      const warte = ms => new Promise(r => setTimeout(r, ms)), sh = document.getElementById('sheet');
      const bis = async f => { for(let i = 0; i < 80 && !f(); i++) await warte(100); return !!f(); };
      const l = () => sh.querySelector('.pz-l'), st = () => l() ? [...l().querySelectorAll('[data-pz-nr]')] : [], mehr = () => sh.querySelector('.pz-mehr'), lbDa = () => !!sh.querySelector('.lb-root');
      const wo = () => st().length + '|' + Math.round(l().scrollLeft), Z = () => _pzRechnung(pid, 0, 0);
      const out = {}; await bis(() => st().length); out.auf = wo(); out.quer = l().scrollWidth > l().clientWidth * 3 && sh.scrollWidth <= sh.clientWidth;
      out.h4 = [...sh.querySelectorAll('.pp-sec-title h4')].map(e => e.textContent);
      out.reihe = new Set([...st(), mehr()].map(e => Math.round(e.getBoundingClientRect().top))).size;
      out.schlicht = st().every(e => /^I,STRONG,B(,EM)?$/.test([...e.children].map(x => x.tagName).join())) && !/\\d\\. (Jan|Feb|Mär|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez)/.test(l().textContent) && l().parentElement.children.length === 1;
      // Der längste Name braucht zwei Zeilen, und keiner ragt über seinen Platz.
      const b = st()[0].querySelector('b'), alt = b.textContent; out.lang = [...BADGES, ...Object.values(SEASON_TITLE_BY_ID), ...Object.values(CHRONICLE_BY_ID)].map(x => x.name)
        .filter(n => { b.textContent = n; return b.offsetHeight > 31 || b.offsetWidth > st()[0].clientWidth; }); b.textContent = alt;
      l().scrollLeft = 1e6; await warte(120); const x = l().scrollLeft; mehr().click(); await bis(() => st().length > 20); out.mehr = st().length; out.fest = Math.abs(l().scrollLeft - x) < 2 && mehr() === l().lastElementChild.firstElementChild;
      out.gleich = st().every((e, i) => e.querySelector('b').textContent === _pzAlle(Z())[i].name);
      const ziel = st().find(e => /Rekord/.test((e.querySelector('em') || {}).textContent)); out.ziel = !!ziel;
      if(ziel){ l().scrollLeft = 180; await warte(120); const vor = wo(); ziel.click(); await bis(() => !lbDa()); out.weg = !lbDa() && sh.textContent.includes(ziel.querySelector('b').textContent);
        closeSheet(); await bis(() => lbDa() && l()); await warte(120); out.zurueck = wo() === vor ? 'gleich' : vor + ' → ' + wo(); }
      st().find(e => _pzAlle(Z())[e.dataset.pzNr].q === 'auszeichnung').click(); await warte(60); out.bp = document.getElementById('bpBg').classList.contains('show') && lbDa(); closeBadgePopover();
      closeSheet(true); showLaufbahn(pid); await bis(() => st().length); out.neu = wo();
      closeSheet(true); return JSON.stringify(out); })()`).then(JSON.parse);
    ok(pzBlatt.auf === '20|0' && pzBlatt.quer && pzBlatt.reihe === 1 && pzBlatt.schlicht && !pzBlatt.lang.length && pzBlatt.mehr === 40 && pzBlatt.fest && pzBlatt.gleich
       && pzBlatt.h4.indexOf('Die letzten Punkte') >= 0 && pzBlatt.h4.indexOf('Die letzten Punkte') < pzBlatt.h4.indexOf('Posten für Posten')
       && pzBlatt.ziel && pzBlatt.weg && pzBlatt.zurueck === 'gleich' && pzBlatt.bp && pzBlatt.neu === '20|0',
      'Die Zeitleiste ist ein Strahl zum Schieben mit Zeichen, Punkten und Namen, holt zwanzig dazu, führt zum Ereignis und steht nach dem Zurück, wo sie war ' + JSON.stringify(pzBlatt));
    // Im Profil steht der Abschnitt zwischen Liga-Rekorden und Beziehungen.
    // Überschrift und jedes Ereignis öffnen die Laufbahn. Gerechnet wird erst,
    // wenn er in die Nähe kommt, und zurück stehen Profil und Strahl, wo sie
    // waren. Ein Ruheständler hat den Abschnitt nicht.
    const pzProfil = await K(`(async()=>{ closeSheet(true); invalidateCache(); const pid = prestigeTabelle().rang[1], P = prestigeOf(pid);
      const warte = ms => new Promise(r => setTimeout(r, ms)), sh = document.getElementById('sheet');
      const bis = async f => { for(let i = 0; i < 80 && !f(); i++) await warte(100); return !!f(); };
      const da = () => sh.querySelectorAll('.pp-lb + .pz [data-pz-nr]').length, lb = () => !!sh.querySelector('.lb-root');
      showPlayer(pid); await warte(900); const out = {frueh:[da(), !!_pzRechnung(pid, 0, 0).sicht]};
      const h4 = [...sh.querySelectorAll('.pp-sec-title h4')].map(e => e.textContent), wo = re => h4.findIndex(x => re.test(x));
      out.folge = [wo(/^Liga-Rekord/), wo(/^Laufbahn$/), wo(/^Beziehungen$/)];
      out.oben = [/^Chronik/, /^Gesamtbilanz/, /^Siegesserien/, /^Auszeichnungen/].map(wo);
      const kopf = () => sh.querySelector('.pp-lb'), knopf = () => sh.querySelector('.pp-lb button');
      out.zahl = kopf().querySelector('.m').textContent === tausender(String(P.punkte)) + ' Prestige';
      kopf().scrollIntoView({block:'center'}); await bis(da); out.da = da();
      // Die ganze Überschrift ist der Weg, nicht nur der Pfeil.
      const r = kopf().getBoundingClientRect(); out.breit = document.elementFromPoint(r.left + 40, r.top + r.height / 2) === knopf();
      const leiste = () => sh.querySelector('.pp-lb + .pz .pz-l'); leiste().scrollLeft = 150; await warte(200); const oben = Math.round(sh.scrollTop);
      leiste().querySelectorAll('.pz-t')[2].click(); const dort = await bis(lb); await bis(() => sh.querySelector('.pz-t')); out.dort = sh.querySelector('.pz-l').scrollLeft; closeSheet(); await bis(da); await warte(500);
      out.weg = dort && !lb() && da() === out.da && Math.abs(leiste().scrollLeft - 150) < 2 && Math.abs(sh.scrollTop - oben) < 3 && !document.querySelector('.toast.show');
      // Gleich wieder zurück, noch bevor die Laufbahn ganz oben ist: die Höhen der
      // Abschnitte außerhalb des Bilds waren dann geschätzt, 234 px daneben,
      // je nach Stelle und Augenblick. Das Blatt ist vom ersten Augenblick an so hoch wie vorher.
      const hoch = sh.scrollHeight; knopf().click(); out.kopf = await bis(lb); await warte(150);
      new MutationObserver((l, m) => { if(kopf()){ m.disconnect(); out.hoch = sh.scrollHeight - hoch; } }).observe(sh, {childList:true, subtree:true});
      closeSheet(); await bis(da); await warte(600); out.schnell = Math.round(sh.scrollTop) - oben;
      closeSheet(true); const p = players.find(x => x.id === pid), alt = p.retired_at; p.retired_at = new Date().toISOString(); invalidateCache();
      showPlayer(pid); out.ruhe = sh.querySelectorAll('.pp-lb, .pz').length;
      closeSheet(true); p.retired_at = alt; if(alt === undefined) delete p.retired_at; invalidateCache(); return JSON.stringify(out); })()`).then(JSON.parse);
    ok(pzProfil.frueh[0] === 0 && !pzProfil.frueh[1] && pzProfil.folge[1] > pzProfil.folge[0] && pzProfil.folge[2] === pzProfil.folge[1] + 1 && pzProfil.oben.join() === '0,1,2,3' && pzProfil.zahl
       && pzProfil.da === 20 && pzProfil.breit && pzProfil.weg && pzProfil.dort === 0 && pzProfil.kopf && Math.abs(pzProfil.schnell) < 3 && Math.abs(pzProfil.hoch) < 3 && pzProfil.ruhe === 0,
      'Das Profil beginnt mit der Chronik, die Auszeichnungen folgen den Siegesserien; zwischen Liga-Rekorden und Beziehungen steht die Zeitleiste, Überschrift und Ereignisse öffnen die Laufbahn, und zurück steht alles, wo es war ' + JSON.stringify(pzProfil));
    // Gerechnet wird im Worker des Generators: auf dem Hauptthread hielt jeder
    // Tag ein Telefon 100 bis 200 ms an. Dort und hier kommt dasselbe heraus, der
    // Hauptthread rechnet beim Öffnen keinen Tag, und ohne Worker steht die
    // Leiste trotzdem da. Ein neuer Stand der Liga beginnt von vorn.
    const pzFern = await K(`(async()=>{ closeSheet(true); invalidateCache(); const f = [], R = prestigeTabelle().rang, T = 864e5, sh = document.getElementById('sheet');
      const warte = ms => new Promise(r => setTimeout(r, ms)), da = () => sh.querySelectorAll('[data-pz-nr]').length;
      const bis = async g => { for(let i = 0; i < 200 && !g(); i++) await warte(100); return !!g(); };
      const ende = mts(matches.reduce((a, m) => mts(m) > mts(a) ? m : a)), echt = _pzSchritt, out = {};
      for(const [pid, von, b] of [[R[0], 0, 0], [R[R.length - 1], 0, 0], [R[1], ende - 30 * T, ende]]){
        const A = Object.assign({}, _pzRechnung(pid, von, b), {tage:[]});
        // Den Worker selbst gefragt, ohne die Frist der Anzeige: sein erster
        // Start dauert unter Last länger als sie.
        Object.assign(A, await _storiesImWorker({pid, von, bis:b, zeigt:9999}));
        const B = Object.assign({}, _pzRechnung(pid, von, b), {tage:[]}); while(B.i < B.G.length) _pzSchritt(B);
        if(!A.i) f.push('kein Worker'); else if(JSON.stringify(_pzAlle(A)) !== JSON.stringify(_pzAlle(B))) f.push('anders als im Hauptthread: ' + pid + ' ' + von); }
      let n = 0; _pzSchritt = Z => { n++; return echt(Z); };
      try {
        invalidateCache(); showLaufbahn(R[0]); await bis(da); out.mit = [da(), n];
        const fern = _storyWorker; _storyWorker = false; invalidateCache(); closeSheet(true); showLaufbahn(R[0]); await bis(da); out.ohne = [da(), n > 0];
        _storyWorker = fern; invalidateCache(); closeSheet(true); n = 0; const alt = _pzRechnung(R[0], 0, 0); showLaufbahn(R[0]); invalidateCache(); await bis(da);
        out.neu = [da(), alt.i, _pzRechnung(R[0], 0, 0).i > 0];
        // Ein Fehler in einer Zeitleiste nimmt den Stories nicht den Worker, und
        // einer, der nicht antwortet, hält das Blatt nicht fest.
        out.fehler = [await _storiesImWorker({pid:R[0], von:1n, bis:0, zeigt:5}), !!_storyWorker && _storyWorker === fern];
        _storyWorker = {postMessage(){}, terminate(){}}; invalidateCache(); closeSheet(true); n = 0; const t0 = performance.now(); showLaufbahn(R[0]); await bis(da);
        out.stumm = [da(), n > 0, performance.now() - t0 < 15000]; _storyWorkerNeu(); fern.terminate();
      } finally { _pzSchritt = echt; }
      closeSheet(true); return JSON.stringify(Object.assign(out, {f})); })()`).then(JSON.parse);
    ok(!pzFern.f.length && pzFern.mit[0] === 20 && pzFern.mit[1] === 0 && pzFern.ohne[0] === 20 && pzFern.ohne[1]
       && pzFern.neu[0] === 20 && pzFern.neu[1] === 0 && pzFern.neu[2] && pzFern.fehler[0] === null && pzFern.fehler[1] && pzFern.stumm.every(Boolean),
      'Die Zeitleiste rechnet im Worker dasselbe wie der Hauptthread, kommt ohne ihn aus, lässt ihn den Stories und folgt einem neuen Stand ' + JSON.stringify(pzFern));
    // Ein Fun Fact über Prestige nennt im Blatt, woher es kam, mit der Zahl der
    // Karte; eine Karte ohne Zeitraum bleibt, wie sie war.
    const pzFakt = await K(`(async()=>{ closeSheet(true); const T = 864e5, ende = mts(matches.reduce((a, m) => mts(m) > mts(a) ? m : a));
      const warte = ms => new Promise(r => setTimeout(r, ms)), nd = document.getElementById('nd'), pm = pmap();
      let c = null;
      for(let i = 0; i < 120 && !c; i++){ const now = new Date(ende - i * T);
        const q = _ambientTemplatePool(now, pm, id => pm[id] ? pm[id].name : '?').find(x => x.key === 'prestige_quellen');
        try { c = q && q.make(() => 0); } catch(e){ c = null; }
        if(c) c.when = now; }
      if(!c) return JSON.stringify({keine:true});
      const mach = (id, bild) => ({id, cat:c.cat, ic:c.ic, prio:5, title:c.title, desc:c.desc, when:c.when, dataRef:Object.assign({type:'ambient', sub:'prestige_quellen'}, c.dataRef, {bild})});
      const b = c.dataRef.bild, ohne = Object.assign({}, b); delete ohne.zt;
      _cache._stories = [mach('pz_neu', b), mach('pz_alt', ohne)].concat(_cache._stories || []);
      const out = {karte:b.z.find(z => z[0] === b.hl)[1]};
      openNewsDetail('pz_neu'); for(let i = 0; i < 80 && !nd.querySelector('.pz-t'); i++) await warte(100);
      const Z = _pzRechnung(b.zt[0], b.zt[1], b.zt[2]); out.da = nd.querySelectorAll('[data-pz-nr]').length; while(Z.i < Z.G.length) _pzSchritt(Z);
      out.summe = Math.round(Z.tage.flatMap(t => t.zeilen).reduce((x, z) => x + z.p, 0));
      out.kopf = [...nd.querySelectorAll('.nd-section')].map(e => e.textContent).find(t => /^Die letzten Punkte von /.test(t)) || '';
      out.wer = pm[b.hl].name;
      nd.querySelector('.pz-t').click(); await warte(700); out.weiter = !document.getElementById('ndBg').classList.contains('show') && !!document.querySelector('#sheet.show .lb-root');
      closeSheet(true); openNewsDetail('pz_alt'); await warte(200); out.alt = nd.querySelectorAll('.pz').length; closeNewsDetail();
      return JSON.stringify(out); })()`).then(JSON.parse);
    ok(!pzFakt.keine && pzFakt.da > 0 && Math.abs(pzFakt.summe - pzFakt.karte) <= 1 && pzFakt.kopf === 'Die letzten Punkte von ' + pzFakt.wer && pzFakt.weiter && pzFakt.alt === 0,
      'Das Blatt eines Fun Facts über Prestige zeigt, was die Zahl der Karte brachte, und ein Tippen öffnet die Laufbahn ' + JSON.stringify(pzFakt));
    await K(`closeSheet(true); invalidateCache(); [_cache._stories, _cache._consolFrom, _cache._frischVon] = window.__pzStories; delete window.__pzStories; 0`);
    // Den Faden trägt nur das Blatt einer Tafel-Karte: zwei gestellte Karten
    // zum selben Rekord, die zweite holt ihn zurück [§C33]. Im Feed stand er
    // als Zeile „Setzt fort · 23.11. …" unter der Karte, nahm Platz und lenkte
    // von der Nachricht ab.
    const faden = await K(`(()=>{ closeSheet(true);
      const [A, B] = players.map(p => p.id), jetzt = Date.now();
      const mk = (id, ms, halter, vorher) => ({id, cat:'tafel', ic:'trophy', prio:80, title:id === 'tf_alt' ? 'Rekord geholt' : 'Rekord zurückgeholt',
        desc:'Ein Rekord wechselt.', when:new Date(ms), dataRef:{type:'rekord_geholt', rekordId:'peak', halter, vorher, playerIds:halter}});
      _cache._stories = [mk('tf_neu', jetzt - 864e5, [A], [B]), mk('tf_alt', jetzt - 3 * 864e5, [B], [A])]
        .concat(_cache._stories || []).sort((a, b) => new Date(b.when) - new Date(a.when));
      _cache._consolFrom = null; openNewsFeed(); _newsFeedRest();
      const sheet = document.getElementById('sheet');
      const r = {imFeed:sheet.querySelectorAll('.nf-faden').length, karte:!!sheet.querySelector('.nf-card[data-sid="tf_neu"]')};
      openNewsDetail('tf_neu');
      const nd = document.getElementById('nd'), f = nd.querySelector('.nd-faeden .nf-faden');
      r.imBlatt = !!f;
      if(f){ r.soll = (sheet.querySelector('.nf-card[data-sid="' + CSS.escape(f.dataset.ziel) + '"] .nf-h') || {}).textContent || '(nicht im Feed)';
        f.click(); r.titel = (nd.querySelector('.nd-title') || {}).textContent || '';
        r.weiter = [...nd.querySelectorAll('.nd-faeden .nf-faden')].some(x => /Geht weiter/.test(x.textContent)); }
      try { closeNewsDetail(); } catch(e){}
      closeSheet(true); return JSON.stringify(r); })()`).then(JSON.parse);
    ok(faden.karte && faden.imFeed === 0 && faden.imBlatt && faden.titel === faden.soll && faden.weiter,
      `Im Feed steht kein Faden; das Blatt der Tafel-Karte öffnet die frühere, und deren Blatt zeigt, wo es weitergeht ${JSON.stringify(faden)}`);
    // Eine Zahl, ein Name: der Karriere-Rang im Profil nannte die Zahl der
    // Ewigen Tafel „Ø Saison-Elo“.
    const name = await K(`(()=>{ const p = activePlayers()[0]; closeSheet(true); showPlayer(p.id);
      const l = (document.querySelector('#sheet .pp-rank-elo-lbl') || {}).textContent || '';
      const ganz = (document.getElementById('sheet') || {}).innerText || '';
      closeSheet(true); return JSON.stringify({l, alt:/Saison-Elo/.test(ganz)}); })()`).then(JSON.parse);
    ok(name.l === 'Karriere-Elo' && !name.alt, `Der Karriere-Rang nennt seine Zahl wie die Ewige Tafel ${JSON.stringify(name)}`);
    // Die Elo-Analyse schrieb „-23,64“ und „-47 → -10“ mit Bindestrich und
    // „K=1,0 · Erw. 47,5 %“ unter den Stand.
    const analyse = await K(`(async()=>{ const f=[];
      for(const m of matches.slice(-6)){
        closeSheet(true); showMatchDetail(m.id);
        const b=document.getElementById('showBreakdownBtn'); if(b) b.click();
        await new Promise(r=>setTimeout(r,60));
        const t=[...document.querySelectorAll('.ea-spieler')].map(e=>e.innerText).join('\\n');
        if(!t) f.push(m.id+': leer');
        (t.match(/(^|[\\s(→])-\\d|K=|Erw\\./g)||[]).forEach(x=>f.push(m.id+': '+x.trim()));
      }
      closeSheet(true); return JSON.stringify(f); })()`).then(JSON.parse);
    ok(!analyse.length, `Die Elo-Analyse schreibt das Minuszeichen und die Siegchance, keine Rechengröße ${JSON.stringify(analyse.slice(0, 4))}`);
    // Saisons so, wie die Testliga sie hat: ohne gespeicherten Titel.
    await gruppe('Saison-Rückblicke', L.s.map(s => [s, `showSeasonRecap(seasons.find(x=>x.id==='${s}')||{id:'${s}'})`]));
    await gruppe('Rückblicke und Übersichten', ['showRangSystem()', 'showLigaChronik()', 'showPositionHistory()',
      'showPotdRecap({force:true})', 'showPotwRecap({force:true})', 'showAddPlayer()'].map(x => [x, x]));
    await K(`_cache._stories=_buildStories();_cache._consolFrom=null;_cache._frischVon=null;0`);
    const sids = JSON.parse(await K(`JSON.stringify((_cache._stories||[]).map(s=>s.id))`));

    // ── Das Blatt eines Satzes nennt jede Zahl einmal [§C45] ─────────
    // Unter Tauziehen, Anzeige oder Games-Balken stand dieselbe Elo je
    // Spieler noch einmal als Abschnitt, unter „50 : 50 Chance vorher" die
    // Skala mit „50 % · Augenhöhe", und unter jedem Stand der Tagesleiste
    // seine Uhrzeit. Was die Bühne zeigt, wird an ihrem Inhalt erkannt, nicht
    // an einer Liste ihrer Klassen: die Liste spiegelte die des Codes.
    const satzBlatt = await K(`JSON.stringify((function(){
      const karten = (_cache._stories||[]).filter(s => (s.dataRef||{}).matchId
        && ((s.dataRef||{}).type === 'spiel' || ((s.dataRef||{}).type === 'sammel' && _newsSorte(s) === 'spiel')));
      const f = []; let n = 0, eloOben = 0, chanceOben = 0;
      const host = document.createElement('div'); host.style.width = '360px'; document.body.appendChild(host);
      karten.forEach(s => {
        const m = matches.find(x => x.id === s.dataRef.matchId); if(!m) return;
        const kopf = _spBild(s).kopf; host.innerHTML = _newsDetailBody(s); n++;
        const steht = t => new RegExp('(^|[^\\\\d])' + t.replace(/\\+/g, '\\\\+') + '(?!\\\\d)').test(kopf);
        const oben = /\\d %</.test(kopf); if(oben) chanceOben++;
        if(oben === !!host.querySelector('.nd-chance')) f.push(s.id + ' Siegchance doppelt oder nirgends');
        if([m.a1, m.a2, m.b1, m.b2].every(id => steht(_spVz(_newsEloDelta(id, m.id) || 0)))){ eloOben++;
          if([...host.querySelectorAll('.nd-elo')].some(z => !z.querySelector('em'))) f.push(s.id + ' Elo doppelt'); }
        if(host.querySelector('.nd-tl-z small')) f.push(s.id + ' Uhrzeit je Satz');
      });
      host.remove();
      return {n, eloOben, chanceOben, f};
    })())`).then(JSON.parse);
    ok(satzBlatt.n > 0 && satzBlatt.eloOben > 0 && satzBlatt.chanceOben > 0 && !satzBlatt.f.length,
      `Das Blatt eines Satzes nennt Elo und Siegchance einmal und die Tagesleiste keine Uhrzeiten (${satzBlatt.n} Blätter, ${satzBlatt.eloOben} mit Elo oben, ${satzBlatt.chanceOben} mit Chance oben) ${JSON.stringify(satzBlatt.f.slice(0, 4))}`);
    await gruppe('Feed und jede Story', [['Feed', 'openNewsFeed()'], ...sids.map(s => [s.slice(0, 30), `openNewsDetail(${JSON.stringify(s)})`])]);

    // ── Der Kopf eines Rückblicks steht untereinander ────────────────
    // `vs` und `vs-*` gehören allein der Vorstellung [§C43]. Die Erklärkarte
    // nannte ihren Kopf `.vs-kopf` mit `display:flex`, die Vorstellung hängt
    // dieselbe Klasse an den Kopf eines Rückblicks, und beim ersten Öffnen
    // standen „Saison beendet" und der Monat nebeneinander. Nach einem
    // Monatswechsel kam der Kopf ohne die Klasse und stand richtig.
    const kopfLage = await K(`(async()=>{
      const warte=ms=>new Promise(r=>setTimeout(r,ms));
      const mess=()=>{ const k=document.querySelector('#sheet .rcp-head'); if(!k) return {fehlt:true};
        const r=k.getBoundingClientRect(), m=r.left+r.width/2;
        const R=[...k.children].map(e=>e.getBoundingClientRect()).filter(x=>x.height>0);
        return {n:R.length, unter:R.every((x,i)=>!i||x.top>=R[i-1].bottom-1),
          mitte:Math.max(...R.map(x=>Math.abs(x.left+x.width/2-m))).toFixed(1)}; };
      const out={}, s=allPastSeasons();
      closeSheet(true); showSeasonRecap(seasons.find(x=>x.id===s[s.length-1])||{id:s[s.length-1]}); await warte(1100); out.saison=mess();
      const b=document.querySelector('#sheet [data-rcpsaison]');
      if(b){ b.click(); await warte(1100); out.wechsel=mess(); } else out.wechsel={fehlt:true};
      closeSheet(true); showPotwRecap({woche:tagKey(wochenBeginn(new Date(mts(matches[matches.length-1]))))}); await warte(1100); out.woche=mess();
      closeSheet(true); return JSON.stringify(out); })()`).then(JSON.parse);
    ok(['saison', 'wechsel', 'woche'].every(k => kopfLage[k] && !kopfLage[k].fehlt && kopfLage[k].n >= 2 && kopfLage[k].unter && +kopfLage[k].mitte <= 2),
      `Im Kopf eines Rückblicks stehen Marke, Titel und Wähler untereinander und auf der Mitte, beim ersten Öffnen, nach einem Monatswechsel und in der Woche ${JSON.stringify(kopfLage)}`);
    const fremdVs = await K(`(()=>{ const vs=root=>[...root.querySelectorAll('*')].filter(e=>[...e.classList].some(c=>c==='vs'||c.startsWith('vs-'))).map(e=>[...e.classList].join('.'));
      const funde=[];
      for(const [t,x] of ${JSON.stringify(reiter)}){ closeSheet(true); try{ eval(x); }catch(e){} tab=t; render();
        vs(document.getElementById('main')).forEach(k=>funde.push(t+': '+k)); }
      closeSheet(true); showEditMatch(${JSON.stringify(L.m[0])}); vs(document.getElementById('sheet')).forEach(k=>funde.push('Satz bearbeiten: '+k));
      closeSheet(true); tab='ranking'; rankMetric='elo'; period='season'; render();
      return JSON.stringify([...new Set(funde)]); })()`).then(JSON.parse);
    ok(Array.isArray(fremdVs) && !fremdVs.length, `Kein Reiter und nicht „Satz bearbeiten" trägt eine Klasse der Vorstellung (vs, vs-*) ${JSON.stringify(fremdVs.slice(0, 6))}`);

    // ── Jeder Kopf, gemessen ──────────────────────────────────────────
    // So breit wie auf dem schmalsten Telefon (320 px), mit Grenzwerten:
    // 12:10 und 13:11, ±12.345 in der Namenszeile. Team A steht links, auch
    // wenn B gewann, und nichts liegt auf etwas anderem.
    const koepfe = await K(`(async()=>{
      const p=activePlayers().map(x=>x.id), [a,b,c,e]=p, mA=matches.filter(x=>x.winner==='A').pop(), mB=matches.filter(x=>x.winner==='B').pop();
      const fehler=[], arten=Object.keys(SK_BILD).filter(k=>k!=='feld'&&k!=='aussenseiter'&&k!=='riese');
      const faelle=[[6,4,true],[6,2,false],[12,10,true],[13,11,false],[6,0,true]];
      const box=document.createElement('div');box.style.cssText='position:absolute;left:0;top:0;width:274px';document.body.appendChild(box);
      const R=x=>x.getBoundingClientRect(), mx=x=>R(x).left+R(x).width/2;
      for(const k of arten) for(const [hoch,tief,aw] of faelle.filter(f=>f[1]===0||!/^(zunull|weste)$/.test(k))){
        const W=aw?[a,b]:[c,e], L=aw?[c,e]:[a,b], n=k+' '+hoch+':'+tief+(aw?'':' B'), m=aw?mA:mB, delta={[m.a1]:12345,[m.a2]:12344,[m.b1]:-12345,[m.b2]:-12343};
        box.innerHTML='<div class="nf-card nf-s-spiel" style="content-visibility:visible">'+_spScoreBild({key:k,data:{W,L,A:[a,b],B:[c,e],hoch,tief,aw,pct:53,nr:12345,tag:23,zeit:Date.now(),monat:'September',delta,elo:{[a]:900,[b]:-900,[c]:120,[e]:30},c:.5}},m)+'</div>';
        document.getAnimations().forEach(x=>{try{x.finish()}catch(_){}});
        const s=box.querySelector('.sz.sp-kopf'); if(!s){fehler.push(n+': leer');continue;}
        const w=[...s.querySelectorAll('.sz-g.w')], l=[...s.querySelectorAll('.sz-g.aus')], sr=R(s);
        if(w.length!==2||l.length!==2){fehler.push(n+': '+w.length+' Sieger, '+l.length+' Verlierer');continue;}
        if(Math.max(...(aw?w:l).map(mx))>=Math.min(...(aw?l:w).map(mx))) fehler.push(n+': Team A steht nicht links');
        const tx=[...s.querySelectorAll('text')], av=[...s.querySelectorAll('.sz-g .av')];
        tx.concat(av).forEach((x,i,alle)=>{ const q=R(x); if(q.left<sr.left-.5||q.right>sr.right+.5) fehler.push(n+': '+x.textContent.trim()+' ragt hinaus');
          if(x.tagName==='text') alle.slice(0,i).forEach(y=>{const r=R(y); if(Math.min(q.right,r.right)-Math.max(q.left,r.left)>1.5&&Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)>1.5) fehler.push(n+': '+x.textContent+' auf '+y.textContent.trim());}); });
        av.forEach(x=>tx.forEach(y=>{const q=R(x),r=R(y); if(Math.min(q.right,r.right)-Math.max(q.left,r.left)>1.5&&Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)>1.5) fehler.push(n+': '+y.textContent+' auf einem Gesicht');}));
        const nz=box.querySelector('.sp-nz'), nr=R(nz); [...nz.querySelectorAll('b,em')].forEach(x=>{const q=R(x); if(q.left<nr.left-.5||q.right>nr.right+.5) fehler.push(n+': Name ragt hinaus');});
      }
      box.remove();
      return {fehler:[...new Set(fehler)],n:arten.length*faelle.length};})()`);
    ok(koepfe.n >= 80 && !koepfe.fehler.length, `Jeder Kopf bei 320 px: Team A links, zwei Sieger hell, zwei Verlierer zurückgenommen, keine Zahl auf einer anderen oder einem Gesicht, auch mit 13:11 und ±12.345 (${koepfe.fehler.slice(0, 4).join(' · ') || koepfe.n + ' Fälle'})`);

    // Die Namenszeile ist Text ohne Kasten. Ihre Kante je Seite zog Safari
    // auf dem Telefon als Haarlinie über und unter die Namen.
    const kante = await K(`(()=>{const h=document.createElement('div');h.innerHTML=_spTeamZeile(matches[matches.length-1]);document.body.appendChild(h);
      const x=[...h.querySelectorAll('.sp-nz > span')].map(e=>{const s=getComputedStyle(e);return [s.boxShadow,s.borderLeftWidth,s.borderRightWidth,s.backgroundColor].join(' ')});h.remove();return x;})()`);
    ok(kante.length === 2 && kante.every(x => x === 'none 0px 0px rgba(0, 0, 0, 0)'),
      `Die Namenszeile ist Text ohne Kasten, Kante und Schatten (${kante.join(' / ')})`);

    // ── Die Erklärkarten in einer laufenden Liga ──────────────────────
    // Wer neu dazukommt, findet die Liga voller Sätze vor: die Karten
    // standen nur in leeren Ansichten und erklärten dann niemandem etwas.
    // Geschlossen bleibt eine Karte in jedem Reiter zu, auch nach dem
    // nächsten Zeichnen.
    const ansichten = [['Liga', `tab='ranking';period='season';rankMetric='elo'`], ['Gesamt', `tab='ranking';period='all'`],
      ['Seiten', `tab='positions';rankMetric='reves'`], ['Awards', `tab='awards';awView='awards'`],
      ['Rekorde', `tab='awards';awView='rekorde';rekKammer=''`], ['Chronik', `tab='awards';awView='chronik'`],
      ['Teams', `tab='teams'`], ['Verlauf', `tab='history';histFilter='all'`]];
    const titel = async code => K(`(()=>{closeSheet(true);${code};render();
      return [...document.querySelectorAll('#main .erklaer[data-hinweis]')].map(k=>k.dataset.hinweis).join('|');})()`);
    const ohne = [];
    for(const [n, c] of ansichten) if(!(await titel(c))) ohne.push(n);
    await K(`closeSheet(true);_cache._stories=_buildStories();openNewsFeed();0`);
    if(!(await K(`!!document.querySelector('#sheet .erklaer[data-hinweis="Die Liga-News"]')`))) ohne.push('News');
    ok(ohne.length === 0, `Mit Sätzen trägt jeder Reiter seine Erklärkarte${ohne.length ? ' — fehlt: ' + ohne.join(', ') : ''}`);
    ok(await K(`(()=>{const z=document.querySelector('#sheet .erklaer .ek-zu');if(!z)return false;const s=getComputedStyle(z);
      const r=z.getBoundingClientRect();return r.width>=32&&r.height>=32&&s.color!==getComputedStyle(z.closest('.erklaer')).color;})()`),
      'Das Kreuz ist groß genug für den Daumen und hebt sich in der Farbe ab');
    // Schließen: die Liga-Karte unter „Saison", dann alle Reiter neu zeichnen.
    await titel(`tab='ranking';period='season'`);
    const zu = await K(`(()=>{const k=document.querySelector('#main .erklaer[data-hinweis]');if(!k)return '';
      const t=k.dataset.hinweis;k.querySelector('[data-hinweis-zu]').click();return t;})()`);
    await page.waitForTimeout(300);
    const wieder = [];
    for(const [n, c] of ansichten) if((await titel(c)).split('|').includes(zu)) wieder.push(n);
    await K(`invalidateCache();0`);
    for(const [n, c] of ansichten) if((await titel(c)).split('|').includes(zu)) wieder.push(n + ' (kalt)');
    const gemerkt = await K(`JSON.parse(localStorage.getItem('padel_hinweise_weg_v1')||'[]')`).catch(() => null);
    ok(!!zu && wieder.length === 0 && (gemerkt === null || gemerkt.includes(zu)),
      `Eine geschlossene Karte („${zu}") kommt in keinem Reiter wieder, auch nicht nach frischem Rechnen${wieder.length ? ' — wieder in: ' + wieder.join(', ') : ''}`);
    // ── Die Knöpfe eines Formulars im Blatt schweben unten [§C27] ──────
    // Im Profil standen Abbrechen und Speichern unter 100 Bildern; wer eines
    // gewählt hatte, musste ans Ende scrollen. Gemessen bei 844 px Höhe: oben
    // und am Ende liegt „Speichern" frei über dem unteren Rand des Blatts,
    // und am Ende steht die letzte Reihe über den Knöpfen.
    await page.setViewportSize({width:390, height:844});
    await K(`closeNewsDetail();closeSheet(true);showEditPlayer(players[0].id)`); await page.waitForTimeout(900);
    const fuss = () => page.evaluate(() => {
      const sh = document.getElementById('sheet'), k = document.getElementById('editSave');
      if(!sh || !k) return null;
      const b = k.getBoundingClientRect(), o = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      const f = document.querySelector('.sheet-fuss'), l = [...document.querySelectorAll('.av-opt')].pop();
      return {lang:sh.scrollHeight - sh.clientHeight > 100, sicht:b.bottom <= sh.getBoundingClientRect().bottom && b.top >= 0,
        frei:!!o && !!o.closest("#editSave"), auf:o ? (o.id || o.className || o.tagName) + "/" + ((o.parentElement || {}).className || "") : "", ueber:!!f && !!l && l.getBoundingClientRect().bottom <= f.getBoundingClientRect().top + 1};
    });
    const fOben = await fuss();
    await page.evaluate(() => { const sh = document.getElementById('sheet'); sh.scrollTop = sh.scrollHeight; }); await page.waitForTimeout(300);
    const fUnten = await fuss();
    ok(!!fOben && !!fUnten && fOben.lang && fOben.sicht && fOben.frei && fUnten.sicht && fUnten.frei && fUnten.ueber,
      `Im Profil stehen Abbrechen und Speichern ohne Scrollen frei am unteren Rand, und am Ende bleibt die letzte Reihe darüber (${JSON.stringify({fOben, fUnten})})`);
    await K(`closeSheet(true);0`);
    // ── Der Fuß schwebt [§C27] ────────────────────────────────────────
    // „Verstanden", „Schließen" und „Zum Profil" standen unter dem letzten
    // Abschnitt; wer einen Rückblick nicht zu Ende las, fand keinen Weg
    // hinaus. Gemessen bei 390 × 844, oben und mitten im Blatt: jeder Knopf
    // des Fußes liegt frei im sichtbaren Teil, und kein Blatt sagt
    // „Verstanden\".
    await page.setViewportSize({width:390, height:844});
    const FUSS = [['Tagesrückblick', `showPotdRecap({force:true})`, '#sheet'], ['Wochenrückblick', `(()=>{const ws=new Set();for(const x of matches.map(mts).sort((a,b)=>b-a)){const d=new Date(x);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));const k=_potwKeyOf(d);if(ws.has(k))continue;ws.add(k);showPotwRecap({woche:k});if(document.getElementById('sheet').classList.contains('show'))return;}})()`, '#sheet'],
      ['Abschied', `zeigeAbschied(players[0].id,{})`, '#sheet'], ['Award', `showAward(Object.keys(AWARD_META)[0])`, '#sheet'],
      ['Satz', `showMatchDetail(matches[matches.length-1].id)`, '#sheet'],
      ['Story mit zwei Wegen', `(()=>{const st=getStoriesCache();let s=st.find(x=>{try{return _newsWeiterKnoepfe(x).length===2}catch(e){return false}});if(!s){s={id:'fuss-test',title:'Rückenwind',desc:'',when:new Date().toISOString(),cat:'fun',ic:'chartBar',dataRef:{type:'ambient',bild:{f:'aufwind',p:players[0].id,v:[0,40,90,120],k:0,d:120,vor:20,g:10,w:7,x:['1.12.','14.12.'],nb:null,tg:[['Mo 1.12.',40,3],['Mi 3.12.',50,4],['Fr 5.12.',30,3]]}}};_cache._stories=[s].concat(_cache._stories||[]);}openNewsDetail(s.id)})()`, '#nd'],
      ['Popover', `showBadgePopover(BADGES[0].id, players[0].id)`, '#bp']];
    const fussFehler = [];
    for(const [n, auf, sc] of FUSS){
      await K(`closeSheet(true);try{closeNewsDetail()}catch(e){};try{closeBadgePopover()}catch(e){};${auf};0`);
      await page.waitForTimeout(800);
      for(const anteil of [0, .5]){
        const f = await page.evaluate(([sc, anteil]) => {
          const c = document.querySelector(sc), bg = c && c.closest('.sheet-bg, .nd-bg, .bp-bg');
            if(!c || !(c.classList.contains('show') || (bg && bg.classList.contains('show')))) return {f:'nicht offen'};
          c.scrollTop = Math.round((c.scrollHeight - c.clientHeight) * anteil);
          const fu = c.querySelector(':scope > .blatt-fuss:last-of-type'); if(!fu) return {f:'kein Fuß am Ende'};
          const r = c.getBoundingClientRect(), k = [...fu.querySelectorAll('.btn')];
          const aus = k.filter(b => { const x = b.getBoundingClientRect();
            const o = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
            return x.bottom > r.bottom + .5 || x.top < r.top || !o || !b.contains(o); })
            .map(b => b.textContent.trim() || b.getAttribute('aria-label'));
          // Alle Knöpfe stehen gleich hoch, und kein Wort ist abgeschnitten.
          const hs = k.map(b => b.getBoundingClientRect().height);
          const hoch = Math.max(...hs) - Math.min(...hs) > 1 || Math.max(...hs) > 64 || k.some(b => b.scrollWidth > b.clientWidth + 1)
            ? k.map((b, j) => (b.textContent.trim() || 'Kreuz') + ' ' + Math.round(hs[j])) : [];
          // Die Knöpfe sind deckend und ohne Unschärfe; hinter ihnen dämpft ein
          // kurzer Verlauf den Inhalt, ohne ihn zu verdecken. Ein deckender ließ
          // das Blatt an dieser Stelle zu Ende aussehen, obwohl darunter noch
          // Abschnitte kamen; ohne ihn las man zwischen den Knöpfen halbe Wörter.
          const fs = getComputedStyle(fu), alpha = c => { if(c === 'transparent') return 0; let m = c.match(/\/\s*([\d.]+)(%?)\s*\)\s*$/); if(m) return m[2] ? m[1] / 100 : +m[1]; m = c.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/); return m ? +m[1] : 1; };
          const vb = getComputedStyle(fu, '::before').backgroundImage, dämpft = [...vb.matchAll(/(?:\/ |, )(0\.\d+)\)/g)].map(m => +m[1]).some(x => x > .7 && x < .95);
          const band = fs.backgroundImage !== 'none' || alpha(fs.backgroundColor) > 0 ? 'Band hinter dem Fuß' : !dämpft ? 'kein Verlauf hinter dem Fuß: ' + vb : '';
          const dicht = k.filter(b => { const bs = getComputedStyle(b); return alpha(bs.backgroundColor) < 1 || bs.backdropFilter !== 'none'; })
            .map(b => b.textContent.trim() || 'Kreuz');
          // Das Randlicht eines Fensters läuft über dem Fuß: darunter brach es dort ab.
          let unter = '';
          if(c.matches('.nd, .bp')){ const kl = document.createElement('span'); kl.className = 'kl kl-innen'; c.appendChild(kl);
            if((+getComputedStyle(kl).zIndex || 0) <= (+getComputedStyle(fu).zIndex || 0)) unter = 'Randlicht unter dem Fuß'; kl.remove(); }
          // Neben „Schließen“ steht EIN Weg: ein Fun Fact trug zwei Wege und
          // ein rundes Kreuz, drei Knöpfe, und die Wörter brachen.
          const zuK = fu.querySelector('[data-zu]');
          return {zwei:k.length === 2 && k[1] === zuK && k[1].textContent.trim() === 'Schließen', f:[
            zuK && k.length > 2 ? 'mehr als ein Weg neben Schließen: ' + k.map(b => b.textContent.trim() || 'Kreuz').join(', ') : '',
            aus.length ? 'verdeckt: ' + aus.join(', ') : '', hoch.length ? 'ungleich oder abgeschnitten: ' + hoch.join(', ') : '',
            band, unter, dicht.length ? 'durchscheinender Knopf: ' + dicht.join(', ') : '',
            // Trägt der Fuß den Weg hinaus, steht oben kein zweites Kreuz.
            fu.querySelector('[data-zu]') && [...c.querySelectorAll('.sheet-zu')].some(x => x.getClientRects().length) ? 'Kreuz oben und Schließen unten' : '',
            // Eine Story behält ihr Kreuz oben rechts, auch über „Schließen“.
            c.matches('.nd') && ![...c.querySelectorAll('.nd-x')].some(x => x.getClientRects().length) ? 'Story ohne Kreuz' : '',
            !fu.querySelector('[data-zu]') && /Schließen/.test(fu.textContent + [...fu.querySelectorAll('[aria-label]')].map(x => x.getAttribute('aria-label')).join(' ')) ? 'Schließen ohne Marke' : '',
            /Verstanden/.test(c.textContent) ? '„Verstanden"' : ''].filter(Boolean).join('; ')};
        }, [sc, anteil]);
        if(n === 'Story mit zwei Wegen' && !f.zwei) fussFehler.push(n + (anteil ? ' (Mitte)' : '') + ': nicht ein Weg und Schließen');
        if(f.f) fussFehler.push(n + (anteil ? ' (Mitte)' : '') + ': ' + f.f);
      }
    }
    ok(!fussFehler.length, `In Rückblicken, Abschied, Award, Satz, Story und Popover schwebt der Fuß frei im sichtbaren Teil, auch mitten im Blatt, kein Knopf heißt „Verstanden", neben „Schließen“ steht ein Weg, der wichtigere, und kein Wort ist abgeschnitten${fussFehler.length ? ' — ' + fussFehler.join(' | ') : ''}`);
    // Ein Kreuz, überall dasselbe [§C27]: oben im Blatt, im Kopf einer Story,
    // auf der Hinweiskarte rund, im Ring der
    // Akzentfarbe, und es kommt einmal herein. Vorher war das obere ein grauer
    // Kasten mit runden Ecken und das einer Story ein graues Textzeichen „ד.
    {
      const kreuze = [], zu = `closeSheet(true);try{closeNewsDetail()}catch(e){};`;
      const messen = async js => { await K(`(()=>{${zu}${js};return 0})()`); await page.waitForTimeout(250);
        kreuze.push(...await page.evaluate(() => [...document.querySelectorAll('.sheet-zu,.nd-x,.ek-zu')]
          .filter(b => b.getClientRects().length).map(b => { const c = getComputedStyle(b);
            return {k:b.className, r:c.borderRadius, f:c.color, rand:c.borderTopColor, svg:!!b.querySelector('svg')}; }))); };
      await messen(`openSheet('<div style="height:400px">'+vorschauHtml('clock','Probe','Ein Satz.')+'</div>')`);
      await messen(`openNewsDetail(getStoriesCache()[0].id)`);
      await K(`(()=>{${zu}return 0})()`);
      const bewegt = await page.evaluate(() => { const alle = [];
        const lauf = rs => { for(const r of rs){ if(r.selectorText) alle.push(r); else if(r.cssRules) lauf(r.cssRules); } };
        for(const s of document.styleSheets){ try{ lauf(s.cssRules); }catch(e){} }
        return ['.ek-zu', '.sheet-zu', '.nd-x'].filter(k => !alle.some(r => r.selectorText.includes(k) && /zuDa/.test(r.style.animationName || '') && r.selectorText.includes(' svg'))); });
      const arten = new Set(kreuze.map(x => x.k)), eins = x => new Set(kreuze.map(x)).size === 1;
      const kf = [['sheet-zu', 'ek-zu', 'nd-x'].filter(k => !arten.has(k)).map(k => 'fehlt: ' + k).join(', '),
        kreuze.filter(x => x.r !== '50%' || !x.svg).map(x => x.k + ' ' + x.r + (x.svg ? '' : ' ohne Zeichnung')).join(', '),
        eins(x => x.f) ? '' : 'Farben: ' + kreuze.map(x => x.k + ' ' + x.f).join(', '),
        eins(x => x.rand) ? '' : 'Ringe: ' + kreuze.map(x => x.k + ' ' + x.rand).join(', '),
        bewegt.length ? 'kommt nicht herein: ' + bewegt.join(', ') : ''].filter(Boolean).join('; ');
      ok(!kf, `Das Kreuz in Blatt, Story und Hinweiskarte ist dasselbe: rund, im Ring der Akzentfarbe, und es kommt einmal herein${kf ? ' — ' + kf : ''}`);
    }
    // Die Prestige-Bilanz der Tafel: Säule und Betrag haben eine Farbe, Gold
    // hinauf, Rot hinab. Ein grüner Pfeil vor goldenen Zahlen war eine Farbe
    // zu viel.
    await K(`(()=>{closeSheet(true);try{closeNewsDetail()}catch(e){};const lb={};lb[players[0].id]={vor:1000,nach:1040};lb[players[1].id]={vor:1000,nach:970};
      const d=document.createElement('div');d.id='pbTest';d.className='nf-card';d.style.cssText='width:340px;position:relative;z-index:999;content-visibility:visible';d.innerHTML=_tafelBilanz({dataRef:{type:'rekord_geholt',laufbahn:lb}});
      document.body.appendChild(d);return 0;})()`);
    const bilanz = await page.evaluate(() => {
      const t = [...document.querySelectorAll('#pbTest text.sz-n')].map(e => ({v:e.textContent, f:getComputedStyle(e).fill}));
      const s = [...document.querySelectorAll('#pbTest .sz-hoch')].map(e => e.classList.contains('um'));
      const f = v => { const d = document.createElement('i'); d.style.color = 'var(--' + v + ')'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
      const r = {t, s, gold:f('gold'), rot:f('red')}; document.getElementById('pbTest').remove(); return r;
    });
    ok(bilanz.t.map(x => x.v).join() === '+40,−30' && bilanz.t[0].f === bilanz.gold && bilanz.t[1].f === bilanz.rot && bilanz.s.join() === 'false,true',
      'Die Prestige-Bilanz der Tafel trägt Gold hinauf und Rot hinab, Säule und Betrag', JSON.stringify(bilanz));
    // ── Das Kreuz in der Leiste, der Titel, kein Pfeil zurück ───────────
    // Nach dem ersten Wischen stand in einem langen Blatt nirgends mehr, wessen
    // Profil man liest. Über einem anderen Blatt stand links ein Pfeil mit dessen
    // Namen, und das Kreuz schloss den ganzen Stapel: der Pfeil tat, was Wischen
    // ohnehin tut, und das Kreuz mehr, als man erwartete. Jetzt geht das Kreuz
    // eine Ebene zurück, und es steht ganz in der Leiste — es ragte 6 px in die
    // Karte des Profils.
    await K(`closeSheet(true);showPlayer(players[0].id);0`); await page.waitForTimeout(700);
    const lName = await K(`players[0].name`);
    const leiste = () => page.evaluate(() => { const l = document.querySelector('#sheet .sheet-leiste'), zu = document.querySelector('#sheet .sheet-zu');
      return {an:!!l && l.classList.contains('titel-an'), titel:((l && l.querySelector('.sheet-titel')) || {}).textContent || '',
        pfeil:!!document.querySelector('#sheet .sheet-zurueck'), profil:!!document.querySelector('#sheet .pp-name'),
        offen:document.getElementById('sheet').classList.contains('show'),
        // Das Kreuz steht ganz in der Leiste, über dem Inhalt darunter.
        frei:!!l && !!zu && zu.getBoundingClientRect().bottom <= l.getBoundingClientRect().bottom + .5,
        // Die deckende Fläche reicht bis unter den Titel: die Leiste selbst
        // ist nur so hoch wie der Griff, und die Linien einer Grafik liefen
        // durch den Titel.
        deckt:(() => { if(!l) return false; const b = getComputedStyle(l, '::before'), t = l.querySelector('.sheet-titel').getBoundingClientRect(),
          o = l.getBoundingClientRect().top + parseFloat(b.top); return parseFloat(b.opacity) > .99 && o <= t.top && o + parseFloat(b.height) >= t.bottom + 4; })()}; });
    const kreuz = async () => { await page.evaluate(() => { const z = document.querySelector('#sheet .sheet-zu'); if(z) z.click(); }); await page.waitForTimeout(1500); };
    const lOben = await leiste();
    await page.evaluate(() => { document.getElementById('sheet').scrollTop = 900; });
    // Die Fläche blendet ein: gemessen wird, wenn sie steht, nicht nach einer
    // festen Zeit, die auf einem vollen Rechner nicht reicht.
    await page.waitForFunction(() => { const l = document.querySelector('#sheet .sheet-leiste'); return l && parseFloat(getComputedStyle(l, '::before').opacity) > .99; }, null, {timeout:5000}).catch(() => {});
    const lUnten = await leiste();
    await K(`sheetNav(()=>showPlayerH2HList(players[0].id));0`); await page.waitForTimeout(1500);
    const lDrauf = await leiste();
    await kreuz();
    const lZurueck = await leiste();
    await kreuz();
    const lZu = await leiste();
    ok(!lOben.an && !lOben.pfeil && lOben.frei && lUnten.an && lUnten.deckt && lUnten.titel === lName
      && !lDrauf.pfeil && !lDrauf.profil && lDrauf.frei && lZurueck.profil && lZurueck.offen && !lZu.offen,
      `Der Titel erscheint in der Leiste, sobald der Kopf weggescrollt ist, auf deckender Fläche bis unter den Titel; das Kreuz steht ganz in der Leiste, über einem Blatt steht kein Pfeil zurück, und das Kreuz geht eine Ebene zurück, dann schließt es`,
      JSON.stringify({lOben, lUnten, lDrauf, lZurueck, lZu}));
    await K(`closeSheet(true);0`);
    // ── Die Aktion eines Blatts steht neben dem Kreuz ─────────────────
    // Der Stift zum Bearbeiten stand als eckiger Knopf in der Karte des
    // Profils, eine Handbreit unter dem Kreuz: zwei Knöpfe in derselben Ecke,
    // verschieden geformt und auf zwei Höhen.
    await K(`closeSheet(true);showPlayer(players[0].id);0`); await page.waitForTimeout(700);
    const akt = await page.evaluate(() => {
      const l = document.querySelector('#sheet .sheet-leiste'), a = document.getElementById('ppEditBtn'), z = document.querySelector('#sheet .sheet-zu');
      if(!l || !a || !z) return {fehlt:[!!l, !!a, !!z]};
      const ra = a.getBoundingClientRect(), rz = z.getBoundingClientRect(), ca = getComputedStyle(a);
      return {inLeiste:l.contains(a), hoehe:Math.abs(ra.top - rz.top) < .5 && Math.abs(ra.height - rz.height) < .5,
        links:ra.right <= rz.left - 4 && rz.left - ra.right <= 14, rund:ca.borderRadius, w:Math.round(ra.width),
        einStift:document.querySelectorAll('#sheet #ppEditBtn').length};
    });
    await page.evaluate(() => document.getElementById('ppEditBtn').click()); await page.waitForTimeout(900);
    const aktBearb = await page.evaluate(() => !!document.getElementById('editSave'));
    ok(akt.inLeiste && akt.hoehe && akt.links && akt.rund === '50%' && akt.w === 34 && akt.einStift === 1 && aktBearb,
      'Der Stift des Profils steht in der Leiste links neben dem Kreuz, rund, gleich groß und auf gleicher Höhe, und öffnet das Bearbeiten',
      JSON.stringify({akt, aktBearb}));
    await K(`closeSheet(true);0`);
    // ── Der Fuß trägt nie Glas ───────────────────────────────────────
    // Safari zeichnete die Unschärfe der Knöpfe im skalierenden Popover kurz
    // versetzt: die Knöpfe klappten beim Öffnen nach unten aus [§C43].
    const glas = async auf => { await K(`(()=>{closeSheet(true);try{closeNewsDetail()}catch(e){};try{closeBadgePopover()}catch(e){};${auf};return 0})()`);
      const sieh = () => page.evaluate(() => { const b = document.querySelector('.bp-bg.show > #bp > .blatt-fuss:last-of-type .btn.ghost, .nd-bg.show > #nd > .blatt-fuss:last-of-type .btn.ghost');
        return b ? getComputedStyle(b).backdropFilter : 'kein Knopf'; });
      const sofort = await sieh(); await page.waitForTimeout(600);
      return {sofort, dann:await sieh()}; };
    const glasBp = await glas(`showBadgePopover(BADGES[0].id, players[0].id)`);
    const glasNd = await glas(`openNewsDetail(getStoriesCache()[0].id)`);
    ok([glasBp, glasNd].every(g => g.sofort === 'none' && g.dann === 'none'),
      'Der Fuß von Popover und Story trägt beim Öffnen und danach kein Glas',
      JSON.stringify({glasBp, glasNd}));
    await K(`(()=>{try{closeNewsDetail()}catch(e){};try{closeBadgePopover()}catch(e){};return 0})()`);
    // ── Die Tafel nach Spielern [§C33] ───────────────────────────────
    // Das Blatt eines Tafel-Moments stand nach Art geordnet, mit einem Satz
    // zur Regel je Gruppe, Uhrzeit und Stand jeder Partie als eigenem Kopf,
    // vier Zahlenkacheln darüber und je Spieler einer Karte mit Balken,
    // Restweg und drei Quellen darunter. Jetzt steht je Spieler eine Gruppe
    // mit dem Prestige der Karte, darunter seine Einträge.
    await page.setViewportSize({width:390, height:844});
    const tn = await K(`(() => {
      closeSheet(true); try{ closeNewsDetail(); }catch(e){}
      // Die gespeicherten Storys der Testliga tragen keinen Tafel-Moment;
      // der Generator baut ihn aus den Sätzen, danach gilt wieder der alte Stand.
      const vorher = _cache._stories;
      const tafel = l => (l || []).filter(s => (s.dataRef||{}).type === 'sammel' && s.dataRef.quelle === 'tafel');
      if(!tafel(getStoriesCache()).length){ _cache._stories = _buildStories(); _cache._consolFrom = null; _cache._frischVon = null; }
      const zurueck = () => { _cache._stories = vorher; _cache._consolFrom = null; _cache._frischVon = null; };
      const st = tafel(getStoriesCache()).sort((a, b) => b.dataRef.teile.length - a.dataRef.teile.length);
      const s = st[0]; if(!s){ zurueck(); return JSON.stringify({f:'keine Tafel-Karte'}); }
      openNewsDetail(s.id);
      const nd = document.getElementById('nd'), box = nd.querySelector('.nd-tsp');
      const band = document.createElement('div'); band.innerHTML = _tafelBilanz(s);
      const karte = {};
      { const w = [...band.querySelectorAll('text.sz-n')], n = [...band.querySelectorAll('text.sz-m')]; w.forEach((x, i) => { karte[n[i].textContent] = x.textContent; }); }
      const gruppen = [...nd.querySelectorAll('.nd-tsp-g')].map(g => { const k = g.querySelector('.nd-tsp-k'); const z = [...g.querySelectorAll('.nd-tsp-z')];
        return {n:k.querySelector('b').textContent, p:((k.querySelector('em') || {}).textContent || '').replace(/\\s*P$/, ''), zeilen:z.length,
          ziel:z.every(x => x.matches('[data-chron],[data-disz],[data-season-table],[data-laufbahn],[data-pid]')),
          // Jedes Zeichen in der Farbe seiner Art, wie die Punkte der Bühne.
          art:z.every(x => /\\bta-(rek|chr|aus|ins)\\b/.test((x.querySelector('.nw-ic') || {}).className || '')),
          weg:!!g.querySelector('.nd-tsp-w .nd-is-g'),
          breit:!!box && Math.abs(g.getBoundingClientRect().width - box.getBoundingClientRect().width) < 1}; });
      // Wer etwas gewonnen oder verloren hat, hat eine Gruppe.
      const pm = pmap(), genannt = new Set();
      s.dataRef.teile.forEach(t => { const neu = t.halter || [], vor = t.vorher || [], ty = String(t.typ || t.type || '');
        neu.filter(id => ty === 'rekord_gesteigert' || vor.indexOf(id) < 0).concat(vor.filter(id => neu.indexOf(id) < 0))
          .forEach(id => { if(pm[id]) genannt.add(pm[id].name); }); });
      const raus = [];
      nd.querySelectorAll('.nd-tsp-z, .nd-tsp-k').forEach(z => { const zr = z.getBoundingClientRect();
        z.querySelectorAll('b, small, em').forEach(e => { const r = e.getBoundingClientRect();
          if(r.right > zr.right + .5 || r.left < zr.left - .5) raus.push(e.textContent.slice(0, 30)); }); });
      const out = {box:!!box, gruppen, genannt:[...genannt], karte, raus,
        alt:{zk:[...nd.querySelectorAll('.nd-tsp-k')].filter(z => /\\d:\\d/.test(z.textContent)).length, hinweis:nd.querySelectorAll('.nw-hinweis').length,
          kacheln:nd.querySelectorAll('.rcp-z-s').length, wirkung:nd.querySelectorAll('.nd-wk').length},
        satz:[...nd.querySelectorAll('.nd-desc')].map(e => e.textContent).filter(t => /Prestige mehr|ordnet die Ewige Tafel/.test(t))};
      closeNewsDetail(); zurueck();
      return JSON.stringify(out);
    })()`).then(JSON.parse);
    const tnNamen = (tn.gruppen || []).map(g => g.n);
    ok(tn.box && tn.gruppen.length >= 2 && tn.genannt.every(n => tnNamen.includes(n))
      && tn.gruppen.every(g => g.zeilen > 0 && g.ziel && g.breit && g.art) && tn.gruppen.some(g => g.weg)
      && Object.keys(tn.karte).every(n => tnNamen.includes(n) && tn.gruppen.find(g => g.n === n).p === tn.karte[n])
      && !tn.alt.zk && !tn.alt.hinweis && !tn.alt.kacheln && !tn.alt.wirkung && !tn.satz.length && !tn.raus.length,
      'Das Blatt der Ewigen Tafel steht nach Spielern: wer etwas gewinnt oder verliert, hat eine Gruppe über die volle Breite mit dem Prestige der Karte im Kopf und dem Weg durch die Stufe, jede Zeile führt zu ihrem Eintrag und trägt die Farbe ihrer Art; keine Uhrzeit-Köpfe, keine Hinweissätze, keine Zahlenkacheln, keine Wirkungskarten, kein Satz, der die Bühne wiederholt, und kein Text läuft aus seiner Zeile',
      JSON.stringify(tn).slice(0, 900));
    // ── Das Insignium-Blatt nennt jeden einmal [§C45] ─────────────────
    // Jeder Spieler stand dreimal da: im Kopf, unter „Die Bewegungen“ und
    // unter „Woher das Prestige kommt“ noch einmal mit Stand, Restweg, einer
    // Zeile je Quelle und je Eintrag und der Summe. Jetzt steht unter seinem
    // Weg eine Zeile: das Prestige des Tages und woher, und die Teile
    // ergeben die Zahl.
    const ins = await K(`(() => {
      closeSheet(true); try{ closeNewsDetail(); }catch(e){}
      const vorher = _cache._stories;
      const art = l => (l || []).filter(s => (s.dataRef||{}).type === 'insignium_tag' && s.dataRef.laufbahn);
      // Der jüngste Spieltag, an dem sich am Zeichen etwas bewegte: am
      // letzten der Testliga muss niemand eine Stufe überschreiten.
      const alle = matches, tage = [...new Set(alle.map(m => tagKey(new Date(mts(m)))))].sort().reverse().slice(0, 10);
      for(const tg of tage){
        if(art(getStoriesCache()).length) break;
        matches = alle.filter(m => tagKey(new Date(mts(m))) <= tg); invalidateCache();
        _cache._stories = []; _cache._stories = _buildStories(); _cache._consolFrom = null; _cache._frischVon = null;
      }
      const zurueck = () => { if(matches !== alle){ matches = alle; invalidateCache(); } _cache._stories = vorher; _cache._consolFrom = null; _cache._frischVon = null; };
      const st = art(getStoriesCache()).sort((a, b) => (b.dataRef.zuege || []).length - (a.dataRef.zuege || []).length);
      const s = st[0]; if(!s){ zurueck(); return JSON.stringify({f:'keine Insignium-Karte'}); }
      openNewsDetail(s.id);
      const nd = document.getElementById('nd');
      const zahl = t => +String(t).replace('\\u2212', '-').replace('+', '').replace(/[^0-9-]/g, '');
      const bw = [...nd.querySelectorAll('.ni-bw b')].map(b => b.textContent);
      const q = [...nd.querySelectorAll('.ni-bw-q')].map(z => { const b = z.querySelector('b').textContent, sp = (z.querySelector('span') || {}).textContent || '';
        const teile = (sp.match(/[+\\u2212]\\d+/g) || []).map(zahl);
        return {d:zahl(b), teile, ok:!teile.length || teile.reduce((x, y) => x + y, 0) === zahl(b)}; });
      const out = {n:(s.dataRef.zuege || []).length, bw, q,
        abschnitte:[...nd.querySelectorAll('.nd-section')].map(e => e.textContent),
        wk:nd.querySelectorAll('.nd-wk').length};
      closeNewsDetail(); zurueck();
      return JSON.stringify(out);
    })()`).then(JSON.parse);
    ok(!ins.f && ins.bw.length >= 1 && new Set(ins.bw).size === ins.bw.length && !ins.wk
      && !ins.abschnitte.includes('Woher das Prestige kommt') && ins.q.length >= 1 && ins.q.every(x => x.ok),
      'Das Insignium-Blatt nennt jeden Spieler einmal mit seinem Weg und einer Zeile, was der Tag an Prestige brachte; die Teile ergeben die Zahl, und „Woher das Prestige kommt“ steht nicht mehr darunter',
      JSON.stringify(ins).slice(0, 600));
    // ── Was zusammengehört, sieht gleich aus ──────────────────────────
    // Auf dem iPhone stand eine Erklärkarte größer als ihre Nachbarin, obwohl
    // beide 12,5 px trugen: iOS vergrößert lange Absätze von selbst. Dazu
    // nannte die eine ihre Schwelle fett, die andere nicht, und sieben
    // Formulierungen sagten, was ein Tippen tut. Gemessen wird jede Karte
    // eines Reiters mit Liste.
    const karten = await K(`(() => {
      _hinweiseWeg = new Set();
      const faelle = [['Seiten', "tab='positions';rankMetric='drive'"], ['Awards', "tab='awards';awView='awards'"],
        ['Rekorde', "tab='awards';awView='rekorde';rekKammer=''"], ['Chronik', "tab='awards';awView='chronik'"],
        ['Teams', "tab='teams'"], ['Verlauf', "tab='history';histFilter='all'"]];
      const out = [];
      for(const [n, c] of faelle){
        eval(c); render();
        document.querySelectorAll('#main .erklaer .ek-satz').forEach(p => {
          const ohneFett = p.innerHTML.replace(/<b>[^<]*<[/]b>/g, '');
          out.push({n, px: getComputedStyle(p).fontSize,
            tippen: (p.textContent.match(/(^|[.;] )Ein Tippen (zeigt|öffnet)/g) || []).length,
            fett: /<b>[^<]*[0-9]/.test(p.innerHTML), ziffer: /[0-9]/.test(ohneFett)});
        });
        document.querySelectorAll('#main .view-head p').forEach(p => { if(/tippen/i.test(p.textContent)) out.push({n, kopf: p.textContent}); });
      }
      return JSON.stringify({karten: out, anpassen: getComputedStyle(document.documentElement).webkitTextSizeAdjust});
    })()`).then(JSON.parse);
    const kk = karten.karten.filter(x => x.px);
    ok(karten.anpassen === '100%', `Die Schriftgröße bestimmt das CSS, nicht der Browser (text-size-adjust ${karten.anpassen})`);
    ok(kk.length >= 6 && kk.every(x => x.px === '14px'), `Jede Erklärkarte eines Reiters steht in 14 px (${kk.map(x => x.n + ':' + x.px).join(' ')})`);
    ok(kk.every(x => x.tippen === 1), `Jede Erklärkarte sagt in genau einem Satz „Ein Tippen zeigt/öffnet …" (${kk.map(x => x.n + ':' + x.tippen).join(' ')})`);
    ok(kk.every(x => !x.ziffer) && ['Awards','Rekorde','Chronik','Teams'].every(n => kk.some(x => x.n === n && x.fett)), `Jede Schwelle einer Erklärkarte steht fett, und Awards, Rekorde, Chronik und Teams nennen ihre${' (' + kk.filter(x => x.fett).map(x => x.n).join(', ') + ')'}${kk.some(x => x.ziffer) ? ' — nicht in ' + kk.filter(x => x.ziffer).map(x => x.n).join(', ') : ''}`);
    ok(!karten.karten.some(x => x.kopf), `Die Kopfzeile einer Ansicht sagt nicht, was ein Tippen tut${karten.karten.some(x => x.kopf) ? ' — ' + JSON.stringify(karten.karten.filter(x => x.kopf)) : ''}`);
    const hilfePx = await K(`(() => { closeSheet(true); zeigeHilfe('awards'); const p = document.querySelector('#sheet .pos-info p');
      const px = p ? getComputedStyle(p).fontSize : null; closeSheet(true); return px; })()`);
    ok(hilfePx === '14px', `Das Hilfe-Blatt steht in derselben Größe wie die Erklärkarte (${hilfePx})`);
    // ── Die Einblicke messen jeden gegen sich selbst [§C44] ───────────
    // Die Seiten-Landkarte trug den Wert der Seiten-Rangliste Drive gegen
    // Revés auf und war eine Diagonale der Stärke; das Netz der Duos färbte
    // nach der rohen Siegquote. Jetzt steht jeder rechts, wenn er meist Drive
    // spielt, und über der Nulllinie, wenn er dort gegen den eigenen Schnitt
    // besser ist; jede Linie trägt die Farbe aus Sieg und Games gegen die
    // Erwartung, zum Schnitt gezogen. Gerechnet wird hier unabhängig.
    const einblick = await K(`(() => {
      const html = _einblickRollen();
      const vb = (html.match(/viewBox="0 0 ([0-9.]+) ([0-9.]+)"/) || []).slice(1).map(Number);
      const null_ = [...html.matchAll(/class="rk-m" x1="0" x2="[0-9.]+" y1="([0-9.]+)"/g)].map(m => +m[1])[0];
      const faces = [...html.matchAll(/class="rk-p[^"]*" data-detail="([^"]+)" style="left:([0-9.]+)%;top:([0-9.]+)%/g)].map(m => ({id:m[1], x:+m[2], y:+m[3] / 100 * vb[1]}));
      const falsch = faces.filter(f => { const l = positionsLage(posPerfFrom(f.id, matches));
        return (f.x >= 50) !== (l.anteil >= .5) || (l.staerker === 'atk' && f.y >= null_) || (l.staerker === 'def' && f.y <= null_); }).map(f => pname(f.id));
      const net = _einblickNetz();
      const cls = [...net.matchAll(/class="netz-l ([a-z])"/g)].map(m => m[1]);
      const teams = [...net.matchAll(/class="netz-t"[^>]* data-team="([^"]+)"/g)].map(m => m[1]);
      const soll = teams.map(k => { const [x, y] = k.split('|'); let s = 0, g = 0;
        matches.forEach(m => { const p = partie(m); if(p.winner !== 'A' && p.winner !== 'B') return;
          const onA = [m.a1, m.a2].includes(x) && [m.a1, m.a2].includes(y), onB = [m.b1, m.b2].includes(x) && [m.b1, m.b2].includes(y);
          if(!onA && !onB) return; const e = m.exp_a != null ? m.exp_a : .5, exp = onA ? e : 1 - e, won = p.winner === (onA ? 'A' : 'B');
          s += ((won ? 1 : 0) - exp + posGameLeistung(onA ? p.gamesA : p.gamesB, onA ? p.gamesB : p.gamesA, exp)) / 2; g++; });
        const v = s / (g + POS_SCHRUMPF); return v > .03 ? 'w' : v < -.03 ? 'l' : 'm'; });
      return JSON.stringify({gesichter:faces.length, falsch, netz:cls.join(''), soll:soll.join(''), uhr:/Uhrzeigersinn/.test(net)});
    })()`).then(JSON.parse);
    ok(einblick.gesichter >= 8 && einblick.falsch.length === 0,
      `Die Seiten-Landkarte setzt jeden nach dem Positionsprofil: rechts, wer meist Drive spielt, oben, wer dort besser ist (${einblick.gesichter} Gesichter${einblick.falsch.length ? ' — falsch: ' + einblick.falsch.join(', ') : ''})`);
    ok(einblick.netz.length > 0 && einblick.netz === einblick.soll && !einblick.uhr,
      `Das Netz der Duos färbt nach Sieg und Games gegen die Erwartung, nicht nach der Siegquote (${einblick.netz} / ${einblick.soll})`);
    // ── Das Award-Blatt ohne Träger und mit Feuer ─────────────────────
    // Kein Filter im Filter am Feuer: in den Top-5-Listen der Awards lag ein
    // Weichzeichner auf dem ganzen Feuer, und jede Flamme trug schon ihren
    // Schein — jede Flamme eine eigene Ebene.
    const filterImFilter = await K(`(() => {
      const _f = znFeuer; znFeuer = () => 3;
      try {
        tab='ranking';period='season';rankMetric='elo';render();
        const zaehle = wo => [...document.querySelectorAll(wo + ' .zn-fx')].map(fx => {
          const zn = fx.closest('.zn'); let n = 0;
          for(let e = fx; e && e !== zn.parentElement; e = e.parentElement) if(getComputedStyle(e).filter !== 'none') n++;
          fx.querySelectorAll('*').forEach(e => { if(getComputedStyle(e).filter !== 'none') n++; });
          return n;
        });
        const liste = zaehle('#main');
        showAward('wins');
        const blatt = zaehle('#sheet');
        return JSON.stringify({flammen: liste.length + blatt.length, out: liste.concat(blatt).filter(n => n > 1).map(n => n + ' Filter')});
      } finally { znFeuer = _f; closeSheet(true); }
    })()`).then(JSON.parse);
    ok(filterImFilter.flammen > 0 && filterImFilter.out.length === 0,
      `Feuer in Rangliste und Top-5-Liste: höchstens ein Filter je Feuer, kein Filter im Filter (${JSON.stringify(filterImFilter)})`);
    // Das Gesicht liegt vor seinem Feuer [§C26]. In den Top-5-Listen trug es
    // `.aw-li-av` statt `.av`, blieb ohne Position, und das Feuer lag samt
    // Maske und Unschärfe über dem Emoji.
    const vorn = await K(`(() => { const _f = znFeuer; znFeuer = () => 3;
      try { showAward('wins'); return JSON.stringify([...document.querySelectorAll('#sheet .aw-li-zn')].map(z => {
        const a = getComputedStyle(z.querySelector('.aw-li-av')), f = getComputedStyle(z.querySelector('.zn-fx'));
        return a.position !== 'static' && (parseInt(a.zIndex) || 0) > (parseInt(f.zIndex) || 0); })); }
      finally { znFeuer = _f; closeSheet(true); } })()`).then(JSON.parse);
    ok(vorn.length > 0 && vorn.every(Boolean), `In der Top-5-Liste liegt jedes Gesicht vor seinem Feuer (${vorn.filter(Boolean).length} von ${vorn.length})`);
    // Im Kalender eines Rückblicks steht die Tageszahl auf jedem Feld lesbar:
    // auf dem hellsten Feld, dem stärksten Tag, hatte `--faint` dieselbe
    // Helligkeit wie das Feld, und das Datum fehlte. Gemessen wird der Kontrast
    // der Zahl gegen das Feld, mit dem Grund darunter verrechnet.
    const kal = await K(`(() => {
      const ms = [];
      for(let i = 0; i < 20; i++) ms.push({created_at:new Date(2026, 10, 11, 18, i).toISOString()});
      for(let i = 0; i < 3; i++) ms.push({created_at:new Date(2026, 10, 19, 18, i).toISOString()});
      for(let i = 0; i < 9; i++) ms.push({created_at:new Date(2026, 10, 25, 18, i).toISOString()});
      openSheet('<div class="rcp">' + rcpKalenderHtml(ms, new Date(2026, 10, 1), 30) + '</div>');
      const rgb = c => (c.match(/[\\d.]+/g) || []).map(Number);
      const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); })
        .reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
      const grund = el => { for(let e = el.parentElement; e; e = e.parentElement){ const c = rgb(getComputedStyle(e).backgroundColor); if(c.length >= 3 && (c[3] == null || c[3] >= .99)) return c.slice(0, 3); } return [0, 0, 0]; };
      const schlecht = []; let n = 0;
      document.querySelectorAll('#sheet .rcp-kal-t').forEach(t => {
        const sm = t.querySelector('small'); if(!sm) return; n++;
        const g = grund(t), f = rgb(getComputedStyle(t).backgroundColor), a = f[3] == null ? 1 : f[3];
        const feld = [0, 1, 2].map(i => f[i] * a + g[i] * (1 - a));
        const z = rgb(getComputedStyle(sm).color).slice(0, 3);
        const l1 = lum(z), l2 = lum(feld), k = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
        if(k < 2) schlecht.push(sm.textContent + ' ' + k.toFixed(2) + ' ' + t.className);
      });
      closeSheet(true);
      return JSON.stringify({n, schlecht:schlecht.slice(0, 4)});
    })()`).then(JSON.parse);
    ok(kal.n > 0 && kal.schlecht.length === 0, `Im Kalender eines Rückblicks steht die Tageszahl auf jedem Feld lesbar (${JSON.stringify(kal)})`);
    // Ab der 5er-Serie zeichnete Safari den violetten Strich wieder, bei der
    // 3er-Serie nicht: der Schein (3,5 und 4,5 px) reichte bis an die Kante,
    // an der die Maske noch deckte. In der Liste bleibt er bei 2,5 px, und die
    // Maske läuft waagerecht vor dem Rand aus (Radius unter 50 %).
    const schein = await K(`(() => { const out = [];
      [1, 2, 3].forEach(f => { const _f = znFeuer; znFeuer = () => f;
        try { showAward('wins'); const fx = document.querySelector('#sheet .aw-li-zn .zn-fx');
          if(!fx) return; const c = getComputedStyle(fx), m = c.webkitMaskImage || c.maskImage || '';
          const r = (m.match(/radial-gradient\\((?:ellipse\\s+)?([\\d.]+)%/) || [])[1];
          out.push({f, sr:parseFloat(c.getPropertyValue('--zn-sr')) || 0, rand:!!r && +r < 50}); }
        finally { znFeuer = _f; closeSheet(true); } });
      return JSON.stringify(out); })()`).then(x => typeof x === 'string' ? JSON.parse(x) : x);
    ok(schein.length === 3 && schein.every(x => x.sr <= 2.5 && x.rand), `In der Top-5-Liste reicht der Schein keiner Serie bis an den Rand, und die Maske läuft vor dem Rand aus (${JSON.stringify(schein)})`);
    // Das Feuer der Top-5-Liste liegt wie in der Rangliste: ohne `transform`
    // und unter keinem Zuschnitt mit runden Ecken. Verschoben und unter dem
    // Zuschnitt der Zeile zeichnete Safari an der Kante seiner Ebene einen
    // violetten Strich rechts neben dem Kreis, in jeder Top-5-Liste.
    const ebene = await K(`(() => { const _f = znFeuer; znFeuer = () => 3;
      try { showAward('wins'); return JSON.stringify([...document.querySelectorAll('#sheet .aw-li-zn .zn-fx')].map(fx => {
        const zu = []; if(getComputedStyle(fx).transform !== 'none') zu.push('transform');
        for(let e = fx.parentElement; e && e.id !== 'sheet'; e = e.parentElement){ const c = getComputedStyle(e);
          if(c.overflow !== 'visible' && parseFloat(c.borderTopLeftRadius) > 0) zu.push('Zuschnitt ' + e.className); }
        return zu.join(', '); })); }
      finally { znFeuer = _f; closeSheet(true); } })()`).then(JSON.parse);
    ok(ebene.length > 0 && ebene.every(x => !x), `In der Top-5-Liste liegt das Feuer ohne Verschiebung und ohne runden Zuschnitt (${[...new Set(ebene.filter(Boolean))].join(' | ') || ebene.length + ' Feuer'})`);
    // Ein Award ohne Träger sagt im Blatt, was noch fehlt, wie seine Kachel
    // (AW_LEER) [§C27] — dort stand „Keine Daten".
    const leerBlatt = await K(`(() => {
      const _m = matches;
      try {
        matches = []; invalidateCache();
        return JSON.stringify(Object.keys(AWARD_META).map(k => {
          showAward(k);
          const l = document.querySelector('#sheet .leerstand');
          return {k, text: l ? l.textContent.trim() : null, kachel: AW_LEER[k] || 'Noch nicht vergeben'};
        }).filter(x => x.text !== null));
      } finally { matches = _m; invalidateCache(); closeSheet(true); }
    })()`).then(JSON.parse);
    const falsch = leerBlatt.filter(x => x.text !== x.kachel);
    ok(leerBlatt.length > 0 && falsch.length === 0,
      `Ein leeres Award-Blatt sagt dasselbe wie seine Kachel, nie „Keine Daten" (${leerBlatt.length} Blätter${falsch.length ? ' — ' + JSON.stringify(falsch.slice(0, 3)) : ''})`);

    // ── Bei 320 px passt jede Aufschrift in ihren Kasten ──────────────
    // Gemessen stand dort „MATCHQUOT" in der Kennzahl des Profils,
    // „LIEBLINGSGEGNER" ragte aus der halben Karte der Beziehungen, und im
    // Tagesrückblick endete „GRÖSSTE ÜBERRASCHUNG" als „ÜBERRASCHU".
    await page.setViewportSize({width:320, height:740});
    const schmal = [];
    const messen = async (code, sel) => {
      await K(`closeSheet(true);${code}`);
      await page.waitForTimeout(600);
      const r = await page.evaluate(sel => [...document.querySelectorAll(sel)]
        .filter(e => e.getBoundingClientRect().width > 0 && e.scrollWidth > e.clientWidth + 1)
        .map(e => e.textContent.trim().slice(0, 30)), sel);
      schmal.push(...r);
    };
    await messen(`showPlayer(players[0].id)`, '.pp-k .l, .pp-r-rich .l, .pp-et-col .sub');
    await messen(`showPotdRecap({force:true})`, '.rcp-aw-label');
    // Ebenso gemessen: in den Positionen „63 % der Games geholt · 5 Sätze“
    // um neunzig Pixel gekürzt, in der Tagesrangliste „Überraschung“, „Noch
    // nicht vergeben“ und „ab 2 Siegen · die meisten Siege“, in der Chronik
    // „Stammgegner“ in seiner Zelle.
    await messen(`tab='positions';render()`, '.rmeta');
    await messen(`tab='ranking';period='day';render()`, '.wk-hl-label, .wk-hl-detail, .nw-h .l, .nw-h .m');
    await messen(`tab='awards';awView='chronik';render()`, '.lc-cell .n');
    // Im Rekorde-Reiter stand „Der Unaufhal…“ neben „Martin &…“.
    await messen(`tab='awards';awView='rekorde';render()`, '.rek-nt, .rek-hn');
    // Unter der Spitze im Profil stand „diese Sai…“, in der Liga-Chronik
    // „Der Wiedergä…“ neben sieben Haltern, im Blatt des Zirkus „David & Jo…“.
    await messen(`showLigaChronik()`, '.chline .n');
    await messen(`tab='awards';awView='awards';render();showAward('zirkus')`, '.bl-lz-z .n');
    // Die Reiter der Ewigen Tafel: „Game-Bilanz“ stand als „ame-Bilan“.
    await messen(`tab='ranking';period='all';render()`, '.ui-tabs button');
    // Und die Zahl rechts einer Zeile der Ewigen Tafel liegt neben der Zeile,
    // nicht unter ihr: bei 320 px lag die Quote unter „EINSTEIGER“.
    const tafelDeckt = JSON.parse(await K(`(()=>{ closeSheet(true); tab='ranking'; period='all'; rankMetric='elo'; render(); const d=[];
      document.querySelectorAll('#main .rrow').forEach(z=>{ const v=z.querySelector('.rval'), m=z.querySelector('.rmid'); if(!v||!m) return;
        const w=v.getBoundingClientRect();
        [...m.querySelectorAll('*')].forEach(e=>{ const r=e.getBoundingClientRect();
          if(r.width&&r.height&&r.right>w.left+.5&&r.bottom>w.top&&r.top<w.bottom) d.push(z.querySelector('.rname').textContent.trim()+': '+e.textContent.trim().slice(0,12)); }); });
      period='season'; render(); return JSON.stringify(d); })()`));
    schmal.push(...tafelDeckt.map(x => 'deckt ' + x));
    // In den Blättern der Storys: kein Name auf dem Court gekürzt, kein
    // Gesicht aus der Anzeige gedrängt, und der Anlass einer Zeile der Runde
    // steht neben den Gesichtern, nicht darauf. Gemessen stand „Rolle“
    // rechtsbündig über dem zweiten Paar, auf dem Court „Gr…“ statt „Greta“,
    // und ein Gesicht des Siegerpaars ragte aus der Anzeige.
    const imBlatt = JSON.parse(await K(`(()=>{ closeSheet(true); tab='ranking'; render();
      let st=getStoriesCache()||[]; if(!st.length){ _cache._stories=_buildStories()||[]; st=_cache._stories; }
      const R=e=>e.getBoundingClientRect(), ueber=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
      const paare=(xs,ys,was,id)=>{ for(const x of xs) for(const y of ys) if(x!==y&&ueber(R(x),R(y))) f.push(id+' '+was+' '+x.textContent.trim().slice(0,14)+' / '+y.textContent.trim().slice(0,14)); };
      const f=[], n={zeilen:0,szenen:0,gesichter:0,zahlen:0}, nd=document.getElementById('nd');
      const pruef=(wo,s)=>{
        for(const z of wo.querySelectorAll('.sp-rd-p')){ const a=z.querySelector('.sp-rd-a'); if(!a) continue; n.zeilen++;
          // Gemessen werden Zeichen und Wort, nicht der Kasten: der lag
          // schmal am Rand der Zeile, und sein Inhalt ragte nach links hinaus.
          if([...a.children].some(c=>[...z.querySelectorAll('.av, b')].some(e=>ueber(R(c),R(e))))) f.push(s.id+' Anlass '+a.textContent.trim()); }
        for(const a of wo.querySelectorAll('.sz')){ n.szenen++; const r=R(a), tx=[...a.querySelectorAll('text')], av=[...a.querySelectorAll('.sz-g .av,.sz-w .av')]; n.zahlen+=tx.length;
          paare(tx,tx.concat(av),'Szene',s.id);
          for(const e of av.concat(tx)){ n.gesichter++; const q=R(e); if(q.left<r.left-1||q.right>r.right+1) f.push(s.id+' am Rand '+e.textContent.trim().slice(0,12)); } } };
      for(const s of st){ openNewsDetail(s.id); pruef(nd,s); closeNewsDetail(); }
      // Welche Köpfe im Fenster des Feeds stehen, wechselt; jeder, den die
      // Wahl kennt, wird deshalb einmal in der Breite des Blatts gemessen.
      const probe=document.createElement('div'), da={}; probe.style.cssText='position:absolute;left:0;top:0;width:296px'; document.body.append(probe);
      _spBasis().chrono.forEach(m=>{ const v=_spScoreSnapshot(m); if(v&&!da[v.key]) da[v.key]=[v,m]; });
      for(const k of Object.keys(da)){ probe.innerHTML='<div class="nd-buehne">'+_spScoreBild(...da[k])+'</div>'; document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}}); pruef(probe,{id:'Kopf '+k}); }
      probe.remove();
      return JSON.stringify({f:[...new Set(f)],n}); })()`));
    await K('closeSheet(true)');
    await page.setViewportSize({width:390, height:844});
    ok(!schmal.length, `Bei 320 px passt jede Aufschrift in Profil, Tagesrückblick, Positionen, Tagesrangliste, Chronik, Rekorden, Liga-Chronik, Award-Blatt und Ewiger Tafel in ihren Kasten, und keine Zeile der Tafel liegt unter ihrer Zahl${schmal.length ? ' — ' + schmal.join(' | ') : ''}`);
    ok(!imBlatt.f.length && Object.values(imBlatt.n).every(x => x > 0),
      `Bei 320 px steht in den Storys kein Anlass auf den Gesichtern, keine Zahl einer Szene liegt auf einer anderen oder einem Gesicht, und nichts ragt über ihren Rand (${JSON.stringify(imBlatt.n)}${imBlatt.f.length ? ' — ' + imBlatt.f.slice(0, 4).join(' | ') : ''})`);

    // ── Eine Liga nach dreißig Saisons ────────────────────────────────
    // Die Testliga, dreißig Monate lang wiederholt: so sieht die Liga nach
    // zweieinhalb Jahren aus. Gemessen stand dann die gewählte Saison hinter
    // dem rechten Rand der Leiste, im Saison-Rückblick waren die jüngsten
    // Saisons links aus der Leiste geschoben und nicht mehr erreichbar, die
    // Platzzahl „10“ am Positionsverlauf ragte aus der Grafik, die Reihe der
    // Chronik zeigte nur das letzte Jahr einer längeren Serie, und die
    // Bilanz eines Spielers stand über den Rand ihrer Kachel.
    {
      const LIGA = require('./fixture.js').ladeLiga();
      const MONATE = 30, PRO_MONAT = 29;
      const quelle = LIGA.matches.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const step = Math.max(1, Math.floor(quelle.length / PRO_MONAT));
      const auswahl = quelle.filter((_, i) => i % step === 0);
      const t0 = new Date(auswahl[0].created_at).getTime(), t1 = new Date(auswahl[auswahl.length - 1].created_at).getTime();
      const lm = [], ls = [];
      for(let k = MONATE - 1; k >= 0; k--){
        const anf = new Date(2026, 7 - k, 1), end = k === 0 ? new Date(2026, 7, 26, 18) : new Date(2026, 8 - k, 0, 22);
        const id = `${anf.getFullYear()}-${String(anf.getMonth() + 1).padStart(2, '0')}`;
        ls.push({id, start_date:id + '-01', end_date:`${id}-${String(new Date(anf.getFullYear(), anf.getMonth() + 1, 0).getDate()).padStart(2, '0')}`});
        const span = end.getTime() - anf.getTime() - 86400000;
        auswahl.forEach((m, i) => {
          const f = (new Date(m.created_at).getTime() - t0) / (t1 - t0 || 1);
          let t = anf.getTime() + 3600000 * 17 + Math.floor(f * span / 86400000) * 86400000 + i * 60000;
          if(t > end.getTime()) t = end.getTime() - (i % 50) * 60000;
          lm.push(Object.assign({}, m, {id:`L${id}-${i}`, created_at:new Date(t).toISOString(), deltas:{}}));
        });
      }
      lm.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const lh = await createHarness({kontext:{viewport:{width:390, height:844}},
        daten:{players:LIGA.players.map(p => Object.assign({}, p, {created_at:'2020-01-01T08:00:00.000Z'})), matches:lm, seasons:ls}});
      try {
        const warte = () => lh.page.waitForTimeout(500);
        // Die gewählte Saison steht ganz in der Leiste, in der Ansicht und im Rückblick.
        const imBild = () => lh.page.evaluate(() => [...document.querySelectorAll('.saisonwahl')]
          .filter(el => el.getBoundingClientRect().width > 0).map(el => {
            const on = el.querySelector('button.on'), r = el.getBoundingClientRect();
            if(!on) return 'ohne Wahl';
            const b = on.getBoundingClientRect();
            return b.left >= r.left - 1 && b.right <= r.right + 1 ? null : on.textContent.trim() + ' bei ' + Math.round(b.left) + '–' + Math.round(b.right) + ' in ' + Math.round(r.left) + '–' + Math.round(r.right);
          }).filter(Boolean));
        const sids = JSON.parse(await lh.K(`JSON.stringify(allPastSeasons().slice().sort())`));
        const raus = [];
        for(const sid of [sids[0], sids[Math.floor(sids.length / 2)], sids[sids.length - 1]]){
          await lh.K(`closeSheet(true);tab='awards';awView='awards';awPeriod='season';awSeasonId=${JSON.stringify(sid)};render()`);
          await warte();
          raus.push(...await imBild());
        }
        ok(sids.length >= 25 && !raus.length, `Bei ${sids.length} Saisons steht die gewählte ganz in der Leiste der Awards${raus.length ? ' — ' + raus.join(' | ') : ''}`);

        const rueck = [];
        for(const sid of [sids[0], sids[sids.length - 1]]){
          await lh.K(`closeSheet(true);showSeasonRecap({id:${JSON.stringify(sid)}})`);
          await lh.page.waitForTimeout(900);
          rueck.push(...await imBild());
          // Der erste Knopf ist erreichbar: eine mittig gesetzte Leiste, die
          // überläuft, schob ihn links aus dem Bild, wohin kein Wischen reicht.
          rueck.push(...await lh.page.evaluate(() => [...document.querySelectorAll('#sheet .saisonwahl')].map(el => {
            const a = el.firstElementChild; if(!a) return null;
            const vor = el.scrollLeft; el.scrollLeft = 0;
            const x = a.getBoundingClientRect().left - el.getBoundingClientRect().left;
            el.scrollLeft = vor;
            return x >= -1 ? null : 'erster Knopf ' + Math.round(-x) + ' px links außerhalb';
          }).filter(Boolean)));
        }
        ok(!rueck.length, `Im Saison-Rückblick steht die gewählte Saison in der Leiste, und jede ist erreichbar${rueck.length ? ' — ' + rueck.join(' | ') : ''}`);

        // Die Platzzahlen am Positionsverlauf stehen in seiner Grafik.
        await lh.K(`closeSheet(true);tab='ranking';period='season';rankMetric='elo';render()`);
        await warte();
        const posv = await lh.page.evaluate(() => [...document.querySelectorAll('.posv-mini svg')].map(svg => {
          const vb = svg.viewBox.baseVal;
          return [...svg.querySelectorAll('text')].map(t => { const b = t.getBBox(); return b.x >= vb.x && b.x + b.width <= vb.x + vb.width ? null : '„' + t.textContent + '“ bei x ' + b.x.toFixed(1); }).filter(Boolean);
        }));
        ok(posv.length > 0 && !posv.flat().length, `Die Platzzahlen stehen in der Grafik des Positionsverlaufs${posv.length ? (posv.flat().length ? ' — ' + posv.flat().join(' | ') : '') : ' — keine Grafik'}`);

        // Die Reihe der Chronik zeigt den Anfang der Serie.
        const reihe = JSON.parse(await lh.K(`(() => {
          const pm = pmap(), nameOf = pid => (pm[pid] || {}).name || '?';
          const t = _ambientTemplatePool(new Date(window.__perfJetzt || Date.now()), pm, nameOf).find(x => x.key === 'chronik_reihe');
          const monate = allPastSeasons().filter(s => seasonEnd(s).getTime() <= (window.__perfJetzt || Date.now())).length;
          const aus = [];
          for(let s = 1; s <= 40; s++){
            let k = s; const rng = () => (k = (k * 9301 + 49297) % 233280) / 233280;
            const c = t && t.make(rng); if(!c) continue;
            const b = c.dataRef.bild, lauf = (b.art === 'serie' ? b.n : null);
            if(lauf == null) continue;
            aus.push([c.title, lauf, b.z.length, monate]);
          }
          return JSON.stringify(aus);
        })()`));
        const lang = reihe.filter(([, lauf]) => lauf > 12);
        const kurz = lang.filter(([, lauf, n, monate]) => n < Math.min(36, lauf + 1, monate));
        ok(lang.length > 0 && !kurz.length, `Eine Serie über ${12} Monate steht in der Reihe der Chronik von ihrem Anfang an (${lang.length} Fälle${kurz.length ? ' — ' + kurz.slice(0, 2).map(x => x[0] + ': ' + x[2] + ' Zellen').join(' | ') : ''})`);

        // Lange Zahlen werden in der Kachel kleiner, statt über den Rand zu laufen.
        await lh.page.setViewportSize({width:320, height:740});
        await lh.K(`closeSheet(true);showPlayer(players[0].id)`);
        await lh.page.waitForTimeout(600);
        const kpi = await lh.page.evaluate(() => {
          const v = [...document.querySelectorAll('.pp-k .v')];
          const falsch = v.filter(e => e.style.getPropertyValue('--z') !== String(e.textContent.length)).map(e => e.textContent);
          // Die Bilanz einer Langzeitliga, gemessen: neun Zeichen.
          const e = v[0]; if(!e) return ['keine Kachel'];
          e.textContent = '3900:3480'; e.style.setProperty('--z', '9');
          const r = document.createRange(); r.selectNodeContents(e);
          const b = r.getBoundingClientRect(), k = e.parentElement.getBoundingClientRect();
          if(b.left < k.left || b.right > k.right) falsch.push('„3900:3480“ ' + Math.round(b.width) + ' px in ' + Math.round(k.width) + ' px');
          return falsch;
        });
        ok(!kpi.length, `Bei 320 px bleibt auch eine neunstellige Bilanz in ihrer Kachel${kpi.length ? ' — ' + kpi.join(' | ') : ''}`);
      } finally { await lh.browser.close(); }
    }
    {
      // „Wer die Tafel hält" zeigt nur Halter, jede Säule unten Leistung
      // (Gold) und darüber Fügung (Silber), vorn, wer mehr durch Leistung
      // hält. Als eine Säule stand ein Halter von fünf Fügungen neben den
      // Besten, und wer nichts hielt, stand als gestrichelte Null darin —
      // bei fünfzig Spielern zur Hälfte der Leiste.
      await K(`closeSheet(true);tab='awards';awView='rekorde';rekKammer='';render()`);
      const r = await page.evaluate(() => {
        const soll = window.__perfEval(`(function(){ const n = {}, f = {};
          Object.keys(allChronicles().byId).forEach(c => { const e = allChronicles().byId[c];
            if(e.neg) return; e.pids.forEach(p => { n[p] = (n[p]||0)+1;
              if(CHRONICLE_BY_ID[c].kind === 'fuegung') f[p] = (f[p]||0)+1; }); });
          return {n, f}; })()`);
        const ist = [...document.querySelectorAll('#app .rek-sl')].map(e => ({
          pid: e.dataset.tplayer, n: +e.querySelector('.z').textContent,
          fh: parseFloat((e.querySelector('.b i.f') || {style:{}}).style.height) || 0,
          lh: parseFloat((e.querySelector('.b i.l') || {style:{}}).style.height) || 0 }));
        const kopf = document.querySelector('#app .rek-bk'), titel = kopf && kopf.querySelector('.l');
        return {soll, ist, rechts: kopf ? kopf.querySelector('.r').textContent.trim() : '',
          zeilen: titel ? Math.round(titel.getBoundingClientRect().height / parseFloat(getComputedStyle(titel).lineHeight || 14)) : 0,
          titelH: titel ? titel.getBoundingClientRect().height : 0, rechtsH: kopf ? kopf.querySelector('.r').getBoundingClientRect().height : 0};
      });
      const halter = Object.keys(r.soll.n).length;
      ok(r.ist.length === Math.min(12, halter) && r.ist.every(z => z.n > 0),
         `Die Besitzleiste zeigt nur, wer einen Rekord hält (${r.ist.length} Säulen, ${halter} Halter)`);
      const falsch = r.ist.filter(z => { const f = r.soll.f[z.pid] || 0, l = (r.soll.n[z.pid] || 0) - f;
        return (f > 0) !== (z.fh > 0) || (l > 0) !== (z.lh > 0) || (f && l && Math.abs(z.fh / (z.fh + z.lh) - f / (f + l)) > 0.02); });
      const leistung = r.ist.map(z => z.n - (r.soll.f[z.pid] || 0));
      ok(!falsch.length && r.ist.some(z => z.fh > 0) && leistung.every((l, i) => !i || leistung[i - 1] >= l),
         `Jede Säule trennt Leistung und Fügung, vorn steht die meiste Leistung (${leistung.join(' ')})`);
      ok(/^\d+ von \d+ vergeben$/.test(r.rechts) && r.titelH <= r.rechtsH * 1.6,
         `Der Kopf der Leiste sagt „${r.rechts}“ und bleibt bei 390 px in einer Zeile`);
    }

    // ── Das Blatt der Ehrung: Am Ende des Tages ─────────────────────
    // Unter den Kacheln stand „Mit dem Schluss des Tages" mit Zeilen der
    // Karte, ein Aufstieg auf der Leiter sah aus wie eine Fußnote, und der
    // Satz zum Strich stand ganz unten, weit weg von den Kacheln, die er
    // erklärt. Jetzt stehen dort dieselben Zeilen wie im Blatt der Tafel,
    // ein Aufstieg mit dem Zeichen seiner Lage — auch in einer gespeicherten
    // Zeile ohne `nach` —, und der Satz zum Strich steht direkt unter der
    // Überschrift der Kacheln. Dazu einfache Texte: kein „dabei", kein
    // „2.–3. Mal", über dem Blatt derselbe Name wie auf der Karte.
    {
      const e = JSON.parse(await K(`(() => { let st = getStoriesCache() || [];
        if(!st.length){ _cache._stories = _buildStories() || []; st = _cache._stories; }
        const s = st.find(x => (x.dataRef||{}).type === 'ehrung' && (x.dataRef||{}).periode === 'tag'
          && ((x.dataRef||{}).tagesschluss||[]).some(z => z.art === 'insignium'));
        if(!s) return JSON.stringify({});
        const lies = html => { const d = document.createElement('div'); d.innerHTML = html;
          const k = [...d.children], sec = t => k.findIndex(x => x.classList.contains('nd-section') && x.textContent === t);
          const i = sec('Am Ende des Tages'), w = sec('Wer was geholt hat');
          const naechste = k.findIndex((x, q) => q > i && x.classList.contains('nd-section'));
          const teil = i >= 0 ? k.slice(i + 1, naechste > i ? naechste : k.length) : [];
          return {secs:k.filter(x => x.classList.contains('nd-section')).map(x => x.textContent),
            zeilen:teil.flatMap(x => [...x.querySelectorAll('.nw-zeile.nw-tz')]).map(z => ({label:(z.querySelector('.nw-label') || {}).textContent || '',
              wer:(z.querySelector('.nw-tz-t small') || {}).textContent || '', zeichen:!!z.querySelector('.nd-tz-z svg'),
              ziel:z.getAttributeNames().filter(a => a.indexOf('data-') === 0).join(',')})),
            buehnen:teil.filter(x => x.classList.contains('eh-zb')).map(x => ({text:((x.querySelector('.eh-zb-s b') || {}).lastChild || {}).textContent || '',  // vor dem Satz steht die Marke
             
              brk:x.classList.contains('brk'), zeichen:!!x.querySelector('.ni-sz svg')})),
            nachWer:w >= 0 && k[w + 1] ? k[w + 1].className + '|' + k[w + 1].textContent : '',
            regel:k.length && k[k.length - 1].matches('details.bl-regel:not([open])') ? k[k.length - 1].textContent : '',
            mal:[...d.querySelectorAll('.eh-g-t > small')].map(x => x.textContent), text:d.textContent}; };
        const alt = JSON.parse(JSON.stringify(s)); alt.dataRef.tagesschluss.forEach(z => { delete z.nach; delete z.vor; delete z.wieder; });
        const p = st.find(x => (x.dataRef||{}).type === 'potd');
        return JSON.stringify({neu:lies(String((_ndEhrungBlatt(s) || {}).mitte || '')), alt:lies(String((_ndEhrungBlatt(alt) || {}).mitte || '')),
          karte:_newsCardHtmlM2(s, false, false, '').replace(/<[^>]+>/g, ' '), kopf:_newsRubrik('badge', s), desc:s.desc,
          ts:s.dataRef.tagesschluss, potd:p ? p.desc : '', betont:_newsBetont('Clara holt „5er Serie“ zum 4. Mal. Die Karriere-Elo steht bei −90.')}); })()`));
      const n = e.neu || {secs:[], zeilen:[], mal:[]}, ts = e.ts || [];
      ok(n.secs.indexOf('Am Ende des Tages') >= 0 && /Am Ende des Tages/.test(e.karte || '')
         && !/Schluss/.test(n.text || '') && !/Schluss/.test(e.karte || ''),
         `Karte und Blatt der Ehrung des Tages sagen „Am Ende des Tages“, nirgends „Schluss“ (${n.secs.join(' · ')})`);
      // Ein Zeichen mit seinem Stand davor steht groß wie auf der
      // Insignium-Karte (`_ehrungZeichenBuehnen`), die übrigen wie im Blatt
      // der Tafel; eine gespeicherte Zeile ohne Stand davor bleibt eine Zeile
      // mit dem Zeichen ihrer Lage. Vorher stand jedes Zeichen als Zeile.
      const insZ = n.zeilen.find(z => /laufbahn/.test(z.ziel)), ins = ts.find(z => z.art === 'insignium') || {};
      const insB = (n.buehnen || []).find(b => b.text === ins.text), gross = !!(ins.vor && ins.nach);
      ok(n.zeilen.length + (n.buehnen || []).length === ts.length
         && (gross ? !!insB && insB.zeichen && !insZ
           : !!insZ && insZ.zeichen && !!insZ.label && String(ins.text).indexOf(insZ.label) >= 0 && insZ.wer.indexOf(ins.namen + ' ') === 0)
         && n.zeilen.filter(z => z !== insZ).every(z => ts.some(t => t.name === z.label) && !z.zeichen && !!z.ziel),
         `Am Ende des Tages stehen die Zeilen wie im Blatt der Tafel, das Zeichen mit seinem Stand davor groß wie auf der Insignium-Karte (${n.zeilen.map(z => z.label + ' / ' + z.wer).concat((n.buehnen || []).map(b => b.text)).join(' · ')})`);
      const a = e.alt || {zeilen:[]}, aIns = (a.zeilen || []).find(z => /laufbahn/.test(z.ziel));
      ok(!(a.buehnen || []).length && (a.zeilen || []).length === ts.length && !!aIns && aIns.zeichen && !!aIns.label
         && String(ins.text).indexOf(aIns.label) >= 0 && aIns.wer.indexOf(ins.namen + ' ') === 0
         && JSON.stringify(a.zeilen.filter(z => z !== aIns)) === JSON.stringify(n.zeilen.filter(z => z !== insZ)),
         'eine gespeicherte Zeile ohne Stand davor und ohne neue Lage bleibt eine Zeile mit dem Zeichen und dem Namen der Stufe', JSON.stringify(a.zeilen));
      // Wie der Wert sinkt, steht auf Abruf am Ende [§C45]: unter „Wer was
      // geholt hat" stand er vor jeder Kachel, auch für den, der ihn kannte.
      ok(!/^nw-hinweis/.test(n.nachWer || '') && /Die ersten zwei Male zählt eine Auszeichnung voll, danach immer weniger\./.test(n.regel || ''),
         `der Satz, wie der Wert sinkt, steht zugeklappt unter „So wird gezählt“ am Ende, nicht unter „Wer was geholt hat“ (${String(n.regel || n.nachWer || '').slice(0, 90)})`);
      const MAL = /^(Erstes Mal|\d+\. Mal|\d+\. und \d+\. Mal|\d+\. bis \d+\. Mal)$/;
      ok(n.mal.length > 5 && n.mal.every(m => MAL.test(m)) && n.mal.some(m => / (und|bis) /.test(m)),
         `das wievielte Mal steht in Worten, nicht als „2.–3. Mal“ (${n.mal.filter(m => !MAL.test(m)).slice(0, 3).join(', ') || n.mal.slice(0, 4).join(', ')})`);
      ok(e.kopf === 'Ehrung des Tages' && !/\bdabei\b/.test(e.desc || ''),
         `über dem Blatt steht „${e.kopf}“ wie auf der Karte, der Satz darunter ohne „dabei“ (${e.desc})`);
      ok(/„5er Serie“/.test(e.betont || '') && /<b>4<\/b>/.test(e.betont || '') && /<b>−90<\/b>/.test(e.betont || ''),
         `eine Zahl im Namen einer Auszeichnung wird nicht fett gesetzt, die Zahl des Satzes schon, ein Minus mit ihr (${e.betont})`);
    }
    // Der letzte Fuß einer Karte liegt bis an ihre Unterkante, ohne Kasten
    // [§C33], und was darin steht, hält Abstand: kein Gesicht und keine Zahl
    // berührt den Rand. Die Testliga hat im Fenster keine Medaille; sie wird
    // darum aus einer seltenen Auszeichnung mit langem Namen in eine Karte
    // gezeichnet, dazu eine einzelne runde Zahl.
    {
      await K(`closeSheet(true);_cache._stories=_buildStories();openNewsFeed();
        (()=>{const s=document.getElementById('sheet');const b=BADGES.filter(x=>rarityOf(x.id)==='rare').sort((x,y)=>y.name.length-x.name.length)[0];
          const p=players.filter(x=>sichtbar(x)).map(x=>x.id), probe=(id,h)=>{const k=document.createElement('div');k.className='nf-card';k.id=id;k.innerHTML=h;s.appendChild(k);};
          probe('__medaille',_spOccasionBild({key:'medaille',data:{id:b.id,name:b.name,ic:b.ic,klasse:'rare',alle:[{pid:p[0],rang:5,naechste:10}],ids:p,traeger:p.slice(0,3),wiederholung:true,rang:5}}));
          probe('__marke',_spOccasionBild({key:'marken',data:{liste:[{pid:p[1],wert:100,label:'Satz'}]}}));})();0`);
      const f = await page.evaluate(() => {
        const sheet = document.getElementById('sheet'), fehler = [], arten = {};
        sheet.querySelectorAll('.nf-card').forEach(c => { c.style.contentVisibility = 'visible'; });
        document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
        sheet.querySelectorAll('.nf-card').forEach(k => {
          const letzt = [...k.children].filter(e => !/^kl/.test(e.className) && e.getClientRects().length).pop();
          if(!letzt || !letzt.matches('.sz')) return;
          const art = letzt.className.match(/szk-[\w-]+/)[0], wer = (k.dataset.sid || k.id) + ' ' + art, r = letzt.getBoundingClientRect(), m = r.width / 360;
          arten[art] = (arten[art] || 0) + 1;
          const unten = k.getBoundingClientRect().bottom - k.clientTop - r.bottom;
          if(Math.abs(unten) > 1) fehler.push(wer + ': ' + unten.toFixed(1) + ' px bis zur Unterkante');
          // Bei einer Zahl zählt ihre Tinte, nicht der Kasten ihrer Zeile.
          letzt.querySelectorAll('.av, .sz-z, svg text').forEach(e => { const q = e.getBoundingClientRect(), g = e.tagName === 'text' ? parseFloat(getComputedStyle(e).fontSize) * m * .24 : 0;
            if(q.width && r.bottom - q.bottom + g < 3) fehler.push(wer + ': „' + e.textContent.trim() + '“ an der Unterkante'); });
        });
        const da = ['__medaille', '__marke'].filter(id => { const e = document.getElementById(id), gut = !!e.querySelector('.sz'); e.remove(); return gut; }).length;
        return {fehler, arten, da};
      });
      await K(`closeSheet(true);0`);
      ok(Object.keys(f.arten).length >= 4 && f.da === 2 && !f.fehler.length,
        `Der letzte Fuß reicht bis an die Unterkante der Karte, Gesichter und Zahlen darin halten Abstand (${f.fehler.slice(0, 3).join(' · ') || Object.keys(f.arten).length + ' Arten'})`);
    }
    {
    // Wer aus einer Story in ein Profil geht, kommt beim Zurückgehen in
    // dieselbe Story an derselben Stelle zurück [§6.1]; vorher stand der
    // Feed da, und die Story war unter allen Karten neu zu suchen. Ebenso
    // steht nach einem Satz aus einer Auszeichnung die Auszeichnung wieder
    // offen, und „Abbrechen" beim Bearbeiten führt in den Satz zurück.
    await K(`closeSheet(true);tab='ranking';render();_cache._stories=_buildStories();openNewsFeed();0`);await page.waitForTimeout(500);
    const ausStory=await K(`(()=>{const nd=document.getElementById('nd');
      for(const s of getStoriesCache()){ openNewsDetail(s.id);
        const el=nd.querySelector('[data-pid]');
        if(el && nd.scrollHeight>nd.clientHeight+200){ nd.scrollTop=150; const y=nd.scrollTop; el.click(); return {sid:s.id,y}; } }
      return null;})()`);
    await page.waitForTimeout(900);
    const imProfil=await K(`!!document.querySelector('#sheet.show .pp-name') && !document.getElementById('ndBg').classList.contains('show')`);
    await K('closeSheet()');await page.waitForTimeout(900);
    const story=await K(`(()=>{const nd=document.getElementById('nd');
      return {offen:document.getElementById('ndBg').classList.contains('show'),sid:nd._sid,y:nd.scrollTop,
        feed:!!document.querySelector('#sheet.show .nf-card')};})()`);
    ok(!!ausStory && imProfil && story.offen && story.sid===ausStory.sid && Math.abs(story.y-ausStory.y)<2 && story.feed,
      'Aus einem Profil, das aus einer Story kam, führt Zurück in dieselbe Story an dieselbe Stelle, darunter der Feed: '
      +JSON.stringify({ausStory,imProfil,story}));
    await K('closeNewsDetail();0');await page.waitForTimeout(300);
    const ausBp=await K(`(()=>{for(const p of players){ for(const b of getCachedBadges(p.id)){
        showBadgePopover(b.id,p.id); const m=document.querySelector('#bp .bp-match[data-mid]');
        if(m){ m.click(); return {bid:b.id,pid:p.id}; } closeBadgePopover(); } } return null;})()`);
    await page.waitForTimeout(900);
    const inPartie=await K(`!!document.getElementById('editThisMatch') && !document.getElementById('bpBg').classList.contains('show')`);
    await K('closeSheet()');await page.waitForTimeout(900);
    const bp=await K(`({offen:document.getElementById('bpBg').classList.contains('show'),bid:document.getElementById('bp')._bid,
      feed:!!document.querySelector('#sheet.show .nf-card')})`);
    ok(!!ausBp && inPartie && bp.offen && bp.bid===ausBp.bid && bp.feed,
      'Aus einem Satz, der aus einer Auszeichnung kam, führt Zurück zur Auszeichnung über dem Blatt: '+JSON.stringify({ausBp,inPartie,bp}));
    await K(`closeSheet(true);showMatchDetail(matches[matches.length-1].id);0`);await page.waitForTimeout(400);
    await K(`document.getElementById('editThisMatch').click();0`);await page.waitForTimeout(900);
    const formular=await K(`!!document.getElementById('cancelEdit')`);
    await K(`document.getElementById('cancelEdit').click();0`);await page.waitForTimeout(900);
    const abbrechen=await K(`!!document.getElementById('editThisMatch')`);
    await K(`document.getElementById('editThisMatch').click();0`);await page.waitForTimeout(900);
    await K('closeSheet()');await page.waitForTimeout(900);
    const wischen=await K(`!!document.getElementById('editThisMatch') && document.getElementById('sheetBg').classList.contains('show')`);
    await K('closeSheet()');await page.waitForTimeout(700);
    const ganz=await K(`!document.getElementById('sheetBg').classList.contains('show')`);
    ok(formular && abbrechen && wischen && ganz,
      'Abbrechen und Wischen beim Bearbeiten führen in den Satz zurück, von dort hinaus: '+JSON.stringify({formular,abbrechen,wischen,ganz}));

    // Herunterziehen holt die Liga neu, aber nur, wer es meint [§C43]: oben
    // auf der Seite, ruhig, senkrecht, ohne Blatt, über 140 px. Ein kurzer
    // Zug, ein Zug nach dem Scrollen, ein schräger Wisch, ein Zug in einem
    // Blatt und einer mitten auf der Seite holen nichts.
    const zieh=await K(`(async()=>{
      closeSheet(true);closeNewsDetail();closeBadgePopover();tab='ranking';render();window.scrollTo(0,0);
      await new Promise(r=>setTimeout(r,600));
      const vorher=loadAll;let zahl=0;loadAll=async()=>{zahl++;};
      const ziel=()=>document.querySelector('#main .rrow')||document.getElementById('main');
      const t=(typ,x,y,z)=>{const to=new Touch({identifier:1,target:z,clientX:x,clientY:y});const ende=typ==='touchend'||typ==='touchcancel';
        z.dispatchEvent(new TouchEvent(typ,{touches:ende?[]:[to],changedTouches:[to],targetTouches:ende?[]:[to],bubbles:true,cancelable:true}));};
      const zug=async(dx,dy,z)=>{z=z||ziel();t('touchstart',150,120,z);
        for(let i=1;i<=10;i++) t('touchmove',150+dx*i/10,120+dy*i/10,z);
        const ring=document.getElementById('zieh'),sicht=!!(ring&&ring.classList.contains('an')),voll=!!(ring&&ring.classList.contains('voll'));
        t('touchend',150+dx,120+dy,z);await new Promise(r=>setTimeout(r,250));
        const laedt=!!(ring&&ring.classList.contains('laedt'));return {sicht,voll,laedt,zahl};};
      const r={};
      r.kurz=await zug(0,120);
      r.lang=await zug(0,200);
      await new Promise(r=>setTimeout(r,700));
      r.danach=!(document.getElementById('zieh')||{classList:{contains:()=>false}}).classList.contains('an');
      r.schraeg=await zug(90,160);
      window.scrollTo(0,400);await new Promise(r=>setTimeout(r,60));window.scrollTo(0,0);
      r.nachScroll=await zug(0,220);
      await new Promise(r=>setTimeout(r,600));
      window.scrollTo(0,300);await new Promise(r=>setTimeout(r,600));
      r.mitten=await zug(0,220);r.mitten.y=Math.round(window.scrollY);
      window.scrollTo(0,0);showPlayer(players[0].id);await new Promise(r=>setTimeout(r,600));
      r.blatt=await zug(0,220,document.getElementById('main'));
      closeSheet(true);loadAll=vorher;
      return r;})()`);
    ok(zieh.kurz.sicht && !zieh.kurz.voll && zieh.kurz.zahl===0
      && zieh.lang.voll && zieh.lang.laedt && zieh.lang.zahl===1 && zieh.danach
      && !zieh.schraeg.sicht && !zieh.nachScroll.sicht && !zieh.mitten.sicht && zieh.mitten.y>0 && !zieh.blatt.sicht && zieh.blatt.zahl===1,
      'Herunterziehen holt die Liga erst ab 140 px oben auf der ruhigen Seite, nicht schräg, nicht nach dem Scrollen, nicht mitten auf der Seite und nicht unter einem Blatt: '
      +JSON.stringify(zieh));

    // Die Karte der Saison im Positionsverlauf wechselt die Saison [§C27]:
    // vorher zeigte das Blatt nur die laufende, und eine vergangene war über
    // keinen Weg zu erreichen, der den Verlauf zeigt.
    const posv=await K(`(async()=>{
      closeSheet(true);const warte=ms=>new Promise(r=>setTimeout(r,ms));
      showPositionHistory();await warte(500);
      const sheet=document.getElementById('sheet'),karte=()=>sheet.querySelector('.posv-info-pill.wahl'),feld=()=>sheet.querySelector('.posv-wahl');
      const r={karte:!!karte(),zu:!!(feld()&&feld().hidden)};
      if(!karte()) return r;
      karte().click();await warte(100);
      r.auf=!feld().hidden && karte().getAttribute('aria-expanded')==='true';
      const anders=[...feld().querySelectorAll('[data-posvsaison]')].find(b=>!b.classList.contains('on'));
      r.sid=anders&&anders.dataset.posvsaison;
      if(anders) anders.click();await warte(500);
      const on=sheet.querySelector('.posv-wahl [data-posvsaison].on');
      r.gewaehlt=!!on&&on.dataset.posvsaison===r.sid;
      r.titel=(sheet.querySelector('.posv-info-text')||sheet.querySelector('.posv-empty')||{}).textContent||'';
      r.label=r.sid?seasonLabel(r.sid):'';
      r.offen=!!feld()&&!feld().hidden;
      closeSheet(true);return r;})()`);
    ok(posv.karte && posv.zu && posv.auf && posv.sid && posv.gewaehlt && posv.offen && posv.titel.includes(posv.label),
      'Ein Tippen auf die Karte der Saison im Positionsverlauf öffnet den Wähler, eine andere Saison zeichnet das Blatt für sie neu: '+JSON.stringify(posv));
    }
    // In den Einstellungen steht der Knopf zum Eintragen wie überall, und die
    // Leiste oben ist deckend: vorher schien im unteren Sechstel der Inhalt durch,
    // und beim Scrollen stand „Alle Sätze neu berechnen" hinter dem Logo.
    {
      const r = JSON.parse(await K(`(()=>{ settingsUnlocked=false; tab='settings'; render();
        const fab=getComputedStyle(document.getElementById('fab')).display, cs=getComputedStyle(document.querySelector('.appbar'));
        const a=(cs.backgroundColor.match(/rgba?\\(([^)]+)\\)/)||[,''])[1].split(',').map(Number);
        tab='ranking'; render(); return JSON.stringify({fab, bild:cs.backgroundImage, deckend:a.length===3||a[3]===1}); })()`));
      ok(r.fab !== 'none' && r.bild === 'none' && r.deckend, `In den Einstellungen steht der Knopf zum Eintragen, und die Leiste oben ist deckend (${JSON.stringify(r)})`);
    }
    // Kein Textfeld unter der Tastatur [§C27]. Die Tastatur ist hier ein
    // sichtbarer Ausschnitt, der 340 px kürzer ist als das Fenster. Ein Feld
    // am Ende der Seite und eines tief in einem Blatt stehen danach zwischen
    // der Leiste oben und der Tastatur, das Blatt selbst über ihr.
    {
      const r = JSON.parse(await K(`(()=>{ closeSheet(true); tab='ranking'; render(); window.scrollTo(0, 0);
        const vvEcht = Object.getOwnPropertyDescriptor(window, 'visualViewport') || Object.getOwnPropertyDescriptor(Window.prototype, 'visualViewport');
        const H = window.innerHeight, vh = H - 340;
        Object.defineProperty(window, 'visualViewport', {configurable:true, value:{height:vh, offsetTop:0, addEventListener(){}}});
        _sheetTastatur();
        const main = document.getElementById('main'), platz = document.createElement('div');
        platz.innerHTML = '<div style="height:2400px"></div><input id="__feld" type="text">'; main.appendChild(platz);
        const f = document.getElementById('__feld'); f.scrollIntoView({block:'end'}); f.focus({preventScroll:true});
        _feldSichtbar(true); const a = f.getBoundingClientRect(); platz.remove();
        openSheet('<div style="height:1600px"></div><input id="__feld2" type="text">');
        const s = document.getElementById('sheet'); s.style.transition = 'none';
        const g = document.getElementById('__feld2'); g.focus({preventScroll:true}); s.scrollTop = 0;
        _feldSichtbar(true); const b = g.getBoundingClientRect(), unten = getComputedStyle(s).bottom;
        if(vvEcht) Object.defineProperty(window, 'visualViewport', vvEcht); else delete window.visualViewport;
        _sheetTastatur(); closeSheet(true);
        return JSON.stringify({vh, seite:[Math.round(a.top), Math.round(a.bottom)], blatt:[Math.round(b.top), Math.round(b.bottom)], unten}); })()`));
      ok(r.seite[0] >= 84 && r.seite[1] <= r.vh - 16 && r.blatt[0] >= 0 && r.blatt[1] <= r.vh - 16 && r.unten === '340px',
         `Kein Textfeld unter der Tastatur: auf der Seite ${r.seite.join('–')} px, im Blatt ${r.blatt.join('–')} px, sichtbar bis ${r.vh} px, das Blatt ${r.unten} über dem Rand`);
    }

    {
      await K(`closeSheet(true)`);
      // Die ganze Karte war rot gerahmt und breiter als jede andere, auch wo nur
      // eine von vier Meldungen Breaking war [§C33]. Betont ist genau eine
      // Stelle: der Block der Schlagzeile, wenn sie der Anlass ist, sonst seine
      // eine Zeile. Die Karte selbst steht wie jede andere.
      const brk = await page.evaluate(() => {
        const E = window.__k ? (c => window.__k.eval(c)) : window.__perfEval;
        const basis = E('_buildStories()')[0], pid = E('players[0].id');
        const platz = document.createElement('div'); platz.className = 'nf-feed'; platz.style.width = '360px';
        document.getElementById('main').appendChild(platz);
        const mess = (typ, extra, titel) => {
          const s = Object.assign({}, basis, {id:'brk-' + typ, title:titel || basis.title, dataRef:Object.assign({}, basis.dataRef || {}, {type:typ, teile:null}, extra || {})});
          platz.innerHTML = '<div class="nf-card nf-s-spiel"></div>' + E('_newsCardHtmlM2')(s, false, false);
          const [vgl, k] = platz.children, cs = (el, p) => el ? getComputedStyle(el, p) : {}, m = [...k.querySelectorAll('.nf-brk-m')], ort = m[0] && m[0].closest('.brk'), c = cs(k);
          return {marken:m.length, blatt:(String(E('_newsDetailMitte')(s) || '').match(/class="nf-brk-m"/g) || []).length, ort:ort ? (ort.matches('.nf-gr') ? 'kopf' : 'zeile') : '', text:ort ? ort.textContent.replace(/\s+/g, ' ').trim() : '', stellen:k.querySelectorAll('.brk').length,
            breit:Math.abs(k.getBoundingClientRect().width - vgl.getBoundingClientRect().width) < .5, rahmen:c.borderTopWidth + ' ' + c.outlineStyle, schein:/(^|\) )-?\d+px -?\d+px [1-9]\d*px/.test(c.boxShadow) && !/inset/.test(c.boxShadow),
            grund:cs(ort).backgroundImage || '', licht:cs(ort, '::after').animationName || '', farbe:cs(m[0]).backgroundColor || '', rubrik:(k.querySelector('.nf-rub') || {}).textContent || ''};
        };
        const teil = (titel, extra) => Object.assign({titel, typ:'win_streak', ic:'flame', id:'t' + titel, pids:[pid]}, extra || {});
        const legende = {typ:'badge_unlocked', ic:'crown', brk:true};
        const o = {kopf:mess('badge_unlocked', {rarity:'legendary', matchId:null}), serie:mess('streak_record', {matchId:null}),
          zeichen:mess('insignium_tag', {zuege:[{art:'auf', wieder:false, pid, vor:{stufe:3, grad:3}, nach:{stufe:4, grad:0}}], matchId:null}),
          zeile:mess('sammel', {quelle:'tafel', breaking:true, matchId:null, teile:[teil('Der Hauptanlass'), teil('Die Legende', legende), teil('Noch etwas')]}, 'Der Hauptanlass'),
          haupt:mess('sammel', {quelle:'tafel', breaking:true, matchId:null, teile:[teil('Die Legende', legende), teil('Der andere Anlass')]}, 'Die Legende'),
          zwei:mess('sammel', {quelle:'tafel', breaking:true, matchId:null, teile:[teil('Die Legende', legende), teil('Die zweite', legende), teil('Noch etwas')]}, 'Die Legende'),
          zweiZeilen:mess('sammel', {quelle:'tafel', breaking:true, matchId:null, teile:[teil('Der Hauptanlass'), teil('Die Legende', legende), teil('Die zweite', legende)]}, 'Der Hauptanlass'),
          ohne:mess('win_streak', {matchId:null})};
        platz.remove(); return o;
      });
      const brkAlle = ['kopf', 'serie', 'zeichen', 'zeile', 'haupt'].map(k => brk[k]);
      ok(brkAlle.every(x => x.marken === 1 && x.stellen === 1) && brk.ohne.marken === 0 && brk.ohne.stellen === 0,
         'jede Breaking-Karte trägt die Marke genau einmal, eine andere keine', JSON.stringify(brkAlle.map(x => [x.marken, x.stellen])));
      // Zwei Anlässe einer Partie, die beide Breaking sind, trugen die Marke
      // zweimal untereinander: an der Schlagzeile und an der Zeile darunter.
      ok([brk.zwei, brk.zweiZeilen].every(x => x.marken === 1 && x.stellen === 1) && brk.zwei.ort === 'kopf' && brk.zwei.blatt === 0
         && brk.zweiZeilen.ort === 'zeile' && /Die Legende/.test(brk.zweiZeilen.text) && brk.zweiZeilen.blatt === 1,
         'sind zwei Anlässe einer Karte Breaking, steht die Marke trotzdem einmal, auf der Karte und im Blatt', JSON.stringify([brk.zwei, brk.zweiZeilen].map(x => [x.marken, x.ort, x.blatt])));
      ok(brk.kopf.ort === 'kopf' && brk.haupt.ort === 'kopf' && brk.zeile.ort === 'zeile' && /Die Legende/.test(brk.zeile.text) && !/Hauptanlass|Noch etwas/.test(brk.zeile.text),
         'sie steht an der Schlagzeile, wenn die der Anlass ist, sonst an seiner Zeile und nur dort', JSON.stringify([brk.haupt.ort, brk.zeile.text]));
      ok(brkAlle.every(x => x.breit && /^0px/.test(x.rahmen) && !x.schein && !/BREAKING/i.test(x.rubrik)),
         'die Karte selbst steht so breit wie jede andere, ohne Rahmen und Schein, und ihr Kopf nennt ihre Sorte', JSON.stringify(brkAlle.map(x => [x.breit, x.rahmen, x.schein, x.rubrik])));
      ok(brkAlle.every(x => x.licht === 'nfSweep') && /247, 207, 74/.test(brk.kopf.grund) && /255, 138, 76/.test(brk.serie.grund) && /167, 139, 250/.test(brk.zeichen.grund) && !/240, 86, 106/.test(brk.zeichen.grund),
         'die Stelle trägt die Farbe ihrer Sache und ein Licht: Gold, Orange, am Insignium Violett', JSON.stringify(brkAlle.map(x => x.grund.slice(0, 60))));
      ok(brk.kopf.farbe === 'rgb(214, 58, 82)' && brk.zeichen.farbe === 'rgb(124, 92, 230)',
         'die Marke ist rot, am Insignium violett: Rot hieße dort Rückfall [§C25]', brk.kopf.farbe + ' / ' + brk.zeichen.farbe);
    }
  // Der Tag des Feeds läuft klein oben links in der Leiste mit: erst wenn
  // ein Tageskopf unter ihr verschwindet, dann immer der letzte davon, auch
  // nach einem Sprung über zwei Köpfe hinweg (zurück aus einer Story an die
  // alte Stelle) — dort meldete ein Beobachter des Fensters nichts, und oben
  // stand der Tag davor. Links, ohne Griff und Kreuz zu berühren.
  const feedTag = await page.evaluate(async () => {
    const E = window.__k ? (c => window.__k.eval(c)) : window.__perfEval;
    // Der Bestand wird danach zurückgelegt: spätere Prüfungen lesen ihn.
    E("window.__feedTagAlt = {s:_cache._stories, c:_cache._consolFrom}; closeSheet(true); _cache._stories = _buildStories(); _cache._consolFrom = null; openNewsFeed(); _newsFeedRest(true); 0");
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const sh = document.getElementById('sheet');
    await warte(400);
    const koepfe = [...sh.querySelectorAll('.nf-tag')];
    if(koepfe.length < 3) return {zuWenig:koepfe.length};
    const y = k => k.getBoundingClientRect().top - sh.getBoundingClientRect().top + sh.scrollTop;
    const lies = () => { const l = sh.querySelector('.sheet-leiste'), t = l && l.querySelector('.sheet-tag');
      return (l && l.classList.contains('tag-an') ? '' : 'aus:') + (t ? t.textContent.replace(/\s+/g, ' ').trim() : ''); };
    const kopf = k => (k.querySelector('.nf-tag-wt').textContent + ' ' + k.querySelector('.nf-tag-dt').textContent).replace(/\s+/g, ' ').trim();
    // Mitten in einen Tag, nicht eine feste Strecke unter seinen Kopf: ein
    // Tag mit einer kurzen Karte ist nach 200 px schon vorbei.
    const mitte = i => (y(koepfe[i]) + (koepfe[i + 1] ? y(koepfe[i + 1]) : y(koepfe[i]) + 400)) / 2;
    const o = {soll:koepfe.slice(0, 3).map(kopf)};
    sh.scrollTop = 0; await warte(300); o.oben = lies();
    sh.scrollTop = mitte(0); await warte(300); o.eins = lies();
    sh.scrollTop = mitte(2); await warte(300); o.sprung = lies();
    const t = sh.querySelector('.sheet-tag').getBoundingClientRect(), g = sh.querySelector('.sheet-grab').getBoundingClientRect(),
      zu = sh.querySelector('.sheet-zu').getBoundingClientRect(), s = sh.getBoundingClientRect();
    o.lage = {links:Math.round(t.left - s.left), frei:t.right <= g.left + 1 && t.right < zu.left, oben:Math.round(t.top - s.top)};
    sh.scrollTop = mitte(0); await warte(300); o.zurueck = lies();
    E('closeSheet(true); _cache._stories = window.__feedTagAlt.s; _cache._consolFrom = window.__feedTagAlt.c; 0');
    return o;
  });
  ok(!feedTag.zuWenig && /^aus:/.test(feedTag.oben) && feedTag.eins === feedTag.soll[0] && feedTag.sprung === feedTag.soll[2]
     && feedTag.zurueck === feedTag.soll[0] && feedTag.lage.links < 30 && feedTag.lage.frei && feedTag.lage.oben < 40,
     'Im Feed läuft der Tag klein oben links in der Leiste mit, auch nach einem Sprung über zwei Tage, und berührt weder Griff noch Kreuz: ' + JSON.stringify(feedTag));

    {
    // Was am Ende eines Zeitraums hervorsticht, trägt die Zeile selbst: ein
    // Licht läuft über sie, die Kante in Gold (legendär) oder Violett (erste
    // volle Stufe) [§C25]; die übrigen Zeilen stehen still und die Ehrung
    // trägt keinen Balken. Gemessen auf der Karte und im Blatt.
    const hochZeile = await page.evaluate(() => {
      const E = window.__perfEval;
      const basis = E('_buildStories()')[0];
      const pid = (basis.dataRef && (basis.dataRef.pid || basis.dataRef.playerId)) || E('players[0].id');
      const zeile = (art, fall, extra) => Object.assign({art, id:'x_' + art + fall, name:'N', ic:'award', kammer:'', fall,
        wer:[pid], namen:'', text:'Zeile ' + art + ' ' + fall}, extra || {});
      const s = {id:'tagesehrung_hoch', cat:'badge', ic:'medal', when:new Date(), title:'Ehrung', desc:'',
        dataRef:{type:'ehrung', periode:'tag', tag:'2026-08-20', breaking:false, spieler:[{pid, summe:5, posten:[{id:'potd', name:'P', ic:'award', klasse:'common', mal:1, bis:1, p:5}]}],
          tagesschluss:[zeile('auszeichnung', 'legendaer', {hoch:true, bis:1}), zeile('insignium', 'auf', {nach:{stufe:2, grad:0}}), zeile('insignium', 'grad', {nach:{stufe:2, grad:1}})]}};
      const platz = document.createElement('div');
      platz.className = 'nf-liste';
      document.getElementById('main').appendChild(platz);
      platz.innerHTML = E('_newsCardHtmlM2')(s, false, false);
      const karte = platz.querySelector('.nf-card');
      const z = [...platz.querySelectorAll('.eh-ts .nf-sam-z')].map(el => ({k:el.className,
        licht:getComputedStyle(el, '::after').animationName, ton:getComputedStyle(el).backgroundImage}));
      platz.innerHTML = '<div class="nd">' + (E('_ndEhrungBlatt')(s) || {}).mitte + '</div>';
      const b = [...platz.querySelectorAll('.eh-ts-b .nw-tz')].map(el => ({k:el.className,
        licht:getComputedStyle(el, '::after').animationName, ton:getComputedStyle(el.querySelector('.nw-ic')).color}));
      platz.remove();
      return {brk:!!(karte && karte.querySelector('.nf-brk-m')), z, b};
    });
      const [g, v, r] = hochZeile.z, [bg, bv, br] = hochZeile.b;
      ok(!hochZeile.brk && hochZeile.z.length === 3 && /hoch/.test(g.k) && g.licht === 'nfSweep' && /247, 207, 74/.test(g.ton)
         && /hoch/.test(v.k) && v.licht === 'nfSweep' && /164, 138, 196/.test(v.ton) && !/hoch/.test(r.k) && r.licht === 'none',
         'Auf der Ehrung trägt die legendäre Zeile Gold und Licht, die erste volle Stufe Violett und Licht, ein Grad nichts, und die Karte keinen Balken: ' + JSON.stringify(hochZeile.z));
      ok(hochZeile.b.length === 3 && bg.licht === 'nfSweep' && /247, 207, 74/.test(bg.ton) && bv.licht === 'nfSweep' && /164, 138, 196/.test(bv.ton)
         && br.licht === 'none', 'Im Blatt der Ehrung dieselben Zeilen hervorgehoben: ' + JSON.stringify(hochZeile.b));
    }
    // Der Reiter „Woche" steht immer da und sieht aus wie die übrigen; nur
    // die Karte des Player of the Week zählt die Spieltage, solange die Woche
    // nicht zählt [§C28]. Bei 320 px gemessen: das Wort liegt frei im Knopf,
    // und alle Knöpfe sind gleich breit, sonst steht der Schlitten neben dem
    // gewählten.
    await page.setViewportSize({width:320, height:740});
    const wochenReiter = [];
    for(const n of [0, 1, 2]) for(const per of ['season', 'week']) wochenReiter.push(await page.evaluate(([n, per]) => {
      const K = window.__perfEval;
      K(`closeSheet(true);window.__wr=window.__wr||{m:matches,per:period,tab,sicht:ligaSicht,sid:ligaSeasonId};(()=>{
        const w0=wochenBeginn(new Date()).getTime(), alt=__wr.m.filter(m=>mts(m)<w0), neu=[];
        for(let i=0;i<${n};i++) alt.slice(-3).forEach((m,j)=>{const d=new Date(w0);d.setDate(d.getDate()+i);
          neu.push({...m,id:'wr'+i+j,created_at:new Date(d.getTime()+60000*(j+1)).toISOString()});});
        matches=alt.concat(neu);invalidateCache();tab='ranking';ligaSicht='spieler';ligaSeasonId=null;period='${per}';render();})();0`);
      const b = document.querySelector('#main [data-period="week"]'); if(!b) return {n, per, da:false};
      const k = b.getBoundingClientRect(), w = document.createRange(); w.selectNode(b.firstChild);
      const t = w.getBoundingClientRect();
      return {n, per, da:true, an:b.classList.contains('on'), nurWort:b.innerHTML === 'Woche',
        gleich:[...b.parentElement.children].every(x => Math.abs(x.getBoundingClientRect().width - k.width) < .5),
      innen:t.left >= k.left + 2 && t.right <= k.right - 2,
        karte:(document.querySelector('#main .nw-hero:not(.gold)') || {innerText:''}).innerText.replace(/\s+/g, ' ')};
    }, [n, per]));
    await page.evaluate(() => { const K = window.__perfEval;
      K('matches=__wr.m;period=__wr.per;tab=__wr.tab;ligaSicht=__wr.sicht;ligaSeasonId=__wr.sid;delete window.__wr;invalidateCache();render();0'); });
    ok(wochenReiter.every(w => w.da && w.innen && w.gleich && w.an === (w.per === 'week') && w.nurWort
      && (w.per !== 'week' || w.karte.includes(w.n + ' von 2 Spieltagen') === w.n < 2)),
      `Der Reiter „Woche" steht bei 320 px immer da, so breit wie die übrigen und nur als Wort; bis die Woche zählt, nennt die Karte die Spieltage: ${JSON.stringify(wochenReiter)}`);

    // ── Das Titelband sagt seine Herkunft erst auf Tippen [§C39] ───────────
    // Unter dem Band stand immer „NOVEMBER 2026", ohne zu sagen, was in dem
    // Monat war. Jetzt trägt der Kopf nur den Beinamen; wer ihn nicht kennt,
    // tippt darauf. Kein Pfeil und kein Zeigefinger kündigt es an.
    const titelBand = [];
    for(const id of JSON.parse(await K(`JSON.stringify(players.filter(p => playerTitleBadge(p.id)).slice(0, 2).map(p => p.id))`))){
      await page.setViewportSize({width:360, height:800});
      await K(`closeSheet(true);showPlayer('${id}');0`);
      await page.waitForTimeout(700);
      const lage = () => page.evaluate(() => {
        const z = document.querySelector('#sheet .pp-title-row'), b = z.querySelector('.pp-banner'), a = z.querySelector('.pp-title-auf');
        if(!a) return {};
        const c = getComputedStyle(a);
        return {hoch:Math.round(a.getBoundingClientRect().height), sicht:c.visibility, text:a.innerText.replace(/\s+/g, ' ').trim(),
          auf:b.getAttribute('aria-expanded'), knopf:b.tagName, zeiger:getComputedStyle(b).cursor, zeichen:b.querySelectorAll('svg').length};
      });
      // Bis die Bewegung wirklich zu Ende ist: unter Last lief sie nach einer
      // festen Wartezeit noch, und das Fach war zu, aber noch „visible".
      const tippen = () => page.evaluate(async () => {
        const r = () => new Promise(f => requestAnimationFrame(f));
        document.querySelector('#sheet .pp-banner').click(); await r(); await r();
        const a = document.querySelector('#sheet .pp-title-auf');
        await Promise.all((a ? a.getAnimations() : []).map(x => x.finished.catch(() => 0))); await r();
      });
      const zu = await lage(); await tippen(); const auf = await lage(); await tippen(); const wieder = await lage();
      titelBand.push({zu, auf, wieder});
    }
    await K('closeSheet(true);0');
    ok(titelBand.length === 2 && titelBand.every(b => b.zu.hoch === 0 && b.zu.sicht === 'hidden' && b.zu.auf === 'false' && b.zu.zeichen === 1
      && b.zu.knopf === 'BUTTON' && b.zu.zeiger === 'default' && b.auf.hoch > 20 && b.auf.auf === 'true' && /^Chronik aus \p{L}+ \d{4} „.+“/iu.test(b.auf.text)
      && b.wieder.hoch === 0 && b.wieder.sicht === 'hidden'),
      'Das Titelband im Profil zeigt nur den Beinamen; ein Tippen nennt Monat und Chronik, ein zweites schließt, und kein Zeichen kündigt es an: ' + JSON.stringify(titelBand));
    // ── Jede Aufschrift bei 360 px in ihrem Kasten ─────────────────────────
    // Zwei gleiche Hälften im Fuß brachen „Zum Saison-Rückblick" um und ließen
    // „Zum Positionsverlauf" aus dem Knopf laufen; „Johannes" stand in den
    // Kacheln der Awards als „Johan-nes".
    const form = await page.evaluate(() => {
      const E = window.__perfEval, feld = document.createElement('div');
      feld.style.cssText = 'position:fixed;left:0;top:0;width:270px;visibility:hidden';
      document.body.appendChild(feld);
      const zeilen = n => { const g = document.createRange(); g.selectNodeContents(n);
        return new Set([...g.getClientRects()].filter(x => x.width > .5).map(x => Math.round(x.top / 4))).size; };
      const fuss = ['Zum Saison-Rückblick', 'Zum Positionsverlauf', 'Zur Rangliste der Duos', 'Zur Chronik'].map(l => {
        feld.innerHTML = E('blattFussHtml')([{label:l, ic:'verlauf', prim:true}, {label:'Schließen', zu:true}]);
        const kn = [...feld.querySelectorAll('.btn')], a = kn[0].getBoundingClientRect(), t = document.createRange();
        t.selectNode(kn[0].lastChild); const w = t.getBoundingClientRect(), i = kn[0].querySelector('svg').getBoundingClientRect();
        return {l, zeilen:Math.max(...kn.map(b => zeilen(b.lastChild))), frei:Math.round(Math.min(i.left - a.left, a.right - w.right)),
          zeichen:Math.round(w.left - i.right), reihe:Math.abs(a.top - kn[1].getBoundingClientRect().top) < 2,
          breit:Math.abs(feld.getBoundingClientRect().right - kn[1].getBoundingClientRect().right) < 2};
      });
      feld.remove();
      return fuss;
    });
    ok(form.every(x => x.zeilen === 1 && x.frei >= 8 && x.zeichen >= 4 && x.zeichen <= 10 && x.breit) && form[3].reihe,
      'Die Knöpfe im Fuß eines Blatts stehen einzeilig, mit dem Zeichen am Wort, und füllen die Breite; zwei kurze teilen sich die Zeile: ' + JSON.stringify(form));
    await K(`tab='awards';awView='awards';render();0`);
    await page.waitForTimeout(150);
    const kacheln = await page.evaluate(() => [...document.querySelectorAll('#main .aw-trophy:not(.gross) .aw-t-name')].map(e => {
      const paar = /&/.test(e.textContent), alt = e.innerHTML;
      e.textContent = paar ? 'Johannes & Stefan' : 'Johannes';
      const n = e.firstChild, w = [...n.textContent.matchAll(/\p{L}{4,}/gu)].map(m => { const g = document.createRange();
        g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); return new Set([...g.getClientRects()].map(x => Math.round(x.top))).size; });
      const c = e.closest('.aw-trophy').getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e);
      const r = {ganz:w.every(x => x === 1), innen:g.getBoundingClientRect().right <= c.right - 6};
      e.innerHTML = alt; return r;
    }));
    ok(kacheln.length > 8 && kacheln.every(x => x.ganz && x.innen),
      'Ein Name mit acht Buchstaben steht in jeder Kachel der Awards ungetrennt: ' + JSON.stringify(kacheln.filter(x => !x.ganz || !x.innen).length + ' von ' + kacheln.length));

  } finally { await browser.close(); }
  console.log(fails ? `\n${fails} von ${checks} CHECKS FEHLGESCHLAGEN` : `\nALLE ${checks} CHECKS BESTANDEN`);
  process.exit(fails ? 1 : 0);
})();
