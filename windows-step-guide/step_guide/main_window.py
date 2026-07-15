"""Hauptfenster: Schrittliste, Screenshot-Aufnahme, Projektverwaltung, Word-Export."""
from __future__ import annotations

import time
import tkinter as tk
from tkinter import filedialog, messagebox

from PIL import Image, ImageGrab, ImageTk

from .editor import AnnotationEditor
from .export import export_to_docx
from .models import Project, Step
from .render import bake_annotations


class MainWindow:
    def __init__(self, root: tk.Tk):
        self.root = root
        self.root.title('Schritt-für-Schritt-Anleitung Ersteller')
        self.root.geometry('900x650')
        self.project = Project()
        self._thumb_refs = []
        self._build_ui()
        self.refresh_list()

    # ── UI-Aufbau ──────────────────────────────────────────────
    def _build_ui(self):
        toolbar = tk.Frame(self.root, bg='#f0f0f0')
        toolbar.pack(side='top', fill='x')
        tk.Button(toolbar, text='📷 Neuer Schritt (Screenshot)', command=self.capture_step).pack(
            side='left', padx=4, pady=4
        )
        tk.Button(toolbar, text='Neues Projekt', command=self.new_project).pack(side='left', padx=4)
        tk.Button(toolbar, text='Projekt öffnen…', command=self.open_project).pack(side='left', padx=4)
        tk.Button(toolbar, text='Projekt speichern unter…', command=self.save_project_as).pack(side='left', padx=4)
        tk.Button(toolbar, text='Nach Word exportieren…', command=self.export_word).pack(side='right', padx=4)

        title_frame = tk.Frame(self.root)
        title_frame.pack(side='top', fill='x', padx=8, pady=4)
        tk.Label(title_frame, text='Titel der Anleitung:').pack(side='left')
        self.title_var = tk.StringVar(value=self.project.title)
        title_entry = tk.Entry(title_frame, textvariable=self.title_var, width=50)
        title_entry.pack(side='left', padx=6)
        title_entry.bind('<FocusOut>', lambda e: self._sync_title())
        title_entry.bind('<Return>', lambda e: self._sync_title())

        container = tk.Frame(self.root)
        container.pack(side='top', fill='both', expand=True)
        self.list_canvas = tk.Canvas(container, borderwidth=0, highlightthickness=0)
        self.list_frame = tk.Frame(self.list_canvas)
        vscroll = tk.Scrollbar(container, orient='vertical', command=self.list_canvas.yview)
        self.list_canvas.configure(yscrollcommand=vscroll.set)
        vscroll.pack(side='right', fill='y')
        self.list_canvas.pack(side='left', fill='both', expand=True)
        self._canvas_window = self.list_canvas.create_window((0, 0), window=self.list_frame, anchor='nw')
        self.list_frame.bind(
            '<Configure>', lambda e: self.list_canvas.configure(scrollregion=self.list_canvas.bbox('all'))
        )
        self.list_canvas.bind(
            '<Configure>', lambda e: self.list_canvas.itemconfig(self._canvas_window, width=e.width)
        )

        self.status_var = tk.StringVar(value='Bereit.')
        tk.Label(self.root, textvariable=self.status_var, anchor='w', bd=1, relief='sunken').pack(
            side='bottom', fill='x'
        )

    def _sync_title(self):
        self.project.title = self.title_var.get().strip() or 'Anleitung'

    def set_status(self, msg: str):
        self.status_var.set(msg)
        self.root.update_idletasks()

    # ── Screenshot / Bearbeiten ────────────────────────────────
    def capture_step(self):
        self.root.withdraw()
        self.root.update()
        time.sleep(0.35)
        try:
            img = ImageGrab.grab()
        finally:
            self.root.deiconify()
            self.root.lift()
        self.open_editor_for_new(img)

    def open_editor_for_new(self, img: Image.Image):
        def on_save(annotations, comment):
            step_id = self.project.new_step_id()
            raw_name = f'{step_id}_raw.png'
            ann_name = f'{step_id}_annotated.png'
            img.save(self.project.image_path(raw_name))
            baked = bake_annotations(img, annotations)
            baked.save(self.project.image_path(ann_name))
            step = Step(id=step_id, raw_image=raw_name, annotated_image=ann_name, annotations=annotations, comment=comment)
            self.project.steps.append(step)
            self.refresh_list()
            self.set_status(f'Schritt {len(self.project.steps)} hinzugefügt.')

        AnnotationEditor(self.root, img, annotations=[], comment='', title='Neuer Schritt', on_save=on_save)

    def edit_step(self, step: Step):
        img = Image.open(self.project.image_path(step.raw_image))
        img.load()

        def on_save(annotations, comment):
            baked = bake_annotations(img, annotations)
            baked.save(self.project.image_path(step.annotated_image))
            step.annotations = annotations
            step.comment = comment
            self.refresh_list()
            self.set_status('Schritt aktualisiert.')

        AnnotationEditor(
            self.root, img, annotations=list(step.annotations), comment=step.comment, title='Schritt bearbeiten', on_save=on_save
        )

    def delete_step(self, step: Step):
        if not messagebox.askyesno('Löschen', 'Diesen Schritt wirklich löschen?'):
            return
        self.project.steps.remove(step)
        self.project.delete_step_images(step)
        self.refresh_list()
        self.set_status('Schritt gelöscht.')

    def move_step(self, step: Step, delta: int):
        idx = self.project.steps.index(step)
        new_idx = idx + delta
        if 0 <= new_idx < len(self.project.steps):
            self.project.steps[idx], self.project.steps[new_idx] = self.project.steps[new_idx], self.project.steps[idx]
            self.refresh_list()

    # ── Liste ──────────────────────────────────────────────────
    def refresh_list(self):
        for w in self.list_frame.winfo_children():
            w.destroy()
        self._thumb_refs = []

        if not self.project.steps:
            tk.Label(
                self.list_frame, text='Noch keine Schritte. Klicke auf "Neuer Schritt", um zu starten.', fg='#888'
            ).pack(pady=30)
            return

        for i, step in enumerate(self.project.steps, start=1):
            row = tk.Frame(self.list_frame, bd=1, relief='groove')
            row.pack(fill='x', padx=6, pady=4)

            img_path = self.project.image_path(step.annotated_image)
            thumb = Image.open(img_path)
            thumb.thumbnail((140, 100))
            tkthumb = ImageTk.PhotoImage(thumb)
            self._thumb_refs.append(tkthumb)
            tk.Label(row, image=tkthumb).pack(side='left', padx=6, pady=6)

            info = tk.Frame(row)
            info.pack(side='left', fill='both', expand=True, padx=6)
            tk.Label(info, text=f'Schritt {i}', font=('Segoe UI', 10, 'bold')).pack(anchor='w')
            preview = (step.comment[:120] + '…') if len(step.comment) > 120 else step.comment
            tk.Label(info, text=preview or '(kein Kommentar)', wraplength=500, justify='left', fg='#444').pack(
                anchor='w'
            )

            btns = tk.Frame(row)
            btns.pack(side='right', padx=6)
            tk.Button(btns, text='Bearbeiten', command=lambda s=step: self.edit_step(s)).pack(fill='x', pady=1)
            move_row = tk.Frame(btns)
            move_row.pack(fill='x')
            tk.Button(move_row, text='▲', width=3, command=lambda s=step: self.move_step(s, -1)).pack(
                side='left', pady=1
            )
            tk.Button(move_row, text='▼', width=3, command=lambda s=step: self.move_step(s, 1)).pack(
                side='left', pady=1
            )
            tk.Button(btns, text='Löschen', fg='red', command=lambda s=step: self.delete_step(s)).pack(
                fill='x', pady=1
            )

    # ── Projektverwaltung ──────────────────────────────────────
    def new_project(self):
        if self.project.steps and not messagebox.askyesno('Neues Projekt', 'Aktuelles Projekt verwerfen und neu beginnen?'):
            return
        self.project = Project()
        self.title_var.set(self.project.title)
        self.refresh_list()
        self.set_status('Neues Projekt erstellt.')

    def open_project(self):
        path = filedialog.askdirectory(title='Projektordner wählen')
        if not path:
            return
        try:
            self.project = Project.load(path)
        except Exception as e:
            messagebox.showerror('Fehler', f'Projekt konnte nicht geladen werden:\n{e}')
            return
        self.title_var.set(self.project.title)
        self.refresh_list()
        self.set_status(f'Projekt geladen: {path}')

    def save_project_as(self):
        path = filedialog.askdirectory(title='Projektordner wählen/erstellen')
        if not path:
            return
        self._sync_title()
        try:
            self.project.save_as(path)
        except Exception as e:
            messagebox.showerror('Fehler', f'Projekt konnte nicht gespeichert werden:\n{e}')
            return
        self.set_status(f'Projekt gespeichert: {path}')

    # ── Export ─────────────────────────────────────────────────
    def export_word(self):
        if not self.project.steps:
            messagebox.showwarning('Export', 'Es sind noch keine Schritte vorhanden.')
            return
        self._sync_title()
        path = filedialog.asksaveasfilename(
            defaultextension='.docx',
            filetypes=[('Word-Dokument', '*.docx')],
            initialfile=f'{self.project.title}.docx',
        )
        if not path:
            return
        try:
            export_to_docx(self.project, path)
        except Exception as e:
            messagebox.showerror('Fehler', f'Export fehlgeschlagen:\n{e}')
            return
        self.set_status(f'Nach Word exportiert: {path}')
        messagebox.showinfo('Export erfolgreich', f'Die Anleitung wurde gespeichert unter:\n{path}')
