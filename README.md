# Zahlensteine

Gruppen und Reihen aus Zahlensteinen legen, live zu zweit bis zu viert, jeder an seinem Gerät. Läuft im Browser und lässt sich auf Android, Linux und Windows wie eine App installieren.

## Spielen

1. Der Gastgeber öffnet die App, trägt seinen Namen und auf Wunsch bis zu drei E-Mail-Adressen ein, wählt Zugzeit und Zahlenfolgen und tippt auf „Spiel eröffnen“.
2. Unter „Einladen per“ öffnen E-Mail, SMS (nur Handy und Tablet) oder WhatsApp mit fertigem Text. Empfänger wählen und absenden muss man selbst. Alternativ den Link kopieren.
3. Die anderen öffnen den Link und geben ihren Namen ein.
4. Der Gastgeber startet die Partie.

Der Gastgeber muss die App während des Spiels geöffnet lassen. Bricht eine Verbindung ab, pausiert die Partie. Über denselben Link kommt man an seinen Platz zurück. Schließt der Gastgeber die App, bringt ihn „Weiterspielen“ in die Partie zurück.

**Zahlenfolgen:** „gleiche Farbe“ ist die Originalregel. Mit „Farben gemischt erlaubt“ darf eine Folge verschiedene Farben enthalten, zum Beispiel rote 6, schwarze 7, blaue 8. Alle anderen Regeln bleiben gleich.

**Steine gestalten:** Auf der Startseite, im Warteraum und während der Partie („Steine“ oben rechts) lassen sich Farben, Symbole, Aufbau, Hintergrund und Größen einstellen. Das gilt nur für das eigene Gerät und bleibt gespeichert, bis die Browserdaten gelöscht werden.

## Installieren

- **Android (Chrome):** Menü ⋮ → „Zum Startbildschirm hinzufügen“ → „Installieren“
- **Linux und Windows (Chrome, Chromium, Edge):** Installationssymbol rechts in der Adresszeile
- **Firefox:** im Tab spielen

## Entwickeln

Benötigt Node.js 22.

```bash
npm install
npm run dev      # lokal starten
npm test         # Regeln, Ablauf, Verbindung
npm run e2e      # ganze App in Chromium, mit eigenem Vermittlungsdienst
npm run build    # fertige Dateien in dist/
```

Die Browsertests nutzen `/usr/bin/chromium`. Ein anderer Pfad lässt sich mit `CHROMIUM_PATH` angeben.

## Veröffentlichen mit GitHub Pages

1. Auf GitHub ein Repository anlegen und dieses Projekt hochladen. Mit einem kostenlosen Konto muss es öffentlich sein.
2. Unter *Settings → Pages → Source* „GitHub Actions“ wählen.
3. Unter *Actions → Veröffentlichen* auf „Run workflow“ klicken.

Einladungslinks funktionieren nur mit einer im Internet erreichbaren Adresse, nicht mit `localhost`.

## Vermittlungsdienst

Damit sich die Geräte finden, nutzt die App den kostenlosen öffentlichen Dienst von [PeerJS](https://peerjs.com). Danach sprechen sie direkt miteinander oder über dessen Relay-Server. Einen eigenen Dienst stellt man beim Bauen mit `VITE_PEER_HOST` und `VITE_PEER_PORT` ein, siehe `src/net/config.ts`.

## Grenzen

- Für den Vermittlungsdienst gibt es keine Verfügbarkeitszusage.
- Manche Mobilfunk- und Firmennetze blockieren die Verbindung. Dann hilft oft ein Wechsel zwischen WLAN und Mobilfunk.
- Beim Verbindungsaufbau werden Server von PeerJS und Google kontaktiert. Mitspieler können gegenseitig ihre IP-Adressen sehen.
- Alle Steine liegen auf dem Gerät des Gastgebers. Mit technischem Wissen könnte er sie einsehen.
