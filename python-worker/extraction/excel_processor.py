import io
import datetime
import openpyxl
import re
import pandas as pd
from extraction.parser import parse_tables
from extraction.normalizer import normalize_kewarganegaraan, normalize_jabatan

def process_excel(file_bytes: bytes, filename: str) -> dict:
    """
    Excel/CSV processor locked to 10 unified columns.
    """
    all_pekerja = []
    all_tamu = []
    sheet_previews = {}
    
    detected_company = ""
    detected_period = ""

    EXCEL_ERRORS = ["#ERROR!", "#VALUE!", "#REF!", "#NAME?", "#N/A", "#DIV/0!", "ERR:"]
    
    # 0. Handle CSV vs Excel
    if filename.lower().endswith('.csv'):
        try:
            try:
                df = pd.read_csv(io.BytesIO(file_bytes), sep=None, engine='python', encoding='utf-8-sig')
            except:
                df = pd.read_csv(io.BytesIO(file_bytes), sep=None, engine='python', encoding='latin-1')
            
            csv_grid = []
            headers = [str(c) for c in df.columns]
            csv_grid.append(headers)
            for _, row in df.iterrows():
                csv_grid.append([str(v) if pd.notna(v) else "" for v in row.values])
            
            raw_grids = {"CSV Data": csv_grid}
        except Exception as e:
            raise ValueError(f"Gagal membaca file CSV: {str(e)}")
    else:
        try:
            wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
            raw_grids = {}
            for sheet_name in wb.sheetnames:
                sheet = wb[sheet_name]
                if sheet.max_row is None or sheet.max_row < 1:
                    continue
                
                # Unmerge logic
                for merged_range in list(sheet.merged_cells.ranges):
                    start_row, start_col, end_row, end_col = merged_range.min_row, merged_range.min_col, merged_range.max_row, merged_range.max_col
                    top_left_cell = sheet.cell(row=start_row, column=start_col)
                    top_left_value = top_left_cell.value
                    if top_left_value and str(top_left_value).upper() in EXCEL_ERRORS: top_left_value = ""
                    sheet.unmerge_cells(str(merged_range))
                    for r in range(start_row, end_row + 1):
                        for c in range(start_col, end_col + 1):
                            cell = sheet.cell(row=r, column=c)
                            if cell.value is None or str(cell.value).strip() == '': cell.value = top_left_value

                grid = []
                for row in sheet.iter_rows(values_only=True):
                    row_vals = []
                    for val in row:
                        if val is None: row_vals.append('')
                        elif isinstance(val, (datetime.datetime, datetime.date)): row_vals.append(val.strftime('%Y-%m-%d'))
                        elif isinstance(val, float): row_vals.append(str(int(val)) if val.is_integer() else str(val))
                        else:
                            s_val = str(val).strip()
                            if s_val.upper() in EXCEL_ERRORS or s_val.lower() == 'nan': s_val = ""
                            row_vals.append(s_val[:-2] if s_val.endswith('.0') and s_val[:-2].isdigit() else s_val)
                    grid.append(row_vals)
                raw_grids[sheet_name] = grid
        except Exception as e:
            raise ValueError(f"Gagal membaca file Excel: {str(e)}")

    header_keywords = [
        'no', 'nama', 'negara', 'jabatan', 'nptka', 'paspor', 'visa', 'kitas', 'perusahaan',
        '护照', '国籍', '姓名', '职位', '签证'
    ]

    for sheet_name, raw_grid in raw_grids.items():
        if not raw_grid: continue
        
        sheet_previews[sheet_name] = raw_grid
        
        # Determine classification
        is_tamu_sheet = False
        sheet_lower = sheet_name.lower()
        
        # Rule 2: Visitor keywords (Sheet Name)
        visitor_kws = [
            'visitor', 'tamu', 'non-organik', 'non organik', 'business visa', 'business', 
            'visa kunjungan', 'kunjungan', 'b211', 'supplier', 'vendor', 'contractor', 
            'kontraktor', 'subcon', 'subkontraktor', 'guest', 'temporary', 'eksternal', 'external'
        ]
        
        # Rule 2: Organik TKA keywords (Sheet Name)
        organik_kws = [
            'work visa', 'work', 'kitas', 'rptka', 'organik', 'employee', 'karyawan', 'tka'
        ]

        if any(kw in sheet_lower for kw in visitor_kws):
            is_tamu_sheet = True
        elif any(kw in sheet_lower for kw in organik_kws):
            is_tamu_sheet = False
        else:
            # Fallback will be checked after header parsing
            pass

        # Find header
        header_start = -1
        # Scan further (up to 40 rows) for headers that might be below company titles
        for i, row in enumerate(raw_grid[:40]):
            row_text = " ".join([str(c).lower() for c in row if c])
            # Looking for anchor: Nama/Name/姓名
            if any(k in row_text for k in ['nama', 'name', '姓名']) and any(k in row_text for k in ['no', '序号']):
                header_start = i; break
        
        if header_start == -1: continue

        # Header flattening (4 tingkat to capture complex multi-line headers)
        header_end = header_start
        for offset in [1, 2, 3]:
            next_idx = header_start + offset
            if next_idx < len(raw_grid):
                nxt_text = " ".join([str(c).lower() for c in raw_grid[next_idx] if c])
                # If next row contains data indicators, it's probably not a header
                if any(ind in nxt_text for ind in ['paspor', 'passport', 'berlaku', 'exp', 'nationality', 'negara']):
                    header_end = next_idx
                else: break

        num_cols = max(len(r) for r in raw_grid)
        composite_headers = []
        for col_idx in range(num_cols):
            parts = []
            for r_idx in range(header_start, header_end + 1):
                if r_idx < len(raw_grid) and col_idx < len(raw_grid[r_idx]):
                    val = str(raw_grid[r_idx][col_idx]).strip()
                    if val and val not in parts: parts.append(val)
            composite_headers.append(" ".join(parts).upper())

        # If classification not yet determined by sheet name, check column contents
        if not any(kw in sheet_lower for kw in visitor_kws + organik_kws):
            header_str = " ".join(composite_headers)
            if any(k in header_str for k in ['VISITOR', 'TAMU', 'GUEST', 'TUJUAN', 'PURPOSE', 'BUSINESS', 'SUPPLIER']):
                is_tamu_sheet = True
            elif any(k in header_str for k in ['KITAS', 'RPTKA', 'NPTKA']):
                is_tamu_sheet = False

        # Col mapping
        def find_idx(keywords):
            for idx, h in enumerate(composite_headers):
                if any(k in h for k in keywords): return idx
            return -1

        idx_map = {
            "name": find_idx(["NAMA", "NAME", "姓名"]),
            "warga": find_idx(["WARGA", "NEGARA", "NATIONALITY", "国籍", "COUNTRY"]),
            "jabatan": find_idx(["JABATAN", "POSITION", "职位", "TUJUAN", "PURPOSE", "DEPART"]),
            "nptka": find_idx(["NPTKA", "RPTKA", "NOTIFIKASI", "NOTIF"]),
            "pp": find_idx(["PASPOR", "PASSPORT", "护照"]),
            "visa": find_idx(["KODE VISA", "TIPE VISA", "VISA STATUS", "签证", "INDEX"]),
            "kitas": find_idx(["KITAS", "ITAS", "PERMIT", "STAY", "工作签"]),
            "exp": -1
        }
        # Exp date is usually near KITAS/VISA
        for idx, h in enumerate(composite_headers):
            if any(k in h for k in ["EXP", "MASA", "BERLAKU", "VALIDITY"]) and any(k in h for k in ["KITAS", "ITAS", "VISA", "STAY", "签"]):
                idx_map["exp"] = idx; break

        current_keterangan = ""
        for r_idx in range(header_end + 1, len(raw_grid)):
            row = raw_grid[r_idx]
            if not any(str(c).strip() for c in row): continue
            
            row_text = " ".join([str(c).strip() for c in row if c])
            # Check for pemisah row
            if len([c for c in row if str(c).strip()]) == 1 and not any(ch.isdigit() for ch in str(row_text)[:3]):
                current_keterangan = str(row_text)
                continue

            name_val = str(row[idx_map["name"]]).strip() if idx_map["name"] >= 0 and idx_map["name"] < len(row) else ""
            if not name_val or name_val.upper() in ["NAMA", "NAME", "姓名"] or not any(ch.isalpha() or ord(ch) > 127 for ch in name_val):
                continue

            no_str = "".join(ch for ch in str(row[0]) if ch.isdigit())
            no_urut = int(no_str) if no_str else len(all_pekerja) + len(all_tamu) + 1

            record = {
                "no_urut": no_urut,
                "nama": name_val,
                "warga_negara": normalize_kewarganegaraan(str(row[idx_map["warga"]]).strip() if idx_map["warga"] >= 0 else ""),
                "jabatan": normalize_jabatan(str(row[idx_map["jabatan"]]).strip() if idx_map["jabatan"] >= 0 else ""),
                "no_notifikasi_nptka": str(row[idx_map["nptka"]]).strip() if idx_map["nptka"] >= 0 else "",
                "pp_no": str(row[idx_map["pp"]]).strip() if idx_map["pp"] >= 0 else "",
                "kode_visa": str(row[idx_map["visa"]]).strip() if idx_map["visa"] >= 0 else "",
                "kitas_no": str(row[idx_map["kitas"]]).strip() if idx_map["kitas"] >= 0 else "",
                "kitas_exp_date": str(row[idx_map["exp"]]).strip() if idx_map["exp"] >= 0 else "",
                "keterangan": current_keterangan
            }

            # Rule 2: Final fallback based on individual row data if still unsure
            if not any(kw in sheet_lower for kw in visitor_kws + organik_kws):
                row_all_text = " ".join([str(c) for c in row if c]).upper()
                if any(k in row_all_text for k in ['B211', 'BUSINESS', 'VISITOR', 'VFR', 'SUPPLIER']):
                    all_tamu.append(record)
                    continue

            if is_tamu_sheet:
                all_tamu.append(record)
            else:
                all_pekerja.append(record)

    return {
        "filename": filename,
        "batch_name": filename.rsplit('.', 1)[0],
        "pages": len(sheet_previews),
        "tka_pekerja": all_pekerja,
        "tka_tamu_asing": all_tamu,
        "warnings": [],
        "sheet_previews": sheet_previews,
    }
