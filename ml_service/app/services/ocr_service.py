import io
from dataclasses import dataclass
from typing import Any

from app.config import settings


@dataclass
class RawOCRBox:
    text: str
    confidence: float
    x1: float
    y1: float
    x2: float
    y2: float
    page: int = 1


class OCRService:
    def __init__(self, lang: str = settings.ocr_lang) -> None:
        self.lang = lang
        self._engine: Any = None

    def _get_engine(self) -> Any:
        if self._engine is None:
            from paddleocr import PaddleOCR

            self._engine = PaddleOCR(use_angle_cls=True, lang=self.lang, show_log=False)
        return self._engine

    def _load_pages_from_bytes(self, file_bytes: bytes, filename: str) -> list[Any]:
        from PIL import Image, ImageOps

        lower_name = filename.lower()
        if lower_name.endswith(".pdf"):
            import pypdfium2 as pdfium

            pdf = pdfium.PdfDocument(file_bytes)
            pages = []
            for index in range(len(pdf)):
                page = pdf[index]
                bitmap = page.render(scale=settings.pdf_render_scale)
                pages.append(bitmap.to_pil().convert("RGB"))
            return pages

        image = Image.open(io.BytesIO(file_bytes))
        image = ImageOps.exif_transpose(image).convert("RGB")
        return [image]

    def extract_boxes(self, file_bytes: bytes, filename: str) -> tuple[list[RawOCRBox], int]:
        import numpy as np

        pages = self._load_pages_from_bytes(file_bytes, filename)
        engine = self._get_engine()
        all_boxes: list[RawOCRBox] = []

        for page_index, pil_image in enumerate(pages, start=1):
            image_array = np.array(pil_image)
            result = engine.ocr(image_array, cls=True)
            if not result:
                continue

            lines = result[0] if isinstance(result[0], list) else result
            for line in lines or []:
                if not line or len(line) < 2:
                    continue
                polygon, text_info = line[0], line[1]
                text = str(text_info[0]).strip()
                confidence = float(text_info[1])
                if not text:
                    continue
                xs = [float(point[0]) for point in polygon]
                ys = [float(point[1]) for point in polygon]
                all_boxes.append(
                    RawOCRBox(
                        text=text,
                        confidence=round(min(max(confidence, 0.0), 1.0), 4),
                        x1=min(xs),
                        y1=min(ys),
                        x2=max(xs),
                        y2=max(ys),
                        page=page_index,
                    )
                )

        return all_boxes, len(pages)
