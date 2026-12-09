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
    cleaned = " ".join((raw or "").strip().split())
    # Fix common OCR artifacts in dates: "29-10- 1966", "31-05 1983", "3-0ct-26"
    cleaned = re.sub(r"\s*-\s*", "-", cleaned)
    cleaned = re.sub(r"^(\d{1,2}-\d{1,2})\s+(\d{2,4})$", r"\1-\2", cleaned)
    cleaned = re.sub(r"-0ct-", "-Oct-", cleaned, flags=re.IGNORECASE)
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
    val = re.sub(r"[^LP]", "", (raw or "").upper())
    return val[0] if val else ""
