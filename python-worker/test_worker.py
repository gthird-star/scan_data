import pathlib
from fastapi.testclient import TestClient
from extraction.validator import clean_gender, normalize_date, split_birth_info
from main import app


def test_validators():
    assert normalize_date("15-Dec-31") == ("2031-12-15", None)
    assert normalize_date("3-0ct-26") == ("2026-10-03", None)
    assert normalize_date("29-10- 1966") == ("1966-10-29", None)
    assert normalize_date("2/15/2033") == ("2033-02-15", None)
    assert split_birth_info("GUTU / 19-07-1982") == ("GUTU", "1982-07-19", None)
    assert clean_gender("l") == "L"
    assert clean_gender("P.") == "P"


def test_api_health_and_reject_invalid_file():
    client = TestClient(app)
    r = client.get("/health")
    assert r.status_code == 200 and r.json() == {"status": "ok"}

    bad = client.post("/extract", files={"file": ("bad.pdf", b"not-a-pdf", "application/pdf")})
    assert bad.status_code == 400


def test_extract_sample_pdf_if_present():
    sample = pathlib.Path(
        r"D:\Website Ujicoba\Maganghub Project\Data Extractor\Documents\Laporan Bulanan TKA PTFI untuk Administrator KEK Gresik - September 2026.pdf"
    )
    if not sample.exists():
        print("SKIP sample PDF test (file not found)")
        return
    client = TestClient(app)
    with sample.open("rb") as f:
        r = client.post("/extract", files={"file": (sample.name, f, "application/pdf")})
    assert r.status_code == 200, r.text
    data = r.json()
    assert len(data["tka_pekerja"]) == 13, f"Expected 13, got {len(data['tka_pekerja'])}"
    assert len(data["tka_tamu_asing"]) == 6, f"Expected 6, got {len(data['tka_tamu_asing'])}"
    assert data["warnings"] == [], f"Unexpected warnings: {data['warnings']}"


if __name__ == "__main__":
    test_validators()
    test_api_health_and_reject_invalid_file()
    test_extract_sample_pdf_if_present()
    print("ALL PYTHON WORKER CHECKS PASSED")
