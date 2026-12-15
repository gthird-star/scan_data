from fastapi import FastAPI, File, HTTPException, UploadFile, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from config import MAX_PDF_BYTES
from extraction.ocr import extract_table_grid
from extraction.parser import parse_tables
from extraction.pdf_processor import render_pdf_pages
from extraction.sql_generator import generate_sql_dump
from typing import Optional
import tempfile
import os

app = FastAPI(title="TKA PDF Extraction Worker")

    const allowedOrigins = os.getenv("ALLOWED_ORIGINS", "*").split(",")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in allowedOrigins],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )


def verify_api_key(authorization: Optional[str] = Header(None)):
    expected_key = os.getenv("WORKER_API_KEY")
    if not expected_key:
        return
    if not authorization or authorization != f"Bearer {expected_key}":
        raise HTTPException(status_code=401, detail="Unauthorized: Invalid API Key")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/extract")
async def extract_pdf(file: UploadFile = File(...), authorization: Optional[str] = Header(None)):
    verify_api_key(authorization)
    pdf_bytes = await file.read()
    if len(pdf_bytes) > MAX_PDF_BYTES:
        raise HTTPException(status_code=413, detail="PDF melebihi batas 50MB")
    if not pdf_bytes.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="File bukan PDF yang valid")

    import pypdfium2 as pdfium
    from config import RENDER_SCALE

    pdf = pdfium.PdfDocument(pdf_bytes)
    total_pages = len(pdf)
    try:
        pages_tables = []
        for page in pdf:
            img = page.render(scale=RENDER_SCALE).to_pil()
            pages_tables.append(extract_table_grid(img, pdf_page=page))
    finally:
        pdf.close()
    
    result = parse_tables(pages_tables)
    return {
        "filename": file.filename,
        "pages": total_pages,
        **result,
    }


@app.post("/extract-to-sql")
async def extract_pdf_to_sql(file: UploadFile = File(...), authorization: Optional[str] = Header(None)):
    """Extract PDF → return raw data untuk verification modal."""
    verify_api_key(authorization)
    pdf_bytes = await file.read()
    if len(pdf_bytes) > MAX_PDF_BYTES:
        raise HTTPException(status_code=413, detail="PDF melebihi batas 50MB")
    if not pdf_bytes.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="File bukan PDF yang valid")

    import pypdfium2 as pdfium
    from config import RENDER_SCALE

    pdf = pdfium.PdfDocument(pdf_bytes)
    total_pages = len(pdf)
    try:
        pages_tables = []
        for page in pdf:
            img = page.render(scale=RENDER_SCALE).to_pil()
            pages_tables.append(extract_table_grid(img, pdf_page=page))
    finally:
        pdf.close()
    
    result = parse_tables(pages_tables)
    
    return {
        "filename": file.filename,
        "pages": total_pages,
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