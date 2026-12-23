# §C45 Erst die Antwort, die Regel auf Abruf

## Regel

- Ein Blatt beantwortet zuerst seine Frage: was gemessen wird, als ein Satz unter dem Kopf (`.chron-hero`, ein Strich statt eines Kastens), die Zahl, an der es hängt, fett (`bedingungHtml`), darunter wer vorn liegt, als Podest oder Held. Was erklärt, steht darunter, nicht davor.
- Eine Aussage, eine Darstellung. Eine Rangliste steht einmal, als Podest mit der Liste der übrigen; kein Punktstreifen „Wo im Feld“ und kein Satz „Dahinter: …“ daneben. Der Halter steht als Zeile unter dem Podest, mit dem Prestige, das ihm der Eintrag bringt (`.rek-halt`), nie als eigene Karte darüber. Ein Satz steht einmal: trägt ihn das Podest, nennt die Zeile des Halters nur Namen und Prestige, und unter den Zellen des Belegs steht „k von n“ (`kurz`). Eine Grafik, deren Linien sich nicht bewegen, fällt weg.
- Die Regel steht auf Abruf: Erklärung, Zeitraum, Mindestzahl, Klasse, Art, die Rechnung des Prestiges und wie eine Auszeichnung beim dritten Mal weniger zählt, stehen unter „So wird gezählt“ am Ende des Blatts, zugeklappt (`regelFaltHtml`), nie als Tabelle oder Absatz zwischen den Zahlen.
- Eine Überschrift trennt, sie zählt nicht: neben ihr steht keine Zahl, die das Blatt darunter schon zeigt („11 von 11 in der Wertung“, „49 insgesamt“, „Monatsenden“, „5 erfüllen die Bedingung“, „Liga-Titel · 2 Titel“, „Nicht vergeben · 19“). Der Kopf eines Abschnitts (`blattAbschnittHtml`) nimmt keine Zahl an. Im Profil zählen Liga-Titel, Liga-Rekorde und Saisonverlauf nicht, was darunter steht; rechts neben dem Saisonverlauf steht nur, wohin die Form zeigt („Form stabil“, nicht „Ø Platz 6“). Die Gesamtbilanz unter „131 Sätze“ nennt Siege und Matchsiege neben ihren Quoten, nicht „58:73“ und „23:25“.
- Die Laufbahn zählt in keinem Kopf, was darunter steht (nicht „10 im Feld“ neben dem Fingerabdruck, nicht „17“ neben „Posten für Posten“). Ein Posten nennt unter seinem Namen, was er ist — Klasse und wie oft, Monat und Klasse, Kammer und mit wie vielen geteilt —, nicht seine Rechnung; „Wie die Punkte entstehen“ steht unter der Summe.
- Das Blatt der Auszeichnungen zeigt alle Karten in der Reihenfolge des Katalogs (legendär, selten, gewöhnlich), geholt oder nicht: jede Karte steht in jedem Profil an derselben Stelle. Bei der Schande ebenso das Geholte zuerst.
- Wer in einem Blatt mehrfach vorkäme, steht einmal: das Insignium-Blatt zeigt je Spieler einen Block aus Weg durch die Stufe und einer Zeile, was der Tag an Prestige brachte und woher; die Ehrung zeigt je Spieler vier Kacheln, der Rest klappt auf („N weitere“, nie „1 weitere“). Der Kopf des Profils zeigt immer drei Elo-Kacheln, Aktuell, Spitze der Saison und Allzeit, auch bei gleichen Werten und ohne Satz in der Saison (dann ein Strich), und keine Unterzeile erklärt, was die Zahl schon zeigt.
- Was die Bühne des Blatts eines Satzes trägt, steht darunter nicht noch einmal: trägt ihr Kopf die Elo jedes Spielers, nennt der Abschnitt darunter nur, wer in der Tabelle den Platz gewechselt hat („In der Tabelle“); trägt er die Siegchance als Zahl, fällt die Skala weg. Erkannt wird beides am Inhalt des Kopfs, nicht an einer Liste seiner Klassen. Die Leiste des Tages zeigt die Sätze ohne Uhrzeit; die Zeit des Satzes steht im Kopf des Blatts.
- Wo viele Einträge untereinander stehen — die Plaketten der Chronik der Saison, „Am nächsten dran“ unter „Nicht vergeben“, die Beinamen im Rückblick —, steht der Kern des Belegs, sein erster Teil vor „ · “ (`belegKern`); den ganzen Satz mit dem gewerteten Wert [§C39] nennt das Blatt der Chronik in seinem Podest, und ohne Blatt dahinter (die Plaketten im Profil) bleibt er ganz. Das Duo-Blatt nennt seine Bilanz einmal: neben „15 Siege · 15 Niederlagen“ an der Siegquote steht keine Kachel „15:15 Sätze“.
- Der Direkte Vergleich nennt die beiden Namen einmal, im Kopf. Neben „Als Team“ und „Als Gegner“ steht keine Zahl; an den Enden der Leiste „Als Gegner“ steht je Name die Zahl seiner Siege. Die Zeichnung darunter trägt Zahlen nur, wenn sie die letzten vierzig von mehr Sätzen zeigt; zeigt sie jeden, wären es die Zahlen der Leiste.
- Eine Liste vieler Sätze nennt je Zeile den Tag (`datumFmt(…, 'tmx')`), keine Uhrzeit: im Direkten Vergleich, unter „Letzte 10“ und den Höhepunkten eines Duos (auch die Überraschung, die daneben ihre Erwartung nennt), in den Award-Blättern und ihren Listen. Tag und Uhrzeit (`dateStr`) stehen nur, wo ein Satz allein steht: im Kopf seines Blatts und in der Frage vor dem Löschen.

## Stellen

`regelFaltHtml` (16-sheet-infra.js), `belegHtml` und `belegVerlaufHtml` (05b-recap-teile.js), `showChronicle` und `showDisziplin` (35-chronik-ui.js), `showAward` (14-top5-listen.js), `_ndInsTagBlatt` (30d-news-insignium.js), `_ndEhrungBlatt` und `_ehrungBloeckeHtml` (30e-news-ehrung.js), `.bl-regel` (05-nav-sheet.css), `.rek-halt` (04-awards.css), `.chron-hero` (11-chronik.css), `.ni-bw-q` und `.eh-mehr` (16-spieltag.css), der Elo-Kopf in `showPlayer` (18-profil.js) mit `.pp-elo-trinity.n1` und `.n2` (07-icons-profil.css), `_ndPartieAbschnitte` und `_ndTagLeiste` (31-news-detail.js), `belegKern` (05b-recap-teile.js) in `_titlePlateHtml`, `showSeasonTable` (35-chronik-ui.js) und `rcpBeinamenHtml`, die Kacheln „In Zahlen“, „Letzte 10“ und die Höhepunkte in `showTeam` (22-team-profil.js), `showH2H` und `h2hBegegnungenHtml` (21-head-to-head.js), die Köpfe und die Gesamtbilanz in `showPlayer` und die Reihenfolge in `showPlayerBadges` (18-profil.js), das Buch in `showLaufbahn` (35b-prestige.js) mit `.lb-regel-auf` (12-insignium.css) und `_chronStripHtml` (35-chronik-ui.js), `dateStr` (25-helpers.js), die Zeilen von `upset`, `biggest` und `favoritenschreck` (13-view-awards.js), `showAward` und `periodUpset` (14-top5-listen.js).

## Prüfung

`tests/padel` öffnet jedes Rekord-Blatt, jede Monatschronik der letzten drei Saisons und jedes Award-Blatt und zählt nach: kein „Wo im Feld“, keine Zahl neben einer Überschrift (auch in jedem Duo-Blatt, einem Duo mit Liga-Titel und der Chronik der laufenden Saison), auf keiner Plakette der Chronik der Saison, bei „Am nächsten dran“ und bei den Beinamen im Rückblick mehr als der Kern des Belegs, und kein Duo-Blatt nennt seine Bilanz zweimal, keine Faktentabelle, kein Absatz und kein Punktstreifen, genau ein „So wird gezählt“ in Rekord und Chronik, zugeklappt und als letzter Abschnitt, und der Halter steht unter dem Podest. `tests/blaetter` prüft, dass der Satz zum Strich einer Ehrung zugeklappt am Ende steht und nicht unter „Wer was geholt hat“. `tests/padel` öffnet jedes Profil eines aktiven Spielers (einer davon mit zwei Liga-Titeln) und verlangt, dass im Elo-Kopf keine Zahl zweimal steht, die Zahl der Spalten zur Zahl der Kacheln passt, kein Kopf eines Abschnitts zählt, was darunter steht, die Gesamtbilanz keine Bilanz neben ihre Quote stellt und im Blatt der Auszeichnungen kein Schloss vor einer geholten steht. `tests/blaetter` öffnet jedes Blatt eines Satzes und verlangt: trägt der Kopf die Elo jedes Spielers, steht darunter keine Elo-Zeile ohne Platzwechsel, trägt er die Siegchance, keine Skala, und die Tagesleiste trägt keine Uhrzeit. `tests/blaetter` öffnet den Direkten Vergleich und das Duo-Blatt jedes dritten Paars und jedes Award-Blatt und verlangt: die Namen einmal, keine Zahl neben „Als Team“ und „Als Gegner“, Zahlen an der Zeichnung genau dann, wenn sie nicht jeden Satz zeigt, in keiner Zeile eine Uhrzeit und im Duo-Blatt in jeder Zeile eines Satzes den Tag.

`tests/blaetter` öffnet die Laufbahn des Ersten und verlangt: keine Zahl neben einem Kopf, kein Posten mit „Grundwert“, „Startwert“, „zuletzt“, „Bonus“ oder „geteilt durch“, und der Verweis auf die Regel nach der Summe.

## Herleitung

Ein Rekord-Blatt las sich wie eine Bedienungsanleitung, bevor es sagte, wer
vorn liegt. Unter dem Kopf „Der höchste Gipfel“ standen der Reihe nach: die
Bedingung in einem Kasten, eine Karte des Halters mit „594 Elo, nie stand
jemand höher“, eine Tabelle aus Prestige („zählt als 4. Rekord von Leon zu
71 %“), Zeitraum und Mindestzahl, ein Absatz, wie die Elo zählt, ein
Punktstreifen „Wo im Feld · 11 im Rennen“ mit „Dahinter: Julian mit 502.“,
eine Grafik mit drei waagerechten Linien von Juni bis heute, und dann „Die
Tafel · 11 von 11 in der Wertung“ mit demselben Halter auf Platz 1. Wer
das Blatt öffnete, sah denselben Menschen dreimal und dieselbe Rangliste
dreimal, und die Rechnung des Prestiges stand vor der Antwort. Das
Chronik-Blatt trug dazu eine Zahlenreihe aus Klasse, Art und Prestige und
bis zu drei Absätze, und „2 von 8 Spieltagen ohne Niederlage“ stand im
Podest, in der Zeile des Halters und unter den Zellen. Das Award-Blatt
hatte „So wird gewertet“ als offenen Text.

Gestrichen wurde nichts, was eine Frage beantwortet: die Bedingung steht
als Satz unter dem Kopf, das Podest ist die Antwort, der Halter und sein
Prestige stehen als Zeile darunter, die übrigen als Liste. Woraus der Wert
besteht und wie knapp er ist, bleiben als Grafik. Alles, was erklärt, wie
gezählt wird, steht in einer Zeile am Ende, die aufklappt — gleich benannt
in jedem Blatt; vorher hieß sie hier „So wird gewertet“ und dort „So wird
gezählt“.

Dieselbe Frage stellte sich in zwei Story-Blättern. Das Insignium-Blatt
nannte jeden Spieler dreimal: im Kopf, unter „Die Bewegungen“ mit seinem
Weg und unter „Woher das Prestige kommt“ noch einmal mit Stand, Abstand zur
nächsten Stufe (den der Weg darüber schon zeichnet), einer Zeile je Quelle,
einer je Eintrag und der Summe. Jetzt steht unter dem Weg eine Zeile:
„+97 Prestige · +89 aus Monatschroniken · +8 aus Auszeichnungen“. Die
Ehrung einer Woche mit 58 Auszeichnungen stand als 29 Zeilen Kacheln da,
und vor der ersten stand ein Satz zum Strich unter jeder Kachel, auch für
den, der ihn kannte. Jetzt zeigt sie je Spieler die vier seltensten, der
Rest klappt auf, und der Satz steht am Ende auf Abruf.

Im Profil stand über allem die Elo dreimal nebeneinander: Aktuell, Spitze
der Saison, Spitze aller Zeiten. Eine Zeit lang lagen gleiche Werte in einer
Kachel, und ohne Satz in der Saison stand eine einzige mit „noch kein Satz in
der Saison“. Das Profil sah dadurch je nach Stand anders aus: einmal drei,
einmal zwei, einmal eine Kachel, und die Unterzeile sagte, was jeder an den
Strichen sieht. Drei feste Plätze liest man ohne Erklärung; eine Zahl, die
zweimal steht, sagt dort, dass jemand gerade auf der Spitze steht.

Das Blatt eines Satzes wiederholte seine Bühne. Über den Games-Balken
standen die vier Beträge der Elo, darunter unter „Was der Satz bewegt hat“
dieselben vier Zahlen noch einmal; unter „50 : 50 Chance vorher“ stand die
Skala mit „50 % · Augenhöhe“. Der Code kannte die Köpfe, die Elo oder
Chance tragen, als Liste ihrer Klassen, und die Liste vergaß den Pegel des
Satzes und jeden Kopf, der eine weitere Klasse davor trug. Jetzt entscheidet
der Inhalt: stehen die vier Beträge im Kopf, bleibt darunter nur, wer den
Platz gewechselt hat. Die Leiste des Tages trug unter jedem Satz die
Uhrzeit, eine Zahl mehr je Satz für eine Reihenfolge, die die Leiste schon
zeigt.

Zwei Überschriften zählten noch, was darunter stand: „Liga-Titel · 2 Titel“
über zwei Pokalen im Duo-Blatt und „Nicht vergeben · 19“ über neunzehn
Zeilen in der Chronik der Saison. Der Kopf eines Abschnitts nimmt deshalb
gar keine Zahl mehr an; wer eine braucht, schreibt sie in den Abschnitt.

Die Chronik der Saison las sich als Tabelle: jede Plakette trug den ganzen
Beleg, „28 %-Punkte besser gegen die Rechnung nach einem Partnerwechsel · 52
Partien danach, 22 mit demselben Partner · gewertet 37 Prozentpunkte“, und
zwanzig Plaketten standen untereinander. Jetzt steht dort der erste Teil,
der fast immer die Aussage ist; wer mehr wissen will, tippt die Plakette an,
und das Blatt nennt den ganzen Satz im Podest.

Der Direkte Vergleich nannte die beiden Namen zweimal, „David vs Ella“ im
Kopf und noch einmal in der Karte „Als Gegner“. Neben „Als Team“ und „Als
Gegner“ stand die Zahl der Sätze, die Siege und Niederlagen darunter schon
ergaben, und unter der Leiste stand „24× gewonnen · 52 % · 22× verloren“:
drei Zahlen, von denen man erst wissen musste, für wen sie galten. Die
Zeichnung darunter wiederholte dieselben zwei Zahlen an ihren Enden, auch
wenn sie jeden Satz zeigte. In jeder Liste stand neben dem Tag die Uhrzeit,
„14.08., 20:53“, eine Zahl mehr je Zeile für eine Reihenfolge, die die
Liste schon zeigt; ohne Jahr stand dabei ein August von vor drei Jahren wie
der diesjährige da.

Im Profil zählten drei Köpfe, was darunter stand: „Liga Titel · 2 Titel“
über zwei Pokalen (im Duo-Blatt hieß derselbe Abschnitt „Liga-Titel“),
„Liga-Rekorde · 5“ über zwei Karten und „6 weitere anzeigen“, wobei die
Schattenseiten in der Zahl fehlten und auf den Karten nicht, und
„Saisonverlauf (6)“ über sechs Karten. Die Gesamtbilanz nannte unter „131
Sätze“ eine Kachel „58:73 Sätze“ neben „44 % Siegquote“ und „23:25
Matches“ neben „48 % Matchquote“: dieselbe Bilanz drei- und zweimal.

Das Blatt der Auszeichnungen stellte eine Zeit lang das Geholte nach oben
und das Offene unter „Noch nicht geholt“. Dann stand jede Karte in jedem
Profil an einer anderen Stelle, und die Ordnung nach Seltenheit, an der man
das Blatt liest, war zerrissen. Es bleibt bei der Reihenfolge des Katalogs;
was geholt ist, erkennt man an Farbe und Zahl.

In der Laufbahn stand unter jedem Posten seine Rechnung: „Gewöhnlich · 5×
erreicht · zuletzt 1,8 P“, „August 2026 · selten · Können · Grundwert 30 +
59 Bonus“, „Fügung · Grundwert 20, geteilt durch 7 Halter“. Siebzehn Zeilen
Rechenwerk unter einer Summe, die man lesen wollte, dazu „Posten für Posten
· 17“ und „Der Fingerabdruck · 10 im Feld“ neben den Köpfen und der Verweis
auf die Regel als erste Zeile im Buch. Jetzt steht unter jedem Namen, was
der Posten ist, und die Rechnung dort, wo der Posten erklärt wird.
