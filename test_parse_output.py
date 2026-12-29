import sys
sys.path.insert(0, 'python-worker')
from extraction.pdf_processor import render_pdf_pages
from extraction.ocr import extract_table_grid
from extraction.parser import parse_tables

pdf_path = "Laporan Bulanan TKA PTFI untuk Administrator KEK Gresik - September 2026.pdf"
with open(pdf_path, "rb") as f:
    pdf_bytes = f.read()

pages_images = render_pdf_pages(pdf_bytes)
pages_tables = []
for img in pages_images:
    tables = extract_table_grid(img)
    pages_tables.append(tables)

res = parse_tables(pages_tables, pdf_path)
print("Parsed Pekerja Count:", len(res["tka_pekerja"]))
print("Parsed Tamu Count:", len(res["tka_tamu_asing"]))
if res["tka_pekerja"]:
    print("\nFirst parsed item:")
    for k, v in res["tka_pekerja"][0].items():
        print(f"  {k}: {v}")
if len(res["tka_pekerja"]) > 1:
    print("\nSecond parsed item:")
    for k, v in res["tka_pekerja"][1].items():
        print(f"  {k}: {v}")
