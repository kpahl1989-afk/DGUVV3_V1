"""Export eines Projekts als Word-Dokument (.docx)."""
from __future__ import annotations

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, Pt


def export_to_docx(project, output_path: str) -> None:
    doc = Document()
    doc.add_heading(project.title or 'Schritt-für-Schritt-Anleitung', level=0)

    for i, step in enumerate(project.steps, start=1):
        doc.add_heading(f'Schritt {i}', level=1)
        img_path = project.image_path(step.annotated_image)
        doc.add_picture(img_path, width=Inches(6))
        doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
        if step.comment:
            p = doc.add_paragraph(step.comment)
            p.paragraph_format.space_after = Pt(12)

    doc.save(output_path)
