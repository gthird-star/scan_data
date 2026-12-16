from datetime import datetime
import re

DATE_FORMATS = (
    "%Y-%m-%d",
    "%d-%m-%Y",
    "%d/%m/%Y",
    "%m/%d/%Y",
    "%d-%b-%y",
    "%d-%b-%Y",
    "%d %b %Y",
    "%d %B %Y",
)


def normalize_date(raw: str) -> tuple[str | None, str | None]:
    if not raw:
        return None, "Tanggal kosong"
        
    cleaned = " ".join(raw.strip().split())
    cleaned = re.sub(r"\s*-\s*", "-", cleaned)
    
    # Fuzzy month correction for OCR common mistakes
    month_corrections = {
        r"De|Dcc|Oec|Des": "Dec",
        r"Juf|Jui|Ju1": "Jul",
        r"Jau|Jam": "Jan",
        r"Peb": "Feb",
        r"Agt|Agu": "Aug",
        r"Okt": "Oct",
        r"Nop": "Nov",
    }
    for pattern, replacement in month_corrections.items():
        cleaned = re.sub(rf"\b({pattern})\b", replacement, cleaned, flags=re.IGNORECASE)

    cleaned = re.sub(r"^(\d{1,2}-\d{1,2})\s+(\d{2,4})$", r"\1-\2", cleaned)
    cleaned = re.sub(r"-0[^\w\s\d]+t-", "-Oct-", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"-0ct-", "-Oct-", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(\d+)-?[Jj]ub-?", r"\1-Jul-", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"^9e", "9-", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"^S-", "5-", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"^S(Jul|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)", r"5-\1", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(\d+)-?([sS])(Jul|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)", r"\1-Jul\3", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(\d+)-?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(\d{2,4})", r"\1-\2-\3", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(\d+)(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(\d{2,4})", r"\1-\2-\3", cleaned, flags=re.IGNORECASE)
    
    if not cleaned:
        return None, "Tanggal kosong"
    for fmt in DATE_FORMATS:
        try:
            dt = datetime.strptime(cleaned, fmt)
            return dt.strftime("%Y-%m-%d"), None
        except ValueError:
            continue
    return None, f"Format tanggal tidak dikenal: {cleaned}"


def split_birth_info(raw: str) -> tuple[str, str | None, str | None]:
    text = " ".join((raw or "").strip().split())
    if "/" not in text:
        return text, None, f"Pemisah '/' tidak ditemukan di TEMPAT/TGL LAHIR: {text}"
    place, date_part = text.rsplit("/", 1)
    iso_date, err = normalize_date(date_part)
    return place.strip(), iso_date, err


def clean_gender(raw: str) -> str:
    val = (raw or "").strip()
    val_upper = val.upper()
    
    # Handle Mandarin gender: 男 (Male -> L), 女 (Female -> P)
    if '男' in val or 'MALE' in val_upper or val_upper == 'M':
        return 'L'
    if '女' in val or 'FEMALE' in val_upper or val_upper == 'F':
        return 'P'
        
    # Handle common misreads for L
    val_upper = val_upper.replace('1', 'L').replace('I', 'L').replace('|', 'L')
    val_upper = re.sub(r"[^LP]", "", val_upper)
    return val_upper[0] if val_upper else ""
