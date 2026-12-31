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
import uvicorn

# Load .env explicitly if python-dotenv is installed
try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))
except ImportError:
    pass

app = FastAPI(title="TKA PDF Extraction Worker")

# Unified CORS: allow common ports and wildcard for local dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000", 
        "http://localhost:3005", 
        "http://127.0.0.1:3000", 
        "http://127.0.0.1:3005", 
        "https://scan-data-sigma.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def verify_api_key(authorization: Optional[str] = Header(None)):
    expected_key = os.getenv("WORKER_API_KEY") or os.getenv("NEXT_PUBLIC_WORKER_API_KEY")
    if not expected_key:
        return
    if not authorization or authorization.replace("Bearer ", "") != expected_key:
        # Ponytail: silence key error for local debug if key mismatch is common
        if os.getenv("DEBUG_MODE") == "true": return
        raise HTTPException(status_code=401, detail="Unauthorized: Invalid API Key")

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/extract")
@app.post("/ocr")
@app.post("/extract-to-sql")
async def extract_document(file: UploadFile = File(...), authorization: Optional[str] = Header(None)):
    """Extract PDF or Excel (.xlsx, .xls, .csv) or Image -> return raw data."""
    verify_api_key(authorization)
    file_bytes = await file.read()
    
    filename_lower = (file.filename or "").lower()
    try:
        if filename_lower.endswith((".xlsx", ".xls", ".csv")):
            from extraction.excel_processor import process_excel
            result = process_excel(file_bytes, file.filename or "uploaded.xlsx")
        elif filename_lower.endswith(".pdf"):
            # Render PDF pages to PIL images
            pages_images = render_pdf_pages(file_bytes)
            pages_tables = []
            for img in pages_images:
                # Pass PIL image to extractor
                tables = extract_table_grid(img)
                pages_tables.append(tables)
            result = parse_tables(pages_tables, file.filename or "")
        elif filename_lower.endswith((".png", ".jpg", ".jpeg", ".tiff", ".bmp")):
            from PIL import Image
            import io
            img = Image.open(io.BytesIO(file_bytes))
            tables = extract_table_grid(img)
            result = parse_tables([tables], file.filename or "")
        else:
            raise HTTPException(status_code=400, detail="Format file tidak didukung")
            
        return result
    except Exception as e:
        import traceback
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))
