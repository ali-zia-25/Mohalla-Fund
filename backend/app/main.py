"""Mohalla Fund backend — Phase 1 (Auth, Blocks, Households, Users, Registrations, Guardian admin).

Run with:
    uvicorn app.main:app --reload --port 8000

See README.md (in the project root) for full setup and testing instructions.
"""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from .database import Base, SessionLocal, engine
from .routers import auth, disputes, guardian, issues, milestones, projects, public, registrations
from .seed import seed_all

app = FastAPI(title="Mohalla Fund API", version="0.1.0")

# The frontend's axios client sends `withCredentials: true` (cookies), so
# CORS must allow credentials, and allow_origins can NOT be "*" when
# credentials are allowed — it must be the exact frontend origin(s).
FRONTEND_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://mohalla-fund.vercel.app",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---- Error shape matching the frontend's mapAxiosError expectations ----
# (src/services/rest/client.ts reads error.response.data.detail as a
# string, and error.response.data.errors as a field-name -> message map.)

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": str(exc.detail)})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors: dict[str, str] = {}
    for err in exc.errors():
        loc = err["loc"][-1] if err["loc"] else "field"
        errors[str(loc)] = err["msg"]
    return JSONResponse(
        status_code=422,
        content={"detail": "Validation failed. Check the highlighted fields.", "errors": errors},
    )


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_all(db)
    finally:
        db.close()


@app.get("/api/v1/health")
def health():
    return {"status": "ok"}


app.include_router(auth.router, prefix="/api/v1")
app.include_router(registrations.router, prefix="/api/v1")
app.include_router(guardian.router, prefix="/api/v1")
app.include_router(issues.router, prefix="/api/v1")
app.include_router(projects.router, prefix="/api/v1")
app.include_router(milestones.router, prefix="/api/v1")
app.include_router(disputes.router, prefix="/api/v1")
app.include_router(public.router, prefix="/api/v1")
