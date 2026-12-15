import hashlib
import math
import re
from dataclasses import dataclass, field

from app.config import settings


@dataclass
class IndexedDoc:
    id: str
    doc_type: str
    title: str
    content: str
    metadata: dict[str, str] = field(default_factory=dict)
    vector: list[float] = field(default_factory=list)


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    return round(max(min(dot, 1.0), -1.0), 4)


def fallback_embed_text(text: str, dim: int = settings.embedding_dim) -> list[float]:
    vector = [0.0] * dim
    cleaned = re.sub(r"[^a-zа-яіїєґ0-9\s]+", " ", text.lower())
    words = [w for w in cleaned.split() if w]

    features: list[tuple[str, float]] = []
    for word in words:
        features.append((f"w:{word}", 1.6))
        padded = f"<{word}>"
        for i in range(len(padded) - 2):
            features.append((f"c:{padded[i : i + 3]}", 1.0))

    for feature, weight in features:
        digest = hashlib.blake2b(feature.encode("utf-8"), digest_size=8).digest()
        index = int.from_bytes(digest[:4], "little") % dim
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        vector[index] += sign * weight

    norm = math.sqrt(sum(v * v for v in vector))
    if norm > 0:
        vector = [v / norm for v in vector]
    return vector


class VectorSearchService:
    def __init__(self, use_transformer: bool = True) -> None:
        self.use_transformer = use_transformer
        self._model = None
        self._transformer_checked = False
        self.documents: dict[str, IndexedDoc] = {}

    def _get_transformer(self):
        if not self.use_transformer:
            return None
        if not self._transformer_checked:
            self._transformer_checked = True
            try:
                from sentence_transformers import SentenceTransformer

                self._model = SentenceTransformer(settings.embedding_model_name)
            except Exception:
                self._model = None
        return self._model

    def embed(self, text: str) -> list[float]:
        model = self._get_transformer()
        if model is not None:
            vec = model.encode(text, normalize_embeddings=True)
            return [float(x) for x in vec]
        return fallback_embed_text(text)

    def index_documents(self, docs: list[dict], replace: bool = False) -> int:
        if replace:
            self.documents.clear()

        for doc in docs:
            combined_text = f"{doc['title']} {doc['content']}"
            vector = self.embed(combined_text)
            self.documents[doc["id"]] = IndexedDoc(
                id=doc["id"],
                doc_type=doc.get("doc_type", "schedule"),
                title=doc["title"],
                content=doc["content"],
                metadata=doc.get("metadata", {}),
                vector=vector,
            )
        return len(docs)

    def search(self, query: str, top_k: int = 5, doc_type: str | None = None) -> list[tuple[IndexedDoc, float]]:
        if not self.documents:
            return []
        query_vec = self.embed(query)
        scored: list[tuple[IndexedDoc, float]] = []

        for doc in self.documents.values():
            if doc_type and doc.doc_type != doc_type:
                continue
            score = cosine_similarity(query_vec, doc.vector)
            scored.append((doc, score))

        scored.sort(key=lambda item: item[1], reverse=True)
        return scored[:top_k]
