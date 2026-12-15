from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import analytics, events, schedule, search

app = FastAPI(
    title=settings.app_title,
    version=settings.app_version,
    description="ML-мікросервіс для розпізнавання розкладу, обробки подій природною мовою, семантичного пошуку та оцінки навантаження.",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(schedule.router)
app.include_router(events.router)
app.include_router(search.router)
app.include_router(analytics.router)


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}
