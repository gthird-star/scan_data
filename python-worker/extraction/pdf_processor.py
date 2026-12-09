from PIL import Image
import pypdfium2 as pdfium
from config import RENDER_SCALE


def render_pdf_pages(pdf_bytes: bytes, scale: float = RENDER_SCALE) -> list[Image.Image]:
    pdf = pdfium.PdfDocument(pdf_bytes)
    try:
        return [page.render(scale=scale).to_pil() for page in pdf]
    finally:
        pdf.close()
