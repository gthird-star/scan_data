import re
import wordninja
from extraction.validator import normalize_date
from extraction.normalizer import normalize_kewarganegaraan, normalize_jabatan

# Domain keywords for TKA reports to avoid incorrect splitting by wordninja
TKA_KEYWORDS = [
    "PT", "FREEPORT", "INDONESIA", "TKA", "KANTOR", "IMIGRASI", "KELAS", "KHUSUS",
    "SUPERINTENDENT", "MANAGER", "EXECUTIVE", "OPERATION", "MAINTENANCE", "UTILITIES",
    "CORPORATE", "SMELTER", "REFINING", "BUKIT", "TELAGA", "GOLF", "GRAHA", "FAMILI",
    "AMERIKA", "SERIKAT", "AFRIKA", "SELATAN", "INGGRIS", "JERMAN", "PRANCIS", "BELANDA",
    "JABATAN", "WARGA", "NEGARA", "TEMPAT", "LAHIR", "TANGGAL", "KEDATANGAN", "JUANDA",
    "TANJUNG", "PERAK", "GRESIK", "BULAN", "TAHUN", "STAY", "PERMIT", "VISA", "KITAS"
]

def clean_spacing(text: str) -> str:
    if not text:
        return ""
    
    s = str(text).strip()
    # Normalize OCR issues: split lowercase followed by Uppercase (CamelCase to spaces)
    s = re.sub(r'([a-z])([A-Z])', r'\1 \2', s)
    # Split Number followed by Letter
    s = re.sub(r'(\d+)([a-zA-Z]{3,})', r'\1 \2', s)
    s = re.sub(r'([a-zA-Z]{3,})(\d+)', r'\1 \2', s)

    # Wordninja if no spaces and enough length
    if len(s) > 10 and " " not in s and not any(ord(ch) > 127 for ch in s):
        parts = wordninja.split(s)
        if len(parts) > 1:
            s = " ".join(parts).upper() if s.isupper() else " ".join(parts)

    # Polishing known common merges using keyword list
    for kw in TKA_KEYWORDS:
        s = re.sub(rf'({kw})([A-Z])', r'\1 \2', s, flags=re.IGNORECASE)
        s = re.sub(rf'([a-zA-Z])({kw})', r'\1 \2', s, flags=re.IGNORECASE)

    return " ".join(s.split())

def _is_header_row(row: list[str]) -> bool:
    joined = " ".join([str(c) for c in row]).upper()
    # Support ID, EN, Mandarin headers
    has_name = any(k in joined for k in ["NAMA", "NAME", "姓名"])
    has_ident = any(k in joined for k in ["PASPOR", "PASSPORT", "护照", "KITAS", "ITAS", "VISA", "STAY PERMIT"])
    return has_name and has_ident

def _detect_table_type(header_row: list[str], context: str = "") -> str:
    joined = (" ".join([str(c) for c in header_row]) + " " + context).upper()
    tamu_keywords = ["TAMU ASING", "VISITOR", "NON-ORGANIK", "STAY PERMIT NUMBER", "TUJUAN KEDATANGAN", "TANGGAL KEDATANGAN", "GUEST", "VISIT"]
    if any(k in joined for k in tamu_keywords):
        return "tka_tamu_asing"
    return "tka_pekerja"

def parse_tables(pages_tables: list[list[list[str]]], filename: str = "") -> dict:
    tka_pekerja: list[dict] = []
    tka_tamu_asing: list[dict] = []
    warnings: list[str] = []

    for page_idx, rows in enumerate(pages_tables, start=1):
        if not rows:
            continue
        
        header_idx = None
        for i, r in enumerate(rows):
            if _is_header_row(r):
                header_idx = i
                break
        
        if header_idx is None:
            continue

        h_row = [str(c).upper() for c in rows[header_idx]]
        table_type = _detect_table_type(h_row, filename)
        
        def find_col(keywords, fallback):
            for i, c in enumerate(h_row):
                if any(k in c for k in keywords): return i
            return fallback

        # Mapping for 10 Columns
        idx_name = find_col(["NAMA", "NAME", "姓名"], 1)
        idx_warga = find_col(["WARGA", "NEGARA", "NATIONALITY", "国籍"], 2)
        idx_jabatan = find_col(["JABATAN", "POSITION", "职位", "TUJUAN", "PURPOSE"], 3)
        idx_nptka = find_col(["NPTKA", "RPTKA", "NOTIFIKASI"], 4)
        idx_pp = find_col(["PASPOR", "PASSPORT", "护照"], 5)
        idx_visa_code = find_col(["KODE VISA", "TIPE VISA", "VISA TYPE", "VISA STATUS", "签证"], 6)
        idx_kitas = find_col(["KITAS", "ITAS", "PERMIT", "STAY", "工作签"], 7)
        
        # Exp date is tricky, look for EXP/MASA BERLAKU near KITAS or at the end
        idx_exp = 8
        for i, c in enumerate(h_row):
            if any(k in c for k in ["EXP", "MASA", "BERLAKU", "VALIDITY"]) and any(k in c for k in ["KITAS", "ITAS", "VISA", "STAY", "PERMIT", "签"]):
                idx_exp = i
                break

        current_subgroup = ""

        for row_idx, row in enumerate(rows[header_idx + 1 :], start=1):
            # Clean row
            row_vals = [str(c).strip() for c in row]
            if not any(row_vals): continue
            
            # Detect sub-header/grouping row (often single cell or spans many)
            non_empty = [c for c in row_vals if c]
            if len(non_empty) == 1 and not any(ch.isdigit() for ch in non_empty[0][:3]):
                current_subgroup = non_empty[0]
                continue

            row_ext = row_vals + [""] * (max(15, len(row_vals)) - len(row_vals))
            
            nama = clean_spacing(row_ext[idx_name])
            if not nama or (not any(ch.isalpha() or ord(ch) > 127 for ch in nama)):
                continue

            no_str = "".join(ch for ch in row_ext[0] if ch.isdigit())
            no_urut = int(no_str) if no_str else row_idx

            # Unified 10 columns
            item = {
                "no_urut": no_urut,
                "nama": nama,
                "warga_negara": normalize_kewarganegaraan(clean_spacing(row_ext[idx_warga])),
                "jabatan": normalize_jabatan(clean_spacing(row_ext[idx_jabatan])),
                "no_notifikasi_nptka": clean_spacing(row_ext[idx_nptka]),
                "pp_no": clean_spacing(row_ext[idx_pp]),
                "kode_visa": clean_spacing(row_ext[idx_visa_code]),
                "kitas_no": clean_spacing(row_ext[idx_kitas]),
                "kitas_exp_date": clean_spacing(row_ext[idx_exp]),
                "keterangan": clean_spacing(current_subgroup) if not clean_spacing(row_ext[9]) else clean_spacing(row_ext[9])
            }

            if table_type == "tka_pekerja":
                tka_pekerja.append(item)
            else:
                tka_tamu_asing.append(item)

    return {
        "tka_pekerja": tka_pekerja,
        "tka_tamu_asing": tka_tamu_asing,
        "warnings": warnings,
    }
