from typing import Literal
from pydantic import BaseModel, Field


class SearchDocument(BaseModel):
    id: str
    doc_type: Literal["schedule", "note"] = "schedule"
    title: str
    content: str
    metadata: dict[str, str] = Field(default_factory=dict)


class IndexDocumentsRequest(BaseModel):
    documents: list[SearchDocument]
    replace: bool = False


class IndexDocumentsResponse(BaseModel):
    indexed_count: int
    total_documents: int


class SearchQueryRequest(BaseModel):
    query: str = Field(min_length=1, examples=["лабораторна з баз даних"])
    top_k: int = Field(default=5, ge=1, le=50)
    doc_type: Literal["schedule", "note"] | None = None


class SearchResultItem(BaseModel):
    id: str
    doc_type: str
    title: str
    content: str
    score: float
    metadata: dict[str, str] = Field(default_factory=dict)


class SearchQueryResponse(BaseModel):
    query: str
    results: list[SearchResultItem]
