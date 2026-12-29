import sys
sys.path.insert(0, 'python-worker')
import pypdfium2 as pdfium
from extraction.pdf_processor import render_pdf_pages
from extraction.ocr import extract_table_grid

pdf_path = "Laporan Bulanan TKA PTFI untuk Administrator KEK Gresik - September 2026.pdf"
doc = pdfium.PdfDocument(pdf_path)
for i, page in enumerate(doc):
    textpage = page.get_textpage()
    text = textpage.get_text_range()
    print(f"--- TEXTPAGE PAGE {i+1} ---")
    print(text[:1000])
