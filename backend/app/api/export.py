import io
import csv
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from datetime import datetime

from app.db.connection import get_db
from app.db.models import BacktestRun

router = APIRouter(prefix="/api/backtest", tags=["Export"])

@router.get("/{run_id}/export/csv")
def export_csv(run_id: int, db: Session = Depends(get_db)):
    run = db.get(BacktestRun, run_id)
    if not run or not run.config or 'results' not in run.config:
        raise HTTPException(404, "Run results not found")
        
    eq_curve = run.config['results'].get('equity_curve', [])
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["date", "portfolio_value", "benchmark_value"])
    
    for row in eq_curve:
        writer.writerow([row.get("date"), row.get("value"), row.get("benchmark")])
        
    output.seek(0)
    
    date_str = run.created_at.strftime("%Y%m%d") if run.created_at else "export"
    filename = f"backtest_{run_id}_{date_str}.csv"
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/{run_id}/export/portfolio-log")
def export_portfolio_log(run_id: int, db: Session = Depends(get_db)):
    run = db.get(BacktestRun, run_id)
    if not run or not run.config or 'results' not in run.config:
        raise HTTPException(404, "Run results not found")
        
    logs = run.config['results'].get('portfolio_logs', [])
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["rebalance_date", "ticker", "weight", "period_return"])
    
    for log in logs:
        reb_date = log.get("rebalance_date")
        for h in log.get("holdings", []):
            writer.writerow([reb_date, h.get("ticker"), h.get("weight"), h.get("period_return")])
            
    output.seek(0)
    
    date_str = run.created_at.strftime("%Y%m%d") if run.created_at else "export"
    filename = f"portfolio_log_{run_id}_{date_str}.csv"
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
