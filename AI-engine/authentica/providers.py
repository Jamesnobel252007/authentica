from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any


class OCRProvider(ABC):
    @abstractmethod
    def extract(self, image_path: Path, page: int) -> dict[str, Any]: ...


class ClassificationProvider(ABC):
    @abstractmethod
    def classify(self, ocr_pages: list[dict[str, Any]]) -> dict[str, Any]: ...


class LLMProvider(ABC):
    """Optional narrative provider. It receives evidence only, never the input file."""
    @abstractmethod
    def explain(self, evidence: dict[str, Any]) -> str: ...
