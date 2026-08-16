import contextlib
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.routers.athletes import router as athletes_router
from app.routers.baseline import router as baseline_router
from app.routers.sideline import router as sideline_router
from app.routers.demo import router as demo_router

@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    # Create DB tables
    Base.metadata.create_all(bind=engine)
    yield
    # Cleanup on shutdown if needed

app = FastAPI(
    title="SidelineBox API", 
    description="Multimodal Sideline Neurological Baseline & Acute Telemetry Tracker",
    version="1.0.0",
    lifespan=lifespan
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"], # Vite dev server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(athletes_router)
app.include_router(baseline_router)
app.include_router(sideline_router)
app.include_router(demo_router)

@app.get("/")
def read_root():
    return {"message": "SidelineBox API is running"}
