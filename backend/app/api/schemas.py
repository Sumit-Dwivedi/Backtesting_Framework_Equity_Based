from datetime import date
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field, field_validator

class RankingCriteria(BaseModel):
    field: str
    direction: str = "desc"
    weight: float = 1.0

class BacktestConfig(BaseModel):
    run_name: str = "My Backtest"
    start_date: str
    end_date: str
    initial_capital: float = 1000000.0
    rebalance_frequency: str = "monthly"
    portfolio_size: int = Field(ge=1, le=100)
    position_sizing: str = "equal"
    metric_weight_field: Optional[str] = None
    filters: Dict[str, float] = {}
    ranking: List[RankingCriteria] = []

    @field_validator('end_date')
    @classmethod
    def validate_date_range(cls, v: str, info):
        start_date_str = info.data.get('start_date')
        if start_date_str:
            from datetime import datetime
            sd = datetime.strptime(start_date_str, "%Y-%m-%d").date()
            ed = datetime.strptime(v, "%Y-%m-%d").date()
            if (ed - sd).days < 365:
                raise ValueError("Date range must be at least 1 year")
        return v
