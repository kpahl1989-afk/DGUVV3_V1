"""Datenmodelle für Projekt, Schritte und Bild-Annotationen."""
from __future__ import annotations

import json
import os
import shutil
import tempfile
import uuid
from dataclasses import dataclass, field, asdict
from typing import Optional


@dataclass
class Annotation:
    type: str  # 'arrow' | 'rect' | 'number'
    coords: list  # [x1,y1,x2,y2] bei arrow/rect, [x,y] bei number (Bildkoordinaten, unskaliert)
    color: str = '#e02020'
    number: Optional[int] = None

    def to_dict(self):
        return asdict(self)

    @staticmethod
    def from_dict(d):
        return Annotation(
            type=d['type'],
            coords=list(d['coords']),
            color=d.get('color', '#e02020'),
            number=d.get('number'),
        )


@dataclass
class Step:
    id: str
    raw_image: str
    annotated_image: str
    annotations: list = field(default_factory=list)
    comment: str = ''

    def to_dict(self):
        return {
            'id': self.id,
            'raw_image': self.raw_image,
            'annotated_image': self.annotated_image,
            'annotations': [a.to_dict() for a in self.annotations],
            'comment': self.comment,
        }

    @staticmethod
    def from_dict(d):
        return Step(
            id=d['id'],
            raw_image=d['raw_image'],
            annotated_image=d['annotated_image'],
            annotations=[Annotation.from_dict(a) for a in d.get('annotations', [])],
            comment=d.get('comment', ''),
        )


class Project:
    """Ein Anleitungs-Projekt. Bilder liegen in <path>/images, Metadaten in <path>/projekt.json.

    Neue Projekte legen sofort ein temporäres Arbeitsverzeichnis an, damit
    Screenshots aufgenommen werden können, bevor der Nutzer explizit
    "Speichern unter" gewählt hat.
    """

    MANIFEST_NAME = 'projekt.json'

    def __init__(self, title: str = 'Neue Anleitung', path: Optional[str] = None):
        self.title = title
        self.steps: list[Step] = []
        self.path = path or tempfile.mkdtemp(prefix='stepguide_')
        os.makedirs(self.images_dir(), exist_ok=True)

    def images_dir(self) -> str:
        d = os.path.join(self.path, 'images')
        os.makedirs(d, exist_ok=True)
        return d

    def image_path(self, filename: str) -> str:
        return os.path.join(self.images_dir(), filename)

    def new_step_id(self) -> str:
        return uuid.uuid4().hex[:12]

    def to_dict(self) -> dict:
        return {'title': self.title, 'steps': [s.to_dict() for s in self.steps]}

    def save(self) -> None:
        os.makedirs(self.path, exist_ok=True)
        os.makedirs(self.images_dir(), exist_ok=True)
        manifest = os.path.join(self.path, self.MANIFEST_NAME)
        with open(manifest, 'w', encoding='utf-8') as f:
            json.dump(self.to_dict(), f, ensure_ascii=False, indent=2)

    def save_as(self, new_path: str) -> None:
        os.makedirs(new_path, exist_ok=True)
        new_images = os.path.join(new_path, 'images')
        os.makedirs(new_images, exist_ok=True)
        if os.path.abspath(new_path) != os.path.abspath(self.path):
            for fname in os.listdir(self.images_dir()):
                shutil.copy2(os.path.join(self.images_dir(), fname), os.path.join(new_images, fname))
        self.path = new_path
        self.save()

    def delete_step_images(self, step: Step) -> None:
        for fname in (step.raw_image, step.annotated_image):
            if not fname:
                continue
            p = self.image_path(fname)
            if os.path.exists(p):
                try:
                    os.remove(p)
                except OSError:
                    pass

    @staticmethod
    def load(path: str) -> 'Project':
        manifest = os.path.join(path, Project.MANIFEST_NAME)
        with open(manifest, 'r', encoding='utf-8') as f:
            data = json.load(f)
        proj = Project(title=data.get('title', 'Anleitung'), path=path)
        proj.steps = [Step.from_dict(s) for s in data.get('steps', [])]
        return proj
