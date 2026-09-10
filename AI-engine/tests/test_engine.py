from pathlib import Path
from PIL import Image, ImageDraw

from authentica.evaluation import evaluate
from authentica.pipeline import RiskEngine, VerificationPipeline
from authentica.providers import OCRProvider


class StaticOCR(OCRProvider):
    def extract(self, image_path, page):
        return {"status": "AVAILABLE", "page": page, "text": "Invoice INV12345 12/03/2026 100.00", "lines": [], "evidence": [], "elements": [
            {"text": "INV12345", "confidence": .95, "bbox": [1, 1, 20, 10], "line": 1, "block": 1},
            {"text": "12/03/2026", "confidence": .95, "bbox": [1, 20, 20, 10], "line": 2, "block": 1},
            {"text": "100.00", "confidence": .95, "bbox": [1, 40, 20, 10], "line": 3, "block": 1}]}


def test_pipeline_returns_standard_result(tmp_path):
    source = tmp_path / "invoice.png"; image = Image.new("RGB", (200, 100), "white"); ImageDraw.Draw(image).text((5, 5), "Invoice INV12345", fill="black"); image.save(source)
    result = VerificationPipeline(ocr=StaticOCR()).analyze(source)
    assert set(["document", "risk_assessment", "signals", "ai_explanation"]).issubset(result)
    assert result["document"]["type"] == "Invoice"
    assert result["signals"]["template"]["status"] == "NOT_AVAILABLE"


def test_complete_pipeline_with_real_default_components(tmp_path):
    """Exercises preprocessing, OCR fallback, forensics, QR fallback, metadata and risk wiring."""
    source = tmp_path / "sample.png"
    Image.new("RGB", (96, 64), "white").save(source)
    result = VerificationPipeline().analyze(source)
    assert result["document"]["page_count"] == 1
    assert result["signals"]["forensics"][0]["status"] == "AVAILABLE"
    assert "risk_assessment" in result


def test_risk_insufficient_without_ocr():
    signals = {"tamper": {"status": "AVAILABLE", "evidence": []}, "consistency": {"status": "AVAILABLE", "issues": []}, "template": {"status": "NOT_AVAILABLE"}, "qr": {"status": "NOT_AVAILABLE"}, "metadata": {"status": "AVAILABLE", "evidence": []}, "forensics": []}
    result = RiskEngine().assess(signals, [])
    assert result["level"] == "UNVERIFIED / INSUFFICIENT EVIDENCE"


def test_evaluation_metrics():
    value = evaluate([{"label": 1, "risk_assessment": {"score": 90}}, {"label": 0, "risk_assessment": {"score": 10}}])
    assert value["accuracy"] == 1
