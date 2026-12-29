import sys
sys.path.insert(0, 'python-worker')
from extraction.pdf_processor import render_pdf_pages
from extraction.ocr import extract_table_grid

pdf_path = "Laporan Bulanan TKA PTFI untuk Administrator KEK Gresik - September 2026.pdf"
with open(pdf_path, "rb") as f:
    pdf_bytes = f.read()

pages = render_pdf_pages(pdf_bytes)
grid = extract_table_grid(pages[1])
for r_idx in range(len(grid[0])):
    cells = [grid[c][r_idx] for c in range(len(grid))]
    print(f"Row {r_idx:2d} ({cells[0]:<20}): {cells[1:]}")
