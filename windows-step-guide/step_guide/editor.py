"""Toplevel-Fenster zum Markieren eines Screenshots und Erfassen eines Kommentars."""
from __future__ import annotations

import tkinter as tk
from typing import Callable, Optional

from PIL import Image, ImageTk

from .models import Annotation


class AnnotationEditor(tk.Toplevel):
    MAX_W, MAX_H = 900, 600
    COLORS = {
        'Rot': '#e02020',
        'Blau': '#1060d0',
        'Grün': '#20a040',
        'Gelb': '#e0b000',
    }

    def __init__(
        self,
        parent,
        image: Image.Image,
        annotations: Optional[list] = None,
        comment: str = '',
        title: str = 'Schritt bearbeiten',
        on_save: Optional[Callable[[list, str], None]] = None,
    ):
        super().__init__(parent)
        self.title(title)
        self.resizable(False, False)
        self.on_save = on_save
        self.orig_image = image
        self.annotations: list[Annotation] = list(annotations) if annotations else []

        w, h = image.size
        self.scale = min(self.MAX_W / w, self.MAX_H / h, 1.0)
        self.disp_w, self.disp_h = max(1, int(w * self.scale)), max(1, int(h * self.scale))
        self._tk_image = ImageTk.PhotoImage(image.resize((self.disp_w, self.disp_h)))

        self.tool = tk.StringVar(value='arrow')
        self.color_name = tk.StringVar(value='Rot')
        self._initial_comment = comment

        self._build_ui()

        self._drag_start = None
        self._preview_item = None
        self.redraw()

        self.transient(parent)
        self.grab_set()
        self.protocol('WM_DELETE_WINDOW', self.destroy)

    def _build_ui(self):
        toolbar = tk.Frame(self)
        toolbar.pack(side='top', fill='x', padx=6, pady=6)
        for label, val in [('Pfeil', 'arrow'), ('Rechteck', 'rect'), ('Nummer', 'number'), ('Löschen', 'delete')]:
            tk.Radiobutton(
                toolbar, text=label, variable=self.tool, value=val, indicatoron=False, width=9
            ).pack(side='left', padx=2)
        tk.Label(toolbar, text='Farbe:').pack(side='left', padx=(12, 2))
        tk.OptionMenu(toolbar, self.color_name, *self.COLORS.keys()).pack(side='left')
        tk.Button(toolbar, text='Rückgängig', command=self.undo).pack(side='left', padx=(12, 2))

        self.canvas = tk.Canvas(self, width=self.disp_w, height=self.disp_h, cursor='tcross', bg='black')
        self.canvas.pack(side='top', padx=6, pady=6)
        self.canvas.create_image(0, 0, anchor='nw', image=self._tk_image)

        self.canvas.bind('<ButtonPress-1>', self.on_press)
        self.canvas.bind('<B1-Motion>', self.on_drag)
        self.canvas.bind('<ButtonRelease-1>', self.on_release)

        tk.Label(self, text='Kommentar zu diesem Schritt:').pack(anchor='w', padx=8)
        self.comment_text = tk.Text(self, height=4, width=80, wrap='word')
        self.comment_text.pack(fill='x', padx=8, pady=(0, 8))
        self.comment_text.insert('1.0', self._initial_comment)

        btns = tk.Frame(self)
        btns.pack(side='bottom', fill='x', padx=8, pady=8)
        tk.Button(btns, text='Abbrechen', command=self.destroy).pack(side='right', padx=4)
        tk.Button(btns, text='Übernehmen', command=self.save, bg='#2e7d32', fg='white').pack(side='right', padx=4)

    def to_image_coords(self, x, y):
        return x / self.scale, y / self.scale

    def to_canvas_coords(self, x, y):
        return x * self.scale, y * self.scale

    def current_color(self):
        return self.COLORS[self.color_name.get()]

    def on_press(self, event):
        tool = self.tool.get()
        if tool == 'delete':
            self.delete_near(event.x, event.y)
            return
        if tool == 'number':
            ix, iy = self.to_image_coords(event.x, event.y)
            num = sum(1 for a in self.annotations if a.type == 'number') + 1
            self.annotations.append(Annotation(type='number', coords=[ix, iy], color=self.current_color(), number=num))
            self.redraw()
            return
        self._drag_start = (event.x, event.y)

    def on_drag(self, event):
        if self._drag_start is None:
            return
        if self._preview_item:
            self.canvas.delete(self._preview_item)
            self._preview_item = None
        x0, y0 = self._drag_start
        tool = self.tool.get()
        color = self.current_color()
        if tool == 'rect':
            self._preview_item = self.canvas.create_rectangle(x0, y0, event.x, event.y, outline=color, width=3)
        elif tool == 'arrow':
            self._preview_item = self.canvas.create_line(x0, y0, event.x, event.y, fill=color, width=3, arrow='last')

    def on_release(self, event):
        if self._drag_start is None:
            return
        x0, y0 = self._drag_start
        self._drag_start = None
        if self._preview_item:
            self.canvas.delete(self._preview_item)
            self._preview_item = None
        tool = self.tool.get()
        if tool not in ('rect', 'arrow'):
            return
        if abs(event.x - x0) < 3 and abs(event.y - y0) < 3:
            return
        ix0, iy0 = self.to_image_coords(x0, y0)
        ix1, iy1 = self.to_image_coords(event.x, event.y)
        self.annotations.append(Annotation(type=tool, coords=[ix0, iy0, ix1, iy1], color=self.current_color()))
        self.redraw()

    def delete_near(self, cx, cy, threshold=14):
        best_i, best_d = None, None
        for i, a in enumerate(self.annotations):
            if a.type in ('arrow', 'rect'):
                x1, y1, x2, y2 = a.coords
                pts = [(x1, y1), (x2, y2), ((x1 + x2) / 2, (y1 + y2) / 2)]
            else:
                pts = [tuple(a.coords)]
            for (ix, iy) in pts:
                px, py = self.to_canvas_coords(ix, iy)
                d = (px - cx) ** 2 + (py - cy) ** 2
                if best_d is None or d < best_d:
                    best_d, best_i = d, i
        if best_i is not None and best_d is not None and best_d ** 0.5 <= threshold:
            del self.annotations[best_i]
            self.redraw()

    def undo(self):
        if self.annotations:
            self.annotations.pop()
            self.redraw()

    def redraw(self):
        self.canvas.delete('ann')
        for a in self.annotations:
            color = a.color
            if a.type == 'rect':
                x1, y1 = self.to_canvas_coords(*a.coords[0:2])
                x2, y2 = self.to_canvas_coords(*a.coords[2:4])
                self.canvas.create_rectangle(x1, y1, x2, y2, outline=color, width=3, tags='ann')
            elif a.type == 'arrow':
                x1, y1 = self.to_canvas_coords(*a.coords[0:2])
                x2, y2 = self.to_canvas_coords(*a.coords[2:4])
                self.canvas.create_line(x1, y1, x2, y2, fill=color, width=3, arrow='last', tags='ann')
            elif a.type == 'number':
                x, y = self.to_canvas_coords(*a.coords)
                r = 12
                self.canvas.create_oval(x - r, y - r, x + r, y + r, fill=color, outline='white', width=2, tags='ann')
                self.canvas.create_text(
                    x, y, text=str(a.number), fill='white', font=('Segoe UI', 10, 'bold'), tags='ann'
                )

    def save(self):
        comment = self.comment_text.get('1.0', 'end').strip()
        if self.on_save:
            self.on_save(self.annotations, comment)
        self.destroy()
