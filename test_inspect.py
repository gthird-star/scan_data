import sys
sys.path.insert(0, 'python-worker')
from extraction.pdf_processor import render_pdf_pages
from extraction.ocr import extract_table_grid

pdf_path = "Laporan Bulanan TKA PTFI untuk Administrator KEK Gresik - September 2026.pdf"
print("Reading PDF:", pdf_path)
with open(pdf_path, "rb") as f:
    pdf_bytes = f.read()

pages = render_pdf_pages(pdf_bytes)
print(f"Total pages rendered: {len(pages)}")

for p_idx, img in enumerate(pages[:2]):
    print(f"\n--- PAGE {p_idx+1} TABLES ---")
    tables = extract_table_grid(img)
    for t_idx, rows in enumerate(tables[:3]):
        print(f"Table {t_idx} (rows: {len(rows)})")
        for r_idx, row in enumerate(rows[:5]):
            print(f"  Row {r_idx}: {row}")
