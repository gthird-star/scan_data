from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from config import MAX_PDF_BYTES
from extraction.ocr import extract_table_grid
from extraction.parser import parse_tables
from extraction.pdf_processor import render_pdf_pages
from extraction.sql_generator import generate_sql_dump
import tempfile
import os

app = FastAPI(title="TKA PDF Extraction Worker")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/extract")
async def extract_pdf(file: UploadFile = File(...)):
    pdf_bytes = await file.read()
    if len(pdf_bytes) > MAX_PDF_BYTES:
        raise HTTPException(status_code=413, detail="PDF melebihi batas 50MB")
    if not pdf_bytes.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="File bukan PDF yang valid")

    images = render_pdf_pages(pdf_bytes)
    pages_tables = [extract_table_grid(img) for img in images]
    result = parse_tables(pages_tables)
    return {
        "filename": file.filename,
        "pages": len(images),
        **result,
    }


@app.post("/extract-to-sql")
async def extract_pdf_to_sql(file: UploadFile = File(...)):
    """Extract PDF → return raw data untuk verification modal."""
    pdf_bytes = await file.read()
    if len(pdf_bytes) > MAX_PDF_BYTES:
        raise HTTPException(status_code=413, detail="PDF melebihi batas 50MB")
    if not pdf_bytes.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="File bukan PDF yang valid")

    images = render_pdf_pages(pdf_bytes)
    pages_tables = [extract_table_grid(img) for img in images]
    result = parse_tables(pages_tables)
    
    return {
        "filename": file.filename,
        "pages": len(images),
        "tka_pekerja": result.get("tka_pekerja", []),
        "tka_tamu_asing": result.get("tka_tamu_asing", []),
        "warnings": result.get("warnings", []),
    }


@app.post("/export-sql")
async def export_sql_dump(data: dict):
    """Generate SQL dump file dari extracted data."""
    try:
        sql_content = generate_sql_dump(data)
        
        # Create temp file
        with tempfile.NamedTemporaryFile(mode='w', suffix='.sql', delete=False) as f:
            f.write(sql_content)
            temp_path = f.name
        
        return FileResponse(
            temp_path,
            filename=f"export_{data.get('batch_name', 'export')}_{int(__import__('time').time())}.sql",
            media_type="text/plain"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"SQL generation failed: {str(e)}")
