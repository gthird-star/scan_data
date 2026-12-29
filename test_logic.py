import re

def parse_row_robust(h_row, row_vals):
    # Map header indices dynamically by exact or substring matching
    col_map = {}
    for i, h in enumerate(h_row):
        h_clean = " ".join(h.upper().split())
        if any(k in h_clean for k in ["NAMA", "NAME", "姓名"]): col_map["nama"] = i
        elif any(k in h_clean for k in ["WARGA", "NEGARA", "NATIONALITY", "国籍"]): col_map["warga_negara"] = i
        elif any(k in h_clean for k in ["JABATAN", "POSITION", "职位", "TUJUAN", "PURPOSE"]): col_map["jabatan"] = i
        elif any(k in h_clean for k in ["NPTKA", "RPTKA", "NOTIFIKASI"]): col_map["no_nptka"] = i
        elif any(k in h_clean for k in ["PASPOR", "PASSPORT", "护照"]): col_map["pp_no"] = i
        elif any(k in h_clean for k in ["KODE VISA", "TIPE VISA", "VISA TYPE", "VISA STATUS", "签证"]): col_map["kode_visa"] = i
        elif any(k in h_clean for k in ["KITAS", "ITAS", "PERMIT", "STAY", "工作签"]): col_map["kitas_no"] = i
        elif any(k in h_clean for k in ["MASA", "BERLAKU", "VALIDITY", "EXP"]): col_map["masa_berlaku"] = i
        elif any(k in h_clean for k in ["KETERANGAN", "REMARK", "NOTE", "CATATAN"]): col_map["keterangan"] = i

    row_ext = row_vals + [""] * (max(20, len(row_vals)) - len(row_vals))

    def get_val(key):
        idx = col_map.get(key)
        if idx is not None and idx < len(row_ext):
            return row_ext[idx].strip()
        return ""

    nama = get_val("nama")
    warga_negara = get_val("warga_negara")
    jabatan = get_val("jabatan")
    no_nptka = get_val("no_nptka")
    pp_no = get_val("pp_no")
    kode_visa = get_val("kode_visa")
    kitas_no = get_val("kitas_no")
    masa_berlaku = get_val("masa_berlaku")
    keterangan = get_val("keterangan")

    # --- GENERAL POST-MAPPING VALIDATION & AUTO-CORRECTION (REGEX BASED) ---
    # 1. If warga_negara is empty or pp_no is actually a country name (e.g. ZIMBABWE, AMERIKA SERIKAT), fix swap
    country_keywords = ["ZIMBABWE", "AMERIKA", "SERIKAT", "JERMAN", "AFRIKA", "SELATAN", "AUSTRALIA", "INDIA", "KANADA", "CHINA", "JEPANG", "KOREA", "MALAYSIA", "SINGAPURA", "TAIWAN"]
    
    if not warga_negara and any(ck in pp_no.upper() for ck in country_keywords):
        warga_negara = pp_no
        pp_no = ""

    # If pp_no contains country name and warga_negara is empty
    if any(ck in pp_no.upper() for ck in country_keywords) and not warga_negara:
        warga_negara = pp_no
        pp_no = kode_visa # shift back

    # 2. If no_nptka is empty or keterangan contains RPTKA/SK/PK pattern (e.g. B.3/... or containing PK / RPTKA / year 202x)
    if not no_nptka and (re.search(r'(PK|\bB\.?3\b|RPTKA|202[0-9])', keterangan, re.IGNORECASE)):
        no_nptka = keterangan
        keterangan = ""

    # 3. If kode_visa looks like passport number (6-9 alphanumeric or digits without visa format like C4JN4CFJM, GN498478, 567489431) and pp_no is empty or looks like country
    if not pp_no or any(ck in pp_no.upper() for ck in country_keywords):
        if len(kode_visa) >= 6 and (re.match(r'^[A-Z0-9]{6,10}$', kode_visa) or kode_visa.isdigit()):
            if not pp_no or any(ck in pp_no.upper() for ck in country_keywords):
                if any(ck in pp_no.upper() for ck in country_keywords) and not warga_negara:
                    warga_negara = pp_no
                pp_no = kode_visa
                kode_visa = ""

    # 4. If any field matches "12 BULAN" or "X BULAN" or similar duration, put in masa_berlaku
    for val_name, val_val in [("no_nptka", no_nptka), ("kode_visa", kode_visa), ("kitas_no", kitas_no), ("keterangan", keterangan)]:
        if re.search(r'^\d+\s*BULAN$', val_val, re.IGNORECASE):
            masa_berlaku = val_val
            if val_name == "no_nptka": no_nptka = ""
            elif val_name == "kode_visa": kode_visa = ""
            elif val_name == "kitas_no": kitas_no = ""
            elif val_name == "keterangan": keterangan = ""

    return {
        "nama": nama,
        "warga_negara": warga_negara,
        "jabatan": jabatan,
        "no_notifikasi_nptka": no_nptka,
        "pp_no": pp_no,
        "kode_visa": kode_visa,
        "kitas_no": kitas_no,
        "kitas_exp_date": masa_berlaku,
        "keterangan": keterangan
    }

# Test with row values from Table on Page 2
h_row = ['NO', 'NAMA', 'TEMPATITGLLAHIR', 'L', 'LOKASI', 'WARGA NEGARA', 'PP NO', 'PPEXPDATE', 'NOTIFIKASIEXP DATE(IMTA)', 'NO.NOTIFIKASINPTKA', 'JABATAN', 'KITASNO', 'EXPDATE', 'KANTORIMIGRASI']
sample_row = ['1', 'BLESSEDMAPURISA', 'GUTU/19-07-1982', '', 'BUKITTELAGAGOLF', 'ZIMBABWE', 'GN498478', '15-Dec-31', '12BULAN', 'B.3/118101/PK.04.01/IX/2025', 'SUPERINTENDENT', '2C2C2C22C1008113-B', '3-Oct-26', 'KANTOR']
print(parse_row_robust(h_row, sample_row))
