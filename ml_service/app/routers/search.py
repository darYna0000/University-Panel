from fastapi import APIRouter

from app.schemas.search import (
    IndexDocumentsRequest,
    IndexDocumentsResponse,
    SearchQueryRequest,
    SearchQueryResponse,
    SearchResultItem,
)
from app.services.vector_search import VectorSearchService

router = APIRouter(prefix="/api/ml/search", tags=["Semantic Search"])

vector_search_service = VectorSearchService()


@router.post(
    "/index",
    response_model=IndexDocumentsResponse,
    summary="Проіндексувати розклад та нотатки у векторному сховищі",
)
def index_documents(payload: IndexDocumentsRequest) -> IndexDocumentsResponse:
    docs = [doc.model_dump() for doc in payload.documents]
    indexed_count = vector_search_service.index_documents(docs, replace=payload.replace)
    return IndexDocumentsResponse(
        indexed_count=indexed_count,
        total_documents=len(vector_search_service.documents),
    )


@router.post(
    "/query",
    response_model=SearchQueryResponse,
    summary="Семантичний пошук по розкладу та нотатках",
)
def query_documents(payload: SearchQueryRequest) -> SearchQueryResponse:
    matches = vector_search_service.search(
        query=payload.query,
        top_k=payload.top_k,
        doc_type=payload.doc_type,
    )
    results = [
        SearchResultItem(
            id=doc.id,
            doc_type=doc.doc_type,
            title=doc.title,
            content=doc.content,
            score=score,
            metadata=doc.metadata,
        )
        for doc, score in matches
    ]
    return SearchQueryResponse(query=payload.query, results=results)
