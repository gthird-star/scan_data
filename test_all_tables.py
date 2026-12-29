import sys
sys.path.insert(0, 'python-worker')
from extraction.pdf_processor import render_pdf_pages
from extraction.ocr import extract_table_grid

pdf_path = "Laporan Bulanan TKA PTFI untuk Administrator KEK Gresik - September 2026.pdf"
with open(pdf_path, "rb") as f:
    pdf_bytes = f.read()

pages = render_pdf_pages(pdf_bytes)
for p_idx, img in enumerate(pages[1:2], start=2):
    tables = extract_table_grid(img)
    print(f"=== PAGE {p_idx} (Total tables: {len(tables)}) ===")
    for t_idx, rows in enumerate(tables):
        col_cells = [r[0] if len(r) > 0 else "" for r in rows]
        print(f"Table {t_idx}: {col_cells}")
