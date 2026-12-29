import sys
sys.path.insert(0, 'python-worker')
from extraction.pdf_processor import render_pdf_pages
from extraction.ocr import extract_table_grid

pdf_path = "Laporan Bulanan TKA PTFI untuk Administrator KEK Gresik - September 2026.pdf"
with open(pdf_path, "rb") as f:
    pdf_bytes = f.read()

pages = render_pdf_pages(pdf_bytes)
grid = extract_table_grid(pages[1])
# Check structure of grid
print(f"Grid type: {type(grid)}")
if isinstance(grid, list):
    print(f"Grid length: {len(grid)}")
    if len(grid) > 0:
        print(f"First element type: {type(grid[0])}")
        print(f"First element length: {len(grid[0])}")
        print(f"First element first 5: {grid[0][:5]}")
