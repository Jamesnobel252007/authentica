from __future__ import annotations

from typing import Any


def evaluate(results: list[dict[str, Any]], threshold: float = 60) -> dict[str, float | int | str]:
    """Evaluate labelled pipeline results; labels must be 0 (genuine) or 1 (altered)."""
    if not results:
        return {"status": "NOT_AVAILABLE", "reason": "No labelled evaluation results supplied"}
    pairs = [(int(x["label"]), x["risk_assessment"]["score"] >= threshold) for x in results]
    tp = sum(label == 1 and predicted for label, predicted in pairs)
    tn = sum(label == 0 and not predicted for label, predicted in pairs)
    fp = sum(label == 0 and predicted for label, predicted in pairs)
    fn = sum(label == 1 and not predicted for label, predicted in pairs)
    total = len(pairs)
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    return {"status": "AVAILABLE", "samples": total, "accuracy": (tp + tn) / total,
            "precision": precision, "recall": recall,
            "f1": 2 * precision * recall / (precision + recall) if precision + recall else 0.0,
            "false_positive_rate": fp / (fp + tn) if fp + tn else 0.0,
            "false_negative_rate": fn / (fn + tp) if fn + tp else 0.0}
