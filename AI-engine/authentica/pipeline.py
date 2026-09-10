from __future__ import annotations

import tempfile
import re
from datetime import datetime
from pathlib import Path
from typing import Any

import fitz
from PIL import Image, ImageOps
from pypdf import PdfReader

from .analyzers import HeuristicClassifier, TesseractOCR, extract_fields, image_forensics, qr_analyze
from .models import Evidence, serialise
from .providers import ClassificationProvider, LLMProvider, OCRProvider


class MetadataAnalyzer:
    def analyze(self, source: Path) -> dict[str, Any]:
        if source.suffix.lower() in {".jpg", ".jpeg", ".png", ".tif", ".tiff"}:
            try:
                image = Image.open(source)
                exif = {str(k): str(v) for k, v in image.getexif().items()}
                info = {str(k): str(v) for k, v in image.info.items() if k.lower() not in {"icc_profile", "exif"}}
                properties = {"format": image.format, "dimensions": [image.width, image.height], "mode": image.mode, "orientation": exif.get("274"), "exif": exif, "image_info": info,
                              "filesystem_modified_utc": datetime.fromtimestamp(source.stat().st_mtime).astimezone().isoformat()}
                evidence = [] if exif or info else [Evidence("IMAGE_METADATA_ABSENT", "No embedded EXIF/PNG metadata was found; absence alone is not suspicious.", "info", .2).to_dict()]
                return {"status": "AVAILABLE", "properties": properties, "evidence": evidence}
            except Exception as exc:
                return {"status": "NOT_AVAILABLE", "reason": str(exc), "evidence": []}
        if source.suffix.lower() != ".pdf": return {"status": "NOT_AVAILABLE", "reason": "Unsupported metadata file type", "evidence": []}
        try:
            reader = PdfReader(str(source)); meta = {str(k): str(v) for k, v in (reader.metadata or {}).items()}
            flags = []
            if "/ModDate" in meta and "/CreationDate" in meta and meta["/ModDate"] != meta["/CreationDate"]:
                flags.append(Evidence("PDF_MODIFIED_AFTER_CREATION", "PDF metadata reports a modification time different from creation time", "low", .55).to_dict())
            if not meta:
                flags.append(Evidence("PDF_METADATA_ABSENT", "PDF does not expose standard document metadata", "info", .3).to_dict())
            return {"status": "AVAILABLE", "properties": meta, "encrypted": reader.is_encrypted, "digital_signature": "NOT_VERIFIED", "evidence": flags}
        except Exception as exc:
            return {"status": "NOT_AVAILABLE", "reason": str(exc), "evidence": []}


class ConsistencyEngine:
    def analyze(self, fields: list[dict[str, Any]], qr: dict[str, Any], document_type: str) -> dict[str, Any]:
        issues = []
        identifiers = {str(f["value"]).strip() for f in fields if f["field"] == "document_number"}
        if qr.get("status") == "AVAILABLE" and identifiers:
            for item in qr.get("items", []):
                if item["data"] and re.fullmatch(r"[A-Za-z0-9-]{5,}", item["data"]) and item["data"] not in identifiers:
                    issues.append({"field": "qr_identifier", "expected_value": ", ".join(sorted(identifiers)), "observed_value": item["data"], "reason": "Decoded QR identifier conflicts with extracted visible document identifier", "severity": "medium", "confidence": item.get("confidence", .85)})
        message = "QR comparison skipped because decoding or a comparable visible identifier was unavailable." if qr.get("status") != "AVAILABLE" or not identifiers else "Compared decoded QR identifiers with extracted visible identifiers."
        return {"status": "AVAILABLE", "document_type": document_type, "issues": issues, "evidence": [Evidence("INTERNAL_CHECK_COMPLETE", message, "info", .6).to_dict()]}


class TemplateAnalyzer:
    def analyze(self, page_path: Path, template: Path | None) -> dict[str, Any]:
        if template is None:
            return {"status": "NOT_AVAILABLE", "reason": "No trusted template supplied", "evidence": []}
        try:
            a, b = Image.open(page_path).convert("L"), Image.open(template).convert("L")
            b = b.resize(a.size)
            import numpy as np
            mae = float(np.abs(np.asarray(a, dtype=float) - np.asarray(b, dtype=float)).mean() / 255)
            severity = "high" if mae > .30 else "medium" if mae > .16 else "info"
            evidence = [Evidence("TEMPLATE_LAYOUT_DIFFERENCE", "Pixel-level template difference is indicative; visual review is required.", severity, min(.85, mae + .3), 1, details={"normalized_mean_absolute_difference": round(mae, 4)}).to_dict()]
            return {"status": "AVAILABLE", "comparison": {"normalized_mean_absolute_difference": round(mae, 4)}, "evidence": evidence}
        except Exception as exc:
            return {"status": "NOT_AVAILABLE", "reason": str(exc), "evidence": []}


class RiskEngine:
    default_weights = {"tamper": .30, "consistency": .20, "template": .15, "qr": .15, "metadata": .05, "forensics": .15}
    def __init__(self, weights: dict[str, float] | None = None): self.weights = weights or self.default_weights
    def assess(self, signals: dict[str, Any], ocr_pages: list[dict[str, Any]]) -> dict[str, Any]:
        severity_points = {"low": .25, "medium": .55, "high": .85, "critical": 1.0}
        groups = {"tamper": signals["tamper"].get("evidence", []), "consistency": signals["consistency"].get("issues", []), "template": signals["template"].get("evidence", []), "qr": signals["qr"].get("evidence", []), "metadata": signals["metadata"].get("evidence", []), "forensics": [e for f in signals["forensics"] for e in f.get("evidence", [])]}
        contributions, available = [], []
        for name, items in groups.items():
            raw_signal = signals.get(name, {})
            unavailable = isinstance(raw_signal, dict) and raw_signal.get("status") == "NOT_AVAILABLE"
            if unavailable: continue
            available.append(name)
            intensity = max((severity_points.get(x.get("severity"), 0) * x.get("confidence", 0) for x in items), default=0.0)
            points = round(100 * self.weights[name] * intensity, 2)
            if points: contributions.append({"signal": name, "points": points, "reason": items[0].get("message", items[0].get("reason", "Evidence finding"))})
        ocr_conf = [e["confidence"] for p in ocr_pages for e in p.get("elements", [])]
        coverage = len(available) / len(groups)
        confidence = round(min(.95, .2 + .5 * coverage + .3 * (sum(ocr_conf) / len(ocr_conf) if ocr_conf else 0)), 3)
        if len(available) < 3 or not ocr_conf:
            return {"score": 0, "level": "UNVERIFIED / INSUFFICIENT EVIDENCE", "verification_status": "UNVERIFIED", "confidence": confidence, "contributions": contributions}
        score = min(100, round(sum(x["points"] for x in contributions)))
        limited = any((isinstance(signals.get(k), dict) and signals[k].get("status") == "NOT_AVAILABLE") for k in ("template", "qr", "metadata"))
        level = ("LOW RISK / LIMITED EVIDENCE" if limited else "LOW RISK") if score < 30 else "MEDIUM RISK" if score < 60 else "HIGH RISK" if score < 80 else "VERY HIGH RISK"
        return {"score": score, "level": level, "verification_status": "LIMITED_EVIDENCE" if limited else "ANALYZED_NOT_VERIFIED", "confidence": confidence, "contributions": contributions}


class VerificationPipeline:
    def __init__(self, ocr: OCRProvider | None = None, classifier: ClassificationProvider | None = None, llm: LLMProvider | None = None, weights: dict[str, float] | None = None):
        self.ocr, self.classifier, self.llm = ocr or TesseractOCR(), classifier or HeuristicClassifier(), llm
        self.metadata, self.template, self.consistency, self.risk = MetadataAnalyzer(), TemplateAnalyzer(), ConsistencyEngine(), RiskEngine(weights)
    def analyze(self, document: str | Path, template: str | Path | None = None) -> dict[str, Any]:
        source = Path(document)
        if not source.exists() or source.suffix.lower() not in {".pdf", ".png", ".jpg", ".jpeg", ".tif", ".tiff"}:
            raise ValueError("Input must be an existing PDF, PNG, JPG/JPEG, TIFF")
        with tempfile.TemporaryDirectory(prefix="authentica_") as tmp:
            root = Path(tmp); pages, operations = self._preprocess(source, root)
            ocr_pages = [self.ocr.extract(p, i + 1) for i, p in enumerate(pages)]
            classification = self.classifier.classify(ocr_pages)
            fields = extract_fields(ocr_pages, classification["document_type"])
            forensics = [image_forensics(p, i + 1) for i, p in enumerate(pages)]
            qr = self._merge_qr([qr_analyze(p, i + 1, fields) for i, p in enumerate(pages)])
            signals = {"ocr": {"status": "AVAILABLE", "pages": ocr_pages}, "tamper": self._tamper(forensics), "forensics": forensics, "template": self.template.analyze(pages[0], Path(template) if template else None), "qr": qr, "metadata": self.metadata.analyze(source), "consistency": self.consistency.analyze(fields, qr, classification["document_type"])}
            risk = self.risk.assess(signals, ocr_pages)
            passed = []
            if any(p.get("status") == "AVAILABLE" for p in ocr_pages): passed.append("OCR completed with spatial text evidence.")
            if not signals["tamper"]["suspicious_regions"]: passed.append("Forensic analysis completed with no suspicious regions detected.")
            failed = [x["reason"] for x in signals["consistency"]["issues"]]
            result = {"document": {"type": classification["document_type"], "classification_confidence": classification["confidence"], "page_count": len(pages), "file_type": source.suffix.lower(), "preprocessing_operations": operations}, "risk_assessment": risk, "verification_summary": self._summary(risk), "signals": signals, "extracted_fields": fields, "suspicious_regions": [r for f in forensics for r in f["suspicious_regions"]], "key_findings": risk["contributions"], "passed_checks": passed, "failed_checks": failed, "warnings": self._warnings(signals), "recommended_action": "HUMAN REVIEW REQUIRED" if risk["verification_status"] != "ANALYZED_NOT_VERIFIED" or risk["level"] not in {"LOW RISK"} else "No high-risk evidence found; retain normal verification controls.", "ai_explanation": ""}
            result["ai_explanation"] = self.llm.explain(serialise(result)) if self.llm else self._explain(result)
            return serialise(result)
    def _preprocess(self, source: Path, root: Path) -> tuple[list[Path], list[str]]:
        operations = ["original preserved; analysis uses temporary rendered/normalized copies"]
        if source.suffix.lower() == ".pdf":
            pdf = fitz.open(source); paths = []
            for i, page in enumerate(pdf):
                path = root / f"page-{i+1}.png"; page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False).save(path); paths.append(path)
            return paths, operations + ["rendered PDF pages at 2x scale"]
        image = ImageOps.exif_transpose(Image.open(source)).convert("RGB"); path = root / "page-1.png"; image.save(path); return [path], operations + ["normalized EXIF orientation"]
    @staticmethod
    def _merge_qr(items: list[dict[str, Any]]) -> dict[str, Any]:
        return {"status": "AVAILABLE" if any(x["status"] == "AVAILABLE" for x in items) else "NOT_AVAILABLE", "items": [v for x in items for v in x.get("items", [])], "evidence": [v for x in items for v in x.get("evidence", [])]}
    @staticmethod
    def _tamper(forensics: list[dict[str, Any]]) -> dict[str, Any]:
        regions = [r for x in forensics for r in x["suspicious_regions"]]; evidence = [e for x in forensics for e in x["evidence"]]
        return {"status": "AVAILABLE", "tamper_score": min(100, round(sum(r["confidence"] * 30 for r in regions))), "confidence": max((r["confidence"] for r in regions), default=0.0), "indicators": evidence, "evidence": evidence, "suspicious_regions": regions}
    @staticmethod
    def _summary(risk: dict[str, Any]) -> str: return f"Suspicion score {risk['score']}/100: {risk['level']}. Verification status: {risk['verification_status']}. Evidence confidence: {risk['confidence']:.2f}."
    @staticmethod
    def _warnings(signals: dict[str, Any]) -> list[str]: return [f"{name}: {data.get('reason', 'not available')}" for name, data in signals.items() if isinstance(data, dict) and data.get("status") == "NOT_AVAILABLE"]
    @staticmethod
    def _explain(result: dict[str, Any]) -> str:
        s = result["signals"]; parts = [f"The document was classified as {result['document']['type']} (confidence {result['document']['classification_confidence']:.2f})."]
        parts.append("OCR extracted text with bounding boxes." if s["ocr"]["pages"] and s["ocr"]["pages"][0].get("status") == "AVAILABLE" else "OCR was unavailable.")
        parts.append("Forensic analysis found no suspicious regions." if not result["suspicious_regions"] else f"Forensic analysis found {len(result['suspicious_regions'])} suspicious region(s).")
        for name, label in (("qr", "QR verification"), ("metadata", "metadata analysis"), ("template", "template comparison")):
            if s[name].get("status") == "NOT_AVAILABLE": parts.append(f"{label.capitalize()} was unavailable: {s[name].get('reason', 'required dependency or reference not available')}.")
        parts.append(f"The final status is {result['risk_assessment']['level']} because the score reflects detected suspicion, while unavailable checks leave verification incomplete.")
        return " ".join(parts)
