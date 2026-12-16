import re
import wordninja
from extraction.validator import clean_gender, normalize_date, split_birth_info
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
        return text
        
    # Pre-clean: split numbers from letters (e.g. 12BULAN -> 12 BULAN)
    text = re.sub(r'(\d+)([a-zA-Z]{3,})', r'\1 \2', text)
    text = re.sub(r'([a-zA-Z]{3,})(\d+)', r'\1 \2', text)
    
    # Split camelCase
    t = re.sub(r'([a-z])([A-Z])', r'\1 \2', text)
    t = re.sub(r'([A-Z])([A-Z][a-z])', r'\1 \2', t)
    
    # If text is from pure image OCR (all uppercase without spaces and no digits), use wordninja carefully
    if len(t) > 10 and " " not in t and not any(ch.isdigit() or ord(ch) > 127 for ch in t):
        parts = wordninja.split(t)
        if len(parts) > 1:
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
    # Support ID, EN, Mandarin headers
    return any(k in joined for k in ["NAMA", "NAME", "姓名"]) and \
           any(k in joined for k in ["WARGA", "TEMPAT", "L/P", "LIP", "GENDER", "NATIONALITY", "BIRTH", "出生", "国籍", "性别"])


def _detect_table_type(header_row: list[str]) -> str | None:
    joined = " ".join(header_row).upper()
    # Check for organic/work keywords first
    if any(k in joined for k in ["KITAS", "ITAS", "NPTKA", "JABATAN", "POSITION", "RPTKA", "职位"]):
        # But if it specifically says VISITOR or GUEST in header, it's a tamu sheet
        if any(k in joined for k in ["VISITOR", "GUEST", "TAMU", "BUSINESS VISA"]):
            return "tka_tamu_asing"
        return "tka_pekerja"
        
    if any(k in joined for k in ["STAY PERMIT", "TIPE VISA", "TUJUAN", "VISITOR", "GUEST", "VISA TYPE", "签证"]):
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

        # Column mapping for OCR grid (standardized positions often match, but we can be dynamic if needed)
        # For OCR we usually rely on fixed column order or keyword search in header_row
        h_row = [c.upper() for c in rows[header_idx]]
        
        def find_col(keywords, fallback):
            for i, c in enumerate(h_row):
                if any(k in c for k in keywords): return i
            return fallback

        # Dynamic mapping for OCR
        idx_nama = find_col(["NAMA", "NAME", "姓名"], 1)
        idx_birth = find_col(["TEMPAT", "LAHIR", "BIRTH", "出生"], 2)
        idx_gender = find_col(["L/P", "GENDER", "SEX", "性别"], 3)
        idx_alamat = find_col(["ALAMAT", "ADDRESS"], 4)
        idx_warga = find_col(["WARGA", "NEGARA", "NATIONALITY", "国籍"], 5)
        idx_pp = find_col(["PASPOR", "PASSPORT", "护照"], 6)
        
        # pp_exp often contains 'EXP' or 'MASA'
        idx_pp_exp = 7
        for i, c in enumerate(h_row):
            if ("PASPOR" in c or "PASSPORT" in c or "护照" in c) and any(k in c for k in ["EXP", "MASA", "BERLAKU", "VALIDITY"]):
                idx_pp_exp = i
                break

        for row_idx, row in enumerate(rows[header_idx + 1 :], start=1):
            if len(row) < 10:
                continue

            row_extended = row + [""] * (max(14, len(row)) - len(row))

            no_str = "".join(ch for ch in row_extended[0] if ch.isdigit())
            no_urut = int(no_str) if no_str else row_idx
            
            nama = clean_spacing(row_extended[idx_nama])
            # Skip if name is too short or just numbers
            if not nama or (not any(ch.isalpha() or ord(ch) > 127 for ch in nama)):
                continue

            tempat_lahir, tgl_lahir, err_birth = split_birth_info(row_extended[idx_birth])
            gender = clean_gender(row_extended[idx_gender])
            
            pp_no = clean_spacing(row_extended[idx_pp])
            pp_exp_date, err_pp = normalize_date(row_extended[idx_pp_exp])
            
            if err_birth:
                warnings.append(f"{table_type} no {no_urut}: {err_birth}")
            if err_pp:
                warnings.append(f"{table_type} no {no_urut} pp_exp: {err_pp}")

            base = {
                "no_urut": no_urut,
                "nama": nama,
                "tempat_lahir": clean_spacing(tempat_lahir),
                "tgl_lahir": tgl_lahir or row_extended[idx_birth],
                "jenis_kelamin": gender,
                "alamat_domisili": clean_spacing(row_extended[idx_alamat]),
                "warga_negara": normalize_kewarganegaraan(clean_spacing(row_extended[idx_warga])),
                "pp_no": pp_no,
                "pp_exp_date": pp_exp_date or row_extended[idx_pp_exp],
            }

            if table_type == "tka_pekerja":
                idx_jabatan = find_col(["JABATAN", "POSITION", "职位"], 10)
                idx_kitas = find_col(["KITAS", "ITAS", "STAY PERMIT"], 11)
                idx_kitas_exp = 12
                for i, c in enumerate(h_row):
                    if ("KITAS" in c or "ITAS" in c or "STAY" in c) and any(k in c for k in ["EXP", "MASA", "BERLAKU", "VALIDITY"]):
                        idx_kitas_exp = i
                        break
                
                kitas_exp_date, err_kitas = normalize_date(row_extended[idx_kitas_exp])
                if err_kitas:
                    warnings.append(f"tka_pekerja no {no_urut} kitas_exp: {err_kitas}")
                base.update(
                    {
                        "notifikasi_exp_imta": clean_spacing(row_extended[8]),
                        "no_notifikasi_nptka": clean_spacing(row_extended[9]),
                        "jabatan": normalize_jabatan(clean_spacing(row_extended[idx_jabatan])),
                        "kitas_no": clean_spacing(row_extended[idx_kitas]),
                        "kitas_exp_date": kitas_exp_date or row_extended[idx_kitas_exp],
                        "kantor_imigrasi": clean_spacing(row_extended[13]),
                    }
                )
                tka_pekerja.append(base)
            else:
                idx_tujuan = find_col(["TUJUAN", "PURPOSE", "VISIT"], 12)
                idx_visa_exp = 11
                for i, c in enumerate(h_row):
                    if ("VISA" in c or "STAY" in c) and any(k in c for k in ["EXP", "MASA", "BERLAKU", "VALIDITY"]):
                        idx_visa_exp = i
                        break

                tgl_datang, err_datang = normalize_date(row_extended[10])
                visa_exp, err_visa = normalize_date(row_extended[idx_visa_exp])
                if err_datang:
                    warnings.append(f"tka_tamu_asing no {no_urut} kedatangan: {err_datang}")
                if err_visa:
                    warnings.append(f"tka_tamu_asing no {no_urut} visa_exp: {err_visa}")
                base.update(
                    {
                        "tipe_visa": clean_spacing(row_extended[8]),
                        "stay_permit_number": clean_spacing(row_extended[9]),
                        "tanggal_kedatangan": tgl_datang or row_extended[10],
                        "masa_berlaku_visa_itas": visa_exp or row_extended[idx_visa_exp],
                        "tujuan_kedatangan": normalize_jabatan(clean_spacing(row_extended[idx_tujuan])),
                        "kantor_imigrasi": clean_spacing(row_extended[13]),
                    }
                )
                tka_tamu_asing.append(base)

    return {
        "tka_pekerja": tka_pekerja,
        "tka_tamu_asing": tka_tamu_asing,
        "warnings": warnings,
    }
