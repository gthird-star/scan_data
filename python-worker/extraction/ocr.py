import io
import os
import subprocess
import cv2
import numpy as np
from PIL import Image
from config import TESSERACT_CMD

_rapid_ocr = None


def _get_rapid_ocr():
    global _rapid_ocr
    if _rapid_ocr is None:
        from rapidocr_onnxruntime import RapidOCR

        _rapid_ocr = RapidOCR()
    return _rapid_ocr


def _has_tesseract() -> bool:
    return bool(TESSERACT_CMD and os.path.exists(TESSERACT_CMD))


def _ocr_cell_tesseract(image: Image.Image, psm: str = "6") -> str:
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    res = subprocess.run(
        [TESSERACT_CMD, "stdin", "stdout", "--psm", psm],
        input=buf.getvalue(),
        capture_output=True,
        check=True,
    )
    return " ".join(res.stdout.decode("utf-8", errors="ignore").split())


def _cluster_lines(coords: list[int], min_gap: int = 12) -> list[int]:
    if not coords:
        return []
    coords = sorted(coords)
    clusters = [[coords[0]]]
    for c in coords[1:]:
        if c - clusters[-1][-1] <= min_gap:
            clusters[-1].append(c)
        else:
            clusters.append([c])
    return [int(sum(cl) / len(cl)) for cl in clusters]


def _find_grid(rgb: np.ndarray) -> tuple[list[int], list[int]]:
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    binary = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 15, 10
    )
    h, w = binary.shape
    horiz_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (max(40, w // 12), 1))
    vert_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (1, max(30, h // 12)))

    horiz_lines = cv2.morphologyEx(binary, cv2.MORPH_OPEN, horiz_kernel)
    vert_lines = cv2.morphologyEx(binary, cv2.MORPH_OPEN, vert_kernel)

    row_proj = (horiz_lines > 0).sum(axis=1)
    ys = _cluster_lines(np.where(row_proj > w * 0.40)[0].tolist(), min_gap=15)
    if len(ys) < 2:
        return [], []

    table_top, table_bottom = ys[0], ys[-1]
    table_h = max(1, table_bottom - table_top)
    col_proj = (vert_lines[table_top:table_bottom, :] > 0).sum(axis=0)
    xs = _cluster_lines(np.where(col_proj > table_h * 0.40)[0].tolist(), min_gap=15)
    return ys, xs


def extract_table_grid(image: Image.Image) -> list[list[str]]:
    """Detect table grid lines and map OCR text boxes into (row, col) cells."""
    rgb = np.array(image.convert("RGB"))
    ys, xs = _find_grid(rgb)
    if len(ys) < 2 or len(xs) < 2:
        return []

    if _has_tesseract():
        rows: list[list[str]] = []
        for r in range(len(ys) - 1):
            y1, y2 = ys[r] + 3, ys[r + 1] - 3
            if y2 - y1 < 12:
                continue
            row_cells: list[str] = []
            for c in range(len(xs) - 1):
                x1, x2 = xs[c] + 3, xs[c + 1] - 3
                if x2 - x1 < 8:
                    row_cells.append("")
                    continue
                psm = "7" if (x2 - x1) < 120 else "6"
                row_cells.append(_ocr_cell_tesseract(Image.fromarray(rgb[y1:y2, x1:x2]), psm=psm))
            if any(row_cells):
                rows.append(row_cells)
        return rows

    # Single-pass RapidOCR over table crop (fast: 1 call per page instead of per cell)
    tx1, ty1, tx2, ty2 = xs[0], ys[0], xs[-1], ys[-1]
    table_crop = rgb[ty1:ty2, tx1:tx2]
    detections, _ = _get_rapid_ocr()(table_crop)

    n_rows = len(ys) - 1
    n_cols = len(xs) - 1
    grid: list[list[list[tuple[float, float, str]]]] = [
        [[] for _ in range(n_cols)] for _ in range(n_rows)
    ]

    if detections:
        for box, text, _score in detections:
            cx = sum(pt[0] for pt in box) / 4.0 + tx1
            cy = sum(pt[1] for pt in box) / 4.0 + ty1
            r_idx = next((r for r in range(n_rows) if ys[r] <= cy <= ys[r + 1]), None)
            c_idx = next((c for c in range(n_cols) if xs[c] <= cx <= xs[c + 1]), None)
            if r_idx is not None and c_idx is not None:
                grid[r_idx][c_idx].append((cy, cx, text.strip()))

    rows = []
    for r in range(n_rows):
        if ys[r + 1] - ys[r] < 18:
            continue
        row_cells = []
        for c in range(n_cols):
            items = sorted(grid[r][c], key=lambda item: (round(item[0] / 12), item[1]))
            row_cells.append(" ".join(t for _, _, t in items).strip())
        if any(row_cells):
            rows.append(row_cells)
    return rows
