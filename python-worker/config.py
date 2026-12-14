import os
import shutil

TESSERACT_CMD = (
    os.getenv("TESSERACT_CMD")
    or shutil.which("tesseract")
    or (
        r"C:\Program Files\Tesseract-OCR\tesseract.exe"
        if os.path.exists(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
        else ""
    )
)
RENDER_SCALE = float(os.getenv("PDF_RENDER_SCALE", "4.0"))
MAX_PDF_BYTES = 50 * 1024 * 1024
