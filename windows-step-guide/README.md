# Anleitungs-Ersteller (Windows)

Ein eigenständiges Windows-Programm, mit dem du Schritt-für-Schritt-Anleitungen
für andere erstellst: Screenshot aufnehmen, mit Pfeilen/Rechtecken/Nummern
markieren, einen Kommentar dazuschreiben – und am Ende alles als fertiges
Word-Dokument exportieren.

## Installation (einmalig)

1. [Python 3](https://www.python.org/downloads/) installieren. Beim Setup unbedingt
   **„Add python.exe to PATH“** aktivieren.
2. Diesen Ordner (`windows-step-guide`) auf den Windows-Rechner kopieren.
3. Doppelklick auf **`run.bat`** – beim ersten Start werden automatisch eine
   virtuelle Umgebung und die benötigten Pakete (Pillow, python-docx)
   eingerichtet. Das dauert nur beim ersten Mal etwas.

Ab dann startet `run.bat` das Programm direkt.

### Optional: eigenständige .exe erzeugen

Wer keine `.bat`-Datei starten, sondern eine echte `.exe` doppelklicken möchte:
nach dem ersten `run.bat`-Lauf einmal **`build_exe.bat`** ausführen. Die Datei
`dist\AnleitungsErsteller.exe` kann danach ohne Python-Installation weitergegeben
werden.

## Benutzung

1. **„📷 Neuer Schritt (Screenshot)“** klicken – das Fenster wird kurz
   ausgeblendet, ein Screenshot des gesamten Bildschirms wird aufgenommen.
2. Im Bearbeiten-Fenster mit **Pfeil**, **Rechteck** oder **Nummer** wichtige
   Stellen markieren (Farbe oben wählbar, „Rückgängig“ macht die letzte
   Markierung rückgängig, „Löschen“-Werkzeug entfernt eine Markierung durch
   Anklicken).
3. Unten einen **Kommentar** zum Schritt eintragen und auf **„Übernehmen“**
   klicken.
4. Schritte wiederholen, bis die Anleitung vollständig ist. Reihenfolge lässt
   sich über ▲/▼ anpassen, einzelne Schritte lassen sich bearbeiten oder
   löschen.
5. Über **„Nach Word exportieren…“** wird eine `.docx`-Datei erzeugt: pro
   Schritt eine Überschrift, der markierte Screenshot und der Kommentar.

### Projekt zwischenspeichern

„Projekt speichern unter…“ sichert alle Screenshots und Daten in einem
Ordner, „Projekt öffnen…“ lädt ihn wieder – so kann an einer Anleitung auch
über mehrere Sitzungen weitergearbeitet werden, bevor sie nach Word
exportiert wird.

## Hinweis

Der Screenshot wird beim Klick auf „Neuer Schritt“ vom **gesamten
Bildschirm** aufgenommen (wie bei Snipping Tool). Es empfiehlt sich, vor der
Aufnahme das jeweilige Programm/Fenster in den Vordergrund zu holen.
