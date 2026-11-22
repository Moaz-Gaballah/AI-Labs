from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api_routes import router

app = FastAPI(title="Intro. to AI lab 2")

app.include_router(router)

# Frontend is decoupled (separate Vite dev server, default port 5173), so
# CORS has to be opened up for local dev. Adjust/lock this down for
# deployment.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {"status": "Ok"}
