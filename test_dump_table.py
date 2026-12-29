import sys
sys.path.insert(0, 'python-worker')
from extraction.pdf_processor import render_pdf_pages
from extraction.ocr import extract_table_grid

pdf_path = "Laporan Bulanan TKA PTFI untuk Administrator KEK Gresik - September 2026.pdf"
with open(pdf_path, "rb") as f:
    pdf_bytes = f.read()

pages = render_pdf_pages(pdf_bytes)
for p_idx, img in enumerate(pages[1:2], start=2):
    print(f"=== PAGE {p_idx} ===")
    tables = extract_table_grid(img)
    for t_idx, rows in enumerate(tables):
        print(f"--- Table {t_idx} (Total rows: {len(rows)}) ---")
        for r_idx, row in enumerate(rows[:4]):
            print(f"  Row {r_idx}: {row}")
