import re
import wordninja
from extraction.validator import clean_gender, normalize_date, split_birth_info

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
        return text
        
    # Pre-clean: split numbers from letters (e.g. 12BULAN -> 12 BULAN)
    text = re.sub(r'(\d+)([a-zA-Z]{3,})', r'\1 \2', text)
    text = re.sub(r'([a-zA-Z]{3,})(\d+)', r'\1 \2', text)
    
    # Split camelCase
    t = re.sub(r'([a-z])([A-Z])', r'\1 \2', text)
    t = re.sub(r'([A-Z])([A-Z][a-z])', r'\1 \2', t)
    
    # If text is from pure image OCR (all uppercase without spaces and no digits), use wordninja carefully
    # Never apply wordninja to text that already has proper spaces or contains digits/symbols
    if len(t) > 10 and " " not in t and not any(ch.isdigit() for ch in t):
        # Only split if not containing known Indonesian/English name parts or keywords
        parts = wordninja.split(t)
        if len(parts) > 1:
            # Prevent over-splitting short words (avoid pieces of length 1 or 2 like A, B, AN, IL)
            if all(len(p) >= 3 or p in ['MC', 'JR', 'ST', 'AV'] for p in parts):
                if t.isupper():
                    t = " ".join(p.upper() for p in parts)
                else:
                    t = " ".join(parts)
            
    # Polishing known common merges using keyword list
    for kw in TKA_KEYWORDS:
        t = re.sub(rf'({kw})([A-Z])', r'\1 \2', t, flags=re.IGNORECASE)
        t = re.sub(rf'([a-zA-Z])({kw})', r'\1 \2', t, flags=re.IGNORECASE)

    return " ".join(t.split())


def _is_header_row(row: list[str]) -> bool:
    joined = " ".join(row).upper()
    # Be more flexible with header detection
    return "NAMA" in joined and ("WARGA" in joined or "TEMPAT" in joined or "L/P" in joined or "LIP" in joined)


def _detect_table_type(header_row: list[str]) -> str | None:
    joined = " ".join(header_row).upper()
    if any(k in joined for k in ["KITAS", "NPTKA", "JABATAN"]):
        return "tka_pekerja"
    if any(k in joined for k in ["STAY PERMIT", "TIPE VISA", "TUJUAN"]):
        return "tka_tamu_asing"
    return None


def parse_tables(pages_tables: list[list[list[str]]]) -> dict:
    tka_pekerja: list[dict] = []
    tka_tamu_asing: list[dict] = []
    warnings: list[str] = []

    for page_idx, rows in enumerate(pages_tables, start=1):
        if not rows:
            continue
        
        # Find header index
        header_idx = None
        for i, r in enumerate(rows):
            if _is_header_row(r):
                header_idx = i
                break
        
        if header_idx is None:
            continue

        table_type = _detect_table_type(rows[header_idx])
        if not table_type:
            # Fallback to pekerja if many columns
            table_type = "tka_pekerja" if len(rows[header_idx]) >= 13 else None
        
        if not table_type:
            warnings.append(f"Halaman {page_idx}: header tabel tidak dikenali")
            continue

        for row_idx, row in enumerate(rows[header_idx + 1 :], start=1):
            # Check if row has enough columns (at least 13-14)
            # If columns are missing, we try to process anyway but log a warning
            if len(row) < 13:
                # If it's a small row it might just be noise
                if any(len(c) > 3 for c in row):
                    warnings.append(f"Halaman {page_idx} baris {row_idx}: kolom kurang ({len(row)})")
                continue

            # Ensure row has at least 14 elements for indexing safety
            row_extended = row + [""] * (14 - len(row))

            no_str = "".join(ch for ch in row_extended[0] if ch.isdigit())
            no_urut = int(no_str) if no_str else row_idx
            
            # Use safe indexing and cleaning
            nama = clean_spacing(row_extended[1])
            tempat_lahir, tgl_lahir, err_birth = split_birth_info(row_extended[2])
            
            # Fix L/P: sometimes it's merged with previous or next column or misdetected
            # We try to find it in the row_extended[3] or nearby
            gender = clean_gender(row_extended[3])
            
            pp_no = clean_spacing(row_extended[6])
            pp_exp_date, err_pp = normalize_date(row_extended[7])
            
            if err_birth:
                warnings.append(f"{table_type} no {no_urut}: {err_birth}")
            if err_pp:
                warnings.append(f"{table_type} no {no_urut} pp_exp: {err_pp}")

            base = {
                "no_urut": no_urut,
                "nama": nama,
                "tempat_lahir": clean_spacing(tempat_lahir),
                "tgl_lahir": tgl_lahir or row_extended[2],
                "jenis_kelamin": gender,
                "alamat_domisili": clean_spacing(row_extended[4]),
                "warga_negara": clean_spacing(row_extended[5]),
                "pp_no": pp_no,
                "pp_exp_date": pp_exp_date or row_extended[7],
            }

            if table_type == "tka_pekerja":
                kitas_exp_date, err_kitas = normalize_date(row_extended[12])
                if err_kitas:
                    warnings.append(f"tka_pekerja no {no_urut} kitas_exp: {err_kitas}")
                base.update(
                    {
                        "notifikasi_exp_imta": clean_spacing(row_extended[8]),
                        "no_notifikasi_nptka": clean_spacing(row_extended[9]),
                        "jabatan": clean_spacing(row_extended[10]),
                        "kitas_no": clean_spacing(row_extended[11]),
                        "kitas_exp_date": kitas_exp_date or row_extended[12],
                        "kantor_imigrasi": clean_spacing(row_extended[13]),
                    }
                )
                tka_pekerja.append(base)
            else:
                tgl_datang, err_datang = normalize_date(row_extended[10])
                visa_exp, err_visa = normalize_date(row_extended[11])
                if err_datang:
                    warnings.append(f"tka_tamu_asing no {no_urut} kedatangan: {err_datang}")
                if err_visa:
                    warnings.append(f"tka_tamu_asing no {no_urut} visa_exp: {err_visa}")
                base.update(
                    {
                        "tipe_visa": clean_spacing(row_extended[8]),
                        "stay_permit_number": clean_spacing(row_extended[9]),
                        "tanggal_kedatangan": tgl_datang or row_extended[10],
                        "masa_berlaku_visa_itas": visa_exp or row_extended[11],
                        "tujuan_kedatangan": clean_spacing(row_extended[12]),
                        "kantor_imigrasi": clean_spacing(row_extended[13]),
                    }
                )
                tka_tamu_asing.append(base)

    return {
        "tka_pekerja": tka_pekerja,
        "tka_tamu_asing": tka_tamu_asing,
        "warnings": warnings,
    }
