# Zahlensteine – Entwurf

Stand: 29.12.2026 · Status: freigegeben am 29.12.2026

Kennzeichnung: **[N]** = von Nico entschieden. **[V]** = Vorschlag von Claude, im Gespräch genannt und nicht beanstandet. **[C]** = Festlegung von Claude in diesem Entwurf, noch nicht besprochen.

## 1. Worum es geht

Ein Zahlensteine-Spiel nach den Original-Rummikub-Regeln für 2 bis 4 Personen, die an verschiedenen Orten sitzen und gleichzeitig live spielen. [N] Es läuft auf Android und möglichst auch unter Linux und Windows. Mitspieler werden per E-Mail eingeladen. [N]

### Ziele
- Eine komplette Partie zu zweit, dritt oder viert über das Internet, mit Regelprüfung und Punktezählung.
- Einstieg für Eingeladene: Link antippen, Namen eingeben, mitspielen. Kein Konto, kein Passwort. [V]
- Kein eigener Server. [N]

### Nicht-Ziele der ersten Version [V]
Computergegner, Chat, Ranglisten, Play-Store-Veröffentlichung, Hausregeln, Partien über mehrere Tage.

### Was ein Fehlschlag wäre [C]
- Eine Partie geht verloren, weil kurz die Verbindung abbricht.
- Ein regelwidriger Zug wird angenommen oder ein gültiger abgelehnt.
- Steine lassen sich auf dem Handy nicht zuverlässig greifen.
- Jemand kommt nicht ins Spiel und erfährt nicht, warum.

## 2. Betrachtete Wege

| Weg | Vorteil | Nachteil |
|---|---|---|
| **Gastgeber-Modus mit kostenlosem Vermittlungsdienst (gewählt [N])** | Kein eigener Server, funktioniert über das Internet | Gastgeber muss online bleiben; Dienst ohne Garantie |
| Eigener Spielserver | Am zuverlässigsten, auch für Partien über Tage | Betrieb und Pflege nötig |
| Nur im selben WLAN | Kommt ohne fremden Dienst aus | Passt nicht, da an verschiedenen Orten gespielt wird |

## 3. Ablauf für die Spieler

1. **Neues Spiel:** Der Gastgeber gibt seinen Namen, 1 bis 3 E-Mail-Adressen und die Zugzeit ein.
2. **Einladen:** Sein Mailprogramm öffnet sich mit Empfängern, Betreff, Text und Link. Er sendet selbst. Zusätzlich gibt es „Link kopieren“, falls kein Mailprogramm eingerichtet ist. [C]
3. **Warteraum:** Wer den Link öffnet, gibt seinen Namen ein und erscheint in der Liste. Der Gastgeber startet ab 2 Personen und kann Personen aus dem Warteraum entfernen. [C]
4. **Partie:** siehe Abschnitte 4 und 5.
5. **Abrechnung:** Punkte der Partie und Gesamtstand. Der Gastgeber startet die nächste Partie oder beendet den Spielabend.

Der Link gilt, solange das Spiel beim Gastgeber geöffnet ist. Ist es gerade nicht erreichbar, versucht die App es weiter und zeigt „Warte auf den Gastgeber“. [C]

## 4. Regeln

Maßgeblich ist die deutsche Anleitung „Rummikub Classic“ von Piatnik.

### Material und Beginn
- 106 Steine: Zahlen 1–13 in vier Farben (Schwarz, Orange, Blau, Rot), jeweils doppelt, dazu 2 Joker.
- Jeder zieht einen Stein. Die höchste Zahl beginnt, Joker zählen nicht. Bei Gleichstand ziehen die Betroffenen erneut. [C] Das Ziehen übernimmt die App. Danach werden die Steine zurückgemischt.
- Jeder erhält 14 Steine. Gespielt wird im Uhrzeigersinn.

### Gültige Kombinationen
- **Gruppe:** 3 oder 4 Steine derselben Zahl in unterschiedlichen Farben.
- **Reihe:** mindestens 3 aufeinanderfolgende Zahlen einer Farbe. Die 1 ist immer die niedrigste Zahl, nach der 13 geht es nicht weiter.
- Ein Joker steht für jeden beliebigen Stein. In einer Reihe bestimmt seine Position den Wert. Zwei Joker in einer Kombination sind erlaubt. [C]

### Zug
Ein Spieler legt entweder aus oder zieht einen Stein. Ziehen ist auch erlaubt, wenn er auslegen könnte. Nach dem Ziehen ist der Zug beendet.

**Erste Auslage:** eine oder mehrere neue Kombinationen ausschließlich aus eigenen Steinen, zusammen mindestens 30 Punkte. Ein Joker zählt so viel wie der Stein, den er ersetzt. Vorhandene Kombinationen bleiben in diesem Zug unverändert.

**Ab dem folgenden Zug** darf der Tisch beliebig umgebaut werden. Beim Beenden prüft die App:
1. Alle Kombinationen auf dem Tisch sind gültig.
2. Alle Steine, die vor dem Zug auf dem Tisch lagen, liegen noch dort.
3. Mindestens ein eigener Stein wurde ausgelegt.

Damit sind auch die Jokerregeln abgedeckt: Ein Joker darf durch einen passenden Stein vom Brett oder Tisch ersetzt werden, bei einer Dreiergruppe in einer der beiden fehlenden Farben. Er muss im selben Zug wieder ausgelegt werden. Kombinationen mit Joker dürfen geteilt, erweitert und umgebaut werden.

### Zugzeit
- Voreinstellung **1 Minute** wie in der Anleitung, wahlweise 2 Minuten oder ohne Limit. [C, weicht vom früheren Vorschlag „ohne Limit“ ab]
- Die Zeit läuft erst in den Zügen nach der ersten Auslage, wie in der Anleitung.
- Ist die Zeit um, wird der Zug zurückgesetzt und der Spieler erhält 3 Steine. Ausnahmen [C]: Ist der Tisch gültig und wurde ein Stein ausgelegt, zählt der Zug als beendet. Wurde nichts bewegt, zieht der Spieler nur 1 Stein.
- Liegen weniger Steine im Vorrat als nötig, zieht er die vorhandenen. [C]

### Ende und Wertung
- Wer seinen letzten Stein auslegt, gewinnt. Die anderen erhalten die Summe ihrer restlichen Steine als Minuspunkte, ein Joker zählt 30. Der Gewinner erhält die Summe aller Minuspunkte als Pluspunkte.
- Ist der Vorrat leer, wird statt Ziehen gepasst. Passen alle nacheinander, endet die Partie. [C] Es gewinnt, wer die wenigsten Punkte auf dem Brett hat.
- Wertung in diesem Fall nach Pagat, weil die Anleitung sie nicht genau beschreibt [C]: Jeder verliert die Differenz zum Gewinner, der Gewinner erhält die Summe der Differenzen. Bei Gleichstand wird sie geteilt und abgerundet.

## 5. Bildschirm und Bedienung

Handy im Querformat [C], Texte auf Deutsch [V]:

```
┌──────────────────────────────────────────────┐
│ Anna 9    Ben 14    Cem 11       Vorrat 48   │
├──────────────────────────────────────────────┤
│  [4][5][6][7]     [8][8][8]                  │
│                                              │
│  [J][11][12]      [1][1][1][1]               │
├──────────────────────────────────────────────┤
│ Du bist dran · 0:42                          │
│ [2][3][3][5][7][8][9][10][11][12][13][J]     │
│ [Zahlen][Farben]  [Zurücksetzen]             │
│                   [Ziehen]  [Zug beenden]    │
└──────────────────────────────────────────────┘
```

- Steine werden mit Finger oder Maus gezogen. Ausgelegte eigene Steine lassen sich im laufenden Zug zurücknehmen, Tischsteine nicht aufs Brett legen.
- Sortieren nach Zahlen oder Farben, zusätzlich freies Anordnen.
- „Zurücksetzen“ stellt den Stand vom Zugbeginn wieder her.
- Ungültige Kombinationen sind markiert. „Zug beenden“ nennt den Grund, wenn es nicht geht. [C]
- Die Mitspieler sehen den Umbau auf dem Tisch schon während des Zuges. [C]
- Farben sind zusätzlich durch kleine Symbole unterscheidbar. [C]
- Der Tisch ist scrollbar, wenn viele Kombinationen liegen. Im Hochformat bittet die App, das Gerät zu drehen. [C]

## 6. Technik

Alles in diesem Abschnitt ist, soweit nicht anders markiert, Festlegung von Claude.

- **Web-App (PWA)** [V]: im Browser nutzbar und unter Android, Linux und Windows installierbar, ohne Play Store. Zielbrowser sind aktuelle Versionen von Chrome und Edge. Firefox läuft im Tab.
- **Sprache:** TypeScript, gebaut mit Vite, getestet mit Vitest und Playwright.
- **Verbindung:** WebRTC über die Bibliothek PeerJS 1.5.5 (MIT-Lizenz), fest in die App eingebaut. Zum Finden der Geräte dient der öffentliche PeerServer Cloud.
- **Hosting der App-Dateien:** kostenloser Webspeicher, vorgesehen ist GitHub Pages. Das Konto legt Nico selbst an.

### Bausteine

| Baustein | Aufgabe | Abhängig von |
|---|---|---|
| Regelwerk | Steine, Gültigkeit, Zugprüfung, Wertung; reine Funktionen | nichts |
| Partie | Zustand, Reihenfolge, Vorrat, Zugzeit, Spielende | Regelwerk |
| Verbindung | Raum öffnen, beitreten, wiederverbinden, Nachrichten | PeerJS |
| Gastgeber | nimmt Züge an, prüft sie, verteilt den Stand, speichert | Partie, Verbindung |
| Oberfläche | Anzeige und Bedienung, beim Gastgeber wie beim Gast | Nachrichten vom Gastgeber |

Die Oberfläche des Gastgebers nutzt dieselben Nachrichten wie die der Gäste. So gibt es nur einen Spielablauf.

### Regeln für den Datenaustausch
- Nur das Gastgeber-Gerät entscheidet. Gäste schicken Zugwünsche, der Gastgeber prüft und verteilt das Ergebnis.
- Jeder Gast erhält nur seine eigenen Steine. Von anderen sieht er die Anzahl.
- Der Gastgeber prüft Form und Absender jeder Nachricht. Namen werden nur als Text angezeigt.
- Die Raumkennung ist lang und zufällig und steht im Link hinter `#`, sodass sie nicht an den Webspeicher geht.
- Jede Nachricht trägt eine Versionsnummer. Passen die App-Versionen nicht zusammen, erscheint „Bitte neu laden“.
- E-Mail-Adressen werden nur an das Mailprogramm übergeben und nicht gespeichert.

## 7. Störungen

| Fall | Verhalten |
|---|---|
| Gast verliert die Verbindung | Partie und Zugzeit pausieren, die App verbindet automatisch neu. [V] Der Platz wird über eine im Browser gespeicherte Kennung erkannt. |
| Gast kommt mit anderem Browser oder Gerät zurück | Der Gastgeber weist ihm den freien Platz zu. [C] |
| Gast bleibt weg | Der Gastgeber kann ohne ihn weiterspielen. [V] Dessen Steine sind aus dem Spiel und werden nicht gewertet. Bleibt nur eine Person, endet die Partie ohne Wertung. [C] |
| Gastgeber wechselt ins Mailprogramm oder schließt die App | Der Stand wird nach jeder Änderung gespeichert. Beim Zurückkehren öffnet derselbe Raum wieder, die Gäste verbinden sich neu. [V] |
| Bildschirm geht aus | Die App hält ihn während der Partie an, soweit das Gerät es erlaubt. [V] |
| Netz blockiert die Verbindung | Klare Meldung mit dem Rat, zwischen WLAN und Mobilfunk zu wechseln. [V] |
| Vermittlungsdienst ausgefallen | Eigene Meldung. Laufende Verbindungen bleiben bestehen. Die Dienstadresse steht an einer einzigen Stelle und ist austauschbar. [C] |

## 8. Bekannte Grenzen

- Der Vermittlungsdienst wird durch Spenden finanziert. Eine Zusage zur Verfügbarkeit habe ich nicht gefunden.
- PeerJS bringt in der Voreinstellung öffentliche Relay-Server für schwierige Netze mit. Das erhöht die Chance auf eine Verbindung, garantiert sie aber nicht.
- Zum Verbindungsaufbau werden Server von PeerJS und Google kontaktiert. Mitspieler können gegenseitig ihre IP-Adressen sehen.
- Der Gastgeber könnte mit technischem Wissen alle Steine einsehen.
- „Rummikub“ ist eine geschützte Marke, und „Rummy Cup“ klingt ihr sehr ähnlich. Weil die Webseite öffentlich erreichbar ist, heißt die App vorläufig „Zahlensteine“ und verwendet eine eigene Gestaltung. [C]

## 9. Prüfung

- **Regelwerk:** automatische Tests für jede Regel aus Abschnitt 4, einschließlich der Umbau- und Jokerbeispiele aus der Anleitung.
- **Partie:** simulierte vollständige Partien mit 2, 3 und 4 Spielern. Nach jedem Zug müssen genau 106 Steine vorhanden sein, abzüglich ausdrücklich aus dem Spiel genommener.
- **Zusammenspiel:** automatischer Test mit mehreren Browserfenstern: beitreten, spielen, Verbindung trennen, zurückkehren, Gastgeber neu laden.
- **Echte Geräte:** Android-Handy im Mobilfunk gegen Linux-PC im WLAN. Diesen Test macht Nico mit Anleitung.

**Fertig ist die erste Version**, wenn eine Partie zwischen Handy und PC in verschiedenen Netzen von der E-Mail-Einladung bis zur Abrechnung durchläuft und eine kurze Unterbrechung übersteht.

## 10. Dem Umsetzenden überlassen

Genaue Farben und Animationen, Dateiaufteilung innerhalb der Bausteine, Nachrichtenformate, Zeitabstände für das Wiederverbinden.

## Quellen

- [Spielanleitung Rummikub Classic, Piatnik](https://www.piatnik.com/uploads/media/default/0001/03/1e6be42b999c10d6cb08e9b13d267c37d17dbfea.pdf)
- [Rummikub bei Pagat](https://www.pagat.com/rummy/rummikub.html)
- [PeerServer Cloud](https://peerjs.com/server/cloud)
- [PeerJS auf GitHub](https://github.com/peers/peerjs)

## Nachtrag vom 30.12.2026

Nach dem Gerätetest auf Wunsch geändert:

- **Zahlenfolgen:** Der Gastgeber wählt beim Eröffnen „gleiche Farbe“ (Originalregel, Vorgabe) oder „Farben gemischt erlaubt“. Ältere App-Versionen dürfen nur bei der Originalregel mitspielen.
- **Steine:** schwarze Zahl auf Weiß, darunter ein Farbbalken mit Symbol. Blau ist Hellblau.
- **Einladung:** zusätzlich per SMS und WhatsApp, beide mit fertigem Text und Link.
- **Spieltisch:** eigener Stapel und Knöpfe stehen rechts. Sehr große Stapel werden kleiner dargestellt, damit alle Steine sichtbar bleiben.

## Nachtrag vom 31.12.2026

- **Grün statt Orange:** Die Sorte mit dem Dreieck ist voreingestellt grün mit weißem Symbol. Im Code heißt sie weiter `orange`, damit gespeicherte Partien gültig bleiben.
- **„Steine gestalten“:** Jeder stellt auf seinem Gerät Farben, Symbole, Aufbau, Hintergrund und Größen ein. Die Werte liegen im Browser unter `zahlensteine.steine`; ungültige Werte fallen auf die Voreinstellung zurück.
- **Lesbarkeit:** Schrift auf Farbflächen ist automatisch schwarz oder weiß. Ähnliche Farben und schwacher Kontrast lösen eine Warnung aus, sperren aber nichts. Ein vergebenes Symbol wird getauscht.
