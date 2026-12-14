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


def test_extract_invalid_pdf():
    client = TestClient(app)
    bad = client.post("/extract", files={"file": ("bad.pdf", b"not-a-pdf", "application/pdf")})
    assert bad.status_code == 400


def test_api_health():
    client = TestClient(app)
    r = client.get("/health")
    assert r.status_code == 200 and r.json() == {"status": "ok"}


if __name__ == "__main__":
    test_validators()
    test_api_health()
    test_extract_invalid_pdf()
    print("ALL PYTHON WORKER CHECKS PASSED")
