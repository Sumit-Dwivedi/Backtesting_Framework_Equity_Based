from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    BigInteger,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    UniqueConstraint,
    func
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .connection import Base


class Stock(Base):
    __tablename__ = 'stocks'

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    ticker: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    company_name: Mapped[Optional[str]] = mapped_column(String(255))
    sector: Mapped[Optional[str]] = mapped_column(String(100))
    industry: Mapped[Optional[str]] = mapped_column(String(100))
    isin: Mapped[Optional[str]] = mapped_column(String(20))
    exchange: Mapped[Optional[str]] = mapped_column(String(20), server_default='NSE')
    created_at: Mapped[Optional[datetime]] = mapped_column(DateTime, server_default=func.now())

    # Relationships
    prices: Mapped[List["StockPrice"]] = relationship(back_populates="stock")
    fundamentals: Mapped[List["Fundamental"]] = relationship(back_populates="stock")
    ratios: Mapped[List["Ratio"]] = relationship(back_populates="stock")

    def __repr__(self) -> str:
        return f"<Stock(ticker='{self.ticker}', company_name='{self.company_name}')>"


class StockPrice(Base):
    __tablename__ = 'stock_prices'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    stock_id: Mapped[Optional[int]] = mapped_column(ForeignKey('stocks.id'))
    date: Mapped[date] = mapped_column(Date, nullable=False)
    open: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 4))
    high: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 4))
    low: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 4))
    close: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 4))
    volume: Mapped[Optional[int]] = mapped_column(BigInteger)
    adj_close: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 4))

    stock: Mapped[Optional["Stock"]] = relationship(back_populates="prices")

    __table_args__ = (
        UniqueConstraint('stock_id', 'date', name='uq_stock_price_date'),
    )

    def __repr__(self) -> str:
        return f"<StockPrice(stock_id={self.stock_id}, date={self.date}, close={self.close})>"


class Fundamental(Base):
    __tablename__ = 'fundamentals'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    stock_id: Mapped[Optional[int]] = mapped_column(ForeignKey('stocks.id'))
    fiscal_year: Mapped[int] = mapped_column(Integer, nullable=False)
    report_date: Mapped[Optional[date]] = mapped_column(Date)
    revenue: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 2))
    pat: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 2))
    ebitda: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 2))
    total_assets: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 2))
    total_equity: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 2))
    total_debt: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 2))
    operating_cash_flow: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 2))
    capex: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 2))

    stock: Mapped[Optional["Stock"]] = relationship(back_populates="fundamentals")

    __table_args__ = (
        UniqueConstraint('stock_id', 'fiscal_year', name='uq_fundamental_year'),
    )

    def __repr__(self) -> str:
        return f"<Fundamental(stock_id={self.stock_id}, fiscal_year={self.fiscal_year}, revenue={self.revenue})>"


class Ratio(Base):
    __tablename__ = 'ratios'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    stock_id: Mapped[Optional[int]] = mapped_column(ForeignKey('stocks.id'))
    fiscal_year: Mapped[int] = mapped_column(Integer, nullable=False)
    pe_ratio: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 4))
    pb_ratio: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 4))
    roe: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 4))
    roce: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 4))
    debt_to_equity: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 4))
    market_cap: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 2))

    stock: Mapped[Optional["Stock"]] = relationship(back_populates="ratios")

    __table_args__ = (
        UniqueConstraint('stock_id', 'fiscal_year', name='uq_ratio_year'),
    )

    def __repr__(self) -> str:
        return f"<Ratio(stock_id={self.stock_id}, fiscal_year={self.fiscal_year}, pe_ratio={self.pe_ratio})>"


class BacktestRun(Base):
    __tablename__ = 'backtest_runs'

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    run_name: Mapped[Optional[str]] = mapped_column(String(255))
    created_at: Mapped[Optional[datetime]] = mapped_column(DateTime, server_default=func.now())
    config: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON)
    status: Mapped[Optional[str]] = mapped_column(String(50), server_default='pending')

    results: Mapped[List["BacktestResult"]] = relationship(back_populates="run")

    def __repr__(self) -> str:
        return f"<BacktestRun(run_name='{self.run_name}', status='{self.status}')>"


class BacktestResult(Base):
    __tablename__ = 'backtest_results'

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    run_id: Mapped[Optional[int]] = mapped_column(ForeignKey('backtest_runs.id'))
    date: Mapped[date] = mapped_column(Date, nullable=False)
    portfolio_value: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 4))
    daily_return: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 6))
    benchmark_value: Mapped[Optional[Decimal]] = mapped_column(Numeric(18, 4))

    run: Mapped[Optional["BacktestRun"]] = relationship(back_populates="results")

    def __repr__(self) -> str:
        return f"<BacktestResult(run_id={self.run_id}, date={self.date}, portfolio_value={self.portfolio_value})>"
