from dataclasses import dataclass, field


@dataclass
class Settings:
    app_title: str = "University Schedule ML API"
    app_version: str = "1.0.0"
    ocr_lang: str = "uk"
    max_upload_bytes: int = 15 * 1024 * 1024
    pdf_render_scale: float = 2.0
    dataset_raw_dir: str = "data/raw"
    dataset_processed_dir: str = "data/processed"
    embedding_model_name: str = "paraphrase-multilingual-MiniLM-L12-v2"
    embedding_dim: int = 128
    pair_times: dict[int, str] = field(
        default_factory=lambda: {
            1: "08:30 - 09:50",
            2: "10:05 - 11:25",
            3: "11:40 - 13:00",
            4: "13:15 - 14:35",
            5: "14:50 - 16:10",
            6: "16:25 - 17:45",
            7: "18:00 - 19:20",
        }
    )


settings = Settings()
