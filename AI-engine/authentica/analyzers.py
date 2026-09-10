from __future__ import annotations

import math
import re
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageChops, ImageFilter, ImageOps

from .models import Evidence
from .providers import ClassificationProvider, OCRProvider


class TesseractOCR(OCRProvider):
    def extract(self, image_path: Path, page: int) -> dict[str, Any]:
        try:
            import pytesseract
            data = pytesseract.image_to_data(Image.open(image_path), output_type=pytesseract.Output.DICT)
        except Exception as exc:
            return {"status": "NOT_AVAILABLE", "page": page, "text": "", "elements": [],
                    "evidence": [Evidence("OCR_UNAVAILABLE", "OCR could not run: " + str(exc), "warning").to_dict()]}
        elements, lines = [], {}
        for i, raw in enumerate(data["text"]):
            text = raw.strip()
            confidence = max(0.0, float(data["conf"][i]) / 100)
            if not text or confidence == 0:
                continue
            bbox = [int(data["left"][i]), int(data["top"][i]), int(data["width"][i]), int(data["height"][i])]
            element = {"text": text, "confidence": confidence, "bbox": bbox,
                       "line": int(data["line_num"][i]), "block": int(data["block_num"][i])}
            elements.append(element)
            lines.setdefault((element["block"], element["line"]), []).append(text)
        return {"status": "AVAILABLE", "page": page, "text": " ".join(x["text"] for x in elements),
                "elements": elements, "lines": [" ".join(v) for v in lines.values()], "evidence": []}


class HeuristicClassifier(ClassificationProvider):
    rules = {"Invoice": ("invoice", "subtotal", "tax", "bill to"), "Bank Statement": ("statement", "account number", "opening balance"),
             "Passport": ("passport", "nationality", "place of birth"), "Driver License": ("driver", "licence", "license"),
             "Academic Certificate": ("certificate", "qualification", "degree"), "Insurance Document": ("insurance", "policy number"),
             "Government ID": ("identity", "date of birth", "government")}
    def classify(self, ocr_pages: list[dict[str, Any]]) -> dict[str, Any]:
        text = " ".join(p.get("text", "").lower() for p in ocr_pages)
        if not text:
            return {"document_type": "Unknown / Low confidence", "confidence": 0.0, "evidence": [Evidence("NO_OCR_TEXT", "No OCR text supports classification", "warning").to_dict()]}
        ranked = sorted(((name, sum(term in text for term in terms)) for name, terms in self.rules.items()), key=lambda x: x[1], reverse=True)
        name, hits = ranked[0]
        if not hits:
            return {"document_type": "Unknown / Low confidence", "confidence": 0.2, "evidence": [Evidence("NO_CLASSIFICATION_MATCH", "No document-type rule matched OCR content").to_dict()]}
        return {"document_type": name, "confidence": min(0.92, 0.35 + hits * .2), "evidence": [Evidence("CONTENT_CLASSIFICATION", f"Matched {hits} content markers for {name}", "info", min(.92, .35 + hits * .2)).to_dict()]}


def extract_fields(ocr_pages: list[dict[str, Any]], document_type: str) -> list[dict[str, Any]]:
    patterns = {"document_number": r"\b(?:[A-Z]{1,4}[- ]?)?\d{5,}[A-Z0-9-]*\b", "date": r"\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b", "amount": r"(?:₹|\$|EUR|INR)?\s?\d{1,3}(?:,\d{3})*(?:\.\d{2})"}
    fields = []
    def add(field: str, value: str, page: dict, elements: list[dict], source: str = "ocr_text"):
        value_words = re.findall(r"[A-Za-z0-9]+", value.lower())
        matched = [e for e in elements if re.sub(r"[^a-z0-9]", "", e["text"].lower()) in value_words]
        if not matched: return
        left, top = min(e["bbox"][0] for e in matched), min(e["bbox"][1] for e in matched)
        right, bottom = max(e["bbox"][0]+e["bbox"][2] for e in matched), max(e["bbox"][1]+e["bbox"][3] for e in matched)
        fields.append({"field": field, "value": value, "confidence": round(sum(e["confidence"] for e in matched)/len(matched), 3), "page": page["page"], "bbox": [left, top, right-left, bottom-top], "source": source})
    for page in ocr_pages:
        lines = page.get("lines", [])
        if document_type == "Academic Certificate":
            for line in lines:
                match = re.search(r"(?:course\s+completed\s+by|completed\s+by)\s+(.+)$", line, re.I)
                if match: add("recipient_name", match.group(1).strip(), page, page.get("elements", []), "ocr_line")
                match = re.search(r"\b([A-Z][a-z]{2}\s+\d{1,2},\s+\d{4})\b", line)
                if match: add("completion_date", match.group(1), page, page.get("elements", []), "ocr_line")
                match = re.search(r"\b(\d+\s+hours?(?:\s+\d+\s+minutes?)?|\d+\s+hour(?:\s+\d+\s+minutes?)?|\d+\s+minutes?)\b", line, re.I)
                if match: add("duration", match.group(1), page, page.get("elements", []), "ocr_line")
            # The title is the text block immediately before the completion statement.
            title = " ".join(lines[1:3]).strip() if len(lines) >= 3 and "completed by" in " ".join(lines).lower() else ""
            if title and not title.lower().startswith("course completed"):
                # Restrict to the upper title block so repeated skill words elsewhere do not expand its bbox.
                title_elements = [e for e in page.get("elements", []) if e["bbox"][1] < 350]
                add("course_program_title", title, page, title_elements, "ocr_layout")
            joined = " ".join(lines)
            if re.search(r"linkedin\S*\s+learning", joined, re.I): add("issuing_organization", "LinkedIn Learning", page, page.get("elements", []), "ocr_text")
        for element in page.get("elements", []):
            for field, pattern in patterns.items():
                if re.fullmatch(pattern, element["text"], re.I):
                    fields.append({"field": field, "value": element["text"], "confidence": element["confidence"], "page": page["page"], "bbox": element["bbox"], "source": "ocr_word"})
    return fields


def image_forensics(image_path: Path, page: int) -> dict[str, Any]:
    img = Image.open(image_path).convert("RGB")
    arr = np.asarray(img, dtype=np.float32)
    evidence, regions = [], []
    # ELA is meaningful for JPEG-like lossy inputs; always label it as indicative only.
    quality = 90
    import io
    buffer = io.BytesIO(); img.save(buffer, "JPEG", quality=quality); buffer.seek(0)
    ela = np.asarray(ImageChops.difference(img, Image.open(buffer).convert("RGB")), dtype=np.float32)
    tile = 64; scores = []
    for y in range(0, ela.shape[0], tile):
        for x in range(0, ela.shape[1], tile):
            score = float(ela[y:y+tile, x:x+tile].mean()); scores.append((score, x, y))
    baseline = np.median([x[0] for x in scores]) if scores else 0
    for score, x, y in scores:
        if baseline > 0 and score > baseline * 3 and score > 3:
            confidence = min(.8, (score / (baseline * 5)))
            regions.append({"page": page, "x": x, "y": y, "width": min(tile, img.width-x), "height": min(tile, img.height-y), "indicator": "local compression inconsistency", "severity": "medium", "confidence": round(confidence, 3)})
    if regions:
        evidence.append(Evidence("ELA_OUTLIERS", "ELA identified locally elevated recompression differences; this is not proof of tampering.", "warning", max(r["confidence"] for r in regions), page).to_dict())
    # Noise variance by tiles detects locally abnormal texture.
    gray = arr.mean(axis=2); noise = gray - np.asarray(Image.fromarray(gray.astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)), dtype=np.float32)
    variances = [float(noise[y:y+tile, x:x+tile].var()) for y in range(0, gray.shape[0], tile) for x in range(0, gray.shape[1], tile)]
    return {"status": "AVAILABLE", "page": page, "ela_baseline": round(float(baseline), 3), "noise_variance_median": round(float(np.median(variances)), 3) if variances else None, "suspicious_regions": regions, "evidence": evidence}


def qr_analyze(image_path: Path, page: int, fields: list[dict[str, Any]]) -> dict[str, Any]:
    # OpenCV includes a Windows-compatible QR decoder and does not need ZBar DLLs.
    try:
        import cv2
        image = cv2.imread(str(image_path))
        detector = cv2.QRCodeDetector()
        decoded = []
        ok, values, points, _ = detector.detectAndDecodeMulti(image)
        if ok and points is not None:
            for value, polygon in zip(values, points):
                if value:
                    xs, ys = polygon[:, 0], polygon[:, 1]
                    decoded.append({"type": "QRCODE", "data": value, "page": page, "bbox": [int(xs.min()), int(ys.min()), int(xs.max()-xs.min()), int(ys.max()-ys.min())], "confidence": 0.85})
        if not decoded:
            value, points, _ = detector.detectAndDecode(image)
            if value and points is not None:
                polygon = points[0]; xs, ys = polygon[:, 0], polygon[:, 1]
                decoded.append({"type": "QRCODE", "data": value, "page": page, "bbox": [int(xs.min()), int(ys.min()), int(xs.max()-xs.min()), int(ys.max()-ys.min())], "confidence": 0.85})
    except Exception as exc:
        return {"status": "NOT_AVAILABLE", "items": [], "evidence": [Evidence("QR_DECODER_UNAVAILABLE", "OpenCV QR decoder unavailable: " + str(exc), "warning", page=page).to_dict()]}
    items = decoded
    # pyzbar provides barcode formats (Code 128, EAN, etc.) where its bundled Windows DLL is available.
    try:
        from pyzbar.pyzbar import decode
        for item in decode(Image.open(image_path)):
            data = item.data.decode("utf-8", "replace")
            if not any(x["data"] == data and x["type"] == item.type for x in items):
                items.append({"type": item.type, "data": data, "page": page, "bbox": [item.rect.left, item.rect.top, item.rect.width, item.rect.height], "confidence": 0.85})
    except Exception:
        pass  # OpenCV QR findings remain valid; barcode capability is simply unavailable.
    return {"status": "AVAILABLE", "items": items, "evidence": [Evidence("QR_SCAN_COMPLETE", f"QR/barcode scan completed; {len(items)} code(s) decoded.", "info", .85, page).to_dict()]}
