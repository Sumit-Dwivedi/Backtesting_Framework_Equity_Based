from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import select
from typing import Optional

from app.db.connection import get_db
from app.db.models import Stock, StockPrice, Fundamental, Ratio

router = APIRouter(prefix="/api/stocks", tags=["Stocks"])

@router.get("")
def list_stocks(sector: Optional[str] = None, db: Session = Depends(get_db)):
    query = select(Stock)
    if sector:
        query = query.where(Stock.sector == sector)
    query = query.order_by(Stock.ticker)
    stocks = db.scalars(query).all()
    return [{"ticker": s.ticker, "company_name": s.company_name, "sector": s.sector} for s in stocks]

@router.get("/{ticker}/prices")
def get_prices(ticker: str, start_date: str = None, end_date: str = None, db: Session = Depends(get_db)):
    stock = db.scalar(select(Stock).where(Stock.ticker == ticker))
    if not stock:
        raise HTTPException(404, "Stock not found")
    
    query = select(StockPrice).where(StockPrice.stock_id == stock.id)
    if start_date:
        query = query.where(StockPrice.date >= start_date)
    if end_date:
        query = query.where(StockPrice.date <= end_date)
        
    query = query.order_by(StockPrice.date)
    prices = db.scalars(query).all()
    
    return [
        {
            "date": p.date,
            "open": p.open,
            "high": p.high,
            "low": p.low,
            "close": p.close,
            "volume": p.volume,
            "adj_close": p.adj_close
        }
        for p in prices
    ]

@router.get("/{ticker}/fundamentals")
def get_fundamentals(ticker: str, db: Session = Depends(get_db)):
    stock = db.scalar(select(Stock).where(Stock.ticker == ticker))
    if not stock:
        raise HTTPException(404, "Stock not found")
        
    funds = db.scalars(select(Fundamental).where(Fundamental.stock_id == stock.id).order_by(Fundamental.fiscal_year)).all()
    ratios = db.scalars(select(Ratio).where(Ratio.stock_id == stock.id).order_by(Ratio.fiscal_year)).all()
    
    ratio_dict = {r.fiscal_year: r for r in ratios}
    
    res = []
    for f in funds:
        r = ratio_dict.get(f.fiscal_year)
        res.append({
            "fiscal_year": f.fiscal_year,
            "report_date": f.report_date,
            "revenue": f.revenue,
            "pat": f.pat,
            "ebitda": f.ebitda,
            "total_assets": f.total_assets,
            "total_equity": f.total_equity,
            "total_debt": f.total_debt,
            "operating_cash_flow": f.operating_cash_flow,
            "capex": f.capex,
            "pe_ratio": r.pe_ratio if r else None,
            "pb_ratio": r.pb_ratio if r else None,
            "roe": r.roe if r else None,
            "roce": r.roce if r else None,
            "debt_to_equity": r.debt_to_equity if r else None,
            "market_cap": r.market_cap if r else None,
        })
    return res
