# Downloads-Aufräumer für Windows

Räumt einmal täglich automatisch deinen **Download-Ordner** auf. Es muss nichts installiert werden, nur PowerShell, und das ist bei Windows 10/11 schon dabei.

## Was passiert

1. **Sortieren:** Dateien im Download-Ordner kommen in Unterordner:
   `Bilder`, `Dokumente`, `Archive`, `Programme`, `Musik`, `Videos`, `Code`, `Sonstiges`
2. **Alte Dateien:** Dateien, die älter als **30 Tage** sind, landen im **Papierkorb**. Sie werden also nicht endgültig gelöscht und lassen sich wiederherstellen.

Diese Dateien werden **nicht** angefasst:
- unfertige Downloads (`.crdownload`, `.part`, `.tmp` …)
- Dateien, die jünger als 60 Minuten sind
- versteckte Dateien und Systemdateien (`desktop.ini`)
- **Ordner**, die du selbst im Download-Ordner angelegt hast, z. B. entpackte ZIPs

Gibt es den Dateinamen im Zielordner schon, wird die Datei als `name (2).pdf` abgelegt. Es wird nichts überschrieben.

## Installation

1. Den Ordner `downloads-aufraeumer` auf den PC kopieren.
2. **`Testlauf.bat`** doppelklicken. Dann wird angezeigt, was passieren *würde*, ohne dass etwas verändert wird.
3. **`Installieren.bat`** doppelklicken. Danach läuft das Tool jeden Tag um 12:00 Uhr.
   War der PC um diese Zeit aus, wird das Aufräumen beim nächsten Einschalten nachgeholt.

Andere Uhrzeit: In der Eingabeaufforderung `Installieren.bat -Uhrzeit 18:30` ausführen.

Mit `JetztAufraeumen.bat` räumst du sofort auf.

## Einstellungen

Öffne `%LOCALAPPDATA%\DownloadsAufraeumer\DownloadsAufraeumen.ps1` mit dem Editor. Ganz oben im Abschnitt `EINSTELLUNGEN` findest du:

| Einstellung | Standard | Bedeutung |
|---|---|---|
| `$TageBisPapierkorb` | `30` | Ab diesem Alter in Tagen kommt eine Datei in den Papierkorb. Bei `0` wird nie gelöscht. |
| `$MindestAlterMinuten` | `60` | Neuere Dateien werden nicht angefasst. |
| `$Kategorien` | siehe Datei | Ordnernamen und die zugehörigen Dateiendungen |

## Protokoll

Jede Aktion wird in `%LOCALAPPDATA%\DownloadsAufraeumer\protokoll.log` festgehalten.

## Entfernen

`Deinstallieren.bat` doppelklicken. Dann werden die geplante Aufgabe und die installierten Dateien gelöscht. Dein Download-Ordner bleibt dabei unverändert.
