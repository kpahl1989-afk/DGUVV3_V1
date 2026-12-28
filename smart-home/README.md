# Mein Zuhause

Smart-Home-Geräte in einer App verwalten. **Demo:** Die App schaltet noch keine echten Geräte.

- **Starten:** `index.html` im Browser öffnen. Zum Installieren aufs Handy muss der Ordner über HTTPS laufen (zum Beispiel GitHub Pages), dann „Zum Startbildschirm hinzufügen“.
- **Daten:** liegen nur in diesem Browser. Sichern und laden unter „Mehr“.
- **Tests:** `node --test smart-home/tests/*.test.js`

| Datei | Aufgabe |
|---|---|
| `store.js` | Geräte, Räume, Szenen, Sicherung (ohne Oberfläche, getestet) |
| `adapters.js` | Weg zum echten Gerät: Demo aktiv, Übersetzung für Home Assistant vorbereitet |
| `app.js`, `style.css` | Oberfläche |
| `sw.js` | Offline-Betrieb |

Schrift: Familjen Grotesk (SIL Open Font License, `fonts/OFL.txt`).
