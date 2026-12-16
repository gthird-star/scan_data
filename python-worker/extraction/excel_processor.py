import io
import datetime
import openpyxl
import re
import pandas as pd
from extraction.parser import parse_tables
from extraction.normalizer import normalize_kewarganegaraan, normalize_jabatan

def process_excel(file_bytes: bytes, filename: str) -> dict:
    """
    Generic multi-row header & sub-header Excel/CSV processor.
    - Handles .xlsx, .xls, and .csv formats.
    - Filters out residual header rows, summary/footer/signature rows, and empty rows.
    - Normalizes dates, numbers, nationality, and position.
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
                
                # Unmerge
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
        'no', 'nama', 'kebangsaan', 'warga negara', 'negara', 'paspor', 'passport', 
        'jabatan', 'rptka', 'itas', 'kitas', 'imta', 'jenis kelamin', 'tempat lahir', 
        'tanggal lahir', 'tgl lahir', 'alamat', 'visa', 'stay permit', 'kedatangan', 
        'kantor imigrasi', 'tujuan', 'notifikasi', 'nptka',
        '护照', '国籍', '姓名', '性别', '出生', '职位', '签证'
    ]

    for sheet_name, raw_grid in raw_grids.items():
        if not raw_grid: continue
        
        # Extract period cleanly from sheet name if possible
        if not detected_period and any(c.isdigit() for c in sheet_name):
            detected_period = sheet_name.strip()

        # Deduplicate merged cells per title row when extracting company name & period
        for row in raw_grid[:10]:
            unique_cells = []
            seen_lower = set()
            for c in row:
                c_str = str(c).strip()
                if c_str and c_str.lower() not in seen_lower:
                    seen_lower.add(c_str.lower())
                    unique_cells.append(c_str)
            
            row_unique_str = " ".join(unique_cells).upper()
            
            if not detected_company:
                match = re.search(r'(?:PT|CV)\s+([A-Z0-9\s]{3,})', row_unique_str)
                if match:
                    comp_raw = match.group(0).strip()
                    detected_company = comp_raw[:80] # Max 80 chars
            
            if not detected_period:
                # Look for month/year in title row
                months_pat = r'(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|\b[0-9]{4}\b)'
                m_match = re.search(months_pat, row_unique_str, re.IGNORECASE)
                if m_match:
                    detected_period = m_match.group(0).strip()

        sheet_previews[sheet_name] = raw_grid

        # 3. Dynamic Multi-Row Header Detection
        header_start = -1
        for i, row in enumerate(raw_grid[:25]):
            row_text = " ".join([str(c).lower() for c in row if c])
            matches = sum(1 for kw in header_keywords if kw in row_text)
            if matches >= 2:
                header_start = i
                break

        if header_start == -1:
            for i, row in enumerate(raw_grid[:25]):
                if any(k in " ".join([str(c).lower() for c in row if c]) for k in ['nama', 'name', '姓名']):
                    header_start = i
                    break
        if header_start == -1: continue

        # Determine header_end dynamically
        header_end = header_start
        sub_indicators = ['nomor', 'no', 'nama', 'name', 'negara', 'nationality', 'terbit', 'berlaku', 'berakhir', 'mulai', 'selesai', 'l/p', 'gender', 'tanggal', 'tgl', 'paspor', 'passport', 'jabatan', 'position', '护照', '国籍', '姓名', '性别']
        for offset in [1, 2, 3]:
            next_idx = header_start + offset
            if next_idx < len(raw_grid):
                nxt_text = " ".join([str(c).lower() for c in raw_grid[next_idx] if c])
                if any(ind in nxt_text for ind in sub_indicators) or sum(1 for kw in header_keywords if kw in nxt_text) >= 1:
                    header_end = next_idx
                else: break

        # Build composite headers
        num_cols = max(len(r) for r in raw_grid)
        composite_headers = []
        for col_idx in range(num_cols):
            parts = []
            for r_idx in range(header_start, header_end + 1):
                if r_idx < len(raw_grid) and col_idx < len(raw_grid[r_idx]):
                    val = str(raw_grid[r_idx][col_idx]).strip()
                    if val and val not in parts: parts.append(val)
            composite_headers.append(" ".join(parts))

        # 4. Bilingual / Trilingual Column Mapping (ID, EN, Mandarin)
        col_map = {}
        for idx, h in enumerate(composite_headers):
            h_up = h.upper()
            if not h_up: continue
            
            h_clean = re.sub(r'[^\w\s/]', ' ', h_up)
            h_clean = " ".join(h_clean.split())

            if (any(k in h_clean for k in ["NAMA", "NAME"]) or "姓名" in h) and 1 not in col_map: 
                col_map[1] = idx
            elif (any(k in h_clean for k in ["TEMPAT", "LAHIR", "BIRTH", "DATE OF BIRTH"]) or any(k in h for k in ["出生", "生日"])) and 2 not in col_map: 
                col_map[2] = idx
            elif (any(k in h_clean for k in ["L/P", "LIP", "GENDER", "SEX", "KELAMIN"]) or "性别" in h) and 3 not in col_map: 
                col_map[3] = idx
            elif (any(k in h_clean for k in ["KEBANGSAAN", "WARGA", "NEGARA", "NATIONALITY"]) or "国籍" in h) and 5 not in col_map: 
                col_map[5] = idx
            elif "PASPOR" in h_clean or "PASSPORT" in h_clean or "护照" in h:
                if any(k in h_clean for k in ["EXP", "MASA", "BERLAKU", "AKHIR", "VALIDITY", "DATE"]): col_map[7] = idx
                else: col_map[6] = idx
            elif "RPTKA" in h_clean or "IMTA" in h_clean: 
                col_map[8] = idx
            elif "NPTKA" in h_clean: 
                col_map[9] = idx
            elif (any(k in h_clean for k in ["JABATAN", "POSITION", "TITLE", "JOB"]) or "职位" in h) and 10 not in col_map: 
                col_map[10] = idx
            elif any(k in h_clean for k in ["KITAS", "ITAS", "STAY PERMIT"]):
                if any(k in h_clean for k in ["EXP", "MASA", "BERLAKU", "AKHIR", "VALIDITY"]): col_map[12] = idx
                else: col_map[11] = idx
            elif any(k in h_clean for k in ["ALAMAT", "DOMISILI", "ADDRESS"]): 
                col_map[4] = idx
            elif "IMIGRASI" in h_clean or "IMMIGRATION" in h_clean: 
                col_map[13] = idx

        # Rule 1: Sheet-level classification priority over filename
        sheet_lower = sheet_name.lower()
        is_tamu_sheet = False
        
        visitor_keywords = ['visitor', 'tamu', 'supplier', 'vendor', 'guest', 'voa', 'b211', 'kunjungan', 'business visa']
        organik_keywords = ['work visa', 'organik', 'organic', 'tka', 'itas', 'kitas', 'rptka', 'employee', 'karyawan', 'pekerja']
        
        if any(kw in sheet_lower for kw in visitor_keywords):
            is_tamu_sheet = True
        elif any(kw in sheet_lower for kw in organik_keywords):
            is_tamu_sheet = False
        else:
            is_tamu_sheet = any('VISA' in h.upper() or 'STAY PERMIT' in h.upper() or 'VISITOR' in h.upper() for h in composite_headers)
        
        # 5. Row Filtering & Parsing
        for r_idx in range(header_end + 1, len(raw_grid)):
            row = raw_grid[r_idx]
            if not any(str(cell).strip() for cell in row): continue
            
            row_text_lower = " ".join([str(c).lower() for c in row if c])
            if any(term in row_text_lower for term in ['visitor', 'tamu asing', 'tenaga kerja asing pendatang', 'guest']):
                is_tamu_sheet = True; continue

            skip_terms = ['total', 'jumlah', 'rekap', 'grand total', 'subtotal', 'mengetahui', 'hormat kami', 'direktur', 'hrd', 'manager', 'tanggal :', 'catatan :', 'note :']
            if any(term in row_text_lower for term in skip_terms): continue

            name_val = str(row[col_map[1]]).strip() if 1 in col_map and col_map[1] < len(row) else (str(row[1]).strip() if len(row) > 1 else "")
            if not name_val or name_val.lower() in ['nama', 'nama lengkap', 'full name', 'name', '姓名'] or not any(ch.isalpha() or ord(ch) > 127 for ch in name_val): continue

            # Construct record
            no_urut_str = "".join(ch for ch in str(row[0]) if ch.isdigit())
            no_urut = int(no_urut_str) if no_urut_str else len(all_pekerja) + len(all_tamu) + 1

            gender_raw = str(row[col_map[3]]).strip() if 3 in col_map and col_map[3] < len(row) else ""
            gender_val = "L"
            g_upper = gender_raw.upper()
            if '女' in gender_raw or 'FEMALE' in g_upper or g_upper == 'F' or g_upper == 'PEREMPUAN':
                gender_val = "P"
            elif '男' in gender_raw or 'MALE' in g_upper or g_upper == 'M' or g_upper == 'LAKI':
                gender_val = "L"

            rec = {
                "no_urut": no_urut,
                "nama": name_val,
                "tempat_lahir": str(row[col_map[2]]).strip() if 2 in col_map and col_map[2] < len(row) else "",
                "tgl_lahir": "",
                "jenis_kelamin": gender_val,
                "alamat_domisili": str(row[col_map[4]]).strip() if 4 in col_map and col_map[4] < len(row) else "",
                "warga_negara": normalize_kewarganegaraan(str(row[col_map[5]]).strip() if 5 in col_map and col_map[5] < len(row) else ""),
                "pp_no": str(row[col_map[6]]).strip() if 6 in col_map and col_map[6] < len(row) else "",
                "pp_exp_date": str(row[col_map[7]]).strip() if 7 in col_map and col_map[7] < len(row) else "",
            }

            if is_tamu_sheet:
                rec.update({
                    "tipe_visa": "",
                    "stay_permit_number": str(row[col_map[11]]).strip() if 11 in col_map and col_map[11] < len(row) else "",
                    "tanggal_kedatangan": "",
                    "masa_berlaku_visa_itas": str(row[col_map[12]]).strip() if 12 in col_map and col_map[12] < len(row) else "",
                    "tujuan_kedatangan": normalize_jabatan(str(row[col_map[10]]).strip() if 10 in col_map and col_map[10] < len(row) else ""),
                    "kantor_imigrasi": str(row[col_map[13]]).strip() if 13 in col_map and col_map[13] < len(row) else "",
                })
                all_tamu.append(rec)
            else:
                rec.update({
                    "notifikasi_exp_imta": str(row[col_map[8]]).strip() if 8 in col_map and col_map[8] < len(row) else "",
                    "no_notifikasi_nptka": str(row[col_map[9]]).strip() if 9 in col_map and col_map[9] < len(row) else "",
                    "jabatan": normalize_jabatan(str(row[col_map[10]]).strip() if 10 in col_map and col_map[10] < len(row) else ""),
                    "kitas_no": str(row[col_map[11]]).strip() if 11 in col_map and col_map[11] < len(row) else "",
                    "kitas_exp_date": str(row[col_map[12]]).strip() if 12 in col_map and col_map[12] < len(row) else "",
                    "kantor_imigrasi": str(row[col_map[13]]).strip() if 13 in col_map and col_map[13] < len(row) else "",
                    "kantor_imigrasi": str(row[col_map[13]]).strip() if 13 in col_map and col_map[13] < len(row) else "",
                })
                all_pekerja.append(rec)

    # Fallback/extract period from filename if not found in sheets
    if not detected_period and filename:
        fn_lower = filename.lower()
        months_list = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember']
        for m in months_list:
            if m in fn_lower:
                # check year too
                y_match = re.search(r'\b(202[4-7])\b', filename)
                detected_period = f"{m.capitalize()} {y_match.group(1)}" if y_match else m.capitalize()
                break

    final_batch_name = " ".join([p for p in [detected_company, detected_period] if p]) or filename.rsplit('.', 1)[0]

    return {
        "filename": filename,
        "batch_name": final_batch_name,
        "pages": len(sheet_previews),
        "tka_pekerja": all_pekerja,
        "tka_tamu_asing": all_tamu,
        "warnings": [],
        "sheet_previews": sheet_previews,
    }
