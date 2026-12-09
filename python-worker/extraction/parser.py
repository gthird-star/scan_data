from extraction.validator import clean_gender, normalize_date, split_birth_info


def _is_header_row(row: list[str]) -> bool:
    joined = " ".join(row).upper()
    return "NAMA" in joined and ("WARGA" in joined or "TEMPAT" in joined)


def _detect_table_type(header_row: list[str]) -> str | None:
    joined = " ".join(header_row).upper()
    if "KITAS" in joined or "NPTKA" in joined or "JABATAN" in joined:
        return "tka_pekerja"
    if "STAY PERMIT" in joined or "TIPE VISA" in joined or "TUJUAN" in joined:
        return "tka_tamu_asing"
    return None


def parse_tables(pages_tables: list[list[list[str]]]) -> dict:
    tka_pekerja: list[dict] = []
    tka_tamu_asing: list[dict] = []
    warnings: list[str] = []

    for page_idx, rows in enumerate(pages_tables, start=1):
        if not rows:
            continue
        header_idx = next((i for i, r in enumerate(rows) if _is_header_row(r)), None)
        if header_idx is None:
            continue

        table_type = _detect_table_type(rows[header_idx])
        if not table_type:
            warnings.append(f"Halaman {page_idx}: header tabel tidak dikenali")
            continue

        for row_idx, row in enumerate(rows[header_idx + 1 :], start=1):
            if len(row) < 14:
                warnings.append(f"Halaman {page_idx}: baris skipped (kolom={len(row)})")
                continue

            no_str = "".join(ch for ch in row[0] if ch.isdigit())
            no_urut = int(no_str) if no_str else row_idx
            tempat_lahir, tgl_lahir, err_birth = split_birth_info(row[2])
            pp_exp_date, err_pp = normalize_date(row[7])
            if err_birth:
                warnings.append(f"{table_type} no {no_urut or row[1]}: {err_birth}")
            if err_pp:
                warnings.append(f"{table_type} no {no_urut or row[1]} pp_exp: {err_pp}")

            base = {
                "no_urut": no_urut,
                "nama": row[1],
                "tempat_lahir": tempat_lahir,
                "tgl_lahir": tgl_lahir or row[2],
                "jenis_kelamin": clean_gender(row[3]),
                "alamat_domisili": row[4],
                "warga_negara": row[5],
                "pp_no": row[6],
                "pp_exp_date": pp_exp_date or row[7],
            }

            if table_type == "tka_pekerja":
                kitas_exp_date, err_kitas = normalize_date(row[12])
                if err_kitas:
                    warnings.append(f"tka_pekerja no {no_urut or row[1]} kitas_exp: {err_kitas}")
                base.update(
                    {
                        "notifikasi_exp_imta": row[8],
                        "no_notifikasi_nptka": row[9],
                        "jabatan": row[10],
                        "kitas_no": row[11],
                        "kitas_exp_date": kitas_exp_date or row[12],
                        "kantor_imigrasi": row[13],
                    }
                )
                tka_pekerja.append(base)
            else:
                tgl_datang, err_datang = normalize_date(row[10])
                visa_exp, err_visa = normalize_date(row[11])
                if err_datang:
                    warnings.append(f"tka_tamu_asing no {no_urut or row[1]} kedatangan: {err_datang}")
                if err_visa:
                    warnings.append(f"tka_tamu_asing no {no_urut or row[1]} visa_exp: {err_visa}")
                base.update(
                    {
                        "tipe_visa": row[8],
                        "stay_permit_number": row[9],
                        "tanggal_kedatangan": tgl_datang or row[10],
                        "masa_berlaku_visa_itas": visa_exp or row[11],
                        "tujuan_kedatangan": row[12],
                        "kantor_imigrasi": row[13],
                    }
                )
                tka_tamu_asing.append(base)

    return {
        "tka_pekerja": tka_pekerja,
        "tka_tamu_asing": tka_tamu_asing,
        "warnings": warnings,
    }
