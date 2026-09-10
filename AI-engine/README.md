# Authentica analysis engine

An evidence-first, local Python engine for PDFs and images. It never calls an LLM to decide authenticity; the risk score is derived from independent structured signals. An LLM can only summarize the already-calculated evidence through a replaceable `LLMProvider`.

## Install

```powershell
cd outputs/authentica-engine
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[vision,test]"
```

`pytesseract` also needs the native Tesseract executable on `PATH`; `pyzbar` needs a native ZBar runtime. If either is unavailable, the engine emits structured `NOT_AVAILABLE` findings rather than fabricated output.

## Run

```powershell
authentica-analyze path\to\document.pdf --output result.json
authentica-analyze path\to\document.jpg --template trusted_template.png
python -m pytest -q
```

The command writes exactly one standardized JSON result. Originals are opened read-only; rendered PDF pages and analysis maps only exist in a temporary directory during the run.

## Capabilities and limits

PDF metadata, page rendering, image preprocessing, OCR (when Tesseract is available), QR/barcode decoding (when ZBar is available), ELA, noise/edge anomaly evidence, copy-move candidates, PDF structural flags, invoice/date consistency, template comparison, and deterministic risk calculation are implemented. Image forensics is indicative—not proof of alteration. No issuer or digital-signature trust is claimed without external trust-chain validation.

## Evaluation

Use `authentica.evaluation.evaluate(results)` with labelled result dictionaries (`label: 0` genuine / `1` altered, and `risk_assessment.score`). It reports accuracy, precision, recall, F1, false-positive rate, and false-negative rate. Metrics are only meaningful with real labelled documents.
