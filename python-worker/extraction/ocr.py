import io
import os
import subprocess
import cv2
import numpy as np
from PIL import Image
from config import TESSERACT_CMD, RENDER_SCALE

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
    # Adaptive threshold with smaller block size for thin lines
    binary = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 15, 8
    )
    h, w = binary.shape
    
    # Use morphological operations to strengthen lines
    v_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (1, max(30, h // 15)))
    h_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (max(40, w // 15), 1))
    
    v_lines = cv2.morphologyEx(binary, cv2.MORPH_OPEN, v_kernel)
    h_lines = cv2.morphologyEx(binary, cv2.MORPH_OPEN, h_kernel)
    
    # Dilation to close gaps in lines
    v_lines = cv2.dilate(v_lines, cv2.getStructuringElement(cv2.MORPH_RECT, (1, 3)))
    h_lines = cv2.dilate(h_lines, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 1)))

    # Use 15% threshold for better sensitivity to faint/thin lines
    row_proj = (h_lines > 0).astype(np.int32).sum(axis=1)
    ys = _cluster_lines(np.where(row_proj > w * 0.15)[0].tolist(), min_gap=10)
    if len(ys) < 2: return [], []

    table_top, table_bottom = ys[0], ys[-1]
    table_h = max(1, table_bottom - table_top)
    col_proj = (v_lines[table_top:table_bottom, :] > 0).astype(np.int32).sum(axis=0)
    # Reduce min_gap to 6 to avoid merging narrow columns like L/P
    xs = _cluster_lines(np.where(col_proj > table_h * 0.15)[0].tolist(), min_gap=6)
    
    return ys, xs


def extract_table_grid(image) -> list[list[str]]:
    """Detect table grid lines and map OCR text boxes into (row, col) cells."""
    # image is expected to be a PIL Image object
    if not hasattr(image, 'convert'):
        # Safety: If we still get bytes here, it's a bug in the caller
        raise ValueError(f"extract_table_grid expects PIL Image, got {type(image)}")
    
    rgb = np.array(image.convert("RGB"))
    h, w, _ = rgb.shape
    ys, xs = _find_grid(rgb)
    if len(ys) < 2 or len(xs) < 2:
        return []

    # textpage logic removed to fix NameError
    textpage = None


    # Pad table crop to avoid cutting off edge characters
    pad = 25
    tx1, ty1 = max(0, xs[0] - pad), max(0, ys[0] - pad)
    tx2, ty2 = min(w, xs[-1] + pad), min(h, ys[-1] + pad)
    table_crop = rgb[ty1:ty2, tx1:tx2]
    
    # Run OCR (RapidOCR is engine utama)
    detections, _ = _get_rapid_ocr()(table_crop)
    
    n_rows, n_cols = len(ys) - 1, len(xs) - 1
    # grid[r][c] stores list of word-dictionaries
    grid: list[list[list[dict]]] = [[[] for _ in range(n_cols)] for _ in range(n_rows)]

    if detections:
        for box, text, _score in detections:
            # Calculate center and boundaries relative to full image
            box_np = np.array(box)
            bx_min, by_min = box_np[:, 0].min() + tx1, box_np[:, 1].min() + ty1
            bx_max, by_max = box_np[:, 0].max() + tx1, box_np[:, 1].max() + ty1
            cx, cy = (bx_min + bx_max) / 2.0, (by_min + by_max) / 2.0
            
            # Match to row and column with tolerance margin
            r_idx = next((i for i in range(n_rows) if ys[i] - 10 <= cy <= ys[i+1] + 10), None)
            c_idx = next((i for i in range(n_cols) if xs[i] - 12 <= cx <= xs[i+1] + 12), None)
            
            if r_idx is not None and c_idx is not None:
                grid[r_idx][c_idx].append({
                    'cy': cy, 'cx': cx, 'x1': bx_min, 'x2': bx_max, 'text': text.strip()
                })

    rows = []
    for r in range(n_rows):
        if ys[r + 1] - ys[r] < 12: # Minimal row height
            continue
        row_cells = []
        for c in range(n_cols):
            # Special logic for L/P (usually column index 3)
            is_gender_col = (c == 3)
            
            # Hybrid: Try PDF Text layer first for this cell area
            if textpage:
                # pypdfium2 points: 0,0 is bottom-left
                x1_pt = xs[c] * 72 / RENDER_SCALE
                x2_pt = xs[c+1] * 72 / RENDER_SCALE
                # Flip Y: image 0 is top, pdf 0 is bottom
                y1_pt = (h - ys[r+1]) * 72 / RENDER_SCALE
                y2_pt = (h - ys[r]) * 72 / RENDER_SCALE
                
                text_layer = textpage.get_text_bounded(x1_pt, y1_pt, x2_pt, y2_pt).strip()
                if text_layer:
                    # Clean up common PDF extraction artifacts (collapse spaces without wordninja over-splitting)
                    text_layer = " ".join(text_layer.split())
                    row_cells.append(text_layer)
                    continue

            items = grid[r][c]
            if not items:
                # Try L/P special detection if column 3 is empty
                if is_gender_col:
                    gender_text = _extract_single_char_sensitive(rgb, xs[c], ys[r], xs[c+1], ys[r+1])
                    row_cells.append(gender_text)
                else:
                    row_cells.append("")
                continue
                
            # Sort by approximate line (Y) then X
            items.sort(key=lambda x: (round(x['cy'] / 10), x['cx']))
            
            cell_text = ""
            for i, item in enumerate(items):
                if i > 0:
                    cell_text += " "
                cell_text += item['text']
            
            # Clean double spaces
            import re
            cleaned_text = re.sub(r'\s+', ' ', cell_text).strip()
            
            # If this is gender column, validate directly
            if is_gender_col:
                up = cleaned_text.upper()
                if 'L' in up: cleaned_text = 'L'
                elif 'P' in up: cleaned_text = 'P'
                else:
                    # Fallback single char OCR
                    cleaned_text = _extract_single_char_sensitive(rgb, xs[c], ys[r], xs[c+1], ys[r+1])
            
            row_cells.append(cleaned_text)
            
        if any(row_cells):
            rows.append(row_cells)
    return rows


def _extract_single_char_sensitive(full_rgb, x1, y1, x2, y2) -> str:
    """Zoom and process cell to find L or P."""
    try:
        cell = full_rgb[max(0, y1-2):min(full_rgb.shape[0], y2+2), 
                        max(0, x1-2):min(full_rgb.shape[1], x2+2)]
        if cell.size == 0: return ""
        cell = cv2.resize(cell, (0, 0), fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
        cell = cv2.copyMakeBorder(cell, 10, 10, 10, 10, cv2.BORDER_CONSTANT, value=[255, 255, 255])
        res, _ = _get_rapid_ocr()(cell)
        if res:
            text = "".join(r[1] for r in res).upper()
            text = text.replace('1', 'L').replace('I', 'L').replace('|', 'L')
            if 'L' in text: return 'L'
            if 'P' in text: return 'P'
            return text
    except:
        pass
    return ""
