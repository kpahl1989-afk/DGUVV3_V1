# Smart-Home-App Implementation Plan

**Goal:** Browser-App in `smart-home/` zum Verwalten von Smart-Home-Geräten (Demo-Betrieb).
**Architecture:** Reine Zustandslogik (`store.js`), Befehlsübersetzung (`adapters.js`), Oberfläche (`app.js`, `style.css`).
**Tech Stack:** HTML, CSS, Vanilla JS, `node --test`.
**Spec:** `docs/superpowers/specs/2026-12-28-smart-home-design.md`

## Global Constraints
- Keine Laufzeit-Abhängigkeiten, keine externen Aufrufe; Schrift liegt lokal.
- `/index.html` bleibt unverändert. Oberfläche deutsch. Demo-Betrieb immer sichtbar gekennzeichnet.

## Review Focus
- HTML in Namen → wird als Text angezeigt (Browser-Prüfung).
- Defekte oder fremde Sicherungsdatei → Fehlermeldung, Bestand bleibt (Task 1).
- Gelöschtes Gerät in Szene → Szene läuft weiter (Task 1).
- „Alles aus“ bei Kühlschrank/Router → bleibt an (Task 1).
- Speicher nicht verfügbar → App läuft, weist darauf hin (Task 2).

## Task 1: Logik – `store.js`, `adapters.js`, `tests/store.test.js`
- [x] Tests schreiben, fehlschlagen sehen
- [x] Zustandsfunktionen: unveränderlich, `(state, …) => state`
- [x] `toHomeAssistant(entityId, device, patch) => {domain, service, data}`; Rollladen-Position umgekehrt (HA: 100 = offen)
- [x] Tests grün

## Task 2: Oberfläche – `index.html`, `style.css`, `app.js`
- [x] Start, Räume, Geräte, Szenen, Einstellungen, Gerätedialog
- [x] Offline-Betrieb und Installation (`sw.js`, `manifest.webmanifest`, Icons)
- [x] Im Browser prüfen: Handy, PC, hell, dunkel, Tastatur
