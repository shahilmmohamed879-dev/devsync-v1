from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.api.code_indexing import router as code_indexing_router


app = FastAPI(
    title="DevSync AI Engine",
    description="Generative AI and project intelligence backend for DevSync",
    version="0.3.0",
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