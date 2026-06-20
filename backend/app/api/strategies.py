from fastapi import APIRouter
from app.core.prebuilt_strategies import PREBUILT_STRATEGIES

router = APIRouter(prefix="/api/strategies", tags=["Strategies"])

@router.get("/prebuilt")
def get_prebuilt_strategies():
    return PREBUILT_STRATEGIES
