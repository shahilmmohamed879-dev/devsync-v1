from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="DevSync AI Engine",
    description="Generative AI backend for DevSync",
    version="0.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {
        "message": "DevSync AI Engine is running",
        "status": "healthy"
    }

@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "DevSync AI Engine"
    }