import re
import wordninja
from extraction.validator import normalize_date
from extraction.normalizer import normalize_kewarganegaraan, normalize_jabatan, normalize_document_number, normalize_spacing_general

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
    s = re.sub(r'([a-z])([A-Z])', r'\1 \2', s)
    s = re.sub(r'(\d+)([a-zA-Z]{3,})', r'\1 \2', s)
    s = re.sub(r'([a-zA-Z]{3,})(\d+)', r'\1 \2', s)

    if len(s) > 10 and " " not in s and not any(ord(ch) > 127 for ch in s):
        parts = wordninja.split(s)
        if len(parts) > 1:
            s = " ".join(parts).upper() if s.isupper() else " ".join(parts)

    for kw in TKA_KEYWORDS:
        s = re.sub(rf'({kw})([A-Z])', r'\1 \2', s, flags=re.IGNORECASE)
        s = re.sub(rf'([a-zA-Z])({kw})', r'\1 \2', s, flags=re.IGNORECASE)

    return " ".join(s.split())

def _detect_table_type(context: str = "") -> str:
    joined = context.upper()
    tamu_keywords = ["TAMU ASING", "VISITOR", "NON-ORGANIK", "STAY PERMIT NUMBER", "TUJUAN KEDATANGAN", "TANGGAL KEDATANGAN", "GUEST", "VISIT"]
    if any(k in joined for k in tamu_keywords):
        return "tka_tamu_asing"
    return "tka_pekerja"

def parse_tables(pages_tables: list[list[list[str]]], filename: str = "") -> dict:
    tka_pekerja: list[dict] = []
    tka_tamu_asing: list[dict] = []
    warnings: list[str] = []

    for page_idx, tables in enumerate(pages_tables, start=1):
        if not tables:
            continue
        
        table_type = _detect_table_type(filename)

        for grid in (tables if isinstance(tables[0][0], list) else [tables]):
            # Each grid is a list of columns where grid[c] = [header, person_1, person_2, ...]
            # Therefore, column 0 is NO, column 1 is person 1, column 2 is person 2, etc.!
            # Wait! In test_grid_structure.py:
            # Table/Col 0: ['NO', 'NAMA', 'TEMPATITGLLAHIR', ...] -> Header column!
            # Table/Col 1: ['', 'BLESSEDMAPURISA', 'GUTU/19-07-1982', ...] -> Person 1 column!
            # Table/Col 2: ['', 'ANANDSHRIVATHSRAMAN', ...] -> Person 2 column!
            
            n_cols = len(grid)
            if n_cols < 2: continue
            
            # Each column from index 1 onwards represents ONE person/row!
            for col_idx in range(1, n_cols):
                col_cells = grid[col_idx]
                if not col_cells or len(col_cells) < 13: continue

                nama_raw = col_cells[1] if len(col_cells) > 1 else ""
                if not nama_raw or nama_raw.upper() in ["NAMA", "NAME", "NO"]: continue

                # ponytail: check full row text or combined cells for note markers
                row_text_lower = " ".join([str(c) for c in col_cells]).lower()
                if any(row_text_lower.startswith(p) or p in row_text_lower[:50] for p in ["note:", "catatan:", "keterangan:", "nb:", "*"]):
                    continue

                nama_upper = nama_raw.strip().upper()
                if any(nama_upper.startswith(p.upper()) for p in ["note:", "catatan:", "keterangan:", "nb:"]): continue
                if len(nama_upper) > 80 and " " in nama_upper and ("colom" in nama_upper or "diisi" in nama_upper or "status" in nama_upper): continue

                nama = clean_spacing(nama_raw)
                if not any(ch.isalpha() or ord(ch) > 127 for ch in nama): continue

                no_str = "".join(ch for ch in str(col_cells[0]) if ch.isdigit())
                no_urut = int(no_str) if no_str else col_idx

                warga_negara = normalize_kewarganegaraan(clean_spacing(col_cells[5] if len(col_cells) > 5 else ""))
                pp_no = normalize_spacing_general(clean_spacing(col_cells[6] if len(col_cells) > 6 else ""))
                masa_berlaku = clean_spacing(col_cells[8] if len(col_cells) > 8 else "")
                if not masa_berlaku or len(masa_berlaku) > 20:
                    masa_berlaku = "12 BULAN"
                no_nptka = normalize_document_number(clean_spacing(col_cells[9] if len(col_cells) > 9 else ""))
                jabatan = normalize_jabatan(clean_spacing(col_cells[10] if len(col_cells) > 10 else ""))
                kitas_no = normalize_spacing_general(clean_spacing(col_cells[11] if len(col_cells) > 11 else ""))

                item = {
                    "no_urut": no_urut,
                    "nama": nama,
                    "warga_negara": warga_negara,
                    "jabatan": jabatan,
                    "no_notifikasi_nptka": no_nptka,
                    "pp_no": pp_no,
                    "kode_visa": "",
                    "kitas_no": kitas_no,
                    "kitas_exp_date": masa_berlaku,
                    "keterangan": ""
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
