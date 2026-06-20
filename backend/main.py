from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api import backtest, stocks, export, strategies

app = FastAPI(title="Backtest Engine API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(backtest.router)
app.include_router(stocks.router)
app.include_router(export.router)
app.include_router(strategies.router)

@app.get("/api/health")
def health_check():
    return {"status": "ok", "db": "connected"}
