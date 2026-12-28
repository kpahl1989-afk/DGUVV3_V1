# Smart-Home-App – Design

**Status:** vom Nutzer freigegeben (28.12.2026)

## Ziel
Alle Smart-Home-Geräte an einem Ort verwalten, statt zwischen Hersteller-Apps zu springen
(Annahme, nicht vom Nutzer bestätigt). Die Optik ist dem Nutzer besonders wichtig.

## Umfang
- **Start:** Begrüßung, was an ist, Raumtemperatur, aktueller Verbrauch, Favoriten als große Kacheln.
- **Räume:** Geräte je Raum, Schalter „alles aus“.
- **Geräte:** Licht (Helligkeit, Farbe), Heizung (Drehregler), Steckdose (Verbrauch), Rollladen (Position),
  Sensor (Messwerte). Anlegen, umbenennen, verschieben, löschen, suchen.
- **Szenen:** Guten Morgen, Filmabend, Alles aus; eigene Szenen.
- **Aussehen:** ruhig, wohnlich; Lampenkacheln leuchten in der Lichtfarbe; hell/dunkel; weiche Animationen;
  Handy, Tablet, PC.
- **Daten:** nur lokal auf dem Gerät, kein Konto, Sicherung als Datei.
- **Verbindung:** Demo-Geräte, klar gekennzeichnet; Anbindung an Home Assistant vorbereitet.

## Nicht im Umfang
Steuerung echter Geräte, Konten, Cloud, Änderungen an der DGUV-V3-App (`/index.html`).

## Ansätze
1. **Browser-App ohne Build, eigener Ordner (gewählt):** wie die vorhandene App, sofort nutzbar, installierbar.
2. Framework mit Build-Schritt: mehr Struktur, aber Werkzeugkette, die das Projekt bisher nicht hat.
3. Native App: bester Gerätezugriff, aber Stores und getrennte Plattformen.

## Entscheidungen des Entwicklers
- Vanilla JS als klassische Skripte (läuft auch per Doppelklick ohne Server) in `smart-home/`, keine Laufzeit-Abhängigkeiten, keine CDN-Aufrufe.
- Reine Logik (`store.js`) ist von der Oberfläche (`app.js`) getrennt und mit `node --test` getestet.
- Schaltbefehle laufen über einen Adapter (`adapters.js`): `DemoAdapter` jetzt,
  Übersetzung in Home-Assistant-Dienstaufrufe vorbereitet und getestet, aber nicht verbunden.
- Leitidee der Optik: Haus im Querschnitt auf der Startseite; Farbe kommt nur von eingeschalteten Geräten.
- Steckdosen lassen sich als „immer an“ markieren (Kühlschrank, Router); „Alles aus“ überspringt sie.
