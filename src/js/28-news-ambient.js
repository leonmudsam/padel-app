// ─── §11.1b — Ambiente Fun-Fact-Stories (v8.5, v9.5) ─────────────────
// Erzeugt Fun Facts / persönliche Nuggets / Rivalitäten / Historie, damit der
// Feed auch OHNE neue Matches lebendig wirkt.
//
// KERNPRINZIP (kein Spam, Cross-Device-konsistent):
//   - RHYTHMUS: hoechstens ein Fun Fact pro Tag, fest um 15:00 Uhr, und nur
//     an den AMBIENT_RUHE_TAGE Kalendertagen nach dem letzten Spieltag.
//     Verpasste stille Tage im Feed-Fenster werden beim naechsten Oeffnen gefuellt.
//   - Story-ID ist tages+stunden-deterministisch: `ambient_<datum>_<stunde>`.
//     → ON CONFLICT DO NOTHING beim Upload: der erste Insert gewinnt den
//       Timestamp, alle Geräte sehen exakt dieselbe Story.
//   - Welchen Fun Fact der Slot zeigt, entscheidet ein aus dem Datum geseedeter
//     Pseudo-Zufall (mulberry32) — „random" fürs Gefühl, aber überall identisch.
//   - SPERREN: jede Frage höchstens einmal in FF_MIN.vorlageTage Tagen, nie
//     dieselbe Bildfamilie zweimal hintereinander (`FF_FAMILIE`), derselbe
//     Stand nur, wenn er sich bewegt hat. Hat keine Frage etwas Frisches,
//     springt eine Grundfrage ein (`grund`), danach lösen sich die Sperren:
//     ein fälliger Tag bleibt nie leer.
//   - Die Inhalte stammen aus echten Daten (allPlayerStats, H2H-Map, Scores) —
//     nichts wird erfunden. Liefert ein Template kein Ergebnis (zu wenig Daten),
//     wird deterministisch das nächste genommen.
function _buildAmbientStories(now, pm, nameOf, tagesStories){
  const out = [];
  if(!Array.isArray(AMBIENT_SLOTS) || !AMBIENT_SLOTS.length) return out;
  // Taeglich; _isAmbientDay ist derzeit immer true.
  if(!_isAmbientDay(now)) return out;

  // Der Topf entsteht je Slot mit dessen Uhr (`poolAm`): jede Vorlage zählt
  // nur die Sätze bis 15:00 ihres Tages. Er stand einmal für alle Slots mit
  // der Uhr des Öffnens, und ein nachgetragener Tag erzählte von Sätzen,
  // die erst danach gespielt wurden. Die Schlüssel sind dieselben.
  const poolAm = when => _ambientTemplatePool(when, pm, nameOf);
  const templates = poolAm(now);
  if(!templates.length) return out;

  // ── Fällige Slots samt Nachlauf ──────────────────────────────────────
  // Ein Slot entsteht beim ersten Öffnen nach 15 Uhr. Wurde die Liga mehrere
  // Tage nicht geöffnet, werden stille vergangene Tage des Feed-Fensters
  // deterministisch nachgetragen. Tage mit Partien oder Saisonabschluss
  // bleiben frei. Ein persistierter Slot wird nie neu gezogen.
  //
  // Der Zeitstempel ist die SLOT-STUNDE und nicht der Moment des Entstehens.
  // Er war einmal `now`; damit nannte die Karte die Uhrzeit ihres Lesers und
  // nicht 15:00. Schlimmer: `event_at` gewinnt beim ersten Insert
  // und gilt dann für alle Geräte, also hing die Stelle der Karte im Feed
  // daran, wer die App zuerst geöffnet hat. Die Slot-Stunde ist dagegen aus
  // der ID ableitbar und auf jedem Gerät dieselbe. Dass die Karte damit unter
  // spätere Partien rutscht, ist richtig: der Feed ist chronologisch [§C33]
  // und eine Partie nach 15 Uhr darf den publizierten Funfact nicht entfernen.
  //
  // Datum und Uhrzeit kommen aus DERSELBEN lokalen Zeit. Vorher stand im
  // Schlüssel das UTC-Datum, in `when` aber die lokale Slot-Zeit — zwischen
  // Mitternacht und der UTC-Grenze trug eine Story deshalb ein Datum, das nicht
  // zu ihrem Zeitstempel passte.
  const _dayMs = 86400000;
  const dueSlots = [];
  const slotHours = AMBIENT_SLOTS.slice().sort((a, b) => a - b);
  const tageMitMatch = new Set((matches || []).map(m => tagKey(m.created_at)));
  // Ein Fun Fact gehört zu den drei Tagen nach einem Spieltag
  // (`AMBIENT_RUHE_TAGE`), gezählt in Kalendertagen ab dem Tag des letzten
  // Satzes vor dem Slot; danach bleibt er leer, bis wieder gespielt wird.
  // Vorher waren es 72 Stunden ab dem letzten Satz: nach einem Spieltag,
  // der vor 15 Uhr endete, fiel der dritte Tag aus, nach einem späteren
  // nicht, und welcher Tag noch einen Fun Fact bekam, hing an der Uhrzeit
  // des letzten Satzes. Gezählt wird ab dem letzten Satz VOR dem Slot,
  // sodass jedes Gerät denselben Slot sieht.
  const partienMs = (matches || []).map(mts).filter(Number.isFinite).sort((a, b) => a - b);
  const tageSeitSpieltag = slot => {
    let lo = 0, hi = partienMs.length;
    while(lo < hi){ const mi = (lo + hi) >> 1; if(partienMs[mi] <= slot.getTime()) lo = mi + 1; else hi = mi; }
    if(!lo) return Infinity;
    const l = new Date(partienMs[lo - 1]);
    // Gerundet, weil ein Tag mit Zeitumstellung 23 oder 25 Stunden hat.
    return Math.round((new Date(slot.getFullYear(), slot.getMonth(), slot.getDate())
      - new Date(l.getFullYear(), l.getMonth(), l.getDate())) / _dayMs);
  };
  const generation = Array.isArray(tagesStories) ? tagesStories : [];
  // Fehlende stille Tage werden innerhalb des Feed-Fensters nachgetragen.
  // Vergangene Tage sind nur still, wenn an ihnen gar nicht gespielt wurde.
  // Heute entscheidet dagegen der Stand um exakt 15 Uhr: ein Match danach
  // darf den zu diesem Zeitpunkt bereits publizierten Funfact nicht löschen.
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - NEWS_FENSTER_TAGE + 1);
  for(let tag = new Date(start); tag <= now; tag.setDate(tag.getDate() + 1)){
    const dk = tagKey(tag), istHeute = dk === tagKey(now);
    for(const slotHour of slotHours){
      const faellig = new Date(tag.getFullYear(), tag.getMonth(), tag.getDate(), slotHour, 0, 0, 0);
      if(faellig.getTime() > now.getTime()) continue;
      if(tageSeitSpieltag(faellig) > AMBIENT_RUHE_TAGE) continue;
      if(!istHeute && tageMitMatch.has(dk)) continue;
      if(istHeute && (matches || []).some(m => tagKey(m.created_at) === dk && mts(m) <= faellig.getTime())) continue;
      const saisonEnde = generation.some(s => (s.dataRef || {}).type === 'season_recap'
        && tagKey(s.when) === dk && new Date(s.when).getTime() <= faellig.getTime());
      if(saisonEnde) continue;
      dueSlots.push({dateKey: dk, slotHour, when: faellig});
    }
  }
  if(!dueSlots.length) return out;

  // Bereits persistierte Ambient-Stories: (a) ein Slot, der schon existiert, wird
  // nicht neu abgeleitet (Daten-Drift-Schutz, er kommt ohnehin aus dem DB-Cache);
  // (b) die der letzten Tage sperren ihren Fun-Fact-Typ bzw. ihre Köpfe.
  const known = (Array.isArray(_cache._stories) ? _cache._stories : [])
    .filter(s => s && typeof s.id === 'string' && s.id.indexOf('ambient_') === 0);
  const knownById = new Map(known.map(s => [s.id, s]));
  // Wer in den drei Tagen vor einem Slot keine eigene Karte hatte — Spieler
  // des Tages, Woche, Runde, Tafel —, wird im ersten Durchgang bevorzugt.
  // Die Sperren darunter kennen nur die Fun Facts; gemessen standen damit
  // sieben von elf Spielern auf den ausgewählten Karten einer Woche und die
  // übrigen nur auf ihren Partien [§C33]. Eine Partie-Karte zählt nicht: wer
  // oft spielt, steht oft darauf, und das ist der Spielplan. Eine Karte ohne
  // Person bevorzugt niemanden und kommt erst im nächsten Durchgang.
  const feedPidsZwischen = (vonMs, bisMs) => {
    const set = new Set();
    if(typeof _newsPids !== 'function') return set;
    generation.forEach(s => {
      const t = new Date(s.when).getTime(), d = s.dataRef || {};
      if(!(t >= vonMs && t <= bisMs) || d.type === 'spiel' || d.type === 'ambient') return;
      try { (_newsPids(s) || []).forEach(p => set.add(p)); } catch(e){}
    });
    return set;
  };

  const pidsOf = dr => !dr ? [] : (Array.isArray(dr.ambientPids) ? dr.ambientPids : (dr.ambientPid ? [dr.ambientPid] : []));
  // Jede Frage hat ihre Rubrik fest; die Muster darunter lesen die
  // Schlüssel gespeicherter Karten, die ihre Rubrik noch nicht trugen. Die
  // Duos stehen unter einer eigenen: unter „Spieler im Fokus“ las sich ein
  // Paar wie ein Spieler, und die Sperre der Rubrik hielt Duo und Seite
  // auseinander, obwohl sie nichts miteinander zu tun haben. Gespeicherte
  // Karten tragen ihre Rubrik selbst (`ambientRubrik`) und bleiben, wie sie
  // sind.
  const RUBRIK = {form_aufwind:'form', form_erwartung:'form', form_laufbahn:'form',
    form_serie:'form', form_wende:'form', form_gipfel:'form', elo_schwankung:'form',
    gesamt_tafel:'laufbahn', gesamt_wettlauf:'laufbahn', titel_meister:'laufbahn', laufbahn_tempo:'laufbahn',
    chronik_reihe:'chronik',
    duo_chemie:'duo', duo_spitze:'duo', duo_neu:'duo', duo_lauf:'duo', duo_saison:'duo',
    rolle_seite:'persoenlich', partner_netz:'persoenlich', spieler_knapp:'persoenlich', knapp_monat:'persoenlich', seite_spitze:'persoenlich', partner_skala:'persoenlich',
    tag_stelle:'gewohnheit', wochentag:'gewohnheit', reaktion:'gewohnheit',
    duell_gleichauf:'duell', duell_wende:'duell',
    gesamt_prestige:'auszeichnung', auszeichnung_monat:'auszeichnung', prestige_quellen:'auszeichnung', laufbahn_weg:'auszeichnung',
    saison_stand:'saison', saison_vormonat:'saison',
    liga_marke:'liga', liga_ergebnisse:'liga', liga_tempo:'liga', liga_abstand:'liga',
    liga_ergebnis:'liga', liga_kalender:'liga', liga_duos:'duo', spieler_dabei:'persoenlich', duell_oft:'duell'};
  const rubrikVon = key => {
    if(RUBRIK[key]) return RUBRIK[key];
    if(/^award_/.test(key)) return 'auszeichnung';
    if(/^rivalry_/.test(key)) return 'duell';
    if(/^personal_/.test(key)) return 'persoenlich';
    if(/^(insignium_|titelband_)/.test(key)) return 'laufbahn';
    if(/^(chronicle_|season_|history_)/.test(key)) return 'chronik';
    if(/^(form_|fun_streak|fun_comeback)/.test(key)) return 'form';
    return 'liga';
  };

  // Die Rotation der letzten Tage, aus dem was in der DB liegt. Steht der
  // Bestand noch nicht bereit — `loadAll` zeichnet, bevor `syncStoriesViaDb`
  // gelaufen ist —, zieht der Lauf ohne Sperren und damit eine andere Karte als
  // der Lauf mit Bestand. Fuer den Slot von heute ist das die erste und einzige
  // Ziehung; alles Aeltere steht schon in der DB. Damit der Bestand ueberhaupt
  // gesehen wird, traegt der Memo-Schluessel des Generators die Zahl der
  // gespeicherten Fun Facts, und `syncStoriesViaDb` laedt sie, bevor es zieht.
  // Jede Karte merkt sich die Familie ihres Bilds (`FF_FAMILIE`, aus
  // `bild.f`) und den Stand, den sie zeigt (`stand`): gespeicherte Karten
  // zählen mit, auch die mit einer alten Bildform.
  const familieVon = dr => { const f = dr && dr.bild && dr.bild.f; return f ? (FF_FAMILIE[f] || f) : null; };
  // Der Stand einer Karte ist „Wertung#wer vorn steht" (`stand`); eine
  // Karte, die ihn noch nicht trug, liest ihn aus ihrem Bild: bei einer
  // Seite welche, bei einem Monat welcher.
  const standVon = (dr, day) => {
    if(!dr) return null;
    if(dr.stand) return dr.stand;
    const b = dr.bild || {}, r0 = (b.r || [])[0];
    if(!Array.isArray(r0)) return null;
    if(b.f === 'seite' || b.f === 'court') return (b.s || '') + '#' + r0[0];
    if(b.f === 'duos' || b.f === 'duoring') return 'duo#' + paarKey(r0[0], r0[1]);
    if(b.f === 'monat') return (b.sid || '') + '#' + r0[0];
    if(b.f === 'awmonat') return String(day || '').slice(0, 7) + '#' + r0[0];
    if(b.f === 'prestige' || b.f === 'insleiter') return 'prestige#' + r0[0];
    if(b.f === 'ewig') return 'tafel#' + r0[0];
    return null;
  };
  const standTeile = st => { const i = String(st || '').lastIndexOf('#'); return i < 0 ? null : [st.slice(0, i), st.slice(i + 1)]; };
  const history = [];
  for(const s of known){
    const md = /^ambient_(\d{4}-\d{2}-\d{2})_/.exec(s.id);
    if(!md) continue;
    const sub = (s.dataRef && s.dataRef.sub) || null;
    history.push({day: md[1], ts: new Date(md[1] + 'T00:00:00').getTime(), sub,
                  rubrik:(s.dataRef && s.dataRef.ambientRubrik) || rubrikVon(sub || ''),
                  weg:_storyAbgemeldet(s), pids: pidsOf(s.dataRef), fam:familieVon(s.dataRef), stand:standVon(s.dataRef, md[1]),
                  neg:!!(s.dataRef && s.dataRef.neg)});
  }

  for(const slot of dueSlots){
    // Steht der Slot schon in der DB, ist nichts nachzutragen — es sei denn,
    // die Karte dort ist abgemeldet (`_storyAbgemeldet`): dann gibt sie den
    // Slot frei, und der Ersatz bekommt die nächste freie ID (`_2`, `_3`, …),
    // weil die Datenbank keine Zeile ändert [§C33]. Am 28.10. schrieb ein
    // Gerät mit der Fassung vor dem Streichen des Umsteigers um 15:19 dessen
    // Karte in den Slot; die neue Fassung blendete sie aus und fand den Slot
    // belegt, und der Tag blieb ohne Fun Fact.
    let slotId = 'ambient_' + slot.dateKey + '_' + slot.slotHour, belegt = false;
    for(let n = 2; knownById.has(slotId); n++){
      if(!_storyAbgemeldet(knownById.get(slotId))){ belegt = true; break; }
      slotId = 'ambient_' + slot.dateKey + '_' + slot.slotHour + '_' + n;
    }
    if(belegt) continue;

    // Sperren immer aus Sicht des SLOT-TAGES, nicht aus Sicht von jetzt.
    const refMs = new Date(slot.dateKey + 'T00:00:00').getTime();
    // Innerhalb desselben Tages bleibt der Typ eindeutig.
    const usedToday = new Set();
    const usedRubriken = new Set();
    const recentRubriken = new Set();
    // v9.10 + v9.14: Same-Player-Sperre, heute (usedPids) und über die letzten
    // AMBIENT_PLAYER_COOLDOWN_DAYS (recentPids). Viele Templates sind „Wer führt
    // bei Stat X?"-Superlative und zeigen bei einem dominanten Spieler alle auf
    // denselben Kopf — ohne die Sperre feiert der Feed tagelang den Platzhirsch.
    const usedPids = new Set();
    const recentPids = new Set();
    // Typ und Kopf zusammen: `sub|pid` der letzten AMBIENT_PAAR_COOLDOWN_DAYS Tage.
    const recentPaare = new Set();
    for(const h of history){
      if(h.day === slot.dateKey){
        if(h.sub) usedToday.add(h.sub);
        if(h.rubrik) usedRubriken.add(h.rubrik);
        for(const pid of h.pids) usedPids.add(pid);
      }
      const age = refMs - h.ts;
      if(age < 0) continue;   // liegt nach diesem Slot — zählt hier nicht
      if(h.rubrik && age <= AMBIENT_RUBRIK_COOLDOWN_DAYS * _dayMs) recentRubriken.add(h.rubrik);
      if(age <= AMBIENT_PLAYER_COOLDOWN_DAYS * _dayMs){ for(const pid of h.pids) recentPids.add(pid); }
      if(h.sub && age <= AMBIENT_PAAR_COOLDOWN_DAYS * _dayMs){
        // Eine These OHNE Person ist der Typ selbst. Gemerkt wurde sie nicht,
        // weil die Schleife ueber die Koepfe lief und es dort keinen gibt:
        // „2 tragen den Reif, 7 den Schildring" haengt an der ganzen Liga.
        // Gemessen ueber vierzig nachgespielte Tage stand `insignium_stand`
        // damit nach drei, vier und sechs Tagen wieder da — der Typ-Cooldown
        // von sieben Tagen faellt ab dem zweiten Durchgang, und ein
        // personenloses Template liefert immer ein Ergebnis.
        if(!h.pids.length) recentPaare.add(h.sub + '|');
        for(const pid of h.pids) recentPaare.add(h.sub + '|' + pid);
      }
    }

    // Die Rubrik des Fun Facts davor ist immer gesperrt, egal wie lange er
    // her ist. Zwischen zwei stillen Tagen liegen oft Spieltage ohne Slot,
    // und die Sperre ueber zwei Tage liess nach vier Tagen „Auszeichnung"
    // unter „Auszeichnung" stehen — im Feed direkt untereinander.
    let letzte = null;
    for(const h of history){ if(h.ts < refMs && h.rubrik && (!letzte || h.ts > letzte.ts)) letzte = h; }
    if(letzte) recentRubriken.add(letzte.rubrik);
    // Jede Frage höchstens einmal in `FF_MIN.vorlageTage` Tagen, in jedem
    // Durchgang [§C33]. Gesperrt war sie nur sieben Tage und nur im ersten
    // Durchgang, und im Feed eines Monats stand „Clara führt die Rangliste
    // der Drive-Seite an" dreimal. Eine Karte nach dem Slot zählt ebenso:
    // ein nachgetragener Tag steht zwischen zwei gespeicherten.
    const vorlageZu = new Set(), wocheZu = new Set(), zuletzt = {}, standZuletzt = {};
    for(const h of history){
      if(!h.sub || h.day === slot.dateKey) continue;
      if(Math.abs(refMs - h.ts) < FF_MIN.vorlageTage * _dayMs) vorlageZu.add(h.sub);
      if(Math.abs(refMs - h.ts) < 7 * _dayMs) wocheZu.add(h.sub);
      if(h.ts < refMs && (!zuletzt[h.sub] || h.ts > zuletzt[h.sub].ts)) zuletzt[h.sub] = h;
    }
    // Je Frage und Wertung, wen die letzte Karte vorn zeigte: die Seite
    // Drive und die Seite Revés sind zwei Wertungen derselben Frage.
    const standZeit = {};
    for(const h of history){
      const st = standTeile(h.stand);
      if(!st || !h.sub || h.ts >= refMs) continue;
      const k = h.sub + '|' + st[0];
      if(standZeit[k] == null || h.ts > standZeit[k]){ standZeit[k] = h.ts; (standZuletzt[h.sub] || (standZuletzt[h.sub] = {}))[st[0]] = st[1]; }
    }
    const gezeigtVon = key => (w, wer) => !!(standZuletzt[key] && standZuletzt[key][w] === String(wer));
    // Dieselbe Bildfamilie nie zweimal hintereinander, solange eine Frage
    // mit einem anderen Bild antwortet. Am 27. und 28.11.
    // standen zwei Podeste untereinander, die Prestige-Rangliste und die
    // Drive-Seite. Gesperrt ist die Familie der Karte davor und, wenn ein
    // nachgetragener Tag vor einer gespeicherten Karte liegt, die danach.
    const famZu = new Set();
    let danach = null;
    for(const h of history){ if(h.ts > refMs && (!danach || h.ts < danach.ts)) danach = h; }
    [letzte, danach].forEach(h => { if(h && h.fam) famZu.add(h.fam); });
    // Nie zwei Fun Facts nach unten hintereinander [§C33]: eine Frage kann
    // beide Richtungen tragen (`neg`), und ohne diese Sperre standen an
    // zwei stillen Tagen zwei Formtiefs untereinander. Gemeint ist die
    // Karte direkt davor, auch eine desselben Tages, und die danach, wenn
    // ein nachgetragener Tag vor einer gespeicherten liegt.
    let vorige = null;
    for(const h of history){ if(h.ts <= refMs && (!vorige || h.ts >= vorige.ts)) vorige = h; }
    const ohneNeg = !!((vorige && vorige.neg) || (danach && danach.neg));
    // Nie zweimal hintereinander dieselbe Person [§C33]: wer auf dem Fun
    // Fact davor steht (oder danach, wenn ein Tag nachgetragen wird), steht
    // in keinem Durchgang auf diesem, auch nicht als Teil eines Duos und
    // auch nicht, wenn Spieltage dazwischen liegen. Die Sperre galt nur
    // im ersten Durchgang und nur zwei Tage: am 23. und 24.12. stand Fabio
    // im Mittelpunkt, am 10. und 11.12. Niggo. Eine abgemeldete Karte sperrt
    // niemanden, denn sie steht nicht im Feed.
    const personZu = new Set();
    let tsVor = -Infinity, tsNach = Infinity;
    for(const h of history){ if(h.weg) continue; if(h.ts <= refMs) tsVor = Math.max(tsVor, h.ts); else tsNach = Math.min(tsNach, h.ts); }
    // Die Frage der Karte davor und danach gilt genauso immer.
    const frageZu = new Set();
    for(const h of history){ if(!h.weg && (h.ts === tsVor || h.ts === tsNach)){ h.pids.forEach(p => personZu.add(p)); if(h.sub) frageZu.add(h.sub); } }
    const feedPids = feedPidsZwischen(refMs - 3 * _dayMs, slot.when.getTime());

    const rng = _ambientRng(_ambientHash(slot.dateKey + '_' + slot.slotHour));
    const topf = poolAm(slot.when);
    // Die Vorlagen in geseedeter Reihenfolge: das Los entscheidet unter
    // Gleichen, bleibt aber deterministisch. Ein Template mit `weight` > 1
    // kommt `weight`-fach in den Lostopf und steht dadurch statistisch früher.
    const bag = [];
    templates.forEach((t, i) => { const w = Math.max(1, t.weight || 1); for(let k = 0; k < w; k++) bag.push(i); });
    const seenIdx = new Set();
    const order = [];
    for(const i of _ambientShuffle(bag, rng)){ if(!seenIdx.has(i)){ seenIdx.add(i); order.push(i); } }
    let chosen = null, chosenKey = null;
    // PFLICHT-SLOTS gehen vor: Ein Rückblick, der auf ein Datum gehört,
    // darf nicht vom Losverfahren abhängen. Trifft eine Pflicht-Bedingung
    // zu und liefert das Template ein Ergebnis, ist der Slot vergeben.
    let chosenPflicht = null, chosenPflichtKey = null;
    for(const t of topf){
      if(typeof t.pflicht !== 'function') continue;
      if(!t.pflicht(slot.dateKey, slot.slotHour)) continue;
      let res = null;
      try { res = t.make(_ambientRng(_ambientHash(slot.dateKey + '_p'))); } catch(e){ res = null; }
      if(res){ chosenPflicht = res; chosenPflichtKey = t.key; break; }
    }

    // Der 15-Uhr-Slot mischt aktuelle Staende und Rueckblicke.
    const rolle = _ambientRolleFuerSlot(slot.slotHour);
    // Jede Vorlage antwortet einmal je Slot; die Durchgänge wählen nur aus.
    // Was in keinem Durchgang stehen darf, fällt hier schon heraus: dieselbe
    // Frage oder Person wie auf der Karte davor, wer nicht mehr spielt, zwei
    // Karten nach unten. Was sich lösen darf, merkt sich der Kandidat:
    // `frisch30` hält alle Sperren, `frisch7` die Frage nur sieben Tage.
    const kand = [], refZeit = slot.when.getTime();
    order.forEach((idx, pos) => {
      const t = topf[idx];
      // Ein Rückblick mit festem Termin gehört nur seinem Tag. Er lag mit im
      // Lostopf und zog an jedem anderen: gemessen stand „Der August ist
      // zur Hälfte gespielt" am 6. März, am 6. April und am 24. Juni, mit
      // dem Monat des Lesers statt dem des Slots.
      if(typeof t.pflicht === 'function' || usedToday.has(t.key) || frageZu.has(t.key)) return;
      let res = null;
      try { res = t.make(rng, gezeigtVon(t.key), ohneNeg); } catch(e){ res = null; }
      if(!res) return;
      const dr = res.dataRef || {}, pids = pidsOf(dr);
      if(ohneNeg && dr.neg) return;
      // Wer nicht mehr spielt, steht in keinem Durchgang [§C33].
      if(_ambientVeraltet(dr, t.key, refZeit)) return;
      if(pids.some(p => personZu.has(p))) return;
      // Derselbe Fakt über dieselbe Person nicht zweimal im Monat.
      const paar = pids.length ? pids.some(p => recentPaare.has(t.key + '|' + p)) : recentPaare.has(t.key + '|');
      // Ein bloßer Stand steht nur, wenn er neu ist, knapp oder ein Ziel
      // nah: derselbe Führende, den die letzte Karte dieser Frage schon
      // zeigte, ist keine Nachricht (`stand`, `neu` aus der Vorlage).
      const st = standTeile(dr.stand);
      const lose = !famZu.has(familieVon(dr)) && !(st && !res.neu && gezeigtVon(t.key)(st[0], st[1]));
      const alter = dr.anlass != null ? (slot.when.getTime() - dr.anlass) / _dayMs : Infinity;
      kand.push({t, res, pids, pos, frisch30:lose && !paar && !vorlageZu.has(t.key), frisch7:lose && !wocheZu.has(t.key), warten:zuletzt[t.key] ? refMs - zuletzt[t.key].ts : Infinity,
        jung:alter <= 3 ? 0 : alter <= 7 ? 1 : alter <= FF_MIN.tage ? 2 : 3,
        // Wer in den drei Tagen davor keine eigene Karte hatte, geht vor; eine
        // Karte ohne Person zeigt niemanden zweimal und zählt ebenso.
        frisch:!pids.some(p => feedPids.has(p))});
    });
    // Vorrang hat, was gerade passiert — aber nur unter den Fragen, die an
    // der Reihe sind: die nie gezeigten, sonst die, die bis auf vierzehn Tage
    // so lange warten wie die längste; darin der jüngste Anlass, dann wer
    // drei Tage keine eigene Karte hatte, dann das Los. Als feste
    // Reihenfolge über alle verdrängte der Vorrang die Fragen, deren Anlass
    // nie jung ist (Laufbahn, Rekord, Marke der Liga), und der Durchgang,
    // der nur Karten über Spieler kannte, die Fragen ohne Person: das Tempo
    // der Liga stand in fünf Monaten nie im Feed.
    const waehle = l => {
      if(!l.length) return null;
      const lang = Math.max(...l.map(x => x.warten));
      const kreis = l.filter(x => x.warten === Infinity ? lang === Infinity : x.warten >= lang - FF_MIN.tage * _dayMs);
      return kreis.sort((x, y) => x.jung - y.jung || y.frisch - x.frisch || x.pos - y.pos)[0];
    };
    // Drei Durchgänge: der zweite ohne Rubrik und Rolle des Slots, der
    // dritte auch ohne die Sperre der Köpfe aus den zwei Tagen davor. Erst
    // die Rubrik, dann die Köpfe: fielen beide zugleich, stand unter einer
    // anderen Rubrik wieder derselbe Name. Die Paar-Sperre (derselbe Fakt
    // über dieselbe Person höchstens einmal im Monat), die Sperre der Frage,
    // die ihres Stands und die der Bildfamilie gelten in allen drei.
    for(const pass of [0, 1, 2]){
      if(chosen) break;
      const l = kand.filter(({t, pids, frisch30}) => {
        if(t.grund || !frisch30) return false;
        if(pass < 1){
          if(usedRubriken.has(rubrikVon(t.key)) || recentRubriken.has(rubrikVon(t.key))) return false;
          const r = _ambientRolleVon(t.key);
          if(rolle !== 'mix' && r && r !== rolle) return false;
        }
        if(pass < 2){
          // Sowohl heute schon gefeierte (usedPids) als auch in den letzten
          // AMBIENT_PLAYER_COOLDOWN_DAYS Tagen gefeierte (recentPids) Köpfe meiden.
          if(pids.length && pids.some(p => usedPids.has(p) || recentPids.has(p))) return false;
        }
        return true;
      });
      const w = waehle(l);
      if(w){ chosen = w.res; chosenKey = w.t.key; }
    }
    // Ein fälliger Tag bleibt nie leer [§C33]. Findet keine Frage etwas
    // Frisches, kommen die Grundfragen, dann alle Fragen nach sieben Tagen
    // statt dreißig, zuletzt jede außer der direkt davor und danach. Vorher
    // blieb der Tag leer: an den echten Sätzen zwölf von achtzehn, weil in
    // einer jungen Liga nur drei bis fünf Fragen antworten, oft mit demselben
    // Namen. Die Sperre der Person kostet trotzdem keinen Tag: drei
    // Grundfragen zeigen niemanden und antworten immer.
    for(const zu of [k => k.t.grund && k.frisch30, k => k.frisch7, () => true]){
      if(chosen) break;
      const w = waehle(kand.filter(zu));
      if(w){ chosen = w.res; chosenKey = w.t.key; }
    }
    if(chosenPflicht){ chosen = chosenPflicht; chosenKey = chosenPflichtKey; }
    if(!chosen) continue;
    // Sofort in die Historie eintragen: ein nachfolgender Backfill-Tag sieht
    // diesen Eintrag bereits und meidet Typ und Kopf.
    history.push({day: slot.dateKey, ts: refMs, sub: chosenKey,
                  rubrik:rubrikVon(chosenKey), pids: pidsOf(chosen.dataRef),
                  fam:familieVon(chosen.dataRef), stand:standVon(chosen.dataRef, slot.dateKey),
                  neg:!!(chosen.dataRef && chosen.dataRef.neg)});

    out.push({
      id:    slotId,
      cat:   chosen.cat,
      ic:    chosen.ic,
      // Eine Zahl ab fünf Stellen mit Tausenderpunkt, wie in jeder Story [§C27].
      title: tausender(chosen.title),
      desc:  tausender(chosen.desc),
      when:  slot.when,
      // Niedrige Prio + KEIN limitierender dataRef.pid (nur ambientPid/-Pids),
      // damit ambiente Stories nicht vom Per-Player-Limit geschluckt werden.
      // Der Rang eines Templates (2 bis 7) ordnet nur den Fun-Fact-Topf
      // untereinander. Als blanke Zahl stand er auf derselben Skala wie eine
      // Pleitenserie und damit im falschen Band [§11.0a]; er wird deshalb
      // auf das Fun-Fact-Band abgebildet.
      prio:  STORY_PRIO.ambient
             + Math.max(0, Math.min(AMBIENT_PRIO_SPANNE, (chosen.prio || 4))),
      // v9.17: vv/vl = optionale Kennzahl für den Mini-Chip rechts auf der Karte
      // (_newsVisual). Fun Facts standen bisher als reiner Text im Feed, während
      // jede andere Story ihre Zahl groß anzeigt — die Kennzahl macht sie auf
      // einen Blick lesbar. Wandert in dataRef, damit sie mitpersistiert wird.
      dataRef: Object.assign({type:'ambient', sub: chosenKey, ambientRubrik:rubrikVon(chosenKey)},
                             chosen.dataRef || {},
                             // Der große Wert wie der Satz: lange Zahlen mit Tausenderpunkt.
                             chosen.vv != null ? {vv: tausender(chosen.vv), vl: chosen.vl || ''} : {})
    });
  }
  return out;
}

// FNV-1a-Hash → 32-bit Seed (deterministisch, schnell).
function _ambientHash(str){
  let h = 2166136261 >>> 0;
  for(let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// mulberry32 PRNG → reproduzierbare Pseudo-Zufallszahlen [0,1).
function _ambientRng(seed){
  let a = seed >>> 0;
  return function(){
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Fisher-Yates mit geseedetem rng (verändert das Original nicht).
function _ambientShuffle(arr, rng){
  const a = arr.slice();
  for(let i = a.length - 1; i > 0; i--){
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

// ── Was ein Fun Fact braucht, damit seine Daten tragen [§C33] ──────────
// Die Schwellen aller Fragen an einer Stelle. Gesetzt sind sie nach dem,
// wie die Liga spielt — etwa fünf Spieltage im Monat, drei bis vier Sätze
// je Spieler und Tag, zwölf bis sechzehn im Monat —, und nicht nach der
// Testliga, die erfunden ist. Mit weniger als fünf Sätzen ist eine Quote
// ein Zufall (aus fünf Sätzen sind 80 % ein einziger Sieg mehr als 60 %).
// Eine Marke ist „in Sicht", wenn ein Spieltag sie holen kann.
const FF_MIN = {
  tage:14,            // das Fenster der Form, wie im Rest des Feeds
  saetze14:6,         // Sätze im Fenster, zwei Spieltage; mit zehn blieb die Form in den meisten Wochen aus
  aufwind:100,        // Elo in vierzehn Tagen, damit es ein Aufwind ist
  // Nach unten die Hälfte: die Elo der Liga ist nicht null-summig (wer einen
  // langen Satz verliert, bekommt einen Ausgleich), und Verluste sind
  // kleiner als Gewinne. Gemessen in der Testliga: in vierzehn Tagen
  // höchstens +290 Elo, aber nie unter −90; bei −100 stand die Frage nach
  // unten nie im Feed.
  abwind:50,          // Elo verloren in vierzehn Tagen, damit es ein Abwärtstrend ist
  ueberSiege:3,       // Siege über der Erwartung in vierzehn Tagen
  laufbahn:30,        // Sätze der Laufbahn davor, damit sie ein Maßstab ist
  abweichung:.20,     // Siegquote der vierzehn Tage über der Laufbahn
  markePrestige:50,   // so nah liegen die ersten zwei der Prestige-Tafel
  vergleich:3,        // so viele andere braucht ein „die meisten“ oder „die längste“
  chronikMonate:3,    // Monate in der Chronik für eine Reihe
  duoSaetze:15,       // gemeinsame Sätze für die Chemie, zwei bis drei Monate
  duoUeber:.05,       // Leistung über der Erwartung, 5 Prozentpunkte
  duoMehr:2,          // so viele Siege mehr als erwartet, damit der Satz stimmt
  rolleSaetze:30,     // Sätze für ein Seitenprofil, das trägt
  rolleMeist:.60,     // Anteil der Sätze auf der schwächeren Seite
  wechsel:.40,        // so weit verschiebt sich der Anteil einer Seite
  wechselVor:20,      // Sätze davor, gegen die ein Wechsel misst
  ligaSaetze:100,     // die runde Zahl der Sätze der Liga (ab 1.000 je 500, ab 10.000 je 1.000)
  ligaGames:1000,     // die runde Zahl der Games (ab 10.000 je 5.000, ab 100.000 je 10.000)
  serie:4,            // Siege in Folge, mindestens zwei Spieltage
  wenden:2,           // gedrehte Matches in dreißig Tagen
  knapp:10,           // knappe und übrige Sätze, je gut ein Monat
  knappPlus:.15,      // so viel höher die Quote in den knappen Sätzen
  seiteSaetze:10,     // Sätze auf der Seite für jeden auf ihrem Podest
  duoRang:10,         // gemeinsame Sätze des erfolgreichsten Duos
  duoNeu:4,           // gemeinsame Sätze in vierzehn Tagen, zwei Spieltage
  duoNeuVor:1,        // höchstens so viele davor
  duellSaetze:20,     // Sätze gegeneinander, damit eine Bilanz trägt
  duellGleich:.10,    // so nah beieinander heißt gleichauf
  duellLetzte:6,      // die letzten Sätze gegeneinander für eine Wende
  wettlauf:{siege:3, saetze:5, games:25},  // so nah liegen die ersten zwei
  standTag:8,         // ab diesem Tag hat ein Monat eine Spitze
  standSaetze:5,      // Sätze des Führenden im Monat, gut ein Spieltag
  vormonatSaetze:8,   // Sätze in beiden Monaten
  vormonatPlaetze:3,  // so viele Plätze besser als im Vormonat
  ergebnisMonat:20,   // Sätze der Liga im Monat, drei Spieltage
  ergebnisVor:60,     // Sätze davor, gegen die sie misst
  ergebnisPlus:.08,   // so viel häufiger ein Ergebnis
  tempoMonate:3,      // so viele Monate davor schlägt das Tempo
  awMonat:5,          // Auszeichnungen im Monat für eine Spitze
  titelMonate:3,      // abgeschlossene Monate, damit die Meister eine Reihe sind
  gipfelSaetze:8,     // Sätze im Monat für den eigenen Höchststand
  gipfelElo:100,      // ein Höchststand darunter ist keiner
  netzSaetze:40,      // Sätze, ab denen das Netz der Partner zählt
  netzPartner:20,     // Sätze eines Partners, damit er im Netz steht
  netzFehlt:3,        // höchstens so viele fehlen
  duoLauf:5,          // gemeinsame Siege in Folge
  duoSaison:5,        // gemeinsame Sätze im Monat für das Rennen
  duoSaisonEng:20,    // so wenig Elo trennen zwei Duos im Rennen
  // Spannend bleibt der Feed nur, wenn sich etwas bewegt [§C33]:
  vorlageTage:30,     // jede Frage höchstens einmal in einem Monat
  knappSpitze:.05,    // so nah liegt der Zweite an der Spitze einer Wertung
  knappElo:10,        // so nah auf der Ewigen Tafel
  rolleJung:5,        // Sätze in vierzehn Tagen, damit eine Rolle von jetzt ist
  knappJung:2,        // knappe Sätze gewonnen in vierzehn Tagen
  knapp30:8,          // Siege (nach unten Niederlagen) in dreißig Tagen für einen Anteil
  knapp30K:3,         // davon knapp
  knapp30Plus:.15,    // so weit über dem Anteil knapper Sätze der Liga
  stelle:8,           // Sätze an jeder Stelle des Tages in sechs Monaten
  stellePlus:.08,     // so weit hebt sich eine Stelle von der nächsten ab
  wochentag:10,       // Sätze an einem Wochentag in sechs Monaten
  wochentagTage:3,    // an so vielen Tagen
  wochentagPlus:.12,  // so weit über allen anderen Wochentagen
  reaktion:12,        // Sätze nach Siegen und nach Niederlagen
  skala:8,            // gemeinsame Sätze eines Partners auf der Skala
  schwankTage:4,      // Spieltage in dreißig Tagen für eine Schwankung
  abstandSaetze:3,    // Sätze im Monat, damit jemand vorn mitzählt
  quellen:150,        // Prestige in vierzehn Tagen, damit es eine Geschichte ist
  zeitleiste:20,      // Prestige, ab dem das Blatt der Prestige-Tafel sagt, woher es kam
  tempoSchritt:25,    // die runden Zahlen der Sätze, nach denen verglichen wird
  tempoMin:50,        // ab so vielen Sätzen
  tempoVergleich:3,   // so viele andere, die so weit kamen
  wegFrisch:7         // so viele Tage steht ein runder Tag der Laufbahn zur Wahl
};

// ── Der Topf der Fun Facts [§C33] ─────────────────────────────────────
// Jede Vorlage beantwortet genau eine Frage und legt die Daten ihres Bilds
// in `bild` (`_faktBild`, 30c-news-fakt.js): Aufwind, über der Erwartung,
// Form gegen Laufbahn, der eigene Höchststand, Marke in Sicht, Chronik einer
// Laufbahn, die Meistertitel, Duo-Chemie, ein Duo in Serie, das Rennen um
// das Team der Saison, das Netz der Partner, Rolle und die Gesamtwerte der
// Liga, dazu die Laufbahn selbst: woher das Prestige der letzten vierzehn
// Tage kam, wer in den ersten Sätzen am schnellsten Siege sammelte und wie
// weit jemand in hundert Tagen, einem halben oder einem ganzen Jahr auf der
// Leiter stieg. Dazu die beiden Rückblicke mit festem Termin.
// Vorher standen hier sechsunddreißig Vorlagen, und die meisten nannten
// einen Einzeleintrag oder einen Stand: „Aus der Chronik: 29 von 118
// vergeben", „holte zuletzt Gold", wer bei den Siegen führt, eine zufällige
// Kennzahl eines zufälligen Spielers, die Zahl der Spieltage. Sie sahen
// einander ähnlich, und keiner erzählte, was sich bewegt. Was bleibt, hat
// eine Entwicklung, einen Vergleich oder ein Ziel.
//
// `now` ist die Uhr des Slots. Gezählt wird nur, was bis dahin gespielt
// war: ein nachgetragener Slot sah sonst die Sätze der Tage danach, und die
// Karte erzählte vom Tag ihres Lesers statt vom Tag, an dem sie stand.
function _ambientTemplatePool(now, pm, nameOf){
  // Ein Fun Fact erzählt von der Liga, wie sie heute antritt [§C40]: ein
  // Ruheständler kommt nicht vor — auch nicht als Partner oder im Feld.
  const aktiv = id => ligaAktiv(pm[id]);
  const activePids = Object.keys(pm).filter(aktiv);
  const T = [];
  const jetzt = now.getTime(), TAG = 86400000;
  const ab = jetzt - FF_MIN.tage * TAG, ab90 = ab - 90 * TAG;
  // Der Tag, den ein Satz als Anfang des Fensters nennt: nie vor dem ersten
  // Satz der Liga. In der ersten Woche stand „Gezählt sind die Sätze seit dem
  // 22.02." über einer Liga, die am 05.03. begann.
  const abSatz = Math.max(ab, (matches || []).reduce((t, m) => { const x = mts(m); return x <= jetzt && x < t ? x : t; }, Infinity) || ab);
  const pct = x => Math.round(x * 100);
  const wort = (n, eins, viele) => n === 1 ? eins : n + ' ' + viele;
  // Beide Richtungen einer Frage [§C33]: wer am meisten verliert, steht
  // unter derselben Frage wie wer am meisten holt, mit demselben Bild in
  // umgekehrter Richtung (`neg`, rot). Zieht beides, entscheidet das Los;
  // `ohneNeg` sperrt die Richtung nach unten, wenn die Karte davor schon
  // nach unten zeigte. Gerechnet wird die zweite Richtung erst, wenn sie
  // gebraucht wird: dieselben Zähler aus `basis`, kein zweiter Gang.
  const zweiseitig = (rng, ohneNeg, hoch, tief) => {
    const h = hoch(), t = ohneNeg ? null : tief();
    if(t) t.dataRef = Object.assign({}, t.dataRef, {neg:1});
    if(h && t) return (rng ? rng() : 1) < .5 ? t : h;
    return h || t;
  };

  // ── Ein Gang durch die Sätze bis zum Slot, für alle Vorlagen ───────
  // Je Spieler Laufbahn, die vierzehn Tage und die neunzig davor, je Duo
  // Leistung gegen die Erwartung, dazu das Seitenprofil und die Liga.
  // Leistung heißt wie im Positionsprofil und im Netz der Duos [§C44]: je
  // Satz Sieg und Games gegen die Erwartung aus der Elo aller vier
  // (`m.exp_a`), je zur Hälfte (`posGameLeistung`). Das Profil schreiben
  // dieselben Zähler fort wie die Elo-Rechnung (`posZaehlenPartie`), damit
  // die Karte dieselbe Lage zeigt wie die Seiten-Landkarte.
  let _basis = null;
  const basis = () => {
    if(_basis) return _basis;
    const liste = (matches || []).filter(m => mts(m) <= jetzt).sort((a, b) => mts(a) - mts(b));
    const je = {}, pos = {}, duo = {}, geg = {};
    // `kn`: knappe Sätze der Liga, der Maßstab der dreißig Tage (`knapp_monat`).
    const liga = {n:0, kn:0, games:0, saetze:[], monate:{}, tage:{}, erg:{}, je:{}};
    const leer = pid => ({pid, n:0, w:0, gf:0, first:null, verlauf:[],
      n14:0, w14:0, e14:0, gf14:0, ge14:0, gt14:0, perf14:0, d14:0, dr14:0,
      nVor:0, wVor:0, drVor:0, n90:0, d90:0,
      // Je Saison Sätze, Siege und Elo (die Summe der Deltas, die Elo
      // beginnt jeden Monat neu), dazu derselbe Stand vor vierzehn und vor
      // sieben Tagen. Daraus die Monatstabelle und die Karriere-Elo zum
      // Slot, wie `saisonRang` und `getGlobalSim` sie rechnen — die beiden
      // kennen nur den Stand von jetzt, und ein nachgetragener Slot hätte die
      // Sätze der Tage danach gezählt.
      sz:{}, lauf:0, laufAb:null, bestVor:0, kn:0, kw:0, on:0, ow:0, mon:{}, beg:0, begW:0, wenden:[], kipp:[],
      // Wann der letzte Satz war und der letzte knappe Sieg: der Anlass
      // einer Karte, nach dem die Ziehung das Jüngere vorzieht.
      // Dasselbe nach unten: knappe Niederlagen und gekippte Matches.
      letzt:null, kw14:0, knLetzt:null, kl14:0, klLetzt:null,
      // Die Sätze der dreißig Tage: Zeit, gewonnen, knapp, Ergebnis aus
      // eigener Sicht (`knapp_monat`).
      l30:[]});
    const sidVon = {}, sidOf = m => { const k = String(m.created_at).slice(0, 10);
      return sidVon[k] || (sidVon[k] = seasonOf(m.created_at).id); };
    const woche = jetzt - 7 * TAG, monat30 = jetzt - 30 * TAG;
    for(const m of liste){
      const p = partie(m);
      if(p.winner !== 'A' && p.winner !== 'B') continue;
      const t = mts(m), e = m.exp_a != null ? m.exp_a : .5, d = m.deltas || {};
      const g = (p.gamesA || 0) + (p.gamesB || 0);
      liga.n++; liga.games += g; if(p.knapp) liga.kn++;
      liga.saetze.push({m, t, n:liga.n, games:liga.games});
      const mk = String(m.created_at).slice(0, 7), sid = sidOf(m);
      liga.monate[mk] = {n:liga.n, games:liga.games};
      (liga.tage[mk] || (liga.tage[mk] = new Set())).add(tagKey(t));
      liga.je[mk] = (liga.je[mk] || 0) + 1;
      // Das Ergebnis eines Satzes in der Reihe der Verteilung (6:0 bis 7:6,
      // `FF_SAETZE`); ein Match-Tiebreak und ein offener Satz zählen nicht.
      const s0 = partieSaetze(m)[0];
      if(s0 && s0.art !== 'mtb' && s0.art !== 'open'){
        const i = FF_SAETZE.indexOf(Math.max(s0.a, s0.b) + ':' + Math.min(s0.a, s0.b));
        const z = liga.erg[mk] || (liga.erg[mk] = FF_SAETZE.map(() => 0));
        if(i >= 0) z[i]++;
      }
      // Das Match, das an diesem Satz endet (`begegnungAm`), aus Sicht von
      // Team A dieses Satzes: gedreht heißt, der erste Satz ging verloren.
      const bg = t > monat30 ? begegnungAm(m) : null;
      const bgOk = bg && bg.winner && bg.n > 1;
      [m.a1, m.a2, m.b1, m.b2].forEach(id => { if(id && !pos[id]) pos[id] = posZaehler(); });
      posZaehlenPartie(pos, m, p.winner === 'A', e);
      [[m.a1, m.a1_side, true], [m.a2, m.a2_side, true], [m.b1, m.b1_side, false], [m.b2, m.b2_side, false]].forEach(([id, seite, onA]) => {
        if(!id) return;
        const x = je[id] || (je[id] = leer(id));
        const won = (p.winner === 'A') === onA, exp = onA ? e : 1 - e;
        const gf = onA ? p.gamesA : p.gamesB, ga = onA ? p.gamesB : p.gamesA;
        const delta = Number(d[id]) || 0, drive = seite === 'drive' ? 1 : 0;
        x.n++; if(won) x.w++; x.gf += gf || 0; if(x.first == null) x.first = t; x.letzt = t;
        x.verlauf.push({t, d:delta});
        const sz = x.sz[sid] || (x.sz[sid] = {n:0, w:0, d:0, nAb:0, dAb:0, nW:0, dW:0});
        sz.n++; if(won) sz.w++; sz.d += delta;
        // Der höchste Stand des Monats, für den eigenen Gipfel (`form_gipfel`).
        if(sz.hoch == null || sz.d > sz.hoch){ sz.hoch = sz.d; sz.hochT = t; }
        if(t <= ab){ sz.nAb++; sz.dAb += delta; }
        if(t <= woche){ sz.nW++; sz.dW += delta; }
        if(won){ if(!x.lauf) x.laufAb = t; x.lauf++; }
        else { x.bestVor = Math.max(x.bestVor, x.lauf); x.lauf = 0; }
        // Knapp wie überall [§1.3]: höchstens zwei Games Abstand oder im
        // Tiebreak entschieden (`partie(m).knapp`).
        if(t > monat30) x.l30.push([t, won, !!p.knapp, s0 ? (onA ? `${s0.a}:${s0.b}` : `${s0.b}:${s0.a}`) : `${gf | 0}:${ga | 0}`]);
        if(p.knapp){ x.kn++; if(won){ x.kw++; x.knLetzt = t; if(t > ab) x.kw14++; } else { x.klLetzt = t; if(t > ab) x.kl14++; } } else { x.on++; if(won) x.ow++; }
        x.mon[mk] = {n:x.n, w:x.w, g:x.gf};
        if(bgOk){
          const bw = (bg.winner === 'A') === onA;
          x.beg++; if(bw) x.begW++;
          if(bg.wende) (bw ? x.wenden : x.kipp).push({t, m, saetze:bg.saetze.map(z => onA ? [z.a, z.b] : [z.b, z.a])});
        }
        if(t > ab){
          x.n14++; if(won) x.w14++; x.e14 += exp; x.gf14 += gf || 0; x.gt14 += (gf || 0) + (ga || 0);
          // Erwartet ist ein Vorsprung in Games wie die Siegchance über
          // 50 %: bei 75 % ein Viertel mehr Games, also 62,5 % der Games.
          x.ge14 += ((gf || 0) + (ga || 0)) * (exp + .5) / 2;
          x.perf14 += ((won ? 1 : 0) - exp + posGameLeistung(gf || 0, ga || 0, exp)) / 2;
          x.d14 += delta; x.dr14 += drive;
        } else {
          x.nVor++; if(won) x.wVor++; x.drVor += drive;
          if(t > ab90){ x.n90++; x.d90 += delta; }
        }
      });
      [[m.a1, m.a2, p.winner === 'A', e, p.gamesA, p.gamesB], [m.b1, m.b2, p.winner === 'B', 1 - e, p.gamesB, p.gamesA]]
        .forEach(([x, y, w, exp, gf, ga]) => {
          if(!x || !y) return;
          const k = paarKey(x, y), z = duo[k] || (duo[k] = {g:0, w:0, e:0, s:0, n14:0, w14:0, nVor:0, t:[], lauf:0, best:0, laufAb:null, se:{}, sg:{}, l:[]});
          z.g++; if(w) z.w++; z.e += exp;
          // Die Serie des Duos über alle Spieltage (`duo_lauf`) und je Monat
          // die Elo, die beide zusammen holten, wie das Team der Saison sie
          // zählt (`seasonTeamElo`, `duo_saison`).
          if(w){ if(!z.lauf) z.laufAb = t; z.lauf++; if(z.lauf > z.best) z.best = z.lauf; } else { z.vorBest = Math.max(z.vorBest || 0, z.lauf); z.lauf = 0; }
          const dd = (Number(d[x]) || 0) + (Number(d[y]) || 0);
          z.se[sid] = (z.se[sid] || 0) + dd; z.sg[sid] = (z.sg[sid] || 0) + 1; z.l.push([t, dd, sid]);
          z.s += ((w ? 1 : 0) - exp + posGameLeistung(gf || 0, ga || 0, exp)) / 2;
          z.gf = (z.gf || 0) + (gf || 0); z.ga = (z.ga || 0) + (ga || 0);
          if(t > ab){ z.n14++; if(w) z.w14++; } else z.nVor++;
          z.t.push(t);
          // Derselbe Stand vor vierzehn Tagen, für die Spitze der Duos.
          if(t <= ab){ z.gAb = (z.gAb || 0) + 1; if(w) z.wAb = (z.wAb || 0) + 1; }
        });
      // Sätze gegeneinander: je Paar von Gegnern, wer den Satz holte.
      [m.a1, m.a2].forEach(x => [m.b1, m.b2].forEach(y => {
        if(!x || !y) return;
        const k = paarKey(x, y), o = geg[k] || (geg[k] = {k, n:0, folge:[]});
        o.n++; o.folge.push({m, t, s:p.winner === 'A' ? x : y});
      }));
    }
    return (_basis = {liste, je, pos, duo, geg, liga});
  };
  const feld = () => { const B = basis(); return activePids.map(pid => B.je[pid]).filter(Boolean); };
  // Wer gerade dabei ist [§C33]: in den AMBIENT_DABEI_TAGE Tagen vor dem Slot
  // selbst gespielt. Verglichen wird weiter mit der ganzen aktiven Liga,
  // genannt nur, wer dabei ist. Gefiltert wird, wo eine Frage aus einer Liste
  // wählt, sonst fiele sie aus, sobald der Erste der Liste fehlt; nennt sie
  // nur die Spitze der Liga, hält die Ziehung sie zurück (`_ambientVeraltet`).
  const dabei = id => { const x = basis().je[id]; return !!x && x.letzt != null && jetzt - x.letzt <= AMBIENT_DABEI_TAGE * TAG; };
  // Der letzte Satz der Liga bis zum Slot: der Anlass einer Karte über die Liga.
  const ligaLetzt = () => { const l = basis().liste; return l.length ? mts(l[l.length - 1]) : null; };

  // ── 1. Aufwind: wer in vierzehn Tagen am meisten Elo holt ──────────
  // Gezählt wird, was die Sätze an Elo gebracht haben, nicht der Stand:
  // die Elo beginnt jeden Monat neu, und ein Fenster über den Monatswechsel
  // hätte sonst einen Absturz gezeigt, wo nur der Monat endete. Die Linie
  // ist dieselbe Summe Satz für Satz, die Wochen davor leise, die vierzehn
  // Tage hell.
  // Der Titel vergleicht, statt eine Zahl zu nennen: „holt in 14 Tagen 287
  // Elo" sagte nicht, ob das viel ist. Verglichen wird mit jedem, der in
  // den vierzehn Tagen so viele Sätze spielte, und erst ab FF_MIN.vergleich
  // anderen: „die meiste Elo der Liga" gegen einen einzigen hieße nichts.
  // Nach unten dieselbe Frage: wer in den vierzehn Tagen die meiste Elo
  // verliert, gegen dieselben Vergleiche und ab derselben Schwelle.
  T.push({key:'form_aufwind', make: (rng, gezeigt, ohneNeg) => {
    const karte = (x, neg) => {
      const ver = x.verlauf, i14 = ver.findIndex(v => v.t > ab);
      // Höchstens dreißig Punkte davor und vierzig im Fenster: mehr sind auf
      // 250 Pixeln Breite nur Rauschen. Gekürzt wird gleichmäßig, die Summe
      // bleibt die ganze.
      const davor = ver.slice(Math.max(0, i14 - Math.max(FF_MIN.saetze14, x.n14 * 2)), i14);
      const auswahl = (l, n) => l.length <= n ? l.map((_, i) => i) : Array.from({length:n}, (_, k) => Math.round((k + 1) * l.length / n) - 1);
      let s = 0;
      const vorVals = davor.map(v => (s += v.d)), fenVals = ver.slice(i14).map(v => (s += v.d));
      const v = [0].concat(auswahl(vorVals, 30).map(k => vorVals[k]));
      const abIdx = v.length - 1;
      auswahl(fenVals, 40).forEach(k => v.push(fenVals[k]));
      const N = nameOf(x.pid), seitErst = x.first > ab90;
      return {cat:'personal', ic:neg ? 'trendDown' : 'trendUp', prio:5,
        title:neg ? `${N} verliert in 14 Tagen die meiste Elo der Liga` : `${N} holt in 14 Tagen die meiste Elo der Liga`,
        // Die Karte trägt Schlagzeile und Bild, das Blatt diesen Satz [§C33]:
        // er sagt, was gezählt ist, nicht noch einmal, wie viel. Unter der
        // Karte standen Siege, Sätze und die Elo davor, und dieselben Zahlen
        // zeigte das Bild daneben ein zweites Mal.
        desc:`Es zählt die Elo aus allen Sätzen der letzten 14 Tage, auch über einen Monatswechsel hinweg.`,
        dataRef:{ambientPid:x.pid, anlass:x.letzt, bild:{f:'aufwind', p:x.pid, v:v.map(y => Math.round(y)), ab:abIdx,
          plus:Math.round(x.d14), n:x.n14, w:x.w14, vor:Math.round(x.d90), nVor:seitErst ? x.nVor : x.n90, seit:seitErst ? x.first : null}}};
    };
    const feldN = feld().filter(y => y.n14 >= FF_MIN.saetze14);
    const erster = vorz => feldN.slice().sort((a, b) => vorz * (b.d14 - a.d14) || (a.pid < b.pid ? -1 : 1))[0];
    const genug = feldN.length >= FF_MIN.vergleich + 1;
    return zweiseitig(rng, ohneNeg,
      () => { const x = erster(1); return genug && x && x.nVor >= FF_MIN.saetze14 && x.d14 >= FF_MIN.aufwind ? karte(x, false) : null; },
      () => { const x = erster(-1); return genug && x && x.nVor >= FF_MIN.saetze14 && x.d14 <= -FF_MIN.abwind ? karte(x, true) : null; });
  }});

  // ── 2. Über der Erwartung: wer mehr gewinnt, als die Elo sagt ──────
  // Gereiht nach der Leistung je Satz, mit POS_SCHRUMPF Sätzen zur Mitte
  // gezogen wie im Netz der Duos: zwölf Sätze sagen mehr als zehn. Das Bild
  // zeigt beide Hälften der Leistung, Siege und Games, je gegen ihre
  // Erwartung.
  // Nach unten: wer so viele Sätze weniger gewinnt, als die Elo sagt; das
  // Bild zeigt dann das fehlende Stück bis zur Marke (`weniger`).
  T.push({key:'form_erwartung', make: (rng, gezeigt, ohneNeg) => {
    const lf = y => y.perf14 / (y.n14 + POS_SCHRUMPF);
    const erster = (vorz, mind) => feld().filter(y => y.n14 >= FF_MIN.saetze14 && vorz * (y.w14 - y.e14) >= mind)
      .sort((a, b) => vorz * (lf(b) - lf(a)) || (a.pid < b.pid ? -1 : 1))[0];
    return zweiseitig(rng, ohneNeg, () => { const x = erster(1, FF_MIN.ueberSiege); return x ? karte(x, false) : null; },
      () => { const x = erster(-1, FF_MIN.ueberSiege); return x ? karte(x, true) : null; });
    function karte(x, neg){
    const N = nameOf(x.pid);
    return {cat:'personal', ic:neg ? 'sollMinus' : 'target', prio:5,
      // Erwartete Siege ganz, wie man sie sagt: „erwartet waren 10,3"
      // und „gewinnt mehr, als die Elo erwarten lässt" las niemand beim
      // ersten Mal [§C33].
      // Die Zahl im Titel ist die Differenz der beiden Zahlen im Bild: aus
      // „14 von 17, erwartet 10" las man 4, der Titel sagte aus 10,3 aber 3.
      // Der Zeitraum steht im Blatt: „in 14 Tagen" im Titel stand über
      // „14 von 17" im Bild, zwei Vierzehnen mit zwei Bedeutungen.
      title:neg ? `${N} gewinnt ${wort(Math.round(x.e14) - x.w14, 'einen Satz', 'Sätze')} weniger als erwartet`
        : `${N} gewinnt ${x.w14 - Math.round(x.e14)} Sätze mehr als erwartet`,
      // Der Zeitraum als Datum: als „14 Tage" stand er einmal neben „14 von
      // 17" im Bild, und die Zahl der Karte schien sich zu wiederholen.
      desc:`Die Siegchance vor jedem Satz kommt aus der Elo der vier Spieler. Zusammengezählt ergeben die Chancen seit dem ${datumFmt(abSatz, 'tmx')} die erwarteten Siege.`,
      dataRef:{ambientPid:x.pid, anlass:x.letzt, bild:{f:'erwartung', p:x.pid, n:x.n14, s:x.w14, e:+x.e14.toFixed(1),
        g:x.gt14, gf:x.gf14, ge:+x.ge14.toFixed(1),
        l:+(x.perf14 / x.n14 * 100).toFixed(1)}}};
    }
  }});

  // ── 3. Form gegen Laufbahn: wer weit über oder unter der eigenen Quote spielt
  // Beide Richtungen [§C33], je unter sich: nach oben die drei, die am
  // weitesten zulegen, nach unten die drei, die am weitesten nachlassen.
  // Gemessen wird gegen die Laufbahn VOR dem Fenster: sonst zöge die Form
  // ihren eigenen Maßstab mit.
  T.push({key:'form_laufbahn', make: (rng, gezeigt, ohneNeg) => {
    const alle = feld().filter(y => y.n14 >= FF_MIN.saetze14 && y.nVor >= FF_MIN.laufbahn)
      .map(y => ({y, d:y.w14 / y.n14 - y.wVor / y.nVor}));
    const karte = neg => {
      const l = alle.filter(z => neg ? z.d < 0 : z.d > 0)
        .sort((a, b) => (neg ? a.d - b.d : b.d - a.d) || (a.y.pid < b.y.pid ? -1 : 1));
      if(!l.length || Math.abs(l[0].d) < FF_MIN.abweichung) return null;
      const x = l[0].y, N = nameOf(x.pid), q = pct(x.w14 / x.n14);
      return {cat:'personal', ic:neg ? 'sollMinus' : 'chartBar', prio:5,
        // „zuletzt" wie die Legende im Bild: „in 14 Tagen" stand dort über
        // einer Zeile „+14" eines anderen Spielers [§C33]. Nach unten nennt
        // der Titel die Laufbahn mit: „gewinnt zuletzt 38 % der Sätze" läse
        // sich ohne sie wie ein Lob. Das Bild trägt keine Quote, nur den Abstand.
        title:neg ? `${N} gewinnt zuletzt ${q}\u00a0% der Sätze statt ${pct(x.wVor / x.nVor)}\u00a0%`
          : `${N} gewinnt zuletzt ${q}\u00a0% der Sätze`,
        desc:`Die Siegquote seit dem ${datumFmt(abSatz, 'tmx')} im Vergleich mit der ganzen Laufbahn davor.`,
        dataRef:{ambientPid:x.pid, anlass:x.letzt, bild:{f:'hantel',
          r:l.slice(0, 3).map(z => [z.y.pid, pct(z.y.wVor / z.y.nVor), pct(z.y.w14 / z.y.n14), z.y.n14, z.y.nVor])}}};
    };
    return zweiseitig(rng, ohneNeg, () => karte(false), () => karte(true));
  }});

  // Kein Fun Fact zählt auf einen Anlass hin, den eine Karte des Spieltags
  // selbst feiert: „steht vor dem 200. Sieg" stand im Feed, und zwei Sätze
  // später feierte die Karte des Satzes den 200. Sieg. Die Marke in Sicht
  // (Sätze, Siege, Games, Prestige-Stufe) und der Rekord in Reichweite sind
  // deshalb keine Fragen mehr; die runden Marken feiert der Satz, eine neue
  // Stufe die Insignium-Karte, einen Rekord die Karte, die ihn bricht. Ihre
  // Bilder (`marke`, `rekordziel`) bleiben für gespeicherte Karten.

  // ── 5. Chronik einer Laufbahn: die Monate eines Spielers ───────────
  // Gezählt werden nur geschlossene Monate: der laufende kann bis zu seinem
  // Ende jeden Eintrag noch wechseln. Ein Monat zählt mit einem Eintrag, der
  // keine Schattenseite ist — „steht in der Chronik" ist hier ein Lob, und
  // die Schattenseite meldet der Feed nicht [§C35]. Die Reihe zeigt jeden
  // Monat in der Farbe seiner Stufe wie die Chronik-Tabelle [§C25]; ein
  // Strich heißt gewertet ohne Eintrag, ein leeres Feld nicht gewertet.
  T.push({key:'chronik_reihe', make: (rng, gezeigt) => {
    if(typeof seasonTitles !== 'function' || typeof allPastSeasons !== 'function') return null;
    let sids = [];
    try { sids = allPastSeasons().filter(sid => seasonEnd(sid).getTime() <= jetzt).sort(); } catch(e){ return null; }
    if(sids.length < FF_MIN.chronikMonate) return null;
    const TT = sids.map(sid => { try { return seasonTitles(sid); } catch(e){ return null; } });
    const zelle = (T2, pid) => {
      if(!T2) return null;
      const st = chronikZellStufe(T2, pid);
      if(st && st !== 'schatten'){ const a = chronikEintragVon(T2, pid) || {}; return [T2.sid, st, a.ic || 'scroll', a.name || '', a.titleId || '']; }
      const gew = (T2.awarded || []).some(a => a.pid === pid) || (T2.empty || []).includes(pid);
      return [T2.sid, gew ? '-' : '', '', '', ''];
    };
    const kand = [];
    activePids.forEach(pid => {
      const z = TT.map(T2 => zelle(T2, pid) || ['', '', '', '', '']);
      const mit = z.filter(c => c[1] && c[1] !== '-');
      if(!mit.length) return;
      let serie = 0; for(let i = z.length - 1; i >= 0 && z[i][1] && z[i][1] !== '-'; i--) serie++;
      const letzte = z[z.length - 1];
      // Neu ist eine Reihe nur, wenn der letzte geschlossene Monat sie
      // verlängert hat: sonst stand dieselbe Zahl der Monate einen Monat
      // später noch einmal da.
      const frisch = letzte[1] && letzte[1] !== '-';
      if(serie >= FF_MIN.chronikMonate) kand.push({pid, art:'serie', k:serie, z, letzte});
      if(mit.length === 1 && letzte[1] && letzte[1] !== '-') kand.push({pid, art:'neu', k:1, z, letzte,
        vorher:z.slice(0, -1).filter(c => c[1] === '-').length});
      if(frisch && mit.length >= FF_MIN.chronikMonate) kand.push({pid, art:'meiste', k:mit.length, z, letzte});
    });
    // „Die meisten" nur für den einen, der vorn liegt.
    const meiste = kand.filter(c => c.art === 'meiste').sort((a, b) => b.k - a.k);
    const top = meiste[0] && (!meiste[1] || meiste[1].k < meiste[0].k) ? meiste[0] : null;
    // „Die meisten" nur, wenn es einen gibt, der folgt: allein in der
    // Chronik zu stehen, ist kein Vergleich. Und eine Reihe derselben
    // Person wächst jeden Monat um einen: sie steht erst wieder, wenn die
    // Karte dazwischen eine andere zeigte (`stand`). Gemessen über neun
    // Jahre stand „Ella steht in 86, 87, 88 Monaten in der Chronik" in drei
    // Monaten hintereinander.
    const l = kand.filter(c => c.art !== 'meiste').concat(top && meiste[1] ? [top] : [])
      .filter(c => !gezeigt || !gezeigt(c.art, c.pid));
    if(!l.length) return null;
    l.sort((a, b) => (a.pid + a.art < b.pid + b.art ? -1 : 1));
    const c = l[Math.floor(rng() * l.length)] || l[0], N = nameOf(c.pid);
    const zweiter = c.art === 'meiste' ? meiste[1] : null;
    const zuletzt = c.z.slice().reverse().find(x => x[1] && x[1] !== '-');
    // Die Monate zeigt der Streifen, die Einträge das Blatt darunter; der
    // Satz sagt, was zählt [§C33].
    const zaehlt = 'Gezählt wird jeder geschlossene Monat mit einem Eintrag, der keine Schattenseite ist.';
    const text = {
      serie:[`${N} steht seit ${c.k} Monaten ohne Pause in der Chronik`, `${zaehlt} Zuletzt kam „${zuletzt[3]}“ dazu.`],
      neu:[`${N} steht zum ersten Mal in der Chronik`,
        `${zaehlt} ` + (c.vorher ? `${N} spielte schon ${wort(c.vorher, 'einen Monat', 'Monate')} davor ohne Eintrag.`
          : `Im ${monatWort(c.letzte[0])} kam „${c.letzte[3]}“ dazu.`)],
      meiste:[`${N} steht in mehr Monaten in der Chronik als jeder andere`,
        zweiter ? `${zaehlt} ${N} steht in ${c.k} davon, ${nameOf(zweiter.pid)} folgt mit ${zweiter.k}.` : '']
    }[c.art];
    return {cat:'history', ic:'scroll', prio:5, title:text[0], desc:text[1],
      dataRef:{ambientPid:c.pid, stand:c.art + '#' + c.pid, anlass:seasonEnd(sids[sids.length - 1]).getTime(), bild:{f:'reihe', p:c.pid, art:c.art, n:c.k,
        // So viele Zeilen zu zwölf Monaten, dass der Anfang der Serie und
        // der Monat davor im Bild sind, höchstens drei: mit zwölf Zellen
        // stand „seit 22 Monaten ohne Pause" über einem Streifen, der nur
        // ein Jahr zeigte, und die Klammer der Serie lief über alle Zellen.
        z:c.z.slice(-Math.min(36, Math.max(12, Math.ceil(((c.art === 'serie' ? c.k : c.z.length) + 1) / 12) * 12)))}}};
  }});

  // ── 6. Duo-Chemie: welches Duo zusammen über der Erwartung spielt ──
  // Dieselbe Rechnung wie die Farbe im Netz der Duos (`_einblickNetz`):
  // je Satz Sieg und Games gegen die Erwartung, über die gemeinsamen Sätze
  // mit POS_SCHRUMPF zu null gezogen. Nicht die Siegquote: zwei Starke
  // gewinnen zusammen immer viel, und die Karte nannte dann immer dieselben.
  // Nach unten dasselbe Duo-Paar mit umgekehrtem Vorzeichen: zwei, die
  // zusammen weniger gewinnen, als die Elo sagt, ab denselben Schwellen.
  T.push({key:'duo_chemie', make: (rng, gezeigt, ohneNeg) => {
    const B = basis();
    const l = Object.keys(B.duo).map(k => { const [a, b] = k.split('|'), z = B.duo[k];
      return {a, b, z, v:z.s / (z.g + POS_SCHRUMPF)}; })
      .filter(x => aktiv(x.a) && aktiv(x.b) && x.z.g >= DUO_MIN);
    // Gesagt wird es in Siegen: „sechs Sätze mehr als erwartet" liest man
    // beim ersten Mal, „spielen zusammen über der Erwartung" nicht. Gereiht
    // wird weiter nach der Leistung; die Karte steht nur, wenn auch die
    // Siege es sagen (`duoMehr`), sonst stimmte der Satz nicht.
    // Geordnet nach dem, was die Karte sagt: nach der Leistung geordnet stand
    // im Bild ein Nachbar mit mehr Siegen über der Erwartung als das Duo im
    // Titel, und „Kein anderes Duo liegt so weit vorn" stimmte nicht.
    // Nur ein Duo, das in den vierzehn Tagen zusammen stand: die Chemie
    // eines Paars, das nicht mehr zusammen spielt, ist ein alter Stand.
    const karte = vz => {
      const mehr = y => Math.round(vz * (y.z.w - y.z.e)), roh = y => vz * (y.z.w - y.z.e);
      const gut = l.filter(y => y.z.g >= FF_MIN.duoSaetze && vz * y.v >= FF_MIN.duoUeber && mehr(y) >= FF_MIN.duoMehr && y.z.n14 > 0)
        .sort((p, q) => roh(q) - roh(p) || vz * (q.v - p.v) || (p.a + p.b < q.a + q.b ? -1 : 1));
      const x = gut[0];
      if(!x) return null;
      const spitze = l.filter(y => y.z.g >= FF_MIN.duoSaetze).every(y => y === x || roh(y) < roh(x));
      const A = nameOf(x.a), Bn = nameOf(x.b), wie = vz > 0 ? 'mehr' : 'weniger';
      return {cat:'team', ic:vz > 0 ? 'duo' : 'sollMinus', prio:5,
        title:`${A} und ${Bn} gewinnen zusammen ${mehr(x)} Sätze ${wie} als erwartet`,
        // Die Zahlen stehen in der Bahn; der Satz im Blatt sagt, woher die
        // Erwartung kommt. „Die Elo der vier ließ 43,7 erwarten" warf die
        // Frage auf, was die Gegner damit zu tun haben.
        desc:`Die Siegchancen vor allen gemeinsamen Sätzen ergeben zusammen die erwarteten Siege.`
          + (spitze ? ` Kein anderes Duo gewinnt so viel ${wie} als erwartet.` : ''),
        dataRef:{ambientPids:[x.a, x.b], pairKind:'team', anlass:x.z.t[x.z.t.length - 1], bild:{f:'bogen', a:x.a, b:x.b, g:x.z.g, w:x.z.w,
          e:+x.z.e.toFixed(1), v:Math.round(x.v * 100)}}};
    };
    return zweiseitig(rng, ohneNeg, () => karte(1), () => karte(-1));
  }});

  // ── 7. Rolle: wer meist auf der schwächeren Seite steht oder wechselt
  // Das Profil ist das der Seiten-Landkarte [§C44]: waagerecht der Anteil
  // der Sätze rechts, senkrecht, auf welcher Seite die Leistung gegen den
  // eigenen Schnitt höher ist. Ein Wechsel geht vor: er ist neu, die
  // schwächere Seite ist ein Zustand.
  T.push({key:'rolle_seite', make: () => {
    const B = basis();
    const lage = pid => positionsLage(B.pos[pid] || posZaehler());
    const seite = d => d ? 'Drive' : 'Revés';
    const wechsel = feld().filter(y => y.n14 >= FF_MIN.saetze14 && y.nVor >= FF_MIN.wechselVor)
      .map(y => ({y, a14:y.dr14 / y.n14, aV:y.drVor / y.nVor})).filter(z => Math.abs(z.a14 - z.aV) >= FF_MIN.wechsel)
      .sort((p, q) => Math.abs(q.a14 - q.aV) - Math.abs(p.a14 - p.aV) || (p.y.pid < q.y.pid ? -1 : 1))[0];
    if(wechsel){
      const x = wechsel.y, N = nameOf(x.pid), L = lage(x.pid), nachDrive = wechsel.a14 > wechsel.aV;
      const qv = pct(nachDrive ? wechsel.aV : 1 - wechsel.aV);
      return {cat:'personal', ic:'sideSwap', prio:5, title:`${N} wechselt die Seite`,
        // Den Anteil der vierzehn Tage zeigt das Bild; der Satz nennt den
        // davor, den das Bild nur als Strich zeigt.
        desc:`Verglichen werden die Sätze der letzten 14 Tage mit allen davor. ${qv === 0 ? `Davor spielte ${N} keinen Satz auf der ${seite(nachDrive)}-Seite.` : `Davor stand ${N} in ${qv}\u00a0% der Sätze auf der ${seite(nachDrive)}-Seite.`}`,
        dataRef:{ambientPid:x.pid, anlass:x.letzt, bild:{f:'haelfte', p:x.pid, art:'wechsel', a:+wechsel.a14.toFixed(3), av:+wechsel.aV.toFixed(3),
          rA:+L.rA.toFixed(4), rD:+L.rD.toFixed(4), xv:+wechsel.aV.toFixed(3), x14:+wechsel.a14.toFixed(3), n14:x.n14, nVor:x.nVor}}};
    }
    // Die schwächere Seite ist ein Zustand; sie steht nur für jemanden, der
    // gerade spielt (`rolleJung` Sätze in vierzehn Tagen).
    const B14 = pid => (B.je[pid] || {}).n14 || 0;
    const schwach = activePids.map(pid => ({pid, L:lage(pid)})).filter(({pid, L}) => {
      if(B14(pid) < FF_MIN.rolleJung) return false;
      if(L.staerker === 'beide' || L.aG + L.dG < FF_MIN.rolleSaetze || Math.min(L.aG, L.dG) < 5) return false;
      const meistDrive = L.anteil >= .5;
      return (meistDrive ? 'drive' : 'reves') !== L.staerker && Math.max(L.anteil, 1 - L.anteil) >= FF_MIN.rolleMeist;
    }).sort((p, q) => Math.abs(q.L.rA - q.L.rD) - Math.abs(p.L.rA - p.L.rD) || (p.pid < q.pid ? -1 : 1))[0];
    if(!schwach) return null;
    const L = schwach.L, N = nameOf(schwach.pid), meistDrive = L.anteil >= .5;
    return {cat:'personal', ic:'sideSwap', prio:4, title:`${N} spielt meist auf der schwächeren Seite`,
      // Den Anteil zeigt das Bild als Höhe und Zahl; der Satz nennt beide
      // Seiten. „Besser heißt, auf dieser Seite gewinnt …" stand unter einem
      // Titel über die SCHWÄCHERE Seite, und „diese" ließ offen, welche.
      desc:`Meist steht ${N} auf ${meistDrive ? 'Drive' : 'Revés'}. Über die ganze Laufbahn läuft es auf ${meistDrive ? 'Revés' : 'Drive'} aber besser.`,
      dataRef:{ambientPid:schwach.pid, anlass:(B.je[schwach.pid] || {}).letzt, bild:{f:'haelfte', p:schwach.pid, art:'schwach', a:+L.anteil.toFixed(3),
        rA:+L.rA.toFixed(4), rD:+L.rD.toFixed(4), aG:L.aG, dG:L.dG}}};
  }});

  // ── 8. Die Gesamtwerte der Liga: eine runde Zahl und ihr Weg ───────
  // Jeder hundertste Satz und jedes tausendste Game, dann im Schritt der
  // Liga (`_ligaSchritt`: Sätze ab 1.000 je 500, ab 10.000 je 1.000; Games ab
  // 10.000 je 5.000, ab 100.000 je 10.000), sonst stünde jeden Monat eine
  // Marke da. Gezählt wird jeder Satz der Liga, auch der eines Ruheständlers;
  // nur genannt wird er nicht [§C40].
  //
  // Das Bild zeigt die Marke selbst: die letzten runden Marken als Leiste,
  // jede mit Monat und Jahr, in dem sie fiel, und dazwischen, wie lange es
  // bis zur nächsten dauerte — man sieht, ob die Liga schneller wird. Vorher
  // standen Säulen „Sätze je Monat" darunter: sie sagten nichts über die
  // Marke, der angebrochene Monat sah aus wie ein Einbruch, und über einen
  // Jahreswechsel standen zweimal „J" und „M" auf der Achse. Die Sieger des
  // Satzes standen als Gesichter auf der Karte, ohne dass die Karte sagte,
  // wofür; welcher Satz die Marke riss, steht jetzt im Blatt als Satz.
  // Erzählt wird nur eine Marke, die in den vierzehn Tagen fiel, wie in der
  // Kicker-Liga: „Die Liga steht vor dem 200. Satz" zählte auf einen Anlass
  // hin, statt ihn zu erzählen.
  T.push({key:'liga_marke', make: () => {
    const B = basis(), L2 = B.liga;
    if(!L2.n) return null;
    const basisVon = art => art === 'saetze' ? FF_MIN.ligaSaetze : FF_MIN.ligaGames;
    const wert = (art, x) => art === 'saetze' ? x.n : x.games;
    // Der erste Satz, mit dem die Liga `v` erreichte (die Liste ist sortiert).
    const bei = (art, v) => { let lo = 0, hi = L2.saetze.length - 1, r = null;
      while(lo <= hi){ const mid = (lo + hi) >> 1; if(wert(art, L2.saetze[mid]) >= v){ r = L2.saetze[mid]; hi = mid - 1; } else lo = mid + 1; }
      return r; };
    const ergebnis = art => {
      const ist = art === 'saetze' ? L2.n : L2.games, b0 = basisVon(art);
      const st = _ligaSchritt(ist, b0), marke = Math.floor(ist / st) * st;
      const s = marke > 0 ? bei(art, marke) : null;
      return s && s.t > ab ? {art, marke, ist, s} : null;
    };
    const r = ergebnis('saetze') || ergebnis('games');
    if(!r) return null;
    // Die Leiste: bis zu drei Marken davor im Schritt der neuen, mit dem
    // Zeitpunkt, an dem jede fiel. Der Schritt bleibt in einer Leiste gleich,
    // auch wenn die Marken davor kleiner gerechnet wurden: sonst lägen 9.500
    // und 10.000 als halber Abstand neben 10.000 und 11.000.
    const st = _ligaSchritt(r.marke, basisVon(r.art));
    const leiste = [];
    for(let v = r.marke, k = 0; v > 0 && k < 4; v -= st, k++){
      const s = bei(r.art, v);
      if(s) leiste.unshift([v, s.t]);
    }
    const sieger = r.art === 'saetze' ? _spSieger(r.s.m) : [];
    const mitNamen = sieger.length && sieger.every(aktiv);
    const M = tausender(String(r.marke)), wo = tagImSatz(new Date(L2.saetze[0].t));
    const schnitt = komma(L2.games / L2.n);
    const monate = Object.keys(L2.monate).length;
    // Was fehlt und wie lange jede Marke dauerte, steht im Bild; der Satz im
    // Blatt sagt, welcher Satz sie riss und was gezählt wird [§C33].
    const seit = `seit dem ersten Satz am ${wo}`;
    const text = r.art === 'saetze'
      // Erst der Satz der Marke, dann die Zählung: hinter „Gezählt wird
      // jeder Satz …" bezog sich „ihn" auf jeden Satz.
      ? [`Die Liga hat ihren ${M}. Satz gespielt`, (mitNamen
          ? `Gewonnen haben ihn ${_namenListe(sieger.map(nameOf))} mit ${standFuer(r.s.m)} am ${tagImSatz(r.s.m.created_at)}`
          : `Gespielt wurde er am ${tagImSatz(r.s.m.created_at)}`) + ` Es zählt jeder Satz der Liga ${seit}`]
      : [`Die Liga hat ${M} Games gespielt`, `Erreicht wurde das am ${tagImSatz(r.s.m.created_at)} Ein Satz hat im Schnitt ${schnitt} Games.`];
    // Keine Gesichter auf der Karte (`ambientPids` leer): sie zeigten die
    // Sieger eines Satzes, den die Karte nicht nannte. Die Namen stehen im
    // Satz des Blatts.
    return {cat:'history', ic:'padelBall', prio:6, title:text[0], desc:tausender(text[1]),
      dataRef:{ambientPids:[], anlass:r.s.t, bild:{f:'ligaleiste', art:r.art, m:r.marke, n:r.ist, erreicht:true,
        l:leiste, jeMonat:Math.round(r.ist / monate)}}};
  }});

  // ═══ Die zweite Reihe der Fragen [§C33] ═══════════════════════════
  // Mit acht Fragen blieb der Slot an jedem zweiten stillen Tag leer: die
  // Paar-Sperre (dieselbe These über dieselbe Person einmal in dreißig
  // Tagen) liess nichts Frisches übrig, und „Marke in Sicht" stand an jedem
  // vierten Tag. Jede Frage hier hat ihre eigene Aussage: keine zwei fragen
  // nach demselben Wert über dieselbe Strecke. Alles zählt bis zur Uhr des
  // Slots (`basis`), ausser dem Prestige: seine Rechnung kennt nur den
  // Stand von jetzt, und es zieht nur, wenn nach dem Slot kein Satz kam.
  const startElo = (typeof cfg === 'object' && cfg && cfg.start_elo) || 0;
  const sidJetzt = seasonOf(now).id;
  const nachher = (matches || []).some(m => mts(m) > jetzt);
  // Die Karriere-Elo zum Slot, wie die Ewige Tafel sie rechnet
  // (`_eloErgebnis`): der Schnitt der Saison-Endstände, gewichtet nach
  // Sätzen. `vorher` ist derselbe Stand vor vierzehn Tagen.
  const karriere = (x, vorher) => { let se = 0, sn = 0;
    Object.keys(x.sz).forEach(sid => { const z = x.sz[sid], n = vorher ? z.nAb : z.n;
      if(n){ se += (startElo + (vorher ? z.dAb : z.d)) * n; sn += n; } });
    return sn ? se / sn : null; };
  // Die Tabelle eines Monats zum Slot (`saisonRang`), `woche` eine Woche davor.
  // Gleiche Elo ordnet nach Siegen, dann nach Namen, wie der Verlauf
  // darunter: sonst stand im Titel ein anderer vorn als im Bild.
  const monatsTabelle = (sid, woche) => feld().map(x => { const z = x.sz[sid];
    const n = z ? (woche ? z.nW : z.n) : 0;
    return n ? {pid:x.pid, n, w:woche ? null : z.w, elo:Math.round(startElo + (woche ? z.dW : z.d))} : null; })
    .filter(Boolean).sort((a, b) => b.elo - a.elo || (b.w || 0) - (a.w || 0) || nameOf(a.pid).localeCompare(nameOf(b.pid), 'de'));
  const monatsTag = now.getDate();
  // Der Platz jedes Spielers am Ende jedes Tages des Monats bis zum Slot,
  // in der Ordnung der Tabelle (Elo, dann Siege): daraus zeichnet die Karte
  // die Vorschau des Positionsverlaufs (`posvMiniSvg`), wie sie unter der
  // Rangliste steht. Vorher zeigte sie die Tabelle selbst, die man beim
  // Öffnen der App ohnehin als Erstes sieht. Gespeichert werden die ersten
  // fünf und die Genannten; `N` ist das ganze Feld, damit die Achse stimmt.
  // Die Farben wie im Verlauf (`posvFarben`).
  // Wer im Monat gespielt hat, steht darin, auch nach dem Karriereende
  // [§C40]: der Monat gehört ihm.
  const monatsVerlauf = (sid, hl) => {
    const ms = basis().liste.filter(m => (seasonOf(m.created_at) || {}).id === sid);
    const D = monatsTag, o = {}, pos = {}, st = new Set();
    let i = 0;
    for(let tag = 1; tag <= D; tag++){
      for(; i < ms.length && new Date(mts(ms[i])).getDate() <= tag; i++){
        const m = ms[i], w = partie(m).winner;
        if(w !== 'A' && w !== 'B') continue;
        st.add(tag);
        [[m.a1, w === 'A'], [m.a2, w === 'A'], [m.b1, w === 'B'], [m.b2, w === 'B']].forEach(([id, sieg]) => {
          if(!id || !pm[id] || !sichtbar(pm[id])) return;
          const x = o[id] || (o[id] = {id, e:0, w:0});
          x.e += Number((m.deltas || {})[id]) || 0; if(sieg) x.w++;
        });
      }
      Object.values(o).map(x => ({id:x.id, elo:Math.round(startElo + x.e), w:x.w}))
        .sort((a, b) => b.elo - a.elo || b.w - a.w || nameOf(a.id).localeCompare(nameOf(b.id), 'de'))
        .forEach((x, k) => { (pos[x.id] || (pos[x.id] = new Array(D).fill(0)))[tag - 1] = k + 1; });
    }
    const ende = Object.keys(pos).sort((a, b) => pos[a][D - 1] - pos[b][D - 1]), farbe = posvFarben(ende);
    return {f:'posv', sid, N:ende.length, D, st:[...st].sort((a, b) => a - b), hl:hl || [],
      r:ende.filter((id, k) => k < 5 || (hl || []).includes(id)).map(id => [id, pos[id], farbe[id]])};
  };
  // Der Monat im Satz ohne Jahr, wenn es das Jahr des Slots ist: „im
  // August 2026" stand zweimal in einem Satz von zwölf Wörtern.
  const monatWort = sid => sid.slice(0, 4) === String(now.getFullYear()) ? seasonLabel(sid).replace(/\s*\d{4}$/, '') : seasonLabel(sid);
  const MON = monatWort(sidJetzt);

  // ── 9. Die Serie: wer die eigene Bestmarke erreicht ────────────────
  // Eine laufende Serie meldet die Karte des Satzes, mit dem sie wächst.
  // Der Fun Fact fragt etwas anderes: ob sie so lang ist wie die längste
  // eigene. Gezählt wird nicht auf sie hin: „braucht noch zwei Siege zur
  // eigenen Bestmarke" stand im Feed, und zwei Sätze später meldete die
  // Karte des Satzes die Serie selbst [§C33].
  T.push({key:'form_serie', make: () => {
    const alle = Object.values(basis().je);
    // Mit einer Laufbahn davor: am dritten Tag der Liga ist jede Serie die
    // längste, und „die längste Serie davor waren 0" sagt nichts. Und sie
    // läuft nur, solange jemand spielt: ungerissen bleibt sie auch bei dem,
    // der seit Wochen fehlt.
    const l = feld().filter(x => dabei(x.pid) && x.lauf >= FF_MIN.serie && x.lauf >= x.bestVor && x.n - x.lauf >= FF_MIN.laufbahn)
      .sort((a, b) => (a.bestVor - a.lauf) - (b.bestVor - b.lauf) || b.lauf - a.lauf || (a.pid < b.pid ? -1 : 1));
    const x = l[0];
    if(!x) return null;
    const N = nameOf(x.pid), k = x.lauf, rest = x.bestVor - k;
    const liga = Math.max(...alle.map(y => Math.max(y.bestVor, y.lauf)));
    // Seit wann und wie lang die Serie ist, zeigt das Bild; der Satz im
    // Blatt sagt, was eine Serie ist [§C33]. Die Serie der Liga steht in
    // den Zahlen darunter.
    const serieIst = 'Eine Serie sind gewonnene Sätze in Folge, über alle Spieltage hinweg.';
    const text = rest < 0
      ? [`${N} gewinnt ${k} Sätze in Folge, so viele wie nie`, `${serieIst} Jeder weitere Sieg verlängert den Bestwert.`]
      : [`${N} gewinnt ${k} Sätze in Folge und erreicht die eigene Bestmarke`, `${serieIst} Der nächste Sieg wäre ein neuer Bestwert.`];
    return {cat:'personal', ic:'flame', prio:5, title:text[0], desc:text[1],
      dataRef:{ambientPid:x.pid, anlass:x.letzt, bild:{f:'treppe', p:x.pid, k, best:x.bestVor, liga, ab:x.laufAb, n:x.n, w:x.w}}};
  }});

  // ── 10. Die Wende: wer Matches nach dem ersten Satz noch dreht ────
  // Das Match ist die Begegnung (`begegnungAm`), gewertet an ihrem letzten
  // Satz; gedreht heißt, der erste Satz ging verloren. Nur der eine, der
  // es in dreißig Tagen am häufigsten tat. Nach unten dieselbe Begegnung
  // von der anderen Seite: der erste Satz gewonnen, das Match verloren.
  T.push({key:'form_wende', make: (rng, gezeigt, ohneNeg) => {
    const karte = neg => {
      const zahl = x => (neg ? x.kipp : x.wenden).length;
      const l = feld().filter(x => zahl(x) >= FF_MIN.wenden)
        .sort((a, b) => zahl(b) - zahl(a) || (neg ? (b.beg - b.begW) - (a.beg - a.begW) : b.begW - a.begW) || (a.pid < b.pid ? -1 : 1));
      const x = l[0];
      if(!x || (l[1] && zahl(l[1]) === zahl(x))) return null;
      const N = nameOf(x.pid), r = neg ? x.kipp : x.wenden;
      // Verglichen, nicht gezählt: „dreht 2 Matches" sagte nicht, ob das viel
      // ist; die Zahl zeigt das Bild.
      return {cat:'personal', ic:neg ? 'trendDown' : 'comeback', prio:5,
        title:neg ? `${N} verliert die meisten Matches nach gewonnenem ersten Satz`
          : `${N} dreht die meisten Matches nach verlorenem ersten Satz`,
        desc:neg ? `Den ersten Satz gewonnen und das Match trotzdem verloren. In den letzten 30 Tagen passierte das niemandem so oft.`
          : `Den ersten Satz verloren und das Match trotzdem gewonnen. In den letzten 30 Tagen schaffte das niemand so oft.`,
        dataRef:{ambientPid:x.pid, anlass:r[r.length - 1].t, bild:{f:'wende', p:x.pid, k:r.length, beg:x.beg, begW:x.begW,
          l:r.slice(-4).map(w => [w.t, w.saetze])}}};
    };
    return zweiseitig(rng, ohneNeg, () => karte(false), () => karte(true));
  }});

  // ── 11. Knappe Sätze: wer sie öfter oder seltener gewinnt als die übrigen
  // Knapp wie überall (`partie(m).knapp`). Nach unten dieselbe Frage: wer
  // die knappen Sätze deutlich seltener holt als die übrigen.
  T.push({key:'spieler_knapp', make: (rng, gezeigt, ohneNeg) => {
    // Gezählt wird die Laufbahn, stehen darf die Karte nur nach knappen
    // Sätzen in den vierzehn Tagen, gewonnen oder verloren wie die Richtung:
    // sonst sagte sie Monat für Monat dasselbe.
    const karte = neg => {
      const l = feld().filter(x => x.kn >= FF_MIN.knapp && x.on >= FF_MIN.knapp && (neg ? x.kl14 : x.kw14) >= FF_MIN.knappJung)
        .map(x => ({x, d:(x.kw / x.kn - x.ow / x.on) * (neg ? -1 : 1)})).filter(z => z.d >= FF_MIN.knappPlus)
        .sort((a, b) => b.d - a.d || (a.x.pid < b.x.pid ? -1 : 1));
      if(!l.length) return null;
      const x = l[0].x, N = nameOf(x.pid);
      return {cat:'personal', ic:neg ? 'sollMinus' : 'target', prio:4,
        title:neg ? `${N} verliert die knappen Sätze` : `${N} gewinnt die knappen Sätze`,
        desc:`Knapp ist ein Satz mit höchstens zwei Games Abstand oder einer aus dem Tiebreak. `
          + `Zum Vergleich steht die Siegquote in allen anderen Sätzen.`,
        dataRef:{ambientPid:x.pid, anlass:neg ? x.klLetzt : x.knLetzt, bild:{f:'anzeige', p:x.pid, kn:x.kn, kw:x.kw, on:x.on, ow:x.ow}}};
    };
    return zweiseitig(rng, ohneNeg, () => karte(false), () => karte(true));
  }});

  // ── 11b. Die knappen Siege und Niederlagen der dreißig Tage ─────────
  // Eine andere Frage als die davor: nicht, ob jemand die knappen Sätze
  // gewinnt, sondern wie viele der eigenen Siege (nach unten: Niederlagen)
  // in dreißig Tagen knapp waren, gemessen am Anteil knapper Sätze der
  // ganzen Liga. Der Abstand ist ein Zuschlag und kein Vielfaches: knapp
  // ist hier etwa jeder zweite Satz, das Doppelte wäre unerreichbar, und
  // die Kicker-Liga zählt dieselbe Regel. In der Testliga stand die Karte
  // so an gut der Hälfte der Spieltage, nach unten an jedem vierten.
  const ZAHLWORT = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
  const jederTe = ['', 'jeder', 'jeder zweite', 'jeder dritte', 'jeder vierte', 'jeder fünfte', 'jeder sechste', 'jeder siebte',
    'jeder achte', 'jeder neunte', 'jeder zehnte'];
  T.push({key:'knapp_monat', make: (rng, gezeigt, ohneNeg) => {
    const B = basis(), ligaQ = B.liga.n ? B.liga.kn / B.liga.n : 0;
    if(!(ligaQ > 0)) return null;
    const karte = neg => {
      const l = feld().filter(x => dabei(x.pid)).map(x => { const s = x.l30.filter(z => z[1] !== neg), k = s.filter(z => z[2]);
          return {x, s, k, q:s.length ? k.length / s.length : 0}; })
        .filter(z => z.s.length >= FF_MIN.knapp30 && z.k.length >= FF_MIN.knapp30K && z.q >= ligaQ + FF_MIN.knapp30Plus)
        .sort((a, b) => b.q - a.q || b.s.length - a.s.length || (a.x.pid < b.x.pid ? -1 : 1));
      if(!l.length) return null;
      const {x, s, k} = l[0], N = nameOf(x.pid), zw = n => ZAHLWORT[n] || String(n);
      const W = neg ? 'Niederlagen' : 'Siege', K0 = zw(k.length);
      return {cat:'personal', ic:neg ? 'sollMinus' : 'target', prio:4,
        title:`${K0[0].toUpperCase() + K0.slice(1)} der ${zw(s.length)} ${W} von ${N} in 30 Tagen waren knapp`,
        desc:`Knapp ist ein Satz mit höchstens zwei Games Abstand oder einer aus dem Tiebreak. `
          + `In der ganzen Liga ist es etwa ${jederTe[Math.round(1 / ligaQ)] || 'jeder ' + Math.round(1 / ligaQ) + '.'} Satz.`,
        dataRef:{ambientPid:x.pid, anlass:k[k.length - 1][0], bild:{f:'knappreihe', p:x.pid, neg:neg ? 1 : 0, n:s.length, k:k.length,
          liga:pct(ligaQ), kn:k.slice(-12).map(z => [datumFmt(new Date(z[0]), 'tm'), z[3]])}}};
    };
    return zweiseitig(rng, ohneNeg, () => karte(false), () => karte(true));
  }});

  // ── Der Spieltag eines Spielers: ein Gang für fünf Fragen ──────────
  // Der wievielte Satz des Tages, der Wochentag, was nach einem Sieg und nach
  // einer Niederlage kam, die Elo je Spieltag und die Partner. Die ersten
  // drei zählen ein halbes Jahr und nicht die Laufbahn: über Jahre gleichen
  // sich die Quoten an, und nach und nach fände keine der Fragen mehr
  // jemanden. Die Partner zählen die Laufbahn, wie im Profil.
  const GEWOHNT_TAGE = 182;
  let _tagweise = null;
  const tagweise = () => {
    if(_tagweise) return _tagweise;
    const je = {}, wt = new Set(), ab = jetzt - GEWOHNT_TAGE * TAG;
    const neu = () => ({stelle:[0, 1, 2, 3].map(() => [0, 0]), wt:[0, 1, 2, 3, 4, 5, 6].map(() => [0, 0, 0]),
      nachN:[0, 0], nachS:[0, 0], tage:[], pa:{}});
    basis().liste.forEach(m => {
      const t = mts(m), k = tagKey(t), wd = (new Date(t).getDay() + 6) % 7, aW = partie(m).winner === 'A';
      if(!aW && partie(m).winner !== 'B') return;
      [[m.a1, m.a2, aW], [m.a2, m.a1, aW], [m.b1, m.b2, !aW], [m.b2, m.b1, !aW]].forEach(([id, mit, w]) => {
        if(!id || !pm[id]) return;
        const x = je[id] || (je[id] = neu()), plus = z => { z[0]++; if(w) z[1]++; };
        if(mit) plus(x.pa[mit] || (x.pa[mit] = [0, 0]));
        if(t < ab) return;
        let d = x.tage[x.tage.length - 1];
        if(!d || d.k !== k){ x.tage.push(d = {k, t, n:0, d:0, w:null}); x.wt[wd][2]++; }
        plus(x.stelle[Math.min(3, d.n)]);
        plus(x.wt[wd]);
        if(d.w != null) plus(d.w ? x.nachS : x.nachN);
        d.n++; d.w = w; d.t = t; d.d += Number((m.deltas || {})[id]) || 0;
        wt.add(wd);
      });
    });
    return _tagweise = {je, wt:[...wt].sort((a, b) => a - b)};
  };
  const quote = z => z[0] ? z[1] / z[0] : 0;
  const summe = l => l.reduce((s, z) => [s[0] + z[0], s[1] + z[1]], [0, 0]);
  // Die Gezogenen einer Frage: wer dabei ist und die Schwelle nimmt, der
  // größte Abstand zuerst.
  const gewohnt = suche => activePids.filter(dabei).map(pid => ({pid, x:tagweise().je[pid]})).filter(o => o.x)
    .map(o => Object.assign(o, suche(o.x, o.pid))).filter(o => o.v > 0)
    .sort((a, b) => b.v - a.v || (a.pid < b.pid ? -1 : 1));
  const einer = (l, rng) => l[Math.min(l.length - 1, Math.floor((rng ? rng() : 0) * Math.min(3, l.length)))];

  // ── Der Satz des Tages, den jemand am häufigsten gewinnt ─────
  // Vier Punkte: der erste, zweite und dritte Satz des Tages und alle danach. Gesucht ist
  // eine Stelle, die sich von jeder anderen abhebt, nicht nur vom Schnitt:
  // sonst stimmte „öfter als jeden anderen“ nicht. Nach unten dieselbe
  // Rechnung mit den Niederlagen, das Bild zeigt weiter die Siegquoten.
  T.push({key:'tag_stelle', make: (rng, gezeigt, ohneNeg) => {
    const karte = neg => {
      const l = gewohnt(x => {
        if(x.stelle.some(z => z[0] < FF_MIN.stelle)) return {v:0};
        const r = x.stelle.map((z, i) => ({i, q:neg ? 1 - quote(z) : quote(z)})).sort((a, b) => b.q - a.q || a.i - b.i);
        return {i:r[0].i, v:r[0].q - r[1].q >= FF_MIN.stellePlus ? r[0].q - r[1].q : 0};
      });
      if(!l.length) return null;
      const {pid, x, i} = einer(l, rng), N = nameOf(pid), W = neg ? 'verliert' : 'gewinnt';
      return {cat:'personal', ic:'clock', prio:4,
        title:i < 3 ? `${['Den ersten Satz', 'Den zweiten Satz', 'Den dritten Satz'][i]} des Tages ${W} ${N} öfter als jeden anderen`
          : `Ab dem vierten Satz des Tages ${W} ${N} öfter als davor`,
        desc:`Die Punkte zeigen die Siegquote im ersten, zweiten, dritten und in jedem späteren Satz eines Tages in den letzten sechs Monaten. `
          + `Dabei ist, wer für jeden Punkt mindestens acht Sätze gespielt hat.`,
        dataRef:{ambientPid:pid, stand:`stelle#${pid}|${i}`, anlass:basis().je[pid].letzt, bild:{f:'tageslauf', p:pid, hl:i, neg:neg ? 1 : 0,
          z:x.stelle.map(z => z.slice()), q:pct(quote(summe(x.stelle)))}}};
    };
    return zweiseitig(rng, ohneNeg, () => karte(false), () => karte(true));
  }});

  // ── Der Wochentag, an dem jemand am meisten gewinnt ────────────────
  // Verglichen mit allen anderen Tagen zusammen, und nur ein Wochentag mit
  // mehreren Spieltagen: vier Siege an einem einzigen Mittwoch
  // machten sonst den Mittwoch zum besten Tag.
  const WOCHENTAGE = ['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags', 'sonntags'];
  T.push({key:'wochentag', make: (rng, gezeigt, ohneNeg) => {
    const karte = neg => {
      const l = gewohnt(x => {
        const r = x.wt.map((z, i) => { const rest = summe(x.wt.filter((_, j) => j !== i)), v = (quote(z) - quote(rest)) * (neg ? -1 : 1);
          return {i, v:z[0] >= FF_MIN.wochentag && z[2] >= FF_MIN.wochentagTage && rest[0] >= 2 * FF_MIN.wochentag && v >= FF_MIN.wochentagPlus ? v : 0}; }).sort((a, b) => b.v - a.v || a.i - b.i);
        return r[0];
      });
      if(!l.length) return null;
      const {pid, x, i} = einer(l, rng), tage = tagweise().wt;
      return {cat:'personal', ic:'calendar', prio:4,
        title:`${nameOf(pid)} ${neg ? 'verliert' : 'gewinnt'} ${WOCHENTAGE[i]} öfter als an anderen Tagen`,
        desc:`Jede Säule ist die Siegquote an diesem Wochentag in den letzten sechs Monaten. `
          + `Dabei ist, wer an diesem Wochentag mindestens zehn Sätze an drei Tagen gespielt hat.`,
        dataRef:{ambientPid:pid, stand:`wochentag#${pid}|${i}`, anlass:basis().je[pid].letzt, bild:{f:'wochentage', p:pid, hl:i, neg:neg ? 1 : 0,
          z:tage.map(j => [j].concat(x.wt[j]))}}};
    };
    return zweiseitig(rng, ohneNeg, () => karte(false), () => karte(true));
  }});

  // ── Nach einer Niederlage und nach einem Sieg ──────────────────────
  // Es zählt nur der nächste Satz am selben Tag. Beide Antworten sind
  // gleich viel wert: wer sich nach einer Niederlage fängt, und wer auf
  // einem Sieg weiterläuft.
  T.push({key:'reaktion', make: rng => {
    const l = gewohnt(x => { const v = Math.abs(quote(x.nachN) - quote(x.nachS));
      return {v:x.nachN[0] >= FF_MIN.reaktion && x.nachS[0] >= FF_MIN.reaktion && v >= .1 ? v : 0}; });
    if(!l.length) return null;
    const {pid, x} = einer(l, rng), N = nameOf(pid), konter = quote(x.nachN) > quote(x.nachS);
    return {cat:'personal', ic:'cycle', prio:4,
      title:konter ? `Nach einer Niederlage gewinnt ${N} öfter als nach einem Sieg`
        : `Nach einem Sieg gewinnt ${N} öfter als nach einer Niederlage`,
      desc:`Es zählt der nächste Satz am selben Tag, über die letzten sechs Monate. `
        + `Dabei ist, wer nach Siegen und nach Niederlagen mindestens zwölfmal weitergespielt hat.`,
      dataRef:{ambientPid:pid, stand:`reaktion#${pid}|${konter ? 'n' : 's'}`, anlass:basis().je[pid].letzt, bild:{f:'zehner', p:pid, hl:konter ? 0 : 1, n:x.nachN.slice(), s:x.nachS.slice()}}};
  }});

  // ── Zwei Partner im Vergleich ──────────────────────────────────────
  // Alle Partner stehen mit ihrer gemeinsamen Siegquote auf einer Skala;
  // genannt sind der beste und der schwächste, die gerade spielen. Das
  // Verhältnis steht als Wort, die Quoten zeigt das Bild. Ab vier Partnern
  // und 25 Punkten Abstand: bei zweien ist es kein Vergleich, darunter
  // liest man den Abstand auf der Skala nicht.
  const SKALA_ZEIGT = 9;
  T.push({key:'partner_skala', make: rng => {
    const l = gewohnt((x, pid) => {
      const r = Object.keys(x.pa).filter(id => aktiv(id) && id !== pid && x.pa[id][0] >= FF_MIN.skala)
        .map(id => ({id, q:quote(x.pa[id]), n:x.pa[id][0], w:x.pa[id][1]})).sort((a, b) => b.q - a.q || b.n - a.n || (a.id < b.id ? -1 : 1));
      const da = r.filter(z => dabei(z.id)), a = da[0], b = da[da.length - 1];
      return {r, a, b, v:r.length >= 4 && da.length > 1 && b.q > 0 && a.q - b.q >= .25 ? a.q - b.q : 0};
    });
    if(!l.length) return null;
    const {pid, r, a, b} = einer(l, rng), f = a.q / b.q;
    const mal = f >= 3.2 ? 'mehr als dreimal so oft wie' : f >= 2.9 ? 'dreimal so oft wie' : f >= 2.15 ? 'mehr als doppelt so oft wie'
      : f >= 1.95 ? 'doppelt so oft wie' : f >= 1.75 ? 'fast doppelt so oft wie' : 'viel öfter als';
    const zeigt = r.filter(z => z !== a && z !== b).sort((x, y) => y.n - x.n).slice(0, SKALA_ZEIGT - 2).concat(a, b);
    return {cat:'team', ic:'users', prio:4,
      title:`Mit ${nameOf(a.id)} gewinnt ${nameOf(pid)} ${mal} mit ${nameOf(b.id)}`,
      desc:`Je weiter rechts ein Partner steht, desto höher ist die gemeinsame Siegquote der Laufbahn. Dabei ist, wer mindestens acht Sätze mit ${nameOf(pid)} gespielt hat.`,
      dataRef:{ambientPid:pid, stand:`skala#${pid}|${a.id}|${b.id}`, anlass:basis().je[pid].letzt, bild:{f:'skala', p:pid, a:a.id, b:b.id,
        z:zeigt.map(z => [z.id, z.n, z.w])}}};
  }});

  // ── Rauf und runter: wessen Elo am stärksten schwankt ──────────────
  // Der Weg, der rauf und wieder runter ging, je Spieltag über dreißig
  // Tage: die kleinere der beiden Richtungen zählt doppelt. Der Ausschlag
  // ohne Vorzeichen fand auch, wer einmal fiel und dann nur stieg — das ist
  // der Aufwind (`form_aufwind`), keine Schwankung. Je Spieltag und nicht
  // als Summe: sonst stünde vorn, wer am häufigsten spielt.
  T.push({key:'elo_schwankung', make: () => {
    const l = activePids.map(pid => { const t = ((tagweise().je[pid] || {}).tage || []).filter(d => d.t >= jetzt - 30 * TAG);
        const weg = r => t.reduce((s, d) => s + Math.max(0, r * d.d), 0);
        return {pid, t, v:t.length >= FF_MIN.schwankTage ? 2 * Math.min(weg(1), weg(-1)) / t.length : 0}; })
      .filter(o => o.v > 0).sort((a, b) => b.v - a.v || (a.pid < b.pid ? -1 : 1));
    const o = l[0];
    if(l.length < FF_MIN.vergleich + 1 || !dabei(o.pid)) return null;
    const dreht = o.t.filter((d, i) => i && d.d * o.t[i - 1].d < 0).length;
    if(dreht < 2) return null;
    return {cat:'form', ic:'trendUp', prio:4,
      title:`Die Elo von ${nameOf(o.pid)} schwankt gerade stärker als jede andere`,
      desc:`Die Bahn zeigt, wie weit es an den Spieltagen der letzten 30 Tage rauf und wieder runter ging. `
        + `Dabei ist, wer in dieser Zeit an mindestens vier Tagen gespielt hat.`,
      dataRef:{ambientPid:o.pid, stand:`schwankung#${o.pid}`, anlass:o.t[o.t.length - 1].t, bild:{f:'achterbahn', p:o.pid,
        t:o.t.slice(-12).map(d => [datumFmt(new Date(d.t), 'tm'), Math.round(d.d)])}}};
  }});

  // ── Wie eng es vorn zugeht: dieser Monat gegen die Monate davor ────
  // Die Elo beginnt jeden Monat neu, deshalb zählt der Stand am selben Tag:
  // am 20. gegen den 20. der Monate davor, nicht gegen ihr Ende. Eng sind
  // die ersten drei, weit vorn der Erste gegen den Zweiten; beides nur,
  // wenn es kein Monat davor so sah.
  T.push({key:'liga_abstand', make: () => {
    const heute = now.getDate(), ms = {}, mk = tagKey(now).slice(0, 7);
    if(heute < 8 || heute > 27) return null;
    basis().liste.forEach(m => {
      const k = tagKey(mts(m));
      if(Number(k.slice(8, 10)) > heute) return;
      const s = ms[k.slice(0, 7)] || (ms[k.slice(0, 7)] = {}), d = m.deltas || {};
      [m.a1, m.a2, m.b1, m.b2].forEach(id => { if(!id) return; const x = s[id] || (s[id] = [0, 0]); x[0]++; x[1] += Number(d[id]) || 0; });
    });
    const vorn = k => { const s = ms[k];
      const r = Object.keys(s).filter(id => s[id][0] >= FF_MIN.abstandSaetze && (k !== mk || aktiv(id))).map(id => [id, s[id][1]])
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3);
      return r.length < 3 ? null : {k, ids:r.map(z => z[0]), ab:r.map(z => Math.round(r[0][1] - z[1]))}; };
    const mon = Object.keys(ms).sort().map(vorn).filter(Boolean), j = mon.pop();
    if(!j || j.k !== mk || mon.length < 3 || !dabei(j.ids[0])) return null;
    const eng = Math.min(...mon.map(o => o.ab[2])), weit = Math.max(...mon.map(o => o.ab[1]));
    const art = j.ab[2] <= eng * .9 ? 'eng' : j.ab[1] >= weit * 1.1 && j.ab[1] >= 20 ? 'weit' : null;
    if(!art) return null;
    // Fünf Monate davor, und der Monat, der bisher vorn lag, ist dabei.
    const zeig = mon.slice(-5), best = mon.find(o => art === 'eng' ? o.ab[2] === eng : o.ab[1] === weit);
    if(!zeig.includes(best)) zeig.splice(0, 1, best);
    return {cat:'history', ic:'chartBar', prio:4,
      // „Als je zuvor“ stimmte nicht: verglichen ist nur derselbe Tag.
      title:art === 'eng' ? `So eng war es vorn zu dieser Zeit im Monat noch nie`
        : `So klar wie ${nameOf(j.ids[0])} führte zu dieser Zeit im Monat noch niemand`,
      desc:`Die Elo beginnt jeden Monat neu, jede Spalte zeigt einen Monat bis zum selben Tag. Oben steht der Führende, darunter die beiden nächsten.`,
      dataRef:{ambientPids:art === 'eng' ? j.ids : [j.ids[0]], anlass:ligaLetzt(), bild:{f:'abstand', art, hl:j.ids,
        mon:zeig.concat(j).map(o => [o.k, o.ab[1], o.ab[2]])}}};
  }});

  // ── 12. Die Spitze einer Seite: die Seiten-Rangliste [§C44] ─────────
  // Dieselbe Rechnung wie die Rangliste der Seite (`positionsListe`,
  // `posWert`), über die Sätze bis zum Slot. Gezeigt wird das Podest nur,
  // wenn jeder darauf genug Sätze auf der Seite hat; vor vierzehn Tagen
  // dieselbe Rechnung, damit der Satz einen Wechsel an der Spitze nennt.
  T.push({key:'seite_spitze', make: (rng, gezeigt) => {
    const B = basis(), vorher = B.liste.filter(m => mts(m) <= ab);
    const rang = (side, ms) => activePids.map(pid => {
      const st = playerStats(pid, ms), pf = posPerfFrom(pid, ms), d = side === 'drive';
      const g = d ? st.drvG : st.revG, w = d ? st.drvW : st.revW;
      return {pid, g, w, score:posWert(side, g, w, d ? st.drvAnteil : st.revAnteil, (d ? pf.aPerfAvg : pf.dPerfAvg) || 0)};
    }).filter(z => z.g > 0).sort((a, b) => b.score - a.score || (a.pid < b.pid ? -1 : 1));
    // Gezogen wird unter den Seiten, deren Spitze eine Nachricht ist: ein
    // Wechsel in vierzehn Tagen, ein Zweiter dicht dahinter oder ein anderer
    // Erster als auf der letzten Karte dieser Seite (`gezeigt`). Sonst fiel
    // das Los auf die Seite, die schon gezeigt war, und die andere kam nie.
    const seiten = ['drive', 'reves'].map(side => ({side, r:rang(side, B.liste)}))
      .filter(o => o.r.length >= 3 && o.r.slice(0, 3).every(z => z.g >= FF_MIN.seiteSaetze) && dabei(o.r[0].pid))
      .map(o => Object.assign(o, {alt:(rang(o.side, vorher)[0] || {}).pid}))
      .map(o => Object.assign(o, {neu:!!(o.alt && o.alt !== o.r[0].pid) || o.r[0].score - o.r[1].score <= FF_MIN.knappSpitze}))
      .filter(o => o.neu || !gezeigt || !gezeigt(o.side, o.r[0].pid));
    if(!seiten.length) return null;
    const o = seiten[Math.floor(rng() * seiten.length)] || seiten[0], x = o.r[0], alt = o.alt;
    const N = nameOf(x.pid), S = o.side === 'drive' ? 'Drive' : 'Revés';
    return {cat:'personal', ic:o.side === 'drive' ? 'posDrive' : 'posReves', prio:5,
      title:`${N} führt die Rangliste der ${S}-Seite an`,
      desc:`In der Rangliste einer Seite zählen nur die Sätze auf dieser Seite.`
        + (alt && alt !== x.pid && aktiv(alt) ? ` Vor 14 Tagen stand ${nameOf(alt)} vorn.` : ` ${N} gewann dort ${x.w} von ${x.g} Sätzen.`),
      // Ein bloßer Stand: neu nur mit einem Wechsel in vierzehn Tagen oder
      // einem Zweiten dicht dahinter, sonst nur, wenn die letzte Karte dieser
      // Frage einen anderen zeigte (`stand`).
      neu:o.neu,
      dataRef:{ambientPid:x.pid, stand:o.side + '#' + x.pid, anlass:(B.je[x.pid] || {}).letzt,
        bild:{f:'court', s:o.side, r:o.r.slice(0, 3).map(z => [z.pid, Math.round(z.score * 100), z.w, z.g])}}};
  }});

  // ── 13. Das erfolgreichste Duo: die Spitze der Teams-Liste ──────────
  // Dieselbe Ordnung wie die Liste der Duos (`vTeams`: Siegquote, dann
  // Games je Satz, dann Sätze, ab `DUO_MIN`). Das Podest steht nur, wenn
  // das erste Duo genug zusammen gespielt hat; ein 5:0 ist kein Duo der
  // Liga, sondern ein guter Abend.
  T.push({key:'duo_spitze', make: () => {
    const B = basis();
    const rang = vor => Object.keys(B.duo).map(k => { const [a, b] = k.split('|'), z = B.duo[k];
      const g = vor ? (z.gAb || 0) : z.g, w = vor ? (z.wAb || 0) : z.w;
      return {k, a, b, g, w, gd:vor ? 0 : (z.gf - z.ga) / Math.max(1, z.g)}; })
      .filter(x => aktiv(x.a) && aktiv(x.b) && x.g >= DUO_MIN)
      .sort((p, q) => q.w / q.g - p.w / p.g || q.gd - p.gd || q.g - p.g || (p.k < q.k ? -1 : 1));
    const r = rang(false);
    if(r.length < 3 || r[0].g < FF_MIN.duoRang) return null;
    const x = r[0], alt = rang(true)[0], A = nameOf(x.a), Bn = nameOf(x.b);
    return {cat:'team', ic:'duo', prio:5, title:`${A} und ${Bn} sind das erfolgreichste Duo der Liga`,
      desc:`Vorn steht die beste Siegquote, bei Gleichstand zählen die Games je Satz.`
        // „9 von 10 Sätzen" stand unter „90 %" im Podest: dieselbe Aussage
        // in zweiter Form [§C33].
        + (alt && alt.k !== x.k ? ` Vor 14 Tagen lagen ${nameOf(alt.a)} und ${nameOf(alt.b)} vorn.` : ` Ein Duo zählt ab ${DUO_MIN} gemeinsamen Sätzen.`),
      neu:!!(alt && alt.k !== x.k) || x.w / x.g - r[1].w / r[1].g <= FF_MIN.knappSpitze,
      dataRef:{ambientPids:[x.a, x.b], pairKind:'team', stand:'duo#' + x.k, anlass:(B.duo[x.k].t || []).slice(-1)[0], bild:{f:'duoring',
        r:r.slice(0, 3).map(z => [z.a, z.b, pct(z.w / z.g), z.w, z.g])}}};
  }});

  // ── 14. Ein neues Duo: zwei, die neuerdings zusammen spielen ───────
  // Die Säulen sind die gemeinsamen Sätze je Woche, die letzten zwei hell.
  T.push({key:'duo_neu', make: () => {
    const B = basis();
    // Neu heißt: es gab ein Davor. In den ersten vierzehn Tagen der Liga ist
    // jedes Duo neu, und „Lukas und Matti bilden ein neues Duo … Davor
    // spielten sie nie zusammen" stand zehn Tage nach dem ersten Satz.
    let erster = Infinity;
    for(const m of matches) erster = Math.min(erster, mts(m));
    if(!(erster < jetzt - 2 * 14 * TAG)) return null;
    const o = Object.keys(B.duo).map(k => ({k, z:B.duo[k], p:k.split('|')}))
      .filter(y => aktiv(y.p[0]) && aktiv(y.p[1]) && y.z.n14 >= FF_MIN.duoNeu && y.z.nVor <= FF_MIN.duoNeuVor)
      .sort((p, q) => q.z.n14 - p.z.n14 || (p.k < q.k ? -1 : 1))[0];
    if(!o) return null;
    const A = nameOf(o.p[0]), Bn = nameOf(o.p[1]), z = o.z;
    const partner = (pid, ohne) => Object.keys(B.duo).filter(k => k !== ohne && k.split('|').includes(pid))
      .map(k => [k.split('|').find(id => id !== pid), B.duo[k].g]).filter(y => aktiv(y[0]))
      .sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)).slice(0, 3);
    const wochen = Array.from({length:10}, (_, i) => z.t.filter(t => t <= jetzt - (9 - i) * 7 * TAG && t > jetzt - (10 - i) * 7 * TAG).length);
    return {cat:'team', ic:'duo', prio:5, title:`${A} und ${Bn} bilden ein neues Duo`,
      desc:`Neu ist ein Duo, das erst in den letzten 14 Tagen an mehreren Spieltagen zusammen gespielt hat.`
        + (z.nVor ? ` Davor spielten sie einen einzigen Satz zusammen.` : ' Davor spielten sie nie zusammen.'),
      // Das Netz zeigt die Partner, mit denen jeder der beiden vorher stand:
      // so sieht man, dass die Verbindung neu ist. Je die drei häufigsten.
      dataRef:{ambientPids:o.p, pairKind:'team', anlass:z.t[z.t.length - 1], bild:{f:'duonetz', a:o.p[0], b:o.p[1], v:wochen, n:z.n14, w:z.w14,
        pa:partner(o.p[0], o.k), pb:partner(o.p[1], o.k)}}};
  }});

  // ── 15. Gleichauf: zwei, die sich oft gegenüberstanden ─────────────
  // Sätze gegeneinander, nicht Matches: jeder Satz zählt einmal je Paar von
  // Gegnern. Die Linie im Bild ist der Abstand Satz für Satz.
  const gegner = () => { const B = basis();
    return Object.values(B.geg).map(o => { const [a, b] = o.k.split('|');
      const wa = o.folge.filter(f => f.s === a).length;
      return {a, b, n:o.n, wa, wb:o.n - wa, folge:o.folge}; })
      // Nur ein Paar, das sich zuletzt gegenüberstand: ohne neuen Satz
      // stand nach der Sperre dieselbe Karte Wort für Wort wieder da.
      .filter(o => aktiv(o.a) && aktiv(o.b) && dabei(o.a) && dabei(o.b) && o.n >= FF_MIN.duellSaetze && o.folge[o.folge.length - 1].t > jetzt - 30 * TAG); };
  const verlauf = (o, wer) => { let s = 0; const v = [0].concat(o.folge.map(f => (s += f.s === wer ? 1 : -1)));
    return v.length <= 41 ? v : Array.from({length:41}, (_, k) => v[Math.round(k * (v.length - 1) / 40)]); };
  T.push({key:'duell_gleichauf', make: () => {
    const l = gegner().sort((p, q) => q.n - p.n || (p.a + p.b < q.a + q.b ? -1 : 1));
    const o = l.find(y => Math.abs(y.wa - y.wb) <= Math.max(1, Math.round(y.n * FF_MIN.duellGleich)));
    if(!o) return null;
    const vorn = o.wa >= o.wb ? o.a : o.b, hinten = vorn === o.a ? o.b : o.a;
    const wv = Math.max(o.wa, o.wb), wh = Math.min(o.wa, o.wb), letzte = o.folge[o.folge.length - 1];
    const A = nameOf(vorn), Bn = nameOf(hinten);
    return {cat:'team', ic:'swords', prio:5,
      // Den Stand zeigt das Tauziehen im Bild; im Titel stand er ein
      // zweites Mal („bei 10:10 Sätzen" über „10 | 10") [§C33].
      title:wv === wh ? `${A} und ${Bn} liegen in den Sätzen gegeneinander gleichauf`
        : `${A} führt in den Sätzen gegen ${Bn} knapp`,
      desc:`Es zählt jeder Satz gegeneinander, egal mit welchem Partner.`
        // Gegen ALLE Paare der Liga geprüft, auch ruhende und gleich oft
        // gespielte: `l` kennt nur die, die zuletzt spielten, und der Satz
        // stand auch da, wenn ein anderes Paar gleich oft oder ein beendetes
        // öfter gegeneinander gespielt hatte.
        + (Object.values(basis().geg).every(y => y.k === [o.a, o.b].join('|') || y.n < o.n)
          ? ' Kein anderes Paar stand sich so oft gegenüber.'
          : ` Zuletzt gewann ${nameOf(letzte.s)} am ${datumFmt(letzte.m.created_at, 'tmx')} mit ${standFuer(letzte.m)}.`),
      dataRef:{ambientPids:[vorn, hinten], pairKind:'duell', anlass:letzte.t, bild:{f:'tau', a:vorn, b:hinten, wa:wv, wb:wh, v:verlauf(o, vorn)}}};
  }});

  // ── 16. Die Wende gegeneinander: wer die letzten Sätze holt ─────────
  // Wer davor hinten lag und die letzten `duellLetzte` Sätze gegeneinander
  // fast alle gewann. Die Folge im Bild ist dieselbe Linie, die letzten
  // Sätze hell.
  T.push({key:'duell_wende', make: () => {
    const L = FF_MIN.duellLetzte;
    const l = gegner().map(o => {
      const vor = o.folge.slice(0, -L), zuletzt = o.folge.slice(-L);
      const va = vor.filter(f => f.s === o.a).length, vb = vor.length - va;
      const hinten = va < vb ? o.a : vb < va ? o.b : null;
      const k = hinten ? zuletzt.filter(f => f.s === hinten).length : 0;
      return {o, hinten, k, va, vb};
    }).filter(z => z.hinten && z.k >= L - 1)
      .sort((p, q) => q.k - p.k || Math.abs(q.va - q.vb) - Math.abs(p.va - p.vb) || (p.o.a + p.o.b < q.o.a + q.o.b ? -1 : 1));
    const z = l[0];
    if(!z) return null;
    const o = z.o, X = z.hinten, Y = X === o.a ? o.b : o.a, xv = X === o.a ? z.va : z.vb, yv = X === o.a ? z.vb : z.va;
    const N = nameOf(X), M = nameOf(Y);
    return {cat:'team', ic:'swords', prio:5,
      // „gewinnt 6 der letzten 6" las sich wie ein Rechenfehler.
      title:z.k === L ? `${N} gewinnt die letzten ${L} Sätze gegen ${M}` : `${N} gewinnt ${z.k} der letzten ${L} Sätze gegen ${M}`,
      desc:`Es zählt jeder Satz gegeneinander, egal mit welchem Partner. Davor stand es ${yv}:${xv} für ${M}.`,
      // Jeder Satz gegeneinander eine Perle, oben die von X, unten die von Y,
      // die letzten vierzig; die letzten `duellLetzte` hell.
      dataRef:{ambientPids:[X, Y], pairKind:'duell', anlass:o.folge[o.folge.length - 1].t, bild:{f:'perlen', a:X, b:Y,
        wa:o.folge.filter(f => f.s === X).length, wb:o.folge.filter(f => f.s === Y).length,
        s:o.folge.slice(-40).map(f => f.s === X ? '1' : '0').join(''), l:Math.min(L, o.folge.length)}}};
  }});

  // ── 17. Die Ewige Tafel: das Podest der Karriere-Elo ────────────────
  // Ein Wechsel an der Spitze oder auf dem Podest in vierzehn Tagen geht
  // vor; sonst der Erste und sein Abstand. Erst ab zwei Monaten: davor ist
  // die Karriere-Elo die Elo des einen Monats.
  T.push({key:'gesamt_tafel', make: () => {
    const B = basis();
    if(new Set(B.liste.map(m => String(m.created_at).slice(0, 7))).size < 2) return null;
    const r = feld().map(x => ({pid:x.pid, e:karriere(x, false), e0:karriere(x, true)})).filter(z => z.e != null);
    const jetztR = r.slice().sort((a, b) => b.e - a.e || (a.pid < b.pid ? -1 : 1));
    const vorR = r.filter(z => z.e0 != null).sort((a, b) => b.e0 - a.e0 || (a.pid < b.pid ? -1 : 1));
    if(jetztR.length < 3 || vorR.length < 3) return null;
    const top = jetztR.slice(0, 3), alt = vorR.slice(0, 3).map(z => z.pid);
    const neu = top.find(z => alt.indexOf(z.pid) < 0);
    const E = z => Math.round(z.e);
    // Die Karriere-Elo steht auf dem Podest im Bild; der Satz im Blatt sagt,
    // wie sie entsteht und was sich bewegt hat [§C33].
    const ist = 'Die Karriere-Elo ist der Schnitt der Elo am Ende jedes Monats.';
    let x = top[0], text, frisch = true;
    if(alt[0] !== top[0].pid)
      text = [`${nameOf(x.pid)} übernimmt die Spitze der Ewigen Tafel`, `${ist} Vor 14 Tagen führte ${nameOf(alt[0])}.`];
    else if(neu){
      x = neu; const raus = alt.find(pid => !top.some(z => z.pid === pid));
      text = [`${nameOf(x.pid)} steht neu auf dem Podest der Ewigen Tafel`, `${ist} Vor 14 Tagen stand noch ${nameOf(raus)} auf dem Podest.`];
    } else if(E(x) === E(top[1])) return null;
    else {
      // Derselbe Erste ist nur eine Nachricht, wenn der Zweite dicht dahinter
      // liegt oder die letzte Karte der Tafel einen anderen zeigte (`stand`).
      frisch = E(x) - E(top[1]) <= FF_MIN.knappElo;
      text = [`${nameOf(x.pid)} führt die Ewige Tafel an`, `${ist} Auch vor 14 Tagen stand ${nameOf(x.pid)} vorn.`];
    }
    return {cat:'personal', ic:'crown', prio:5, title:text[0], desc:text[1], neu:frisch,
      dataRef:{ambientPid:x.pid, stand:'tafel#' + top[0].pid, anlass:(B.je[x.pid] || {}).letzt, bild:{f:'ewig', r:top.map(z => [z.pid, E(z), alt.indexOf(z.pid) < 0 ? 0 : alt.indexOf(z.pid) + 1])}}};
  }});

  // ── 18. Der Wettlauf der Laufbahn: Siege, Sätze, Games ──────────────
  // Die ersten zwei liegen nah beieinander, oder einer hat den anderen in
  // vierzehn Tagen überholt. Die Linien sind der Stand am Ende jedes Monats.
  T.push({key:'gesamt_wettlauf', make: () => {
    const F = feld();
    const ARTEN = {siege:['w', 'w14', 'Siegen der Laufbahn'], saetze:['n', 'n14', 'Sätzen der Laufbahn'], games:['gf', 'gf14', 'gewonnenen Games der Laufbahn']};
    const kand = Object.keys(ARTEN).map(art => {
      const [k, k14] = ARTEN[art];
      const r = F.slice().sort((a, b) => b[k] - a[k] || (a.pid < b.pid ? -1 : 1));
      if(r.length < 2) return null;
      const [x, y] = r, gap = x[k] - y[k], vorher = (x[k] - x[k14]) - (y[k] - y[k14]);
      // Eine Laufbahn, die vierzehn Tage alt ist, hat keinen Wettlauf.
      if(x.nVor < FF_MIN.laufbahn || y.nVor < FF_MIN.laufbahn) return null;
      const ueber = vorher < 0;
      if(!ueber && gap > FF_MIN.wettlauf[art]) return null;
      return {art, x, y, gap, ueber, k, k14, rel:gap / Math.max(1, x[k])};
    }).filter(Boolean).sort((a, b) => (b.ueber - a.ueber) || a.rel - b.rel);
    const c = kand[0];
    if(!c) return null;
    const N = nameOf(c.x.pid), M = nameOf(c.y.pid), W = ARTEN[c.art][2];
    const title = c.ueber ? `${N} überholt ${M} bei den ${W}`
      : c.gap === 0 ? `${N} und ${M} liegen bei den ${W} gleichauf` : `${N} liegt bei den ${W} knapp vor ${M}`;
    const mon = Object.keys(basis().liga.monate).sort().slice(-12);
    const reihe = x => { let v = 0; return mon.map(mk => (v = x.mon[mk] ? x.mon[mk][{w:'w', n:'n', gf:'g'}[c.k]] : v)); };
    return {cat:'personal', ic:'chartBar', prio:5, title,
      // Den Stand tragen Kopf und Linie im Bild; im Satz stand er noch einmal.
      desc:`Es zählt die ganze Laufbahn.`
        + (c.x[c.k14] || c.y[c.k14] ? ` In 14 Tagen kamen bei ${N} ${c.x[c.k14]} dazu, bei ${M} ${c.y[c.k14]}.` : ' In den letzten 14 Tagen kam bei beiden nichts dazu.'),
      dataRef:{ambientPids:[c.x.pid, c.y.pid], anlass:Math.max(c.x.letzt || 0, c.y.letzt || 0) || null, bild:{f:'wettlauf', art:c.art, mon, r:[[c.x.pid, reihe(c.x)], [c.y.pid, reihe(c.y)]]}}};
  }});

  // ── 19. Das Prestige: das Podest mit den Wappen [§C34] ──────────────
  // Das Prestige kennt nur den Stand von jetzt; für einen nachgetragenen Tag
  // hätte es eine spätere Leiter gezeigt.
  T.push({key:'gesamt_prestige', make: () => {
    if(nachher || typeof prestigeTabelle !== 'function') return null;
    let P = null; try { P = prestigeTabelle(); } catch(e){ return null; }
    const r = ((P && P.rang) || []).filter(aktiv).map(pid => [pid, Math.round((P.byPid[pid] || {}).punkte || 0)]).filter(z => z[1] > 0);
    if(r.length < 3) return null;
    const N = nameOf(r[0][0]);
    // Je Spieler Punkte, Stufe und Grad des Tages: die Leiter zeigt, auf
    // welcher Stufe jeder steht, und eine gespeicherte Karte zeichnet den
    // Stand, an dem sie stand, nicht den des Lesers.
    const lage = pkt => { const st = insigniumStufeVon(pkt), g = insigniumGradSchwellen(st).filter(v => v <= pkt).length - 1;
      return [st, Math.max(0, g)]; };
    return {cat:'personal', ic:'leiterAuf', prio:5, title:`${N} führt die Prestige-Rangliste an`,
      // Neu ist derselbe Erste nur mit einem Zweiten dicht dahinter, sonst
      // nur, wenn die letzte Karte dieser Frage einen anderen zeigte.
      neu:r[0][1] - r[1][1] <= FF_MIN.markePrestige,
      // Kein Abstand im Satz: er traf die Ziffern der Plätze auf dem Podest
      // („3 mehr" über Platz 3), und beide Stände stehen im Bild.
      desc:`Prestige gibt es für Auszeichnungen, Monatschroniken und Rekorde. Je mehr, desto höher die Stufe des Insigniums.`,
      // `zt`: die vierzehn Tage des Ersten als Zeitleiste im Blatt. Kam kaum
      // etwas dazu, stünde dort nur „3 kleine Auszeichnungen“.
      dataRef:{ambientPid:r[0][0], prestige:true, stand:'prestige#' + r[0][0], anlass:null,
        bild:{f:'insleiter', zt:Math.abs(r[0][1] - prestigeOf(r[0][0], ab - 1).punkte) >= FF_MIN.zeitleiste ? [r[0][0], ab, jetzt] : null, r:r.slice(0, 3).map(z => z.concat(lage(z[1])))}}};
  }});

  // ── 20. Die Spitze des Monats: der Verlauf der Plätze ───────────────
  // Ab dem achten Tag bis zur Halbzeit am 15.; danach nur, wenn die Spitze
  // in der Woche gewechselt hat — sonst sagte die Karte, was die Halbzeit
  // ein paar Tage vorher über denselben Führenden gesagt hat. Das Bild
  // zeigt, wie die Plätze dahin kamen; das Blatt nennt, was der Führende in
  // der Woche an Elo holte.
  T.push({key:'saison_stand', make: () => {
    if(monatsTag < FF_MIN.standTag) return null;
    const r = monatsTabelle(sidJetzt, false), w = monatsTabelle(sidJetzt, true);
    if(r.length < 4 || r[0].n < FF_MIN.standSaetze) return null;
    const x = r[0], N = nameOf(x.pid), alt = w[0], gap = x.elo - r[1].elo;
    if(monatsTag > 15 && (!alt || alt.pid === x.pid)) return null;
    const altGap = alt && alt.pid === x.pid && w[1] && w[1].pid === r[1].pid ? alt.elo - w[1].elo : null;
    // Der Titel nennt den Vorsprung, den die Linien nicht zeigen [§C33].
    const wechsel = alt && alt.pid !== x.pid;
    const desc = `Die Elo beginnt jeden Monat neu. `
      + (wechsel ? `Vor einer Woche stand ${nameOf(alt.pid)} vorn.`
        : altGap != null && altGap !== gap ? `Vor einer Woche betrug der Vorsprung ${altGap} Elo.`
        // „Verglichen wird mit dem Stand vor einer Woche." stand auch am
        // zweiten Tag der Liga, als es vor einer Woche keine Tabelle gab: der
        // Satz erklärte einen Vergleich, statt ihn zu nennen.
        : !alt ? `Vor einer Woche hatte der ${MON} noch keine Tabelle.`
        : `${N} stand schon vor einer Woche vorn.`);
    const title = wechsel ? `${N} übernimmt im ${MON} die Spitze`
      : gap > 0 ? `${N} führt den ${MON} mit ${gap} Elo Vorsprung an` : `${N} führt den ${MON} an`;
    return {cat:'season', ic:'chartBar', prio:5, title, desc, neu:wechsel,
      dataRef:{ambientPid:x.pid, stand:sidJetzt + '#' + x.pid, anlass:(basis().je[x.pid] || {}).letzt,
        bild:Object.assign(monatsVerlauf(sidJetzt, wechsel ? [x.pid, alt.pid] : [x.pid]),
          {pl:[x.pid, x.elo - (w.find(y => y.pid === x.pid) || {elo:startElo}).elo]})}};
  }});

  // ── 21. Gegen den Vormonat: wer sich aufs Podest gespielt hat ───────
  // Ein Platz zählt nur auf dem Podest [§C33]: der von jetzt muss darauf
  // stehen, der im Vormonat ist der Vergleich.
  // Nach unten: wer im Vormonat auf dem Podest stand und jetzt um so viele
  // Plätze tiefer steht. Gefragt wird nur nach den ersten drei, in beiden
  // Richtungen: ein Wechsel im Mittelfeld ist keine Nachricht.
  T.push({key:'saison_vormonat', make: (rng, gezeigt, ohneNeg) => {
    if(monatsTag < FF_MIN.standTag) return null;
    const sids = [...new Set(basis().liste.map(m => seasonOf(m.created_at).id))].sort().filter(sid => sid < sidJetzt);
    const sid0 = sids[sids.length - 1];
    if(!sid0) return null;
    const r = monatsTabelle(sidJetzt, false), r0 = monatsTabelle(sid0, false);
    const platz0 = pid => r0.findIndex(z => z.pid === pid) + 1, platz = pid => r.findIndex(z => z.pid === pid) + 1;
    const N0 = c => nameOf(c.z.pid), V = monatWort(sid0);
    const beide = r.filter(z => r0.some(y => y.pid === z.pid));
    const karte = neg => {
      // Die Ersten des Monats, der gegen den Vormonat steigt; nach unten
      // die Ersten des Vormonats, die jetzt tiefer stehen.
      const l = (neg ? r0.slice(0, 3).map(z0 => ({z:r.find(y => y.pid === z0.pid), z0}))
        : r.slice(0, 3).map(z => ({z, z0:r0.find(y => y.pid === z.pid)})))
        .filter(c => c.z && c.z0).map(c => Object.assign(c, {i:platz(c.z.pid), i0:platz0(c.z.pid)}))
        .filter(c => dabei(c.z.pid) && c.z.n >= FF_MIN.vormonatSaetze && c.z0.n >= FF_MIN.vormonatSaetze && (neg ? c.i - c.i0 : c.i0 - c.i) >= FF_MIN.vormonatPlaetze)
        .sort((a, b) => (neg ? (b.i - b.i0) - (a.i - a.i0) : (b.i0 - b.i) - (a.i0 - a.i)) || a.i - b.i);
      const c = l[0];
      if(!c) return null;
      const N = N0(c), sprung = Math.abs(c.i0 - c.i);
      // Beide Plätze stehen an den Enden der Linie im Bild; der Titel nennt
      // den Sprung, den sie zeigt, statt sie ein zweites Mal [§C33].
      return {cat:'season', ic:neg ? 'trendDown' : 'trendUp', prio:5,
        title:neg ? `${N} fällt im ${MON} um ${sprung} Plätze zurück` : `${N} verbessert sich im ${MON} um ${sprung} Plätze`,
        // Die Quote nur, wenn sie sich bewegt hat; sonst die Elo, die den
        // Platz macht: „42 % im Mai, 42 % im April" erklärte nichts.
        desc:`Der Platz im ${MON} im Vergleich mit dem im ${V}. `
          + (Math.abs(c.z.w / c.z.n - c.z0.w / c.z0.n) >= .10
            ? `Im ${MON} gewann ${N} ${pct(c.z.w / c.z.n)}\u00a0% der Sätze, im ${V} ${pct(c.z0.w / c.z0.n)}\u00a0%.`
            : `Der ${V} endete für ${N} bei ${c.z0.elo} Elo, jetzt sind es ${c.z.elo}.`),
        dataRef:{ambientPid:c.z.pid, anlass:(basis().je[c.z.pid] || {}).letzt, bild:{f:'vormonat', p:c.z.pid, v:sid0, m:sidJetzt,
          r:beide.map(z => [z.pid, platz0(z.pid), r.indexOf(z) + 1])}}};
    };
    return zweiseitig(rng, ohneNeg, () => karte(false), () => karte(true));
  }});

  // ── 22. Die Ergebnisse des Monats gegen die Monate davor ────────────
  // Eine Karte ohne Person kommt erst im zweiten Durchgang an die Reihe
  // (Durchgang −1 bevorzugt, wer drei Tage keine Karte hatte) und lag dort
  // hinter zwanzig Fragen über Spieler: doppelt im Lostopf (`weight`).
  T.push({key:'liga_ergebnisse', weight:2, make: () => {
    const L2 = basis().liga, mk = sidJetzt, jetztE = L2.erg[mk];
    if(!jetztE) return null;
    const n = jetztE.reduce((a, b) => a + b, 0);
    const vor = FF_SAETZE.map((_, i) => Object.keys(L2.erg).filter(k => k < mk).reduce((a, k) => a + L2.erg[k][i], 0));
    const nVor = vor.reduce((a, b) => a + b, 0);
    if(n < FF_MIN.ergebnisMonat || nVor < FF_MIN.ergebnisVor) return null;
    const d = jetztE.map((x, i) => x / n - vor[i] / nVor);
    const i = d.indexOf(Math.max(...d));
    if(d[i] < FF_MIN.ergebnisPlus) return null;
    // „Jeder dritte" nur, wenn es einer von dreien ist (bis zwei Punkte
    // daneben), sonst der Anteil: 29 % als „jeder vierte" war geschönt.
    // Den Anteil zeigt die Säule im Bild; der Titel sagt, was auffällt, und
    // nannte die Zahl über der Säule vorher ein zweites Mal [§C33].
    const E = FF_SAETZE[i];
    return {cat:'history', ic:'padelBall', prio:4,
      title:`Im ${MON} enden mehr Sätze ${E} als sonst`,
      desc:`Im Vergleich mit allen Monaten davor, ohne Match-Tiebreak und offene Sätze. `
        // Beide Seiten als Anteil: „7 von 24 Sätzen, davor waren es 18 %"
        // stellte einen Bruch gegen eine Prozentzahl, und den Vergleich
        // musste man selbst rechnen.
        + `Im ${MON} sind es ${jetztE[i]} von ${n} Sätzen oder ${pct(jetztE[i] / n)}\u00a0%, davor waren es ${pct(vor[i] / nVor)}\u00a0%.`,
      dataRef:{ambientPids:[], anlass:ligaLetzt(), bild:{f:'ergebnisse', mk, je:jetztE, vor:vor.map(x => Math.round(x / nVor * 1000)), hl:i}}};
  }});

  // ── 23. Das Tempo: mehr Sätze je Spieltag als in den Monaten davor ──
  // Gemessen gegen die letzten `tempoMonate` Monate, nicht gegen alle: der
  // erste Monat einer Liga ist oft ihr dichtester, und „so viele wie nie"
  // hätte danach nie mehr gezogen.
  T.push({key:'liga_tempo', weight:2, make: () => {
    const L2 = basis().liga, mk = sidJetzt;
    const mon = Object.keys(L2.je).sort();
    const je = k => L2.je[k] / L2.tage[k].size;
    if(!L2.je[mk] || L2.tage[mk].size < 2) return null;
    const davor = mon.filter(k => k < mk), zuletzt = davor.slice(-FF_MIN.tempoMonate);
    if(zuletzt.length < FF_MIN.tempoMonate || je(mk) <= Math.max(...zuletzt.map(je))) return null;
    const hoeher = davor.filter(k => je(k) >= je(mk)).pop();
    const zeig = mon.filter(k => k <= mk).slice(-12);
    return {cat:'history', ic:'calendar', prio:4,
      // Die Zahl steht über der Säule im Bild; der Titel sagt, was sie
      // bedeutet [§C33].
      title:hoeher ? `Im ${MON} spielt die Liga mehr Sätze je Spieltag als zuletzt`
        : `Im ${MON} spielt die Liga so viele Sätze je Spieltag wie nie`,
      desc:`Ein Spieltag ist jeder Tag mit mindestens einem Satz. `
        + (hoeher ? `Mehr waren es zuletzt im ${monatWort(hoeher)}.` : `Kein Monat davor hatte so viele Sätze je Spieltag.`),
      dataRef:{ambientPids:[], anlass:ligaLetzt(), bild:{f:'tacho', mon:zeig.map(k => [k, Math.round(je(k) * 10)]), hl:zeig.length - 1}}};
  }});

  // ── 24. Die Auszeichnungen des Monats ───────────────────────────────
  // Gezählt wird jedes Erreichen bis zum Slot (`getBadgeEarnedCache`, in
  // der Folge der Sätze gerechnet), ohne die Schande. Die Felder tragen die
  // Farbe der Klasse [§C25].
  T.push({key:'auszeichnung_monat', make: () => {
    if(monatsTag < FF_MIN.standTag || typeof getBadgeEarnedCache !== 'function') return null;
    const von = seasonStart(sidJetzt).getTime(), map = getBadgeEarnedCache(), n = {};
    basis().liste.forEach(m => { const t = mts(m); if(t < von) return;
      (map[m.id] || []).forEach(e => { const kl = rarityOf(e.badge.id);
        if(kl === 'negative' || !aktiv(e.playerId)) return;
        const z = n[e.playerId] || (n[e.playerId] = {pid:e.playerId, n:0, l:0, r:0});
        z.n++; if(kl === 'legendary') z.l++; else if(kl === 'rare') z.r++; }); });
    const r = Object.values(n).sort((a, b) => b.n - a.n || b.l - a.l || (a.pid < b.pid ? -1 : 1));
    // „Die meisten" erst gegen FF_MIN.vergleich andere: gegen einen einzigen
    // stand der Satz am neunten Tag der Liga.
    if(r.length < FF_MIN.vergleich + 1 || r[0].n < FF_MIN.awMonat || r[1].n === r[0].n) return null;
    const N = nameOf(r[0].pid);
    return {cat:'personal', ic:'medal', prio:5, title:`${N} holt im ${MON} die meisten Auszeichnungen`,
      desc:`Es zählt jede Auszeichnung des Monats. `
        + (r[0].l ? `${r[0].l === 1 ? 'Eine davon ist' : r[0].l + ' davon sind'} legendär.` : 'Die Schattenseite zählt nicht mit.'),
      dataRef:{ambientPid:r[0].pid, stand:sidJetzt + '#' + r[0].pid, anlass:(basis().je[r[0].pid] || {}).letzt, bild:{f:'awmonat', r:r.slice(0, 3).map(z => [z.pid, z.n, z.l, z.r])}}};
  }});

  // ── 26. Die Meistertitel der Liga ──────────────────────────────────
  // Meister ist, wer einen abgeschlossenen Monat an der Spitze der Elo
  // beendet (`seasonChampion`). Die Kicker-Liga erzählt das seit Langem;
  // hier kamen die Titel im Feed nur im Jahresrückblick vor. Ab
  // `titelMonate` abgeschlossenen Monaten ist das eine Reihe; ging jeder
  // Titel an einen anderen, sagt die Karte das, ohne Person. Die Verteilung
  // ändert sich nur am Monatsende: sie steht in den vierzehn Tagen danach
  // [§C33].
  const zahlWort = n => ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'][n] || String(n);
  T.push({key:'titel_meister', make: () => {
    let zu = [];
    try { zu = (allPastSeasons() || []).filter(sid => seasonEnd(sid).getTime() < jetzt).sort(); } catch(e){ zu = []; }
    const meister = zu.map(sid => [sid, seasonChampion(sid)]).filter(x => x[1] && pm[x[1]]);
    if(meister.length < FF_MIN.titelMonate) return null;
    const schluss = seasonEnd(meister[meister.length - 1][0]).getTime();
    if(jetzt - schluss > FF_MIN.tage * TAG) return null;
    const n = {};
    meister.forEach(([, pid]) => { n[pid] = (n[pid] || 0) + 1; });
    const r = Object.keys(n).filter(aktiv).sort((a, b) => n[b] - n[a] || nameOf(a).localeCompare(nameOf(b), 'de'));
    if(!r.length) return null;
    const N = meister.length, alleVerschieden = Object.keys(n).length === N, eins = r[0], k = n[eins];
    if(!alleVerschieden && k < 2) return null;
    // Je Monat der Meister mit seiner Elo zum Monatsende und der Zweite:
    // der Abstand sagt, wie knapp der Titel war. Gezählt aus allen, die im
    // Monat spielten, auch wer inzwischen aufgehört hat — der Titel bleibt.
    const tafel = sid => Object.values(basis().je).filter(x => x.sz[sid])
      .map(x => ({pid:x.pid, elo:Math.round(startElo + x.sz[sid].d)})).sort((a, b) => b.elo - a.elo || (a.pid < b.pid ? -1 : 1));
    const monate = meister.slice(-6).map(([sid, pid]) => { const t = tafel(sid), m = t.find(z => z.pid === pid), zw = t.find(z => z.pid !== pid);
      return [sid, pid, m ? m.elo : null, zw ? zw.pid : null, zw ? zw.elo : null]; });
    const title = alleVerschieden ? `Jeder der ${zahlWort(N)} Monate hatte einen anderen Meister`
      : k === N ? `${nameOf(eins)} holte alle ${zahlWort(N)} Meistertitel der Liga`
      : `${nameOf(eins)} holte ${zahlWort(k)} der ${zahlWort(N)} Meistertitel der Liga`;
    return {cat:'history', ic:'trophy', prio:4, title,
      desc:`Meister wird, wer am Ende eines Monats die höchste Elo hat. Der Vorsprung ist der Abstand zum Zweiten am letzten Tag.`,
      // Gezeigt sind die letzten sechs Monate; was davor liegt, fasst `alt`
      // zusammen (Monate davor, davon Titel des Genannten). Nach vierzig
      // Monaten nannte der Titel „fünf der vierzig“, und das Bild zeigte
      // sechs Monate ohne ein Wort über die übrigen vierunddreißig.
      // Der Stand ist, wer die meisten Titel hält: hält ihn noch derselbe,
      // kommt die Karte nicht wieder, auch nicht mit einem Titel mehr. Über
      // neun Jahre stand „Clara holte 39 der 107, 108, 109, 110" jeden Monat.
      dataRef:{ambientPids:alleVerschieden ? [] : [eins], stand:'titel#' + (alleVerschieden ? 'alle' : eins), anlass:schluss, bild:{f:'meister', hl:alleVerschieden ? null : eins, m:monate,
        alt:N > monate.length ? [N - monate.length, alleVerschieden ? 0 : meister.slice(0, -monate.length).filter(x => x[1] === eins).length] : null}}};
  }});

  // ── 27. So hoch wie nie: die Elo des Monats gegen den eigenen Gipfel ─
  // Die Elo beginnt jeden Monat neu; der höchste Stand, den jemand je in
  // einem Monat hatte, ist der eigene Gipfel. Erzählt wird, wer ihn in den
  // vierzehn Tagen erreicht hat, ab
  // `gipfelSaetze` im Monat und einem Gipfel von `gipfelElo`: einer bei 40
  // Elo ist keiner.
  T.push({key:'form_gipfel', make: () => {
    const kand = [];
    feld().forEach(x => {
      const z = x.sz[sidJetzt];
      if(!z || z.n < FF_MIN.gipfelSaetze) return;
      let peak = null, peakSid = null, peakT = null, vorher = null;
      Object.keys(x.sz).forEach(sid => { const h = x.sz[sid].hoch;
        if(h == null) return;
        if(peak == null || h > peak){ peak = h; peakSid = sid; peakT = x.sz[sid].hochT; }
        if(sid !== sidJetzt && (vorher == null || h > vorher)) vorher = h; });
      if(peak == null || startElo + peak < FF_MIN.gipfelElo) return;
      const elo = Math.round(startElo + z.d), frisch = peakSid === sidJetzt && peakT > ab;
      // Wer nur davor steht, ist keine Karte: „fehlen 14 Elo zum eigenen
      // Höchststand" stand im Feed, und einen Satz später feierte die Karte
      // des Satzes den Höchststand (`elo_hoch`).
      if(frisch) kand.push({x, elo, peak:Math.round(startElo + peak), sid:peakSid, frisch, vorher:vorher == null ? null : Math.round(startElo + vorher)});
    });
    kand.sort((a, b) => (b.frisch - a.frisch) || b.peak - a.peak || (a.x.pid < b.x.pid ? -1 : 1));
    const c = kand[0];
    if(!c) return null;
    const N = nameOf(c.x.pid);
    // Ein Gipfel aus dem ersten Monat hat kein Davor: „so hoch wie nie"
    // stünde über jedem, der erst seit diesem Monat spielt.
    if(c.vorher == null) return null;
    const title = c.elo >= c.peak ? `${N} steht mit ${c.elo} Elo so hoch wie nie` : `${N} erreichte im ${MON} den eigenen Höchststand`;
    // Der höchste Stand jedes Monats als Berg, die sechs Kalendermonate bis
    // jetzt: die letzten sechs gespielten reichten bei einer Pause über ein
    // Jahr zurück.
    const sids = []; { let sid = sidJetzt; for(let i = 0; i < 6; i++){ sids.unshift(sid); const [y, m] = sid.split('-').map(Number);
      sid = m === 1 ? (y - 1) + '-12' : y + '-' + String(m - 1).padStart(2, '0'); } }
    const mp = sids.filter(sid => c.x.sz[sid]).map(sid => [monatWort(sid).slice(0, 3), Math.round(startElo + c.x.sz[sid].hoch)]);
    return {cat:'personal', ic:'peak', prio:5, title,
      desc:`Verglichen wird mit dem höchsten Stand aus allen Monaten davor. Dabei ist, wer im Monat mindestens ${FF_MIN.gipfelSaetze} Sätze gespielt und ${FF_MIN.gipfelElo} Elo erreicht hat.`,
      dataRef:{ambientPid:c.x.pid, anlass:c.x.letzt, bild:{f:'berge', p:c.x.pid, mp, peak:c.vorher, neu:1}}};
  }});

  // ── 28. Mit wem jemand noch nie zusammen stand ─────────────────────
  // Das Netz eines Spielers: jeder Partner der aktiven Liga, die Linie so
  // stark wie die gemeinsamen Sätze. Erzählt wird, wem nach `netzSaetze`
  // höchstens `netzFehlt` Partner fehlen — nur solche, die selbst
  // `netzPartner` Sätze haben und in den vierzehn Tagen spielten, sonst ist
  // das Duo kein Ziel —, oder wer in vierzehn Tagen den letzten fand.
  T.push({key:'partner_netz', make: () => {
    const B = basis();
    const stamm = feld().filter(x => x.n >= FF_MIN.netzPartner).map(x => x.pid);
    if(stamm.length < 6) return null;
    const mit = pid => { const o = new Map();
      Object.keys(B.duo).forEach(k => { const [a, b] = k.split('|'); if(a !== pid && b !== pid) return;
        o.set(a === pid ? b : a, {n:B.duo[k].g, ab:B.duo[k].t[0]}); });
      return o; };
    const kand = [];
    stamm.forEach(pid => {
      const x = B.je[pid];
      if(x.n < FF_MIN.netzSaetze || !dabei(pid)) return;
      const m = mit(pid), andere = stamm.filter(o => o !== pid);
      const fehlt = andere.filter(o => !m.has(o) && B.je[o].n14 > 0);
      if(andere.some(o => !m.has(o) && !fehlt.includes(o))) return;
      if(fehlt.length && fehlt.length <= FF_MIN.netzFehlt) kand.push({pid, fehlt, m, n:andere.length});
      // Mit allen heißt mit der ganzen aktiven Liga, nicht nur mit den
      // Stammspielern.
      else if(!fehlt.length && activePids.every(o => o === pid || m.has(o))){
        const letzter = andere.map(o => [o, m.get(o).ab]).sort((a, b) => b[1] - a[1])[0];
        if(letzter && letzter[1] > ab) kand.push({pid, fehlt:[], letzter:letzter[0], m, n:andere.length});
      }
    });
    kand.sort((a, b) => a.fehlt.length - b.fehlt.length || (a.pid < b.pid ? -1 : 1));
    const c = kand[0];
    if(!c) return null;
    const N = nameOf(c.pid);
    const title = c.letzter ? `${N} spielte jetzt mit jedem der Liga im Duo`
      : `${N} spielte noch nie mit ${_namenListe(c.fehlt.map(nameOf))} im Duo`;
    const desc = c.letzter
      ? `Gezählt sind alle Sätze als Duo seit dem ersten Satz der Liga. Zuletzt kam ${nameOf(c.letzter)} dazu.`
      : `Gezählt sind alle Sätze als Duo, mit jedem, der selbst ${FF_MIN.netzPartner} Sätze gespielt hat. Wer fehlt, spielte in den letzten 14 Tagen selbst, das Duo ist also möglich.`;
    return {cat:'personal', ic:'users', prio:4, title, desc,
      dataRef:{ambientPid:c.pid, anlass:c.letzter ? c.m.get(c.letzter).ab : B.je[c.pid].letzt, bild:{f:'partnernetz', p:c.pid, fehlt:c.fehlt, neu:c.letzter || null,
        z:stamm.filter(o => o !== c.pid).map(o => [o, (c.m.get(o) || {}).n || 0])}}};
  }});

  // ── 29. Ein Duo in Serie ───────────────────────────────────────────
  // Zwei, die zusammen `duoLauf` Sätze in Folge gewonnen haben, mit der
  // eigenen besten Serie als Maßstab und der längsten eines anderen Duos.
  // Nur, wenn der letzte gemeinsame Satz in den vierzehn Tagen liegt: eine
  // Serie von vor zwei Monaten, die nie gerissen ist, läuft nicht.
  T.push({key:'duo_lauf', make: () => {
    const D = basis().duo;
    const ks = Object.keys(D).filter(k => D[k].lauf >= FF_MIN.duoLauf && D[k].t[D[k].t.length - 1] > ab && k.split('|').every(aktiv))
      .sort((a, b) => D[b].lauf - D[a].lauf || D[b].g - D[a].g || (a < b ? -1 : 1));
    if(!ks.length) return null;
    const k = ks[0], d = D[k], [a, b] = k.split('|'), nn = `${nameOf(a)} und ${nameOf(b)}`;
    // Verglichen wird mit der eigenen besten Serie und der längsten der
    // anderen Duos, diese erst ab FF_MIN.vergleich Duos mit einer Serie.
    // „gewinnen zusammen 6 Sätze in Folge" ohne Vergleich meldete die Karte
    // des Satzes schon selbst, an ihrer Marke [§C33].
    const andere = Object.keys(D).filter(q => q !== k && q.split('|').every(aktiv) && D[q].best > 0);
    const liga = Math.max(...andere.map(q => D[q].best), 0);
    const title = d.lauf > liga && andere.length >= FF_MIN.vergleich ? `${nn} halten mit ${d.lauf} Siegen die längste Serie der Duos`
      : d.vorBest > 0 && d.lauf > d.vorBest ? `${nn} gewinnen zusammen so viele Sätze in Folge wie nie` : null;
    if(!title) return null;
    return {cat:'team', ic:'duo', prio:5, title,
      desc:`Es zählen die gemeinsamen Siege in Folge. Zum Vergleich stehen die beste Serie der beiden und die längste eines anderen Duos.`,
      dataRef:{ambientPids:[a, b], pairKind:'team', anlass:d.t[d.t.length - 1], bild:{f:'kette', a, b, n:d.lauf, best:d.best, liga, seit:d.laufAb}}};
  }});

  // ── 30. Das Rennen um das Team der Saison ──────────────────────────
  // Team der Saison wird das Duo mit der höchsten gemeinsamen Elo des
  // Monats (`_seasonTeamOfBerechnet`). Ab dem `standTag` steht hier, wer
  // vorn liegt, ab `duoSaison` gemeinsamen Sätzen im Monat. Wer vorn liegt,
  // ist ein Stand; erzählt wird das Rennen, wenn die Spitze in sieben Tagen
  // gewechselt hat oder zwei Duos höchstens `duoSaisonEng` Elo trennen
  // [§C33].
  T.push({key:'duo_saison', make: () => {
    if(monatsTag < FF_MIN.standTag) return null;
    const D = basis().duo, sichtbarId = id => sichtbar(pm[id]);
    const se = (k, bis) => D[k].l.filter(e => e[2] === sidJetzt && e[0] <= bis).reduce((n, e) => n + e[1], 0);
    const ks = Object.keys(D).filter(k => (D[k].sg[sidJetzt] || 0) >= FF_MIN.duoSaison && D[k].se[sidJetzt] > 0 && k.split('|').every(sichtbarId))
      .sort((a, b) => D[b].se[sidJetzt] - D[a].se[sidJetzt] || (a < b ? -1 : 1));
    if(ks.length < 3) return null;
    const ab7 = jetzt - 7 * TAG;
    const vor7 = ks.slice().sort((a, b) => se(b, ab7) - se(a, ab7) || (a < b ? -1 : 1))[0];
    const E = k => Math.round(D[k].se[sidJetzt]);
    const q = ks.slice(0, 3).filter((k, i) => k.split('|').every(id => aktiv(id) && dabei(id))
      && ((i === 0 && vor7 !== k) || Math.abs(E(k) - E(ks[i === 0 ? 1 : i - 1])) <= FF_MIN.duoSaisonEng));
    if(!q.length) return null;
    const k = q[0], i = ks.indexOf(k), [a, b] = k.split('|'), nn = `${nameOf(a)} und ${nameOf(b)}`;
    const neben = i === 0 ? ks[1] : ks[0], [c1, c2] = neben.split('|');
    const title = i === 0 ? `${nn} führen im Rennen um das Team der Saison`
      : E(neben) === E(k) ? `${nn} liegen gleichauf mit ${nameOf(c1)} und ${nameOf(c2)}`
      : `${nn} liegen ${E(neben) - E(k)} Elo hinter ${nameOf(c1)} und ${nameOf(c2)}`;
    // Je Duo der Verlauf des Monats: die Summe nach jedem Spieltag, an dem
    // es spielte, als Tag des Monats und Elo.
    const verlaufVon = y => { let sum = 0; const o = new Map();
      D[y].l.filter(e => e[2] === sidJetzt && e[0] <= jetzt).forEach(e => { sum += e[1]; o.set(new Date(e[0]).getDate(), Math.round(sum)); });
      return [...o.entries()]; };
    const drei = ks.slice(0, 3).concat(i > 2 ? [k] : []).slice(-3);
    return {cat:'team', ic:'duo', prio:5, title,
      desc:`Team der Saison wird das Duo, das im ${MON} zusammen die meiste Elo holt. Dabei sind Duos ab ${FF_MIN.duoSaison} gemeinsamen Sätzen im Monat.`,
      dataRef:{ambientPids:[a, b], pairKind:'team', anlass:D[k].t[D[k].t.length - 1], bild:{f:'teamrennen', hl:k, tag:monatsTag,
        z:drei.map(y => [...y.split('|'), E(y), D[y].sg[sidJetzt], verlaufVon(y)])}}};
  }});

  // Gezogen wird unter den ersten drei, nicht immer der Erste: dieselbe
  // Frage über dieselbe Person ist einen Monat gesperrt, und sonst nannte
  // sie nach wenigen Tagen stets denselben Kopf und blieb leer.
  const ziehe = (l, rng) => l[Math.min(l.length - 1, Math.floor((rng ? rng() : 0) * Math.min(3, l.length)))];

  // ── 31. Woher das Prestige kam: die vierzehn Tage nach Quellen ──────
  // Die Prestige-Rangliste (19.) erzählt, wer vorn steht; hier zählt, wer
  // gerade sammelt und woher: Auszeichnungen, Monatschroniken, Rekorde.
  // Gerechnet wie die Laufbahn des Rückblicks (`rcpLaufbahnDaten`, mit dem
  // Zeitschnitt des Slots) und gezeichnet mit ihrer Bahn [§C27]: was dazukam
  // rechts der Null, ein verlorener Rekord links davon. Genannt werden die
  // ersten drei ab `FF_MIN.quellen`: in der Testliga holte der Beste eines
  // Fensters 40 bis 540, und darunter war es ein ruhiges Fenster.
  const QUELLE_WORT = {auszeichnung:'Auszeichnungen', monat:'Monatschroniken', rekord:'Rekorde'};
  T.push({key:'prestige_quellen', make: rng => {
    let D = [];
    try { D = rcpLaufbahnDaten(ab, jetzt); } catch(e){ return null; }
    // Die Teile gerundet und ihre Summe als Zuwachs: Bahn und Zahl daneben
    // gehen so nie um einen Punkt auseinander.
    const r = D.filter(x => aktiv(x.pid)).map(x => { const t = ['auszeichnung', 'monat', 'rekord'].map(k => Math.round(x.teile[k] || 0));
      return {id:x.pid, t, d:t[0] + t[1] + t[2]}; })
      .filter(x => x.d > 0).sort((a, b) => b.d - a.d || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
    if(r.length < 3) return null;
    const kand = r.filter(x => x.d === r[0].d && x.d >= FF_MIN.quellen && dabei(x.id));
    if(!kand.length) return null;
    const c = ziehe(kand, rng), n = nameOf(c.id);
    const gleich = r.filter(x => x !== c && x.d === c.d).map(x => nameOf(x.id));
    // Der Titel nennt den Rang, die Bahn die Zahl.
    const title = gleich.length ? `${n} holt in vierzehn Tagen so viel Prestige wie ${_namenListe(gleich)}`
      : `${n} holt in vierzehn Tagen das meiste Prestige`;
    // Welche Quelle trug: ab drei Fünfteln dessen, was dazukam.
    const plus = c.t.map(v => Math.max(0, v)), summe = plus.reduce((a, v) => a + v, 0), k = plus.indexOf(Math.max(...plus));
    const haupt = summe > 0 && plus[k] / summe >= .6 ? ['auszeichnung', 'monat', 'rekord'][k] : null;
    // Zwei Sätze, wie jeder Fun Fact im Blatt: was verlorene Rekorde
    // abziehen, zeigt die Bahn schraffiert.
    const desc = `Dabei ist, wer seit dem ${datumFmt(new Date(abSatz), 'tmx')} mindestens ${FF_MIN.quellen} Prestige geholt hat.` + (haupt ? ` Den größten Teil brachten ${QUELLE_WORT[haupt]}.` : '');
    return {cat:'personal', ic:'peak', prio:5, title, desc,
      dataRef:{ambientPid:c.id, prestige:true, anlass:(basis().je[c.id] || {}).letzt,
        bild:{f:'quellen', hl:c.id, zt:[c.id, ab, jetzt, c.d], z:r.slice(0, 3).map(x => [x.id, x.d].concat(x.t))}}};
  }});

  // ── 32. Das Tempo der Laufbahn: Siege nach gleich vielen Sätzen ─────
  // Wer die meisten Siege der Laufbahn hat, hat meist auch die meisten
  // Sätze; ob jemand schneller sammelt, sieht man erst nach gleich vielen.
  // Erzählt wird, wenn jemand in den vierzehn Tagen eine runde Zahl von
  // Sätzen erreichte (je `FF_MIN.tempoSchritt`, ab `FF_MIN.tempoMin`) und
  // nach ihr die meisten Siege aller hat, die so weit
  // kamen, mit mindestens `FF_MIN.tempoVergleich` anderen. Ein Satz ohne
  // Sieger zählt nicht mit. In der Testliga lagen nach fünfzig Sätzen 16
  // bis 33 Siege, und vorn stand nicht der mit den meisten Siegen.
  T.push({key:'laufbahn_tempo', make: rng => {
    const seq = {};
    basis().liste.forEach(m => { const p = partie(m); if(p.winner !== 'A' && p.winner !== 'B') return;
      const aW = p.winner === 'A', t = mts(m);
      [[m.a1, aW], [m.a2, aW], [m.b1, !aW], [m.b2, !aW]].forEach(([id, w]) => {
        if(id && aktiv(id)) (seq[id] || (seq[id] = [])).push([t, w ? 1 : 0]); }); });
    const siegeBis = (s, n) => { let w = 0; for(let i = 0; i < n; i++) w += s[i][1]; return w; };
    const kand = [];
    Object.keys(seq).forEach(id => {
      const s = seq[id], N = Math.floor(s.length / FF_MIN.tempoSchritt) * FF_MIN.tempoSchritt;
      if(N < FF_MIN.tempoMin || s[N - 1][0] < ab) return;
      const feld = Object.keys(seq).filter(q => seq[q].length >= N).map(q => ({id:q, w:siegeBis(seq[q], N)}));
      if(feld.length < FF_MIN.tempoVergleich + 1) return;
      const w = feld.find(x => x.id === id).w;
      if(!feld.some(x => x.w > w)) kand.push({id, N, w, feld, t:s[N - 1][0]});
    });
    if(!kand.length) return null;
    kand.sort((a, b) => b.N - a.N || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
    const c = ziehe(kand, rng), n = nameOf(c.id), N = tausender(String(c.N));
    const gleich = c.feld.filter(x => x.id !== c.id && x.w === c.w).map(x => nameOf(x.id));
    // Kein Wert im Titel: die Siege aller stehen an ihren Linien.
    const title = gleich.length ? `${n} holte in den ersten ${N} Sätzen so viele Siege wie ${_namenListe(gleich)}`
      : `${n} holte in den ersten ${N} Sätzen mehr Siege als jeder andere`;
    // Wer insgesamt die meisten Siege hat, steht im Satz, wenn es ein
    // anderer ist: daran liegt die Überraschung.
    const meiste = Object.keys(seq).sort((a, b) => siegeBis(seq[b], seq[b].length) - siegeBis(seq[a], seq[a].length)
      || nameOf(a).localeCompare(nameOf(b), 'de'))[0];
    const desc = `Verglichen werden alle, die mindestens ${N} Sätze gespielt haben, nach ihren ersten ${N}.`
      + (meiste && meiste !== c.id ? ` Die meisten Siege der Laufbahn hat ${nameOf(meiste)}.` : '');
    const andere = c.feld.filter(x => x.id !== c.id).sort((a, b) => b.w - a.w || nameOf(a.id).localeCompare(nameOf(b.id), 'de')).slice(0, 2);
    // Je Spieler die Kurve der Siege über die ersten N Sätze in zwanzig Schritten.
    const kurve = id => { const s = seq[id], o = [0]; let w = 0, k = 1;
      for(let i = 0; i < c.N; i++){ w += s[i][1]; while(k <= 20 && Math.round(k * c.N / 20) === i + 1){ o.push(w); k++; } }
      return o; };
    const z = [{id:c.id, w:c.w}].concat(andere).sort((a, b) => b.w - a.w || (a.id === c.id ? -1 : 1)).map(x => [x.id, x.w, kurve(x.id)]);
    return {cat:'personal', ic:'trendUp', prio:5, title, desc,
      dataRef:{ambientPid:c.id, anlass:c.t, bild:{f:'tempolauf', n:c.N, art:'saetze', hl:c.id, z}}};
  }});

  // ── 33. Der Weg durch die Leiter: seit dem ersten Satz ──────────────
  // An einem runden Tag der Laufbahn — hundert Tage, ein halbes Jahr, jedes
  // volle Jahr nach dem ersten Satz — der Weg des Prestiges bis heute durch
  // die Stufen des Insigniums [§C30]. Der Tag steht `FF_MIN.wegFrisch` Tage
  // zur Wahl, und erst ab dem Schildring: auf dem Reif ist noch kein Weg.
  // Die Kurve sind zwölf Schnitte des Prestiges (`prestigeOf` mit dem
  // Zeitschnitt des Slots), gerechnet nur für den, der gezogen ist: jeder
  // Schnitt kostet eine Tabelle der Liga.
  T.push({key:'laufbahn_weg', make: rng => {
    const tagNach = (t0, monate, tage) => { const d = new Date(t0); d.setMonth(d.getMonth() + monate); return d.getTime() + tage * TAG; };
    const kand = [];
    feld().forEach(x => {
      const t0 = x.first; if(t0 == null || !dabei(x.pid)) return;
      const marken = [[tagNach(t0, 0, 100), 'hundert Tagen'], [tagNach(t0, 6, 0), 'einem halben Jahr']];
      for(let j = 1; j <= 12; j++) marken.push([tagNach(t0, 12 * j, 0), j === 1 ? 'einem Jahr' : `${['zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'][j - 2]} Jahren`]);
      const mk = marken.find(y => y[0] <= jetzt && jetzt - y[0] < FF_MIN.wegFrisch * TAG);
      if(!mk) return;
      let P = null; try { P = prestigeOf(x.pid, jetzt); } catch(e){ P = null; }
      if(P && P.stufe >= 1) kand.push({id:x.pid, t0, mk, P});
    });
    if(!kand.length) return null;
    kand.sort((a, b) => b.P.punkte - a.P.punkte || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
    const c = ziehe(kand, rng), n = nameOf(c.id), P = c.P;
    const v = [0];
    for(let k = 1; k <= 12; k++){
      const t = k === 12 ? jetzt : Math.round(c.t0 + (jetzt - c.t0) * k / 12);
      let q = 0; try { q = Math.round(prestigeOf(c.id, t).punkte); } catch(e){ q = 0; }
      v.push(q);
    }
    // Was bis zur nächsten Stufe fehlt, steht im Blatt darunter am Zeichen,
    // mit dem Stand von heute.
    const desc = `Prestige gibt es für Auszeichnungen, Monatschroniken und Rekorde. `
      + `Die Kurve beginnt mit dem ersten Satz am ${tagImSatz(new Date(c.t0))}`;
    const st = INSIGNIEN.slice(0, Math.min(INSIGNIEN.length, P.stufe + 2)).map(s => [s.key, s.min, s.name]);
    return {cat:'personal', ic:'leiterAuf', prio:5, title:`${n} steigt in ${c.mk[1]} bis zum ${P.insignie.name} auf`, desc,
      dataRef:{ambientPid:c.id, prestige:true, anlass:(basis().je[c.id] || {}).letzt,
        bild:{f:'weg', p:c.id, v, st, ab:datumFmt(new Date(c.t0), 'tmx')}}};
  }});

  // Wer wie viele Einträge der laufenden Tafel hält, die drei vorn. Für das
  // Bild der Halbzeit, wenn eine Seite noch zu wenig Sätze hat.
  const _tafelTraeger = (aw) => {
    const n = {};
    (aw || []).forEach(a => { if(pm[a.pid]) n[a.pid] = (n[a.pid] || 0) + 1; });
    return Object.keys(n).sort((x, y) => n[y] - n[x] || (x < y ? -1 : 1)).slice(0, 3).map(pid => [pid, n[pid]]);
  };



  // ── §11.1c Rückblicke mit festem Termin ─────────────────────────────
  // Woche und Monat hat der Generator schon: der gestaffelte Montags-Block
  // [§11.1] und der season_recap beim Archivieren. Was fehlte, waren die
  // beiden langen Blicke — Monatshalbzeit und Jahreswechsel. Sie hängen
  // NICHT am Losverfahren: `pflicht` belegt den Slot direkt, damit ein
  // Rückblick nie ausfällt, weil an dem Tag zufällig etwas anderes zog.

  // ── Die Halbzeit: die beiden Seiten des Monats ────────────────────
  // Die Karte zeigte das Raster der vergebenen Monatschroniken, und ihr
  // Blatt „Die letzten zehn Sätze" — die des Tabellenführers, ohne dass sein
  // Name darüberstand. Zur Halbzeit fragt man, wer im Monat vorne liegt und
  // wo: das Bild zeigt je Seite die drei mit der besten Siegquote im Monat
  // (ab `HALBZEIT_MIN_SAETZE` auf der Seite), Revés links und Drive rechts
  // wie auf dem Court [§C44], das Blatt darunter die Spitze der Tabelle und
  // die Monatschroniken. Ein Monat ist ein Zeitraum [§C40]: wer in ihm
  // spielte, steht darin.
  T.push({ key:'rueckblick_halbzeit',
    pflicht: (tag, stunde) => stunde >= 15 && AMBIENT_TERMIN.rueckblick_halbzeit(tag),
    make: () => {
      if(typeof seasonTitles !== 'function') return null;
      let T2 = null, sid = null;
      // Der Monat des Slots, nicht der des Lesers: ein nachgetragener 15.
      // erzählte sonst vom Monat, in dem die App geöffnet wurde.
      try { sid = seasonOf(now).id; T2 = seasonTitles(sid); } catch(e){ return null; }
      // Ohne Satz im Monat ist nichts zur Hälfte gespielt: „0 Sätze an 0
      // Spieltagen" stand sonst da, wenn die Liga nur im Vormonat spielte.
      if(!T2 || !T2.matches) return null;
      const offen = SEASON_TITLES.length - T2.awarded.length;
      const fuehrend = T2.champ && pm[T2.champ.pid] ? T2.champ : null;
      // Je Seite die Sätze und Siege des Monats bis zum Slot, aus der
      // Aufstellung jedes Satzes (`a1_side` …) [§C44].
      const je = {reves:{}, drive:{}};
      (matchesInSeason(sid) || []).filter(m => mts(m) <= now.getTime()).forEach(m => {
        const a = m.winner === 'A';
        [[m.a1, m.a1_side, a], [m.a2, m.a2_side, a], [m.b1, m.b1_side, !a], [m.b2, m.b2_side, !a]].forEach(([pid, seite, w]) => {
          if(!pid || !pm[pid] || !sichtbar(pid)) return;
          const o = je[seite === 'reves' ? 'reves' : 'drive'], x = o[pid] || (o[pid] = {g:0, w:0});
          x.g++; if(w) x.w++;
        });
      });
      const drei = o => Object.keys(o).filter(pid => o[pid].g >= HALBZEIT_MIN_SAETZE)
        .sort((x, y) => (o[y].w / o[y].g) - (o[x].w / o[x].g) || o[y].g - o[x].g || nameOf(x).localeCompare(nameOf(y), 'de'))
        .slice(0, 3).map(pid => [pid, o[pid].w, o[pid].g]);
      const reves = drei(je.reves), drive = drei(je.drive);
      let tab = [];
      try { tab = saisonRang(sid).filter(e => pm[e.id]).slice(0, 5).map(e => [e.id, Math.round(e.elo), e.wins + e.losses]); } catch(e){ tab = []; }
      return { cat:'season', ic:'stopwatch', prio:6,
        title:`Der ${monatWort(sid)} ist zur Hälfte gespielt`,
        // Der Satz steht im Blatt, nicht auf der Karte [§C33]. Er nannte die
        // besten Quoten beider Seiten, die das Bild darüber schon zeigt; jetzt
        // nennt er Menge und Spitze des Monats, die das Bild nicht zeigt, und
        // wer auf eine Seite kommt. Zwei Sätze, nicht drei.
        desc: `${T2.matches} Sätze an ${wort(T2.days, 'einem Spieltag', 'Spieltagen')}` + (fuehrend ? `, ${nameOf(fuehrend.pid)} führt mit ${fuehrend.elo} Elo. ` : '. ')
          + (reves.length && drive.length
            ? `Je Seite stehen die drei mit der besten Siegquote, ab ${HALBZEIT_MIN_SAETZE} Sätzen dort.`
            : `Die Monatschroniken stehen erst fest, wenn der Monat endet.`),
        vv:String(offen), vl:'noch offen',
        dataRef:{ ambientPid: fuehrend ? fuehrend.pid : null, seasonTable:sid,
          bild:reves.length && drive.length
            ? {f:'halbzeit', reves, drive, tab, tafel:{voll:T2.awarded.length, alle:SEASON_TITLES.length, traeger:_tafelTraeger(T2.awarded)}}
            : {f:'tafel', voll:T2.awarded.length, alle:SEASON_TITLES.length, traeger:_tafelTraeger(T2.awarded)} } };
    }});

  T.push({ key:'rueckblick_jahr',
    pflicht: (tag, stunde) => stunde >= 10 && AMBIENT_TERMIN.rueckblick_jahr(tag),
    make: () => {
      if(typeof prestigeTabelle !== 'function') return null;
      const jahr = now.getFullYear() - 1;
      const imJahr = matches.filter(m => new Date(m.created_at).getFullYear() === jahr);
      if(!imJahr.length) return null;
      const tage = new Set(imJahr.map(m => String(m.created_at).slice(0, 10))).size;
      const tore = imJahr.reduce((a, m) => a + (m.games_a || 0) + (m.games_b || 0), 0);
      let P = null; try { P = prestigeTabelle(); } catch(e){ P = null; }
      const spitze = P && P.rang.find(id => pm[id]);
      let meister = [];
      try {
        meister = (allPastSeasons() || []).filter(sid => sid.slice(0, 4) === String(jahr))
          .map(sid => seasonChampion(sid)).filter(pid => pid && pm[pid]);
      } catch(e){ /* dann eben ohne */ }
      const zaehler = {};
      meister.forEach(pid => { zaehler[pid] = (zaehler[pid] || 0) + 1; });
      const bester = Object.keys(zaehler).sort((a, b) => zaehler[b] - zaehler[a])[0];
      return { cat:'history', ic:'calendar', prio:7,
        // Ein Hauptsatz statt „2026 in Zahlen", darunter höchstens zwei
        // Sätze: vorher standen dort vier, einer davon „1527 Punkte, Zierkranz."
        // Die Zahl der Sätze steht groß links auf der Karte; der Titel nennt
        // sie nicht ein zweites Mal [§C33].
        title:`Die Liga spielte ${jahr} an ${tage} Spieltagen`,
        desc: `Gespielt wurden ${tausender(String(tore))} Games.`
          + (bester ? ` ${nameOf(bester)} holte ${zaehler[bester]} von ${meister.length} Meistertiteln.`
            : spitze ? ` Im Prestige liegt ${nameOf(spitze)} vorn.` : ''),
        vv:String(imJahr.length), vl:'Sätze',
        // Das Gesicht ist der, den der Text nennt. Vorher stand immer die
        // Spitze des Prestiges darauf, mit ihrem Wappen im Blatt, auch wenn
        // der Satz von einem anderen sprach, der die meisten Meistertitel
        // holte: ein Gesicht ohne Bezug.
        dataRef: bester ? { ambientPid: bester }
          : { ambientPid: spitze || null, prestige: !!spitze } };
    }});

  // ── Die Grundfragen: sie antworten ab dem ersten Spieltag [§C33] ───
  // Die Fragen oben messen eine Entwicklung und schweigen in einer jungen
  // Liga oft alle zugleich. Diese fünf (`grund`) kommen nur an die Reihe,
  // wenn keine davon etwas Frisches hat. Die ersten drei zeigen niemanden
  // und antworten, sobald die Liga gespielt hat: so bleibt kein fälliger
  // Tag leer, und nie steht dieselbe Person zweimal hintereinander. Die
  // Schwellen sind deshalb klein, und jeder Satz stimmt auch über drei
  // gespielte: ein Gleichstand an der Spitze wird nicht zum Superlativ.
  const letzte30 = () => basis().liste.filter(m => mts(m) >= jetzt - 30 * TAG);
  const gross = s => s.charAt(0).toUpperCase() + s.slice(1);

  // Das häufigste Satzergebnis der dreißig Tage, oder die zwei, die gleich
  // oft vorn liegen; ab dreien, was die Verlierer im Schnitt holen. Neben
  // den vollen Sätzen (`FF_SAETZE`) zählen auch kurze: am ersten Spieltag
  // der Liga ging jeder Satz nur bis zwei oder drei. Höchstens neun
  // Ergebnisse, die mit den meisten Sätzen.
  T.push({key:'liga_ergebnis', grund:true, make: () => {
    const je = {}, tief = e => Number(e.split(':')[1]);
    letzte30().forEach(m => { const s = partieSaetze(m)[0];
      if(!s || s.art === 'mtb' || s.art === 'open' || s.a === s.b) return;
      const e = Math.max(s.a, s.b) + ':' + Math.min(s.a, s.b); je[e] = (je[e] || 0) + 1; });
    const da = Object.keys(je);
    if(!da.length) return null;
    const alle = da.concat(da.some(e => FF_SAETZE.includes(e)) ? FF_SAETZE.filter(e => !je[e]) : []);
    const e = alle.sort((a, b) => (je[b] || 0) - (je[a] || 0) || (a < b ? -1 : 1)).slice(0, 9).sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || tief(a) - tief(b)).map(x => [x, je[x] || 0]);
    const max = Math.max(...e.map(x => x[1])), vorn = e.filter(x => x[1] === max).map(x => x[0]), klar = max > 1 && vorn.length < 3;
    const i = Math.round(da.reduce((s, x) => s + je[x] * tief(x), 0) / da.reduce((s, x) => s + je[x], 0));
    const hell = x => klar ? vorn.includes(x[0]) : tief(x[0]) === i;
    return {cat:'history', ic:'chartBar', prio:3,
      title:!klar ? `Wer einen Satz verliert, holt gerade im Schnitt ${i ? zahlWort(i) : 'kein'} ${i < 2 ? 'Game' : 'Games'}`
        : vorn.length === 1 ? `${vorn[0]} ist gerade das häufigste Satzergebnis` : `${vorn[0]} und ${vorn[1]} sind gerade die häufigsten Satzergebnisse`,
      desc:`Je höher die Kurve, desto öfter kam das Ergebnis vor. Es zählen alle Sätze der letzten 30 Tage, ohne Match-Tiebreaks und offene Sätze.`,
      dataRef:{ambientPids:[], stand:`ergebnis#${klar ? vorn.join('+') : 'schnitt' + i}`, anlass:ligaLetzt(),
        bild:{f:'huegel', e, hl:e.map((x, k) => hell(x) ? k : -1).filter(k => k >= 0)}}};
  }});

  // Die Spieltage der letzten vier Wochen als Kalender. Ein Wochentag steht
  // im Titel nur, wenn er allein vorn liegt und mehr als einmal vorkam.
  T.push({key:'liga_kalender', grund:true, make: () => {
    const je = {}, ab28 = jetzt - 29 * TAG;
    basis().liste.forEach(m => { if(mts(m) >= ab28){ const k = tagKey(mts(m)); je[k] = (je[k] || 0) + 1; } });
    const tage = Array.from({length:28}, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - 27 + i));
    const v = tage.map(d => je[tagKey(d)] || 0), n = v.filter(Boolean).length, w = (tage[0].getDay() + 6) % 7;
    if(!n) return null;
    const spalte = Array.from({length:7}, (_, i) => v.filter((x, k) => x && k % 7 === i).length), max = Math.max(...spalte);
    const hl = max > 1 && spalte.filter(x => x === max).length === 1 ? spalte.indexOf(max) : -1;
    return {cat:'history', ic:'calendar', prio:3,
      title:hl >= 0 ? `${gross(WOCHENTAGE[(w + hl) % 7])} spielt die Liga gerade am häufigsten`
        : `In den letzten vier Wochen gab es ${n === 1 ? 'einen Spieltag' : zahlWort(n) + ' Spieltage'}`,
      desc:`Jeder Punkt ist ein Spieltag. Je größer er ist, desto mehr Sätze gab es an diesem Tag.`,
      dataRef:{ambientPids:[], stand:`kalender#${hl >= 0 ? 'wt' + (w + hl) % 7 : n}`, anlass:ligaLetzt(), bild:{f:'wochen', v, w, hl,
        von:datumFmt(tage[0], 'tm'), bis:datumFmt(tage[27], 'tm')}}};
  }});

  // Wer schon mit wem gespielt hat: je zwei Spieler ein Feld. Ab
  // PAARFELD_ZEIGT Spielern stehen die mit den meisten Sätzen darin, und
  // der Titel sagt es.
  const PAARFELD_ZEIGT = 12;
  T.push({key:'liga_duos', grund:true, make: () => {
    const B = basis(), alle = Object.keys(B.je).filter(aktiv).sort((a, b) => B.je[b].n - B.je[a].n || (a < b ? -1 : 1)), p = alle.slice(0, PAARFELD_ZEIGT);
    if(p.length < 3) return null;
    const v = []; p.forEach((a, i) => { for(let k = 0; k < i; k++) v.push((B.duo[paarKey(a, p[k])] || {}).g || 0); });
    const fehlt = v.filter(x => !x).length, eng = alle.length > p.length, unter = `Unter den ${zahlWort(p.length)} Aktivsten`;
    return {cat:'team', ic:'users', prio:3,
      title:!fehlt ? (eng ? `${unter} hat jeder schon mit jedem gespielt` : `Jeder hat schon mit jedem ein Duo gebildet`)
        : eng ? `${unter} ${fehlt === 1 ? 'hat ein Duo' : `haben ${zahlWort(fehlt)} Duos`} noch nie zusammen gespielt`
        : fehlt === 1 ? `Nur ein Duo hat noch nie zusammen gespielt` : `${gross(zahlWort(fehlt))} mögliche Duos haben noch nie zusammen gespielt`,
      desc:`Jedes Feld steht für zwei Spieler: der eine links in der Zeile, der andere über der Spalte. Je heller das Feld, desto öfter spielten sie zusammen.${eng ? ` Gezeigt sind die ${zahlWort(p.length)} mit den meisten Sätzen.` : ''}`,
      dataRef:{ambientPids:[], stand:`duos#${v.length - fehlt}/${v.length}`, anlass:ligaLetzt(), bild:{f:'paarfeld', p, v}}};
  }});

  // Wer an den letzten zehn Spieltagen am häufigsten dabei war, wenn es
  // genau einer ist.
  T.push({key:'spieler_dabei', grund:true, make: () => {
    const B = basis(), l = B.liste, tage = [];
    for(let i = l.length - 1; i >= 0; i--){
      const k = tagKey(mts(l[i]));
      if(!tage.length || tage[0].k !== k){ if(tage.length === 10) break; tage.unshift({k, wer:new Set()}); }
      [l[i].a1, l[i].a2, l[i].b1, l[i].b2].forEach(id => tage[0].wer.add(id));
    }
    if(tage.length < 3) return null;
    const r = activePids.map(id => ({id, v:tage.map(t => t.wer.has(id) ? 1 : 0)})).map(x => Object.assign(x, {n:x.v.reduce((a, b) => a + b, 0)}))
      .filter(x => x.n).sort((a, b) => b.n - a.n || B.je[b.id].n - B.je[a.id].n || (a.id < b.id ? -1 : 1));
    if(r.length < FF_MIN.vergleich + 1 || r[0].n === r[1].n || !dabei(r[0].id)) return null;
    return {cat:'personal', ic:'calendar', prio:3,
      title:`${nameOf(r[0].id)} ist gerade am häufigsten dabei`,
      desc:`Jedes Feld ist ein Spieltag, ganz rechts der jüngste. Gefüllt heißt: an diesem Tag gespielt.`,
      dataRef:{ambientPid:r[0].id, stand:`dabei#${r[0].id}`, anlass:B.je[r[0].id].letzt, bild:{f:'dabei', r:r.slice(0, 4).map(x => [x.id, x.v])}}};
  }});

  // Wer sich in den dreißig Tagen am häufigsten gegenüberstand.
  T.push({key:'duell_oft', grund:true, make: () => {
    const je = {};
    letzte30().forEach(m => { const s0 = partie(m).winner; if(s0 !== 'A' && s0 !== 'B') return;
      [m.a1, m.a2].forEach(a => [m.b1, m.b2].forEach(b => {
        if(!aktiv(a) || !aktiv(b)) return;
        const k = paarKey(a, b), x = je[k] || (je[k] = {k, n:0, w:{}}), s = s0 === 'A' ? a : b;
        x.n++; x.w[s] = (x.w[s] || 0) + 1; })); });
    const r = Object.values(je).sort((a, b) => b.n - a.n || (a.k < b.k ? -1 : 1));
    if(r.length < 2 || r[0].n < 3 || r[0].n === r[1].n) return null;
    const [a, b] = r[0].k.split('|').sort((x, y) => (r[0].w[y] || 0) - (r[0].w[x] || 0) || (x < y ? -1 : 1));
    if(!dabei(a) || !dabei(b)) return null;
    return {cat:'team', ic:'swords', prio:3,
      title:`${nameOf(a)} und ${nameOf(b)} stehen sich gerade am häufigsten gegenüber`,
      desc:`Es zählen die Sätze der letzten 30 Tage, in denen beide gegeneinander gespielt haben. Die Zahlen sind ihre gewonnenen Sätze.`,
      dataRef:{ambientPids:[a, b], pairKind:'duell', stand:`oft#${r[0].k}`, anlass:basis().je[a].letzt, bild:{f:'duell', a, b, wa:r[0].w[a] || 0, wb:r[0].w[b] || 0}}};
  }});

  return T;
}

