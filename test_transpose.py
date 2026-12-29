import sys
sys.path.insert(0, 'python-worker')
from extraction.pdf_processor import render_pdf_pages
from extraction.ocr import extract_table_grid

pdf_path = "Laporan Bulanan TKA PTFI untuk Administrator KEK Gresik - September 2026.pdf"
with open(pdf_path, "rb") as f:
    pdf_bytes = f.read()

pages = render_pdf_pages(pdf_bytes)
grid = extract_table_grid(pages[1])
# Transpose: each row in grid represents a column, so rows are across grid[c][r]
n_rows = len(grid[0])
n_cols = len(grid)
for r in range(n_rows):
    row_vals = [grid[c][r] for c in range(n_cols)]
    print(f"Row {r:2d}: {row_vals}")
