#!/usr/bin/env python3
"""Startpunkt: Schritt-für-Schritt-Anleitung Ersteller.

Screenshot aufnehmen -> mit Pfeilen/Rechtecken/Nummern markieren ->
Kommentar hinzufügen -> als Word-Dokument exportieren.
"""
import tkinter as tk

from step_guide.main_window import MainWindow


def main():
    root = tk.Tk()
    MainWindow(root)
    root.mainloop()


if __name__ == '__main__':
    main()
