from PIL import Image
import pypdfium2 as pdfium
import io
from config import RENDER_SCALE


def render_pdf_pages(pdf_bytes: bytes, scale: float = RENDER_SCALE) -> list:
    if not isinstance(pdf_bytes, bytes):
         raise ValueError("PDF data must be bytes")
    pdf = pdfium.PdfDocument(pdf_bytes)
    try:
        pages = []
        for page in pdf:
            img = page.render(scale=scale).to_pil()
            pages.append(img)
        return pages
    finally:
        pdf.close()
