// ╔═══ §5.4 ─── VIEW: TEAMS ────────────────────────────────────────────╗
//     Team-Tab mit Team-Statistiken und Top-Teams.
// ╚═════════════════════════════════════════════════════════════════════════╝
// Ab wie vielen gemeinsamen Sätzen ein Duo in der Liste steht. Ein Duo
// kommt im Monat auf vier bis acht; mit weniger als fünf stünde dort
// jedes Paar nach einem einzigen Match.
const DUO_MIN = 5;
function vTeams(nurErgebnis=false){
  // Ein Duo mit einem Ruheständler spielt nie wieder [§C40]: es steht nicht
  // in der Liste der aktiven Liga, sondern am Ende in einer Zeile, die
  // aufklappt. Ein Duo mit einem ausgeblendeten Spieler steht nirgends.
  const T0=teamStats().filter(t=>t.g>=DUO_MIN);
  const T=T0.filter(t=>t.ids.every(id=>ligaAktiv(id)));
  const ruheT=T0.filter(t=>t.ids.every(id=>sichtbar(id))&&t.ids.some(id=>imRuhestand(id)));
  if(!T.length&&!ruheT.length){
    // „Noch nicht genug Daten" sagte nicht, wie viel genug ist und was dann
    // kommt.
    const html=duosKarteHtml(emptyState('handshake', `Noch kein Duo mit ${DUO_MIN} gemeinsamen Sätzen.`));
    // Die Unterzeile nennt Zahl und Zeitraum, die Schwelle steht fett in der
    // Erklärkarte darunter: sie stand sonst dreimal auf einem Bildschirm.
    return nurErgebnis?{kopf:'Über alle Saisons',html,ruhe:''}:`<div class="view-head"><h2>Teams ${hilfeKnopf('teams')}</h2><p>Über alle Saisons</p></div>${html}`;
  }
  const showBest=teamView!=='worst';
  
  // ═══ SORTIERUNG BASIEREND AUF teamSort VARIABLE ═══
  const ordnen=T=>{
  let sorted;
  if(teamSort==='wr'){
    // Standard: nach Siegquote
    sorted=[...T].sort((a,b)=>(b.w/b.g)-(a.w/a.g)||(b.gf-b.ga)-(a.gf-a.ga)||b.g-a.g);
  } else if(teamSort==='gd'){
    // Nach Torbilanz je Partie, wie in Gesamt: als Summe stand vorn, wer
    // am häufigsten zusammen gespielt hatte.
    sorted=[...T].sort((a,b)=>(b.gf-b.ga)/b.g-(a.gf-a.ga)/a.g||(b.w/b.g)-(a.w/a.g)||b.g-a.g);
  } else if(teamSort==='elo'){
    // Nach gesamtem Elo-Zuwachs (über alle Saisons hinweg)
    const gSim=getGlobalSim();
    sorted=[...T].sort((a,b)=>{
      const keyA=paarKey(a.ids[0], a.ids[1]);
      const keyB=paarKey(b.ids[0], b.ids[1]);
      const eloA=gSim.teamElo[keyA]||0;
      const eloB=gSim.teamElo[keyB]||0;
      return eloB-eloA || (b.w/b.g)-(a.w/a.g) || (b.gf-b.ga)-(a.gf-a.ga);
    });
  }
 else {
    // Fallback
    sorted=[...T].sort((a,b)=>(b.w/b.g)-(a.w/a.g)||(b.gf-b.ga)-(a.gf-a.ga)||b.g-a.g);
  }
  
  return sorted;
  };
  const sorted=ordnen(T);
  const arr=showBest?sorted:[...sorted].reverse();


  // Top-3 Akzente (Gold/Silber/Bronze) — Border + Rang-Kachel-Hintergrund
  // Dieselben drei Metalle wie in der Rangliste [§C26]: Gold, Silber, Bronze.
  // Platz 3 trug vorher Orange — das gehört jetzt allein der Siegesserie.
  const TOP=[
    {border:'rgba(247,207,74,.45)', bg:'#f7cf4a', fg:'#1d1700'},
    {border:'rgba(194,201,208,.38)',bg:'#C2C9D0', fg:'#1a1f1c'},
    {border:'rgba(192,132,87,.36)', bg:'#C08457', fg:'#241205'}
  ];

  const pm=pmap();
  const avPair=(idA,idB)=>{
    const a=pm[idA], b=pm[idB];
    const one=(p,offset)=>{
      if(!p) return `<div style="width:32px;height:32px;border-radius:50%;background:var(--surface3);border:2px solid var(--surface);${offset?'margin-left:-9px':''}"></div>`;
      const em=p.avatar_id?avatarEmoji(p.avatar_id):null;
      if(em) return `<div style="width:32px;height:32px;border-radius:50%;background:var(--surface3);display:grid;place-items:center;font-size:15px;border:2px solid var(--surface);${offset?'margin-left:-9px':''}">${em}</div>`;
      return `<div style="width:32px;height:32px;border-radius:50%;background:${avColor(p.id)};display:grid;place-items:center;font-size:11px;font-family:'Archivo Black',sans-serif;color:#080b10;border:2px solid var(--surface);${offset?'margin-left:-9px':''}">${esc(initials(p.name))}</div>`;
    };
    return `<div style="display:flex;align-items:center;flex-shrink:0">${one(a,false)}${one(b,true)}</div>`;
  };

  const gSim=getGlobalSim();

  // Dezente Team-/Spieler-Suche: filtert das aktuelle (sortierte) Feld nach
  // Spielername ODER kombiniertem Team-Namen. Beim Suchen keine Top-3-Medaillen.
  const _tq = (teamSearch||'').trim().toLowerCase();
  // Tokenisierte Suche: „&" und Leerzeichen trennen die Terme, Reihenfolge egal.
  // Dadurch findet „Leon & Martin", „Martin & Leon", „Leon Martin" und „Martin Leon"
  // dasselbe Duo. Jeder Term muss auf mind. einen der beiden Spielernamen passen.
  const _tqTokens = _tq.split(/[\s&]+/).filter(Boolean);
  const filtern = list => _tqTokens.length
    ? list.filter(t => {
        const names = t.ids.map(id => ((pm[id]&&pm[id].name)||'').toLowerCase());
        return _tqTokens.every(tok => names.some(nm => nm.includes(tok)));
      })
    : list;
  const arrF = filtern(arr);

  // `ohneRang` für die Duos mit Karriereende: kein Platz, kein Metall.
  const zeile=(t,i,ohneRang)=>{
    const wr=Math.round(t.w/t.g*100);
    const gd=t.gf-t.ga;
    const keyTeam=paarKey(t.ids[0], t.ids[1]);
    
    // ═══ DYNAMISCHE HAUPTMETRIK BASIEREND AUF teamSort ═══
    // Grün und Rot heißen Richtung [§C25]: Game-Bilanz und Elo-Zuwachs haben
    // eine, eine Siegrate hat keine. Die trägt deshalb Tinte — und Gold, wenn
    // sie dem ersten Platz gehört (weiter unten über TOP[]).
    let mainValue, mainColor;
    if(teamSort==='wr'){
      mainValue=wr+'\u00A0%';
      mainColor='var(--ink)';
    } else if(teamSort==='gd'){
      // Der Schnitt steht rechts, die Summe bleibt in der Zeile darunter.
      mainValue=AW_WERT.plusMinus.z({v:gd/t.g});
      mainColor=gd>=0?'var(--acid)':'var(--red)';
    } else if(teamSort==='elo'){
      const eloGainTotal=Math.round(gSim.teamElo[keyTeam]||0);
      mainValue=(eloGainTotal>=0?'+':'−')+Math.abs(eloGainTotal);
      mainColor=eloGainTotal>=0?'var(--acid)':'var(--red)';
    }

    
    const isTop=showBest&&i<3&&!_tq&&!ohneRang;
    const top=isTop?TOP[i]:null;
    const borderColor=top?top.border:'var(--line)';
    const rankBlock=ohneRang?'':top
      ? `<div style="width:24px;height:24px;border-radius:8px;background:${top.bg};color:${top.fg};display:grid;place-items:center;font-family:'Archivo Black',sans-serif;font-size:12px;flex-shrink:0">${i+1}</div>`
      : `<div style="width:24px;text-align:center;font-family:'Archivo Black',sans-serif;font-size:14px;color:var(--faint);flex-shrink:0">${i+1}</div>`;
    
    // Die Bilanz als Balken: Siege links in Grün, Niederlagen rechts in Rot
    // [§C25]. Die Zeile nannte „26–4" als Zahl, und ob ein Duo knapp oder
    // klar vorn liegt, musste man ausrechnen — die Ranglistenzeile der
    // Spieler zeigt dasselbe seit jeher als Balken [§C27].
    // Eine negative Bilanz trägt das Minuszeichen wie jede Elo-Änderung der
    // App; mit dem Bindestrich stand „-3“ schmaler und tiefer als „+3“.
    // Gleichstand ist ±0 und nicht „+0“, ein einzelnes Game steht in der
    // Einzahl: die Zeile las „+0 Games“ und „−1 Games“.
    return `<div class="rrow tm-row${top ? ' tm-top' : ''}" data-team="${esc(t.ids.join('|'))}" style="--tm-rand:${borderColor}">
      <div class="tm-zeile">
        ${rankBlock}
        ${avPair(t.ids[0],t.ids[1])}
        <div class="tm-mitte">
          <div class="tm-name">${esc(t.ids.map(pname).join(' & '))}</div>
          <div class="tm-bil num">${t.w}–${t.g-t.w} · ${gd>0?'+':gd<0?'−':'±'}${Math.abs(gd)} ${Math.abs(gd) === 1 ? 'Game' : 'Games'}</div>
          <div class="tm-bar"><i style="width:${(t.w/t.g*100).toFixed(1)}%"></i></div>
        </div>
        <div class="tm-wert" style="color:${i===0&&isTop&&teamSort==='wr'?'var(--gold)':mainColor}">${mainValue}</div>
      </div>
    </div>`;
  };
  const rows=arrF.map((t,i)=>zeile(t,i,false)).join('');
  // Dieselbe Ordnung und dieselbe Suche wie die Liste darüber.
  const ruheF=filtern(showBest?ordnen(ruheT):[...ordnen(ruheT)].reverse());
  const ruhe=ruheF.length?`<div class="rlist">${ruheF.map((t,i)=>zeile(t,i,true)).join('')}</div>`:'';


  const ergebnis={kopf:`${arrF.length} Duo${arrF.length===1?'':'s'}${_tq?' gefunden':' über alle Saisons'}`,
    html:arrF.length ? `<div class="rlist">${rows}</div>` : emptyState('search','Kein Duo gefunden.'),
    ruhe, ruheZahl:ruheF.length};
  // Die Suche zeichnet nur die Ergebnisse. Keine zweite Filter-/Sortierformel
  // und kein Ersetzen des Eingabefelds samt Fokus, Cursor oder IME-Komposition.
  if(nurErgebnis) return ergebnis;
  return `
    <div class="view-head"><h2>Teams ${hilfeKnopf('teams')}</h2><p id="teamCount">${ergebnis.kopf}</p></div>
    ${duosKarteHtml('')}
    ${einblickHtml('netz', `ab ${DUO_MIN} Sätzen`)}
    <div class="search">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
        <circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>
      </svg>
      <input type="text" id="teamSearch" placeholder="Spieler oder Team suchen…" value="${esc(teamSearch)}">
    </div>
    <div class="ui-switch">
      <button data-teamtoggle="best" class="${showBest?'on':''}">${svgI('trendUp')}Beste</button>
      <button data-teamtoggle="worst" class="${!showBest?'on':''}">${svgI('trendDown')}Schlechteste</button>
    </div>
    <div class="ui-tabs">
      <button data-teamsort="wr" class="${teamSort==='wr'?'on':''}">Siegquote</button>
      <button data-teamsort="gd" class="${teamSort==='gd'?'on':''}">Game-Bilanz</button>
      <button data-teamsort="elo" class="${teamSort==='elo'?'on':''}">Elo-Zuwachs</button>
    </div>
    <div id="teamResults">${ergebnis.html}</div>
    ${ruheT.length ? `<div class="ruhe-ende">${einblickHtml('ruhe_teams', ruheT.length === 1 ? 'ein Duo' : ruheT.length + ' Duos')}</div>` : ''}`;
}


// ╔═══ §5.5 ─── VIEW: HISTORY (Match-Liste mit Filter) ─────────────────╗
//     Filterbar nach Spieler. Zeigt Badge-Chips pro Match.
// ╚═════════════════════════════════════════════════════════════════════════╝
// Die Erklärkarten von Teams und Verlauf stehen auch über einer vollen
// Liste, bis sie geschlossen werden [§C27]: wer neu dazukommt, findet die
// Liga voller Sätze vor. Ein Titel, eine Karte — geschlossen bleibt sie zu.
// Beide haben den Aufbau aller Erklärkarten [§C27]: was, ab wann (fett),
// was ein Tippen öffnet. Der Verlauf hat keine Schwelle.
function duosKarteHtml(ersatz){
  return vorschauHtml('handshake','Die Duos der Liga',
    `Die Duos der Liga über alle Saisons, mit Bilanz und Elo. Ein Duo zählt ab <b>${DUO_MIN} gemeinsamen Sätzen</b>. Ein Tippen öffnet die gemeinsame Bilanz.`,
    null, '', ersatz);
}
function verlaufKarteHtml(ersatz){
  return vorschauHtml('verlauf','Der Verlauf',
    'Alle Sätze der Liga, der neueste zuerst. Ein Tippen öffnet den Satz. Dort lässt er sich auch bearbeiten oder löschen.',
    null, '', ersatz);
}
function vHistory(){
  if(!matches.length)return `<div class="view-head"><h2>Verlauf ${hilfeKnopf('verlauf')}</h2><p>0 Sätze</p></div>${verlaufKarteHtml(emptyState('verlauf', 'Noch kein Satz eingetragen.'))}`;
  let list=[...matches].reverse();
  if(histFilter!=='all')
    list=list.filter(m=>[m.a1,m.a2,m.b1,m.b2].includes(histFilter));
  
  // ═══ PAGINIERUNGSLOGIK ═══
  const ITEMS_PER_PAGE = 20; // Anzahl der Matches pro Seite
  const currentPage = _histPage; // Nutze die globale Variable
  const totalPages = Math.ceil(list.length / ITEMS_PER_PAGE);
  const paginatedList = list.slice(currentPage * ITEMS_PER_PAGE, (currentPage + 1) * ITEMS_PER_PAGE);
  
  const opts=`<option value="all">Alle Spieler</option>`+
    [...players].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${p.id}" ${histFilter===p.id?'selected':''}>${esc(p.name)}</option>`).join('');
  
  // ── Die Partie im Verlauf [§C27] ─────────────────────────────────
  // Beide Teams standen weiß und fett nebeneinander, der Stand grau in der
  // Mitte: wer gewonnen hat, sah man erst an den Zahlen darunter. Die Regel
  // `.mteam .won` suchte ein Kind und traf nie — die Klasse sitzt an
  // `.mteam` selbst. Jetzt stehen Gesichter vor den Namen, der Sieger hell,
  // der Verlierer leise, und im Stand leuchtet die Zahl des Siegers. Die
  // Partien eines Tages stehen unter einem Tageskopf mit ihrer Zahl, wie im
  // Feed, und die Zeile nennt nur noch die Uhrzeit. Die Gestaltung liegt im
  // CSS; im Markup standen die Marken der Auszeichnungen als Inline-Stil
  // [§C31].
  const proTag={};
  list.forEach(m=>{const k=tagKey(mts(m));proTag[k]=(proTag[k]||0)+1;});
  let tagVorher=null;
  const rows=paginatedList.map(m=>{
    const aWon=m.winner==='A';
    const team=(ids,w,r)=>`<div class="mteam${r?' r':''} ${w?'won':'lost'}"><span class="mteam-av">${ids.map(id=>{const p=pmap()[id];return p?avHtml(p,'',{}):'';}).join('')}</span>`
      +`<span class="mteam-n">${esc(pname(ids[0]))} & ${esc(pname(ids[1]))}</span></div>`;
    const dl=ids=>ids.map(id=>{const d=(m.deltas||{})[id]||0;
      return `<span><b>${esc(pname(id))}</b> <span class="delta-v ${d>=0?'pos':'neg'}">${Math.round(d)>=0?'+':'−'}${Math.abs(Math.round(d))}</span></span>`;}).join('');
    // Jede Auszeichnung des Satzes mit dem, der sie bekam, wie in der
    // Kicker-Liga. Vorher standen hier nur die seltenen, gebündelt und
    // höchstens drei: fast jede Auszeichnung eines Satzes ist gewöhnlich
    // (Zielarbeit, Überholt, Klarer Sieg), und unter Sätzen mit vier
    // Auszeichnungen stand nichts.
    const earned=badgesEarnedInMatch(m.id);
    // Eine Marke je Spieler mit allen Zeichen darin. Mit einer Marke je
    // Auszeichnung stand derselbe Name bis zu dreimal nebeneinander, und die
    // Reihe brach in eine zweite Zeile.
    const jeKopf=new Map();
    earned.forEach(e=>{const l=jeKopf.get(e.playerId);if(l)l.push(e.badge);else jeKopf.set(e.playerId,[e.badge]);});
    // Am letzten Satz eines Matches über mehrere Sätze [§1.3] steht dessen
    // Stand; die Sätze davor stehen wie jeder andere.
    const bg=begegnungAm(m);
    // Ein Match ohne Sieger (1:1, 2:2 in Sätzen) trägt seinen Stand
    // auch, als Unentschieden: ohne ihn stand am vierten Satz nichts, und
    // das Match sah aus wie vier einzelne Sätze.
    const matchChip=bg.n>1&&bg.winner?`<span class="mrow-match">${svgI(bg.wende?'wende':'padelBall')}Match ${Math.max(bg.setsA,bg.setsB)}:${Math.min(bg.setsA,bg.setsB)}${bg.wende?' · Wende':bg.doppelBagel?' · Doppel-Bagel':''}</span>`
      :bg.n>1&&bg.setsA===bg.setsB&&bg.setsA>0?`<span class="mrow-match">${svgI('padelBall')}Match ${bg.setsA}:${bg.setsB} · unentschieden</span>`:'';
    // Das Match steht in einer eigenen Zeile über den Auszeichnungen: in
    // derselben Reihe lief es als erste Pille zwischen den Namen mit und
    // brach bei vielen Auszeichnungen mitten in die zweite Zeile.
    const badgeChips=(matchChip?`<div class="mrow-bd mrow-mz">${matchChip}</div>`:'')
      +(earned.length?`<div class="mrow-bd">${[...jeKopf].map(([pid,bs])=>
      `<span title="${esc(bs.map(b=>b.name).join(', '))}">${bs.map(b=>badgeIc(b,'12px')).join('')}<span>${esc(pname(pid).split(' ')[0])}</span></span>`
    ).join('')}</div>`:'');
    const k=tagKey(mts(m));
    const kopf=k!==tagVorher?`<div class="mtag"><b>${esc(datumFmt(mts(m),'wt'))}</b><span>${esc(datumFmt(mts(m),'tm'))}</span>`
      +`<em class="num">${proTag[k]} ${proTag[k]===1?'Satz':'Sätze'}</em></div>`:'';
    tagVorher=k;
    return `${kopf}<div class="mrow" data-match="${m.id}">
      <div class="mrow-top">
        ${team([m.a1,m.a2],aWon,false)}
        <div class="mscore num${aWon?'':' re'}" style="--n:${Math.round(100*m.games_a/((m.games_a+m.games_b)||1))}"><em class="${aWon?'w':''}">${m.games_a}</em><i>:</i><em class="${aWon?'':'w'}">${m.games_b}</em></div>
        ${team([m.b1,m.b2],!aWon,true)}
      </div>
      <div class="mrow-bot"><div class="mdeltas">${dl([m.a1,m.a2,m.b1,m.b2])}</div></div>
      ${badgeChips}
      <div class="mrow-bot mrow-fuss"><span>${datumFmt(mts(m),'uhr')}</span>
        <span data-delmatch="${m.id}" class="mrow-edit">${svgI('edit')} bearbeiten</span></div>
    </div>`;
  }).join('');

  // ═══ PAGINIERUNGS-CONTROLS ═══
  const paginationControls = totalPages > 1 ? `
    <div style="display:flex;align-items:center;gap:8px;margin-top:16px;padding-bottom:20px;width:100%">
      <button class="btn ghost sm" id="prevPageBtn" style="flex:1;min-width:0;padding:10px 8px;white-space:nowrap" ${currentPage===0?'disabled':''}>← Vorher</button>
      <div style="flex-shrink:0;color:var(--muted);font-size:11px;font-family:'Sometype Mono',monospace;text-align:center;padding:0 2px;white-space:nowrap">
        <b style="color:var(--ink)">${currentPage+1}</b> / <b style="color:var(--ink)">${totalPages}</b>
      </div>
      <button class="btn ghost sm" id="nextPageBtn" data-historymax="${totalPages-1}" style="flex:1;min-width:0;padding:10px 8px;white-space:nowrap" ${currentPage>=(totalPages-1)?'disabled':''}>Weiter →</button>
    </div>
  ` : '';

  return `
    <div class="view-head"><h2>Verlauf ${hilfeKnopf('verlauf')}</h2><p>${tausender(list.length)} Sätze</p></div>
    ${verlaufKarteHtml('')}
    <div class="search" style="margin-bottom:14px">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z"/></svg>
      <select id="histSel" style="padding-left:40px">${opts}</select>
    </div>
    ${list.length?`<div class="mlist">${rows}</div>${paginationControls}`:emptyState('search','Kein Satz mit diesem Spieler.')}`;
}


// ╔═══ §5.6 ─── VIEW: MATCH-EINGABE ────────────────────────────────────╗
//     Aufstellung auf dem Court + Satz-Eingabe für ein neues Match.
// ╚═════════════════════════════════════════════════════════════════════════╝
// Der Entwurf eines Matches: vier Plätze (1 links/Revés, 2 rechts/Drive),
// ob ein Team von Hand getauscht wurde, und die Sätze [§5.6b].
function matchLeer(){ return {A1:'',A2:'',B1:'',B2:'',fixA:false,fixB:false,...satzStart()}; }
let M=matchLeer();
function vMatch(){
  const slot=(t,n)=>{
    const key=t+n;
    const sel=M[key]?pmap()[M[key]]:null;
    const seite=SLOT_SEITE[n];
    return `<div class="slot ${seite}"><div class="slot-seite">${svgI(seite==='drive'?'posDrive':'posReves')}${SEITE_LANG[seite]}</div>
      <div class="combo">
      <input type="text" data-combo="${key}" placeholder="Spieler…" autocomplete="off"
        value="${sel?esc(sel.name):''}" class="${sel?'filled':''}">
      <div class="combo-list" data-combolist="${key}"></div>
    </div></div>`;
  };
  const haelfte=t=>`<div class="team-block ${t}"><div class="team-label">Team ${t} <span class="tag" id="avg${t}"></span>
      <button class="seiten-tausch" data-tausch="${t}" title="Seiten tauschen" aria-label="Seiten von Team ${t} tauschen">${svgI('sideSwap')}</button></div>
      <div class="court-h">${slot(t,1)}${slot(t,2)}</div></div>`;
  return `
    <div class="view-head"><h2>Sätze eintragen ${hilfeKnopf('eingabe')}</h2><p>Aufstellen, Sätze eintragen, speichern</p></div>
    <div class="builder court">
      ${haelfte('A')}
      <div class="netz-mitte court-netz"><span class="line"></span><span class="netz-wort">NETZ</span><span class="line"></span></div>
      ${haelfte('B')}
    </div>
    <div id="chanceSlot"></div>
    <div id="satzSlot" class="score-board saetze">${satzEditorHtml(M)}</div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin:-4px 0 10px;gap:8px">
      <button class="btn ghost" id="addPlayerBtn" style="width:auto;flex-shrink:0;padding:8px 14px;font-size:11px;border-radius:10px">+ Spieler anlegen</button>
      <button class="btn ghost" id="shuffleBtn" style="width:auto;flex-shrink:0;padding:8px 14px;font-size:11px;border-radius:10px">Teams mischen</button>
    </div>
    <div id="mAnschluss"></div>
    <div id="previewSlot"></div>
    <div class="btn-row" style="margin-top:4px">
      <button class="btn ghost sm" id="clearM" style="flex:0 0 38%">Leeren</button>
      <button class="btn" id="saveM" disabled>Speichern</button>
    </div>
    <div class="m-fehlt" id="mFehlt" aria-live="polite"></div>`;
}

// ╔═══ §5.7 ─── VIEW: SETTINGS ─────────────────────────────────────────╗
//     Spieler verwalten, Saison-Recap, App-Reset (hinter Passwort-Lock).
// ╚═════════════════════════════════════════════════════════════════════════╝
function vSettings(){
  // `zeig` ist die Beschriftung, wenn der Regler in anderen Schritten zählt
  // als der Wert: der Zuschlag je Partie stand als „15" da und meint 1,5 Elo.
  // `hint` ist der eine Satz unter dem Regler, was er tut.
  const sl=(id,name,val,min,max,suf,zeig,hint)=>`<div class="slider-wrap">
    <div class="sh"><span class="sn">${name}</span><span class="sv"><span id="${id}v">${zeig==null||zeig===''?val:zeig}</span>${suf||''}</span></div>
    <input type="range" id="${id}" min="${min}" max="${max}" value="${val}">${hint?`<div class="sl-hint">${hint}</div>`:''}</div>`;
  // Jeder Wert der Engine hat einen Regler, gruppiert nach dem, was er
  // bewegt, und je Regler ein Satz, was er tut. Vorher standen neun von
  // neunzehn da und darunter eine lange Erklärkarte; die übrigen wirkten,
  // ohne dass jemand sie sah oder verstellen konnte.
  const pz = v => Math.round(v * 100);
  const c = {
    k:Math.round(cfg.k_factor ?? 32), startElo:Math.round(cfg.start_elo ?? 0),
    eins:pz(cfg.gewicht_eins ?? GEWICHT_STUETZEN_STANDARD.eins), drei:pz(cfg.gewicht_drei ?? GEWICHT_STUETZEN_STANDARD.drei),
    ueber6:pz(cfg.gewicht_ueber6 ?? GEWICHT_JE_GAME_UEBER_6), tb:pz(cfg.tb_ausgleich ?? TIEBREAK_AUSGLEICH),
    winBoost:pz(cfg.win_boost ?? 1.12), movMax:pz(cfg.mov_max_boost ?? 0.4), movDamp:pz(cfg.mov_loss_damp ?? 0.5),
    bonus:Math.round((cfg.match_bonus ?? 1.5) * 10),
    risk:pz(cfg.risk_split ?? 0.6), pos:pz(cfg.pos_swing ?? 0.45),
    npMult:pz(cfg.new_player_mult ?? 1.5), npMidMult:pz(cfg.new_player_mid_mult ?? 1.2),
    vetDamp:pz(cfg.veteran_damp ?? 0.85), expProt:pz(cfg.exp_protect_max ?? 0.1),
    udElo:pz(cfg.underdog_elo_max ?? 0.15), udGames:pz(cfg.underdog_games_max ?? 0.05), lowDamp:pz(cfg.low_elo_loss_damp ?? 0),
  };
  const gruppe = (titel, inhalt) => `<div class="cfg-section-title">${titel}</div><div class="card">${inhalt}</div>`;
  // Die Einstellungen öffnen ohne Passwort: Sicherung, Erklärkarten und der
  // Stand der App gehören jedem Gerät. Nur die Regler der Elo-Formel, das
  // Neuberechnen und das Einblenden schreiben in die Liga und stehen hinter
  // dem Schloss (`settingsUnlocked`, `openSettingsLock`). Vorher führte das
  // Zahnrad direkt zur Passwortabfrage, und wer nur eine Erklärkarte
  // zurückholen oder eine Sicherung speichern wollte, kam nicht hinein.
  const allgemein = `
    <div class="card" style="margin-top:14px">
      <div class="mini-label">Sicherung und Export</div>

      <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
        <button class="btn ghost" id="expXlsxBtn" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px">${svgI('scroll')} Sätze als Excel (.xlsx)</button>
        <button class="btn ghost" id="expSaveBtn" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px">${svgI('sichern')} Sicherung speichern (.json)</button>
        <button class="btn ghost sm" id="expCsvBtn" style="width:100%;font-size:11px">Stattdessen als CSV</button>
      </div>
      <p class="cfg-satz leise" style="margin-top:12px">
        Excel zum Anschauen, die Sicherung zum Wiederherstellen der ganzen Liga.
      </p>
      <div style="height:1px;background:var(--line);margin:14px 0"></div>
      <button class="btn" id="impBackupBtn" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px">${svgI('hochladen')} Datei einspielen</button>
      <p class="cfg-satz leise" style="margin-top:10px">
        .xlsx, .csv oder .json. Nur fehlende Sätze kommen dazu, nichts wird überschrieben.
      </p>
    </div>

    <div class="card" style="margin-top:14px">
      <div class="mini-label">Stand der App</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:10px">
        <div style="font-size:12px;color:var(--ink2);font-family:'Sometype Mono',monospace">${BUILD_VERSION}</div>
        <button class="btn ghost sm" id="forceReloadBtn" style="width:auto;padding:7px 12px;font-size:11px;flex-shrink:0">Neu laden</button>
      </div>
      <p class="cfg-satz leise" style="margin-top:10px">
        Neue Fassungen kommen von selbst. Fehlt etwas, hilft „Neu laden“.
      </p>
    </div>
    ${/* Die Erklärkarten: wer eine geschlossen hat, holt sie hier zurück.
          Nur dieses Gerät, nichts in der Liga. Der Abschnitt hieß hier
          „Hinweise" und stand nur, solange eine geschlossen war: wer die
          Karten wieder suchte, fand ihn nicht, und dieselbe Sache hatte in
          den beiden Ligen zwei Namen. */ ''}
    <div class="card" style="margin-top:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
        <div><div class="mini-label">Erklärkarten</div>
          <div style="font-size:12px;color:var(--muted);margin-top:6px" id="hinweiseZahl">${hinweiseWeg().size
            ? (hinweiseWeg().size === 1 ? 'Eine' : hinweiseWeg().size) + ' auf diesem Gerät geschlossen'
            : 'Alle werden gezeigt'}</div></div>
        <button class="btn ghost sm" id="hinweiseZurueckBtn" style="width:auto;padding:7px 12px;font-size:11px;flex-shrink:0" ${hinweiseWeg().size?'':'disabled'}>Alle wieder zeigen</button>
      </div>
    </div>
`;
  const tuer = `
    <div class="card cfg-tuer" style="margin-top:14px">
      <div class="mini-label">Feintuning</div>
      <p class="cfg-satz leise" style="margin-top:8px">Die Regler der Elo-Formel. Sie gelten für die ganze Liga und brauchen das Passwort.</p>
      <button class="btn ghost" id="feintuningBtn" style="margin-top:12px;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px">${svgI('lock')} Feintuning öffnen</button>
    </div>`;
  return `
    <div class="view-head"><h2>Einstellungen</h2></div>
    ${allgemein}
    ${settingsUnlocked ? `    <div class="view-head cfg-abschnitt" id="feintuning"><h2>Feintuning</h2><p>Wie Siege und Niederlagen die Elo verändern</p></div>
    ${gruppe('Grundwerte',
      sl('cfgK','Tempo',c.k,8,64,'','','Wie stark ein Satz die Elo verändert.')
      + sl('cfgStartElo','Start-Elo',c.startElo,0,1000,'','','Damit beginnt jeder eine Saison.'))}
    ${gruppe('Länge des Satzes',
      sl('cfgGewEins','Satz bis 1 Game',c.eins,5,100,' %','','So viel zählt ein Satz, den der Sieger mit 1 Game gewinnt.')
      + sl('cfgGewDrei','Satz bis 3 Games',c.drei,20,100,' %','','So viel zählt ein Satz, den der Sieger mit 3 Games gewinnt. Mit 6 Games zählt er voll.')
      + sl('cfgGewUeber6','Je Game über 6',c.ueber6,0,50,' %','','7:5 und 7:6 dauern länger und bringen so viel mehr, höchstens 150 %.')
      + sl('cfgTbAusgleich','Ausgleich im Tiebreak',c.tb,0,100,' %','','So viel weniger verliert, wer einen Satz über 6 verliert.'))}
    ${gruppe('Ergebnis',
      sl('cfgWinBoost','Mehr für Siege',c.winBoost,100,140,' %','','Ein gewonnener Satz bringt mehr, als ein verlorener kostet.')
      + sl('cfgMovMax','Deutlicher Satz',c.movMax,0,100,' %','','So viel mehr zählt ein 6:0. Bei einem 6:4 ist es fast nichts.')
      + sl('cfgMovDamp','Deutlich verloren',c.movDamp,0,100,' %','','Welcher Teil davon bei einer Niederlage mitzählt.')
      + sl('cfgBonus','Zuschlag je Satz',c.bonus,0,50,' Elo',komma(c.bonus / 10, 1),'Für jeden Satz, gewonnen oder verloren.'))}
    ${gruppe('Partner und Seite',
      sl('cfgRisk','Last des schwächeren Partners',c.risk,0,100,' %','','Neben einem deutlich Schwächeren bewegt sich die Elo weniger, beim Schwächeren mehr.')
      + sl('cfgPos','Ausgleich der Seite',c.pos,0,100,' %','','Auf der schwächeren Seite bringt ein Sieg mehr, und eine Niederlage kostet weniger.'))}
    ${gruppe('Neue und Erfahrene',
      sl('cfgNpMult','Neulinge',c.npMult,100,200,' %','',`Tempo in den ersten ${NEULING_BIS} Sätzen einer Saison.`)
      + sl('cfgNpMidMult','Eingewöhnung',c.npMidMult,100,200,' %','',`Tempo bis zum ${EINGEWOEHNT_BIS}. Satz.`)
      + sl('cfgVetDamp','Spitze',c.vetDamp,50,100,' %','','Tempo ab 400 Elo über dem Start.')
      + sl('cfgExpProt','Schutz für Erfahrene',c.expProt,0,30,' %','','Nach vielen Sätzen in der Saison kostet eine Niederlage weniger.'))}
    ${gruppe('Außenseiter',
      sl('cfgUdElo','Sieg gegen Stärkere',c.udElo,0,100,' %','','Je größer der Elo-Abstand, desto mehr bringt der Sieg. Kostet nie etwas.')
      + sl('cfgUdGames','Weniger gespielt',c.udGames,0,100,' %','','Wer in der Saison weniger Sätze hat als die Gegner, bekommt mehr. Kostet nie etwas.')
      + sl('cfgLowEloLossDamp','Schutz für Schwächere',c.lowDamp,0,100,' %','','Wer unter dem Elo-Schnitt der vier liegt, verliert weniger.'))}
    <div class="card" style="margin-top:14px;border:1px solid rgba(228,242,74,.18);background:linear-gradient(155deg,rgba(228,242,74,.06),var(--surface) 80%)">
      <div class="mini-label" style="color:var(--acid);display:flex;align-items:center;gap:6px">${svgI('info')}Wirkung der Regler</div>
      ${/* Die Absätze der Einstellungen stehen in 13 px wie jeder lange Text:
           in 11 und 12 px wirkten sie auf dem Telefon kleiner als vorher, seit
           der Browser lange Absätze nicht mehr selbst vergrößert. */''}<p style="font-size:13px;color:var(--ink2);line-height:1.55;margin-top:8px">
        Änderungen gelten nur für <b style="color:var(--acid)">neue Sätze</b>. „Alle Sätze neu berechnen“ gilt auch für alte.
        <b style="color:var(--red)">Dabei ändert sich die Elo jedes Satzes.</b>
      </p>
      <button class="btn" id="recalcBtn" style="margin-top:14px;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px">${svgI('neuRechnen')} Alle Sätze neu berechnen</button>
    </div>

    ${players.filter(p=>p.hidden).length?`
    <div class="card" style="margin-top:14px">
      <div class="mini-label">Ausgeblendete Spieler</div>
      <div style="display:flex;flex-direction:column;gap:4px;margin-top:10px">
        ${players.filter(p=>p.hidden).map(p=>`
          <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)">
            <div style="display:flex;align-items:center;gap:10px">
              ${avHtml(p,'width:32px;height:32px;border-radius:9px;font-size:11px')}
              <span style="font-weight:600">${esc(p.name)}</span>
            </div>
            <button data-unhide="${p.id}" class="btn ghost sm" style="width:auto;padding:7px 12px;font-size:11px">Einblenden</button>
          </div>`).join('')}
      </div>
    </div>`:''}

` : tuer}
    `;
}

// ╔═══ §5.8 ─── MATCH PREVIEW & SAVE-LOGIK ─────────────────────────────╗
//     Live-Preview der Elo-Deltas + doSaveMatch() schreibt Match und zeigt
//     Achievement-Toasts (Badge-Trigger via getBadgeEarnedCache).
// ╚═════════════════════════════════════════════════════════════════════════╝
function validM(){ return !_matchFehlt(); }
// Was dem Speichern noch fehlt, als Satz unter dem Knopf. Ein grauer Knopf
// ohne Grund liest sich als Fehler [§6 „Ein leeres Feld liest sich als
// Fehler"].
function _matchFehlt(){
  const ids=[M.A1,M.A2,M.B1,M.B2], n=ids.filter(Boolean).length;
  if(n<4) return n===3 ? 'Noch ein Spieler fehlt.' : `Noch ${4-n} Spieler wählen.`;
  if(new Set(ids).size!==4) return 'Ein Spieler steht doppelt.';
  if(!satzListe(M).length) return 'Mindestens einen Satz eintragen.';
  return satzAuswertung(M).fehler || '';
}
function teamsFromM(){return{teamA:[{id:M.A1,pos:SLOT_SEITE[1]},{id:M.A2,pos:SLOT_SEITE[2]}],
  teamB:[{id:M.B1,pos:SLOT_SEITE[1]},{id:M.B2,pos:SLOT_SEITE[2]}]};}
// Genau das letzte vollständige Eingabeergebnis, keine wachsende Sammlung
// aller getesteten Aufstellungen. Die Rechnung bleibt computeMatch; Chance,
// Vorschau und Speichern lesen dasselbe Ergebnis ohne eigene Elo-Formel.
// Vor dem ersten beendeten Satz rechnet sie mit einem angenommenen 6:4 für
// die Siegchance: die hängt nur an der Aufstellung.
function _matchInputResult(){
  const felder=partieFelder(satzListe(M));
  // Ein Gleichstand (2:2) hat beendete Sätze und rechnet mit ihnen; nur ohne
  // jeden beendeten Satz steht das angenommene 6:4 da.
  if(!felder.winner && !(felder.sets_a + felder.sets_b)) Object.assign(felder, partieFelder([{a:6,b:4,art:'n'}]));
  const key=JSON.stringify([_cache.version,currentSeason().id,M.A1,M.A2,M.B1,M.B2,felder]);
  const memo=_cache._matchInputMemo;
  if(memo && memo.key===key && memo.matches===matches && memo.players===players && memo.cfg===cfg) return memo.result;
  const {teamA,teamB}=teamsFromM();
  const result=computeMatch(teamA,teamB,felder);
  _cache._matchInputMemo={key,matches,players,cfg,result};
  return result;
}
let _matchPreviewPlan=null;
function requestMatchPreview(){
  const slot=document.getElementById('previewSlot'),save=document.getElementById('saveM');
  if(!slot || !save) return;
  // Validität und Zahlen antworten sofort; Wappen und analytische Vorschau
  // höchstens einmal im nächsten Bild, immer für den letzten Eingabestand.
  save.disabled=!!doSaveMatch._busy || !validM();
  const fehlt=document.getElementById('mFehlt'); if(fehlt) fehlt.textContent=_matchFehlt();
  // Ob der Eintrag an die Partie davor anschließt [§5.6b], steht sofort
  // da, und der Knopf darin schaltet es um. Nur neu geschrieben, wenn sich
  // etwas ändert: sonst verlöre der Knopf beim Tippen den Druck.
  const an=document.getElementById('mAnschluss');
  if(an){
    const html=validM()?anschlussHtml(M):'';
    if(an._html!==html){
      an.innerHTML=html; an._html=html;
    }
  }
  if(_matchPreviewPlan && _matchPreviewPlan.slot===slot) return;
  if(_matchPreviewPlan) cancelAnimationFrame(_matchPreviewPlan.frame);
  const plan={slot,frame:0};_matchPreviewPlan=plan;
  plan.frame=requestAnimationFrame(()=>{
    if(_matchPreviewPlan!==plan) return;
    _matchPreviewPlan=null;
    if(document.getElementById('previewSlot')===slot) updatePreview();
  });
}
function updatePreview(){
  if(_matchPreviewPlan){cancelAnimationFrame(_matchPreviewPlan.frame);_matchPreviewPlan=null;}
  const slot = document.getElementById('previewSlot');
  const save = document.getElementById('saveM');
  if(!slot || !save) return;
  const P = pmap();
  const gSim = getGlobalSim();
  const seasonElo = id => gSim.elo[id] ?? cfg.start_elo;

  const setAvg = (el,a,b) => {
    const e = document.getElementById(el);
    if(e && P[a] && P[b]) e.textContent = 'Ø '+Math.round((seasonElo(a)+seasonElo(b))/2)+' (Saison)';
    else if(e) e.textContent = '';
  };
  setAvg('avgA', M.A1, M.A2); setAvg('avgB', M.B1, M.B2);

  const ids = [M.A1,M.A2,M.B1,M.B2].filter(Boolean);
  // Die Siegchance steht, sobald vier verschiedene Spieler aufgestellt sind
  // — nicht erst, wenn das Ergebnis eingetragen ist: beim Aufstellen ist
  // sie die Frage, nach dem Spiel nur noch eine Zahl.
  const chanceSlot = document.getElementById('chanceSlot');
  const aufgestellt=ids.length===4 && new Set(ids).size===4;
  const c=aufgestellt?_matchInputResult():null;
  if(chanceSlot){
    const html=c?_matchChanceHtml(c.expA):'';
    if(chanceSlot._matchChanceHtml!==html){chanceSlot.innerHTML=html;chanceSlot._matchChanceHtml=html;}
  }
  if(new Set(ids).size !== ids.length){
    slot.innerHTML = `<div class="preview" style="color:var(--red);font-size:12px;text-align:center">Ein Spieler steht doppelt.</div>`;
    save.disabled = true; return;
  }
  if(!validM()){slot.innerHTML=''; save.disabled=true; return;}

  const{teamA, teamB} = teamsFromM();
  // Jeder Satz ist eine eigene Rechnung [§3.6]; neben der Summe steht,
  // was jeder Satz gebracht hat, in der Reihenfolge der Eingabe.
  const vz = d => (d>=0?'+':'\u2212') + Math.abs(Math.round(d));
  const line = s => {
    const d = c.res[s.id], je = (c.saetze && c.saetze[s.id]) || [];
    return `<div class="delta-row">
      <span class="dn">${esc(P[s.id].name)}
        <span class="chip ${s.pos}">${s.pos==='drive'?'R':'L'}</span>
      </span>
      ${je.length > 1 ? `<span class="delta-saetze num">${je.map(x =>
        `<i class="${x>=0?'pos':'neg'}">${vz(x)}</i>`).join('')}</span>` : ''}
      <span class="delta-v ${d>=0?'pos':'neg'}">${Math.round(d)>=0?'+':'−'}${Math.abs(Math.round(d))}</span>
    </div>`;
  };
  const n = ((c.saetze && c.saetze[teamA[0].id]) || []).length;
  // Jeder Satz wird eine eigene Partie [§1.3]; die Zahlen davor sind die
  // Elo je Satz, rechts ihre Summe.
  const zusatz = n > 1 ? `${n} Sätze, jeder für sich` : '';
  const titel = 'Elo';
  slot.innerHTML = `<div class="preview">
    <div class="prob-cap">${titel}${zusatz?' · '+zusatz:''}</div>
    <div class="delta-list">
      ${line(teamA[0])}${line(teamA[1])}
      <div class="delta-div"></div>
      ${line(teamB[0])}${line(teamB[1])}
    </div>
  </div>`;
  save.disabled = !!doSaveMatch._busy;
}

// ── Die Siegchance beim Aufstellen [§C27] ────────────────────────────
// Unter dem Court, sobald die vier stehen: die beiden Paare, das Wort
// dazu und der Balken, aus derselben Rechnung, mit der das Match danach
// gewertet wird (`computeMatch`). Das Wort zeigt zum Favoriten.
function _matchChanceHtml(c){
  if(c===undefined){try {c=_matchInputResult().expA;}catch(e){return '';}}
  if(c == null || !isFinite(c)) return '';
  const pA = Math.round(c * 100), pB = 100 - pA;
  const wort = chanceWort(Math.max(c, 1 - c));
  const mitte = wort === 'Favorit' ? (c >= .5 ? '← Favorit' : 'Favorit →') : wort;
  return `<div class="m-chance"><div class="m-ch-r">${rcpPaarHtml([M.A1, M.A2], 26)}`
    + `<span class="m-ch-w">${esc(mitte)}</span>${rcpPaarHtml([M.B1, M.B2], 26)}</div>`
    + `<div class="prob"><div class="pa" style="width:${pA}%">${pA} %</div><div class="pb" style="width:${pB}%">${pB} %</div></div></div>`;
}

async function doSaveMatch(){
  if(doSaveMatch._busy) return;
  if(!validM()){toast('Satz unvollständig',true);return;}
  const state=M,stand=JSON.stringify(M),save=document.getElementById('saveM'),saveHtml=save?save.innerHTML:'';
  const unveraendert=()=>M===state && JSON.stringify(M)===stand;
  doSaveMatch._busy=true;
  if(save){save.disabled=true;save.setAttribute('aria-busy','true');save.textContent='Speichere…';}
  let insertedRow=null;
  try {
  // Jeder Satz wird eine eigene Partie [§1.3]: drei Sätze auf einmal geben
  // drei Zeilen, genau wie drei einzeln gespeicherte. Die Deltas sind die
  // der Vorschau (`computeMatch` rechnet dieselben Zeilen nacheinander).
  const {teamA,teamB} = teamsFromM();
  const c = computeMatch(teamA, teamB, partieFelder(satzListe(M)));
  const rows = c.je.map(x => {
    const z = {...x.zeile, deltas:x.res, exp_a:x.expA}; delete z.id; return z;
  });
  if(!rows.length){toast('Kein Satz mit Sieger',true);return;}
  // insert(...).select() gibt die erzeugten Zeilen samt id zurück, damit
  // die lokale Kopie exakt der Datenbank entspricht.
  const{data:inserted, error} = await sb.from('matches').insert(rows).select();
  if(error){toast('Fehler: '+error.message,true);return;}
  const savedRows = (Array.isArray(inserted) && inserted.length === rows.length) ? inserted : rows;
  insertedRow = savedRows[0];

  // Die Partien stehen in der Datenbank; ab hier wartet niemand mehr auf
  // das Netz [§3.1c]. Lokal anhängen, zeichnen, und was die Datenbank
  // daraus ableitet (Seitenprofil, Saison-Elo), schreibt die Kette danach.
  // Neue Partien sind ein neuer Datenstand: dieselben Töpfe wie nach einem
  // Abruf (`LADEN_TOEPFE`), sonst zeigte ein Reiter den alten.
  matches = [...matches, ...savedRows];
  invalidateCache(LADEN_TOEPFE);
  // Ein während des Wartens geänderter Entwurf und ein bewusst gewechselter
  // Reiter gehören dem Nutzer, nicht der verspäteten Speicherantwort. Wer
  // mehrere Sätze hintereinander mit denselben vier spielt, behält die
  // Aufstellung; nur die Sätze beginnen neu.
  if(unveraendert()){
    M={...matchLeer(),A1:M.A1,A2:M.A2,B1:M.B1,B2:M.B2,fixA:M.fixA,fixB:M.fixB};
    if(tab==='match') tab='ranking';
  }
  neuZeichnen();
  const ids = savedRows.map(r => r.id).filter(Boolean);
  imHintergrund(async () => { for(const id of ids) await persistNewMatch(id); });
  loadAll();

  // ─── ACHIEVEMENT-TOASTS ───────────────────────────────────────────
  // Gerechnet nach dem ersten Bild der neuen Ansicht: die Auszeichnungen
  // der ganzen Liga zu rechnen kostet mehr als das Zeichnen. Common-Badges
  // werden NICHT als Toast gezeigt, sonst entsteht eine Kaskade.
  nachDemBild().then(() => {
    const toastWorthy = ids.flatMap(id => badgesEarnedInMatch(id)).filter(e => rarityOf(e.badge.id) !== 'common');
    if(toastWorthy.length){
      toastWorthy.forEach(e => showAchievementToast(pname(e.playerId), e.badge));
    } else {
      // Die Wirkung in der zweiten Zeile, und ein Weg zurück: wer sich beim
      // Ergebnis vertippt hat, musste sonst die Partien suchen und löschen.
      // Der Stand der Begegnung, wenn sie mehr als einen Satz hat [§1.3].
      const letzte = savedRows[savedRows.length - 1];
      const bg = begegnungVon(letzte);
      const sieger = r => (r.winner === 'A' ? [r.a1, r.a2] : [r.b1, r.b2]).map(pname).join(' & ');
      // Ein Match ohne Sieger nennt den Gleichstand, nicht den Sieger des
      // letzten Satzes: der hätte nach dem 2:2 wie der des Matches gewirkt.
      const sub = bg.n > 1 && bg.winner
        ? `${(bg.winner === 'A' ? [letzte.a1, letzte.a2] : [letzte.b1, letzte.b2]).map(pname).join(' & ')} ${Math.max(bg.setsA, bg.setsB)}:${Math.min(bg.setsA, bg.setsB)} in Sätzen`
        : bg.n > 1 && bg.setsA === bg.setsB ? `Unentschieden, ${bg.setsA}:${bg.setsB} in Sätzen`
        : `${sieger(letzte)} gewinnen ${standFuer(letzte)}`;
      toast(savedRows.length === 1 ? 'Satz gespeichert' : `${savedRows.length} Sätze gespeichert`, 'ok', {
        sub, aktion: {label:'Rückgängig', fn: () => partieLoeschen(ids)}});
    }
  });
  } catch(e){
    console.warn('Match speichern:',e);
    // Nach erfolgreichem Insert ist das Match schon gespeichert. Den alten
    // Entwurf nicht als erneut speicherbare Kopie liegenlassen.
    if(insertedRow && unveraendert()){
      M=matchLeer();
      if(tab==='match') render();
    }
    toast(insertedRow?'Satz gespeichert. Anzeige fehlgeschlagen.':'Speichern fehlgeschlagen.',true);
  } finally {
    doSaveMatch._busy=false;
    if(save && save.isConnected){save.removeAttribute('aria-busy');save.innerHTML=saveHtml;}
    if(tab==='match') updatePreview();
  }
}
