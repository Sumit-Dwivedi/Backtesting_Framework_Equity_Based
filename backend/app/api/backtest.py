from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select, desc
from datetime import datetime
import traceback

from app.db.connection import get_db
from app.db.models import BacktestRun, BacktestResult
from app.core.engine import BacktestEngine
from app.api.schemas import BacktestConfig

router = APIRouter(prefix="/api/backtest", tags=["Backtest"])

@router.post("/run")
def run_backtest(config: BacktestConfig, db: Session = Depends(get_db)):
    config_dict = config.model_dump()
    
    # create run
    run_entry = BacktestRun(
        run_name=config.run_name,
        config=config_dict,
        status="running"
    )
    db.add(run_entry)
    db.commit()
    db.refresh(run_entry)
    
    try:
        engine = BacktestEngine(config_dict)
        results = engine.run(db)
        
        # save equity curve to backtest_results
        db_results = []
        for eq in results.get("equity_curve", []):
            dt_val = eq["date"]
            if isinstance(dt_val, str):
                # Handle potential ISO format with time
                if "T" in dt_val:
                    dt_val = datetime.fromisoformat(dt_val).date()
                else:
                    dt_val = datetime.strptime(dt_val, "%Y-%m-%d").date()
            
            db_results.append(BacktestResult(
                run_id=run_entry.id,
                date=dt_val,
                portfolio_value=eq["value"],
                benchmark_value=eq.get("benchmark")
            ))
            # We don't save daily_return here to save time, it can be calculated on read or we can update later
        
        if db_results:
            # Batch size limited to avoid large transaction issues
            batch_size = 5000
            for i in range(0, len(db_results), batch_size):
                db.bulk_save_objects(db_results[i:i+batch_size])
            
        run_entry.status = "completed"
        # We store complete results into the config json for easy retrieval
        new_config = dict(run_entry.config) if run_entry.config else {}
        new_config['results'] = results
        run_entry.config = new_config
        db.commit()
        
        results["run_id"] = run_entry.id
        return results
    except Exception as e:
        run_entry.status = "failed"
        db.commit()
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/history")
def history(db: Session = Depends(get_db)):
    runs = db.scalars(select(BacktestRun).order_by(desc(BacktestRun.created_at))).all()
    res = []
    for r in runs:
        metrics = r.config.get("results", {}).get("metrics", {}) if r.config else {}
        res.append({
            "id": r.id,
            "run_name": r.run_name,
            "created_at": r.created_at,
            "status": r.status,
            "cagr": metrics.get("cagr", 0.0),
            "sharpe": metrics.get("sharpe", 0.0),
            "max_drawdown": metrics.get("max_drawdown", 0.0),
            "config_summary": {
                "start_date": r.config.get("start_date") if r.config else None,
                "end_date": r.config.get("end_date") if r.config else None,
                "portfolio_size": r.config.get("portfolio_size") if r.config else None,
            }
        })
    return res

@router.get("/compare")
def compare_runs(run_ids: str, db: Session = Depends(get_db)):
    ids = [int(rid) for rid in run_ids.split(",") if rid.strip().isdigit()]
    if len(ids) != 2:
        raise HTTPException(400, "Must provide exactly 2 run_ids")
    
    run1 = db.get(BacktestRun, ids[0])
    run2 = db.get(BacktestRun, ids[1])
    
    if not run1 or not run2:
        raise HTTPException(404, "One or both runs not found")
        
    res1 = run1.config.get("results", {}) if run1.config else {}
    res2 = run2.config.get("results", {}) if run2.config else {}
    
    eq1 = { row["date"]: row["value"] for row in res1.get("equity_curve", []) }
    eq2 = { row["date"]: row["value"] for row in res2.get("equity_curve", []) }
    bench = { row["date"]: row.get("benchmark") for row in res1.get("equity_curve", []) }
    
    # Inner join on dates
    common_dates = sorted(list(set(eq1.keys()).intersection(set(eq2.keys()))))
    
    combined_curve = []
    for d in common_dates:
        combined_curve.append({
            "date": d,
            "run1_value": eq1[d],
            "run2_value": eq2[d],
            "benchmark": bench.get(d)
        })
    
    return {
        "run1": {
            "id": run1.id,
            "name": run1.run_name,
            "metrics": res1.get("metrics", {}),
            "config": run1.config
        },
        "run2": {
            "id": run2.id,
            "name": run2.run_name,
            "metrics": res2.get("metrics", {}),
            "config": run2.config
        },
        "combined_curve": combined_curve
    }

@router.delete("/{run_id}")
def delete_run(run_id: int, db: Session = Depends(get_db)):
    run = db.get(BacktestRun, run_id)
    if not run:
        raise HTTPException(404, "Run not found")
    # Delete results first due to FK in database (though SQLAlchemy cascade might be missing)
    from sqlalchemy import delete
    db.execute(delete(BacktestResult).where(BacktestResult.run_id == run_id))
    db.delete(run)
    db.commit()
    return {"status": "deleted"}

@router.get("/{run_id}")
def get_run(run_id: int, db: Session = Depends(get_db)):
    run = db.get(BacktestRun, run_id)
    if not run:
        raise HTTPException(404, "Run not found")
    
    return run.config.get("results", {}) if run.config else {}
