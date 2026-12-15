import json
from dataclasses import asdict
from pathlib import Path

from app.config import settings
from app.services.ocr_service import OCRService, RawOCRBox

SUPPORTED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".pdf"}


def normalize_image_file(image_path: Path, output_dir: Path, max_width: int = 2000) -> list[Path]:
    from PIL import Image, ImageOps

    output_dir.mkdir(parents=True, exist_ok=True)
    saved_paths: list[Path] = []

    if image_path.suffix.lower() == ".pdf":
        import pypdfium2 as pdfium

        pdf = pdfium.PdfDocument(str(image_path))
        for page_index in range(len(pdf)):
            pil_image = pdf[page_index].render(scale=settings.pdf_render_scale).to_pil().convert("RGB")
            if pil_image.width > max_width:
                ratio = max_width / pil_image.width
                pil_image = pil_image.resize((max_width, int(pil_image.height * ratio)))
            target = output_dir / f"{image_path.stem}_page_{page_index + 1}.png"
            pil_image.save(target, format="PNG")
            saved_paths.append(target)
        return saved_paths

    pil_image = ImageOps.exif_transpose(Image.open(image_path)).convert("RGB")
    if pil_image.width > max_width:
        ratio = max_width / pil_image.width
        pil_image = pil_image.resize((max_width, int(pil_image.height * ratio)))
    target = output_dir / f"{image_path.stem}.png"
    pil_image.save(target, format="PNG")
    saved_paths.append(target)
    return saved_paths


def build_dataset_manifest(
    raw_dir: str | Path = settings.dataset_raw_dir,
    processed_dir: str | Path = settings.dataset_processed_dir,
    val_ratio: float = 0.2,
    run_ocr: bool = False,
) -> dict:
    raw_path = Path(raw_dir)
    out_path = Path(processed_dir)
    images_dir = out_path / "images"
    annotations_dir = out_path / "annotations"
    images_dir.mkdir(parents=True, exist_ok=True)
    annotations_dir.mkdir(parents=True, exist_ok=True)

    source_files = sorted(
        path for path in raw_path.iterdir() if path.is_file() and path.suffix.lower() in SUPPORTED_EXTENSIONS
    ) if raw_path.exists() else []

    ocr_service = OCRService() if run_ocr else None
    samples = []

    for index, source_file in enumerate(source_files):
        split = "val" if index < max(1, int(len(source_files) * val_ratio)) and len(source_files) >= 5 else "train"
        page_images = normalize_image_file(source_file, images_dir)
        for page_path in page_images:
            boxes: list[RawOCRBox] = []
            if ocr_service is not None:
                boxes, _ = ocr_service.extract_boxes(page_path.read_bytes(), page_path.name)

            annotation_file = annotations_dir / f"{page_path.stem}.json"
            annotation_payload = {
                "image": str(page_path),
                "source_file": source_file.name,
                "split": split,
                "ocr_boxes": [asdict(box) for box in boxes],
                "expected_events": [],
            }
            annotation_file.write_text(json.dumps(annotation_payload, ensure_ascii=False, indent=2), encoding="utf-8")
            samples.append(
                {
                    "id": page_path.stem,
                    "source_file": source_file.name,
                    "image": str(page_path),
                    "annotation": str(annotation_file),
                    "split": split,
                }
            )

    manifest = {
        "total_sources": len(source_files),
        "total_pages": len(samples),
        "samples": samples,
    }
    manifest_file = out_path / "manifest.json"
    manifest_file.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return manifest
