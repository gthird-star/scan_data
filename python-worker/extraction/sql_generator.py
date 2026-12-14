def generate_sql_dump(parsed_data: dict) -> str:
    """Generate SQL script dari parsed extraction result untuk export/backup."""
    lines = []
    batch_id = parsed_data.get('batch_id', '00000000-0000-0000-0000-000000000000')
    
    # Schema
    lines.append("-- ===== SCHEMA =====\n")
    lines.append("""CREATE TABLE IF NOT EXISTS tka_pekerja (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL,
    no_urut INT NOT NULL,
    nama VARCHAR(120) NOT NULL,
    tempat_lahir VARCHAR(80),
    tgl_lahir DATE,
    jenis_kelamin CHAR(1),
    alamat_domisili TEXT,
    warga_negara VARCHAR(60),
    pp_no VARCHAR(30) NOT NULL,
    pp_exp_date DATE,
    notifikasi_exp_imta VARCHAR(30),
    no_notifikasi_nptka VARCHAR(50),
    jabatan VARCHAR(120),
    kitas_no VARCHAR(40),
    kitas_exp_date DATE,
    kantor_imigrasi VARCHAR(80),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(batch_id, pp_no)
);\n""")
    
    lines.append("""CREATE TABLE IF NOT EXISTS tka_tamu_asing (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL,
    no_urut INT NOT NULL,
    nama VARCHAR(120) NOT NULL,
    tempat_lahir VARCHAR(80),
    tgl_lahir DATE,
    jenis_kelamin CHAR(1),
    alamat_domisili TEXT,
    warga_negara VARCHAR(60),
    pp_no VARCHAR(30) NOT NULL,
    pp_exp_date DATE,
    tipe_visa VARCHAR(10),
    stay_permit_number VARCHAR(40),
    tanggal_kedatangan DATE,
    masa_berlaku_visa_itas DATE,
    tujuan_kedatangan VARCHAR(60),
    kantor_imigrasi VARCHAR(80),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(batch_id, stay_permit_number)
);\n""")
    
    # Inserts
    lines.append("-- ===== INSERT DATA =====\n")
    
    if parsed_data.get("tka_pekerja"):
        lines.append("-- TKA Pekerja\n")
        for row in parsed_data["tka_pekerja"]:
            stmt = _build_insert_pekerja(row, batch_id)
            lines.append(stmt)
        lines.append("")
    
    if parsed_data.get("tka_tamu_asing"):
        lines.append("-- TKA Tamu Asing\n")
        for row in parsed_data["tka_tamu_asing"]:
            stmt = _build_insert_tamu(row, batch_id)
            lines.append(stmt)
        lines.append("")
    
    return "\n".join(lines)


def _build_insert_pekerja(row: dict, batch_id: str) -> str:
    """Build INSERT for tka_pekerja."""
    cols = [
        "batch_id", "no_urut", "nama", "tempat_lahir", "tgl_lahir",
        "jenis_kelamin", "alamat_domisili", "warga_negara", "pp_no",
        "pp_exp_date", "notifikasi_exp_imta", "no_notifikasi_nptka",
        "jabatan", "kitas_no", "kitas_exp_date", "kantor_imigrasi"
    ]
    vals = [
        f"'{batch_id}'",
        row.get("no_urut"),
        f"'{_escape_sql(row.get('nama', ''))}'" if row.get("nama") else "NULL",
        f"'{_escape_sql(row.get('tempat_lahir', ''))}'" if row.get("tempat_lahir") else "NULL",
        f"'{row.get('tgl_lahir')}'" if row.get("tgl_lahir") else "NULL",
        f"'{row.get('jenis_kelamin')}'" if row.get("jenis_kelamin") else "NULL",
        f"'{_escape_sql(row.get('alamat_domisili', ''))}'" if row.get("alamat_domisili") else "NULL",
        f"'{_escape_sql(row.get('warga_negara', ''))}'" if row.get("warga_negara") else "NULL",
        f"'{row.get('pp_no')}'" if row.get("pp_no") else "NULL",
        f"'{row.get('pp_exp_date')}'" if row.get("pp_exp_date") else "NULL",
        f"'{row.get('notifikasi_exp_imta')}'" if row.get("notifikasi_exp_imta") else "NULL",
        f"'{row.get('no_notifikasi_nptka')}'" if row.get("no_notifikasi_nptka") else "NULL",
        f"'{_escape_sql(row.get('jabatan', ''))}'" if row.get("jabatan") else "NULL",
        f"'{row.get('kitas_no')}'" if row.get("kitas_no") else "NULL",
        f"'{row.get('kitas_exp_date')}'" if row.get("kitas_exp_date") else "NULL",
        f"'{_escape_sql(row.get('kantor_imigrasi', ''))}'" if row.get("kantor_imigrasi") else "NULL",
    ]
    col_str = ", ".join(cols)
    val_str = ", ".join(str(v) for v in vals)
    return f"INSERT INTO tka_pekerja ({col_str}) VALUES ({val_str});"


def _build_insert_tamu(row: dict, batch_id: str) -> str:
    """Build INSERT for tka_tamu_asing."""
    cols = [
        "batch_id", "no_urut", "nama", "tempat_lahir", "tgl_lahir",
        "jenis_kelamin", "alamat_domisili", "warga_negara", "pp_no",
        "pp_exp_date", "tipe_visa", "stay_permit_number", "tanggal_kedatangan",
        "masa_berlaku_visa_itas", "tujuan_kedatangan", "kantor_imigrasi"
    ]
    vals = [
        f"'{batch_id}'",
        row.get("no_urut"),
        f"'{_escape_sql(row.get('nama', ''))}'" if row.get("nama") else "NULL",
        f"'{_escape_sql(row.get('tempat_lahir', ''))}'" if row.get("tempat_lahir") else "NULL",
        f"'{row.get('tgl_lahir')}'" if row.get("tgl_lahir") else "NULL",
        f"'{row.get('jenis_kelamin')}'" if row.get("jenis_kelamin") else "NULL",
        f"'{_escape_sql(row.get('alamat_domisili', ''))}'" if row.get("alamat_domisili") else "NULL",
        f"'{_escape_sql(row.get('warga_negara', ''))}'" if row.get("warga_negara") else "NULL",
        f"'{row.get('pp_no')}'" if row.get("pp_no") else "NULL",
        f"'{row.get('pp_exp_date')}'" if row.get("pp_exp_date") else "NULL",
        f"'{row.get('tipe_visa')}'" if row.get("tipe_visa") else "NULL",
        f"'{row.get('stay_permit_number')}'" if row.get("stay_permit_number") else "NULL",
        f"'{row.get('tanggal_kedatangan')}'" if row.get("tanggal_kedatangan") else "NULL",
        f"'{row.get('masa_berlaku_visa_itas')}'" if row.get("masa_berlaku_visa_itas") else "NULL",
        f"'{_escape_sql(row.get('tujuan_kedatangan', ''))}'" if row.get("tujuan_kedatangan") else "NULL",
        f"'{_escape_sql(row.get('kantor_imigrasi', ''))}'" if row.get("kantor_imigrasi") else "NULL",
    ]
    col_str = ", ".join(cols)
    val_str = ", ".join(str(v) for v in vals)
    return f"INSERT INTO tka_tamu_asing ({col_str}) VALUES ({val_str});"


def _escape_sql(s: str) -> str:
    """Escape single quotes untuk SQL string."""
    return s.replace("'", "''")
