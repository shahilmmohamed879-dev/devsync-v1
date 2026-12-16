from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.api.code_indexing import router as code_indexing_router
from app.api.code_search import router as code_search_router
from app.api.code_rag import router as code_rag_router
from app.api.code_impact import router as code_impact_router
from app.api.memory import router as memory_router
from app.api.memory_analysis import router as memory_analysis_router
from app.api.memory_embeddings import router as memory_embeddings_router
from app.api.memory_search import router as memory_search_router


app = FastAPI(
    title="DevSync AI Engine",
    description="Generative AI and project intelligence backend for DevSync",
    version="0.8.0",
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(router)
app.include_router(code_indexing_router)
app.include_router(code_search_router)
app.include_router(code_rag_router)
app.include_router(code_impact_router)
app.include_router(memory_router)
app.include_router(memory_analysis_router)
app.include_router(memory_embeddings_router)
app.include_router(memory_search_router)


@app.get("/")
def root():
    return {
        "message": "DevSync AI Engine is running",
        "status": "healthy",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "DevSync AI Engine",
    }