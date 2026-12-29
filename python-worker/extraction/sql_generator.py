def generate_sql_dump(parsed_data: dict) -> str:
    """Generate SQL script dari parsed extraction result locked to 10 columns."""
    lines = []
    batch_id = parsed_data.get('batch_id', '00000000-0000-0000-0000-000000000000')
    
    schema = """ (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL,
    no_urut INT NOT NULL,
    nama VARCHAR(120) NOT NULL,
    warga_negara VARCHAR(60),
    jabatan VARCHAR(120),
    no_notifikasi_nptka VARCHAR(50),
    pp_no VARCHAR(30) NOT NULL,
    kode_visa VARCHAR(30),
    kitas_no VARCHAR(50),
    kitas_exp_date VARCHAR(50),
    keterangan TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(batch_id, pp_no)
);"""

    lines.append("-- ===== SCHEMA =====")
    lines.append(f"CREATE TABLE IF NOT EXISTS tka_pekerja{schema}")
    lines.append(f"CREATE TABLE IF NOT EXISTS tka_tamu_asing{schema}\n")
    
    lines.append("-- ===== INSERT DATA =====")
    
    def build_insert(table, rows):
        if not rows: return
        lines.append(f"-- {table}")
        cols = ["batch_id", "no_urut", "nama", "warga_negara", "jabatan", "no_notifikasi_nptka", "pp_no", "kode_visa", "kitas_no", "kitas_exp_date", "keterangan"]
        for row in rows:
            vals = [
                f"'{batch_id}'",
                row.get("no_urut", 0),
                f"'{_esc(row.get('nama'))}'" if row.get('nama') else "NULL",
                f"'{_esc(row.get('warga_negara'))}'" if row.get('warga_negara') else "NULL",
                f"'{_esc(row.get('jabatan'))}'" if row.get('jabatan') else "NULL",
                f"'{_esc(row.get('no_notifikasi_nptka'))}'" if row.get('no_notifikasi_nptka') else "NULL",
                f"'{_esc(row.get('pp_no'))}'" if row.get('pp_no') else "NULL",
                f"'{_esc(row.get('kode_visa'))}'" if row.get('kode_visa') else "NULL",
                f"'{_esc(row.get('kitas_no'))}'" if row.get('kitas_no') else "NULL",
                f"'{_esc(row.get('kitas_exp_date'))}'" if row.get('kitas_exp_date') else "NULL",
                f"'{_esc(row.get('keterangan'))}'" if row.get('keterangan') else "NULL",
            ]
            lines.append(f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({', '.join(map(str, vals))});")
        lines.append("")

    build_insert("tka_pekerja", parsed_data.get("tka_pekerja"))
    build_insert("tka_tamu_asing", parsed_data.get("tka_tamu_asing"))
    
    return "\n".join(lines)

def _esc(s):
    return str(s).replace("'", "''") if s else ""
