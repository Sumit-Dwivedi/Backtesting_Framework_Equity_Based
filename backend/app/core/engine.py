import math
from typing import Dict, Any
import pandas as pd
import numpy as np
from datetime import datetime, date
from sqlalchemy import text

# DATA LEAKAGE PREVENTION:
# All fundamental/ratio data used for filtering and ranking at each rebalance date
# is queried with the condition: report_date < rebalance_date
# This ensures we only use data that was publicly available before the decision was made.
# Price data is fetched starting FROM the rebalance date (not before), so entry prices
# are never based on future knowledge.

def calculate_metrics(equity_series: pd.Series, benchmark_series: pd.Series = None) -> Dict[str, float]:
    """Calculate backtest metrics."""
    if equity_series.empty:
        return {
            "cagr": 0.0, "sharpe": 0.0, "max_drawdown": 0.0,
            "calmar": 0.0, "win_rate": 0.0, "total_return": 0.0,
            "benchmark_cagr": 0.0, "benchmark_sharpe": 0.0
        }
    
    # Sort series just in case
    equity_series = equity_series.sort_index()
    
    initial_value = equity_series.iloc[0]
    final_value = equity_series.iloc[-1]
    
    # Days and Years
    days = (pd.to_datetime(equity_series.index[-1]) - pd.to_datetime(equity_series.index[0])).days
    years = max(days / 365.25, 0.0001) # Avoid division by zero
    
    # CAGR
    cagr = (final_value / initial_value) ** (1 / years) - 1
    total_return = (final_value / initial_value) - 1
    
    # Daily returns
    daily_returns = equity_series.pct_change().dropna()
    
    # Sharpe Ratio
    risk_free_rate = 0.06 # 6% annual risk free rate
    daily_rf = risk_free_rate / 252
    
    if len(daily_returns) > 0 and daily_returns.std() != 0:
        sharpe = ((daily_returns.mean() - daily_rf) * 252) / (daily_returns.std() * np.sqrt(252))
    else:
        sharpe = 0.0
        
    # Max Drawdown
    rolling_max = equity_series.cummax()
    drawdowns = (equity_series - rolling_max) / rolling_max
    max_drawdown = drawdowns.min()
    
    # Calmar Ratio
    calmar = cagr / abs(max_drawdown) if max_drawdown != 0 else 0.0
    
    metrics = {
        "cagr": float(cagr),
        "sharpe": float(sharpe),
        "max_drawdown": float(max_drawdown),
        "calmar": float(calmar),
        "total_return": float(total_return),
        "benchmark_cagr": 0.0,
        "benchmark_sharpe": 0.0
    }
    
    if benchmark_series is not None and not benchmark_series.empty:
        bench_returns = benchmark_series.pct_change().dropna()
        if len(bench_returns) > 0:
            b_initial = benchmark_series.iloc[0]
            b_final = benchmark_series.iloc[-1]
            b_cagr = (b_final / b_initial) ** (1 / years) - 1
            if bench_returns.std() != 0:
                b_sharpe = ((bench_returns.mean() - daily_rf) * 252) / (bench_returns.std() * np.sqrt(252))
            else:
                b_sharpe = 0.0
            metrics["benchmark_cagr"] = float(b_cagr)
            metrics["benchmark_sharpe"] = float(b_sharpe)

    return metrics


class BacktestEngine:
    def __init__(self, config: Dict[str, Any]):
        self.start_date = datetime.strptime(config["start_date"], "%Y-%m-%d").date()
        self.end_date = datetime.strptime(config["end_date"], "%Y-%m-%d").date()
        self.initial_capital = float(config.get("initial_capital", 1000000.0))
        self.rebalance_frequency = config.get("rebalance_frequency", "monthly")
        self.portfolio_size = int(config.get("portfolio_size", 20))
        self.position_sizing = config.get("position_sizing", "equal")
        self.metric_weight_field = config.get("metric_weight_field", None)
        self.filters = config.get("filters", {})
        self.ranking = config.get("ranking", [])
    
    def run(self, db_session) -> Dict[str, Any]:
        result = {
            "equity_curve": [],
            "drawdown_curve": [],
            "metrics": {},
            "portfolio_logs": [],
            "top_winners": [],
            "top_losers": []
        }
        
        # Base query to get all trading dates
        dates_sql = text("""
            SELECT DISTINCT date 
            FROM stock_prices 
            WHERE date >= :start_d AND date <= :end_d 
            ORDER BY date
        """)
        dates_res = db_session.execute(dates_sql, {"start_d": self.start_date, "end_d": self.end_date}).scalars().all()
        
        if not dates_res:
            return result
        
        trading_dates = pd.Series(dates_res)
        dt_idx = pd.to_datetime(trading_dates)
        
        # Generate rebalance dates
        if self.rebalance_frequency == "monthly":
            reb_groups = dt_idx.groupby([dt_idx.dt.year, dt_idx.dt.month])
            rebalance_dates = [dates.iloc[0].date() for _, dates in reb_groups]
        elif self.rebalance_frequency == "quarterly":
            reb_groups = dt_idx.groupby([dt_idx.dt.year, dt_idx.dt.quarter])
            rebalance_dates = [dates.iloc[0].date() for _, dates in reb_groups]
        elif self.rebalance_frequency == "yearly":
            reb_groups = dt_idx.groupby(dt_idx.dt.year)
            rebalance_dates = [dates.iloc[0].date() for _, dates in reb_groups]
        else:
            reb_groups = dt_idx.groupby([dt_idx.dt.year, dt_idx.dt.month])
            rebalance_dates = [dates.iloc[0].date() for _, dates in reb_groups]

        intervals = []
        for i in range(len(rebalance_dates)):
            start_d = rebalance_dates[i]
            end_d = rebalance_dates[i+1] if i + 1 < len(rebalance_dates) else trading_dates.iloc[-1]
            if start_d < end_d:
                intervals.append((start_d, end_d))
                
        if intervals and intervals[-1][0] == intervals[-1][1]:
            intervals.pop()

        current_capital = self.initial_capital
        master_equity = {}
        stock_returns_tracker = {}
        win_rates = []

        # Connect cleanly to Pandas
        conn = db_session.connection()

        for i, (reb_date, next_reb_date) in enumerate(intervals):
            # Query fundamentals available prior to reb_date
            fund_sql = text("""
                SELECT DISTINCT ON (f.stock_id)
                    s.ticker,
                    f.stock_id,
                    f.fiscal_year,
                    f.pat,
                    r.market_cap,
                    r.roce,
                    r.roe,
                    r.pe_ratio,
                    r.pb_ratio,
                    r.debt_to_equity
                FROM fundamentals f
                JOIN ratios r ON f.stock_id = r.stock_id AND f.fiscal_year = r.fiscal_year
                JOIN stocks s ON f.stock_id = s.id
                WHERE f.report_date < :reb_date
                ORDER BY f.stock_id, f.report_date DESC
            """)
            
            df_fun = pd.read_sql(fund_sql, conn, params={"reb_date": reb_date})
            
            # Apply filters
            # NULL handling in fundamentals: Missing data (NaN) evaluated
            # in pandas comparisons (>=, <=) naturally results in False.
            # Thus, any ticker with missing ROCE or missing PAT is 
            # strictly excluded (fails the filter) when applying these rules.
            if "min_market_cap" in self.filters:
                df_fun = df_fun[df_fun['market_cap'] >= self.filters["min_market_cap"]]
            if "max_market_cap" in self.filters:
                df_fun = df_fun[df_fun['market_cap'] <= self.filters["max_market_cap"]]
            if "min_roce" in self.filters:
                df_fun = df_fun[df_fun['roce'] >= self.filters["min_roce"]]
            if "min_pat" in self.filters:
                val = self.filters["min_pat"]
                df_fun = df_fun[(df_fun['pat'] >= val) & (df_fun['pat'] > 0)]
            
            # Ranking
            if not df_fun.empty and self.ranking:
                df_fun['composite_rank'] = 0.0
                for r_criteria in self.ranking:
                    field = r_criteria.get("field")
                    direction = r_criteria.get("direction", "desc")
                    weight = r_criteria.get("weight", 1.0)
                    
                    if field in df_fun.columns:
                        ascending = True if direction == "asc" else False
                        df_fun[f'{field}_rank'] = df_fun[field].rank(ascending=ascending, na_option='bottom')
                        df_fun['composite_rank'] += df_fun[f'{field}_rank'] * weight
                
                df_fun = df_fun.sort_values('composite_rank', ascending=True)
                
            top_n = df_fun.head(self.portfolio_size).copy()
            
            # Sizing
            if len(top_n) > 0:
                if self.position_sizing == "equal":
                    top_n['weight'] = 1.0 / len(top_n)
                elif self.position_sizing == "market_cap":
                    w_sum = top_n['market_cap'].sum()
                    top_n['weight'] = top_n['market_cap'] / w_sum if w_sum > 0 else 1.0 / len(top_n)
                elif self.position_sizing == "metric_weighted" and self.metric_weight_field and self.metric_weight_field in top_n.columns:
                    mwf = self.metric_weight_field
                    vals = top_n[mwf].clip(lower=0) 
                    w_sum = vals.sum()
                    top_n['weight'] = vals / w_sum if w_sum > 0 else 1.0 / len(top_n)
                else:
                    top_n['weight'] = 1.0 / len(top_n)
            
            selected_ids = tuple(top_n['stock_id'].tolist()) if not top_n.empty else (-1,)
            
            # Fetch Prices
            prices_sql = text("""
                SELECT s.ticker, p.date, p.adj_close
                FROM stock_prices p
                JOIN stocks s ON p.stock_id = s.id
                WHERE p.stock_id IN :stock_ids
                  AND p.date >= :start_d
                  AND p.date <= :end_d
                ORDER BY p.date
            """)
            prices_df = pd.read_sql(prices_sql, conn, params={
                "stock_ids": selected_ids, "start_d": reb_date, "end_d": next_reb_date
            })
            
            period_values = pd.Series(dtype=float)
            holdings_log = []
            
            if not prices_df.empty:
                pivot_prices = prices_df.pivot(index='date', columns='ticker', values='adj_close').ffill()
                
                if not pivot_prices.empty:
                    entry_prices = pivot_prices.iloc[0]
                    shares = {}
                    
                    for idx, row in top_n.iterrows():
                        t = row['ticker']
                        w = row['weight']
                        if t in entry_prices and pd.notna(entry_prices[t]) and entry_prices[t] > 0:
                            shares[t] = (current_capital * w) / entry_prices[t]
                    
                    if shares:
                        held_tickers = list(shares.keys())
                        port_value = pivot_prices[held_tickers].multiply(pd.Series(shares)).sum(axis=1)
                        
                        allocated_weight = top_n[top_n['ticker'].isin(held_tickers)]['weight'].sum()
                        unallocated_cash = current_capital * (1.0 - allocated_weight)
                        period_values = port_value + unallocated_cash
                        
                        period_ret = (period_values.iloc[-1] / period_values.iloc[0]) - 1
                        win_rates.append(1 if period_ret > 0 else 0)
                        
                        exit_prices = pivot_prices.iloc[-1]
                        for ticker, sh in shares.items():
                            p_start = entry_prices[ticker]
                            p_end = exit_prices[ticker]
                            s_ret = (p_end / p_start) - 1
                            holdings_log.append({
                                "ticker": ticker,
                                "weight": float(top_n[top_n['ticker'] == ticker]['weight'].iloc[0]),
                                "period_return": float(s_ret)
                            })
                            
                            if ticker not in stock_returns_tracker:
                                stock_returns_tracker[ticker] = {"total_ret_compound": 1.0}
                            stock_returns_tracker[ticker]["total_ret_compound"] *= (1.0 + s_ret)

            if not period_values.empty:
                for dt, val in period_values.items():
                    if pd.notna(val):
                        master_equity[dt] = float(val)
                current_capital = period_values.iloc[-1]
            else:
                master_equity[reb_date] = current_capital
                master_equity[next_reb_date] = current_capital
                win_rates.append(0)
                
            self._add_portfolio_log(result, reb_date, holdings_log)

        if not master_equity:
            return result
        
        eq_series = pd.Series(master_equity).sort_index()

        # Benchmarking
        bench_sql = text("""
            SELECT p.date, p.adj_close
            FROM stock_prices p
            JOIN stocks s ON p.stock_id = s.id
            WHERE s.ticker = 'NIFTY50'
              AND p.date >= :start_d
              AND p.date <= :end_d
            ORDER BY p.date
        """)
        bench_df = pd.read_sql(bench_sql, conn, params={
            "start_d": self.start_date, "end_d": self.end_date
        })
        
        bench_series = pd.Series(dtype=float)
        bench_map = {}
        if not bench_df.empty:
            bench_df.set_index('date', inplace=True)
            bench_df = bench_df[~bench_df.index.duplicated(keep='last')]
            
            bench_series_raw = bench_df['adj_close']
            aligned_bench = bench_series_raw.reindex(eq_series.index).ffill().bfill()
            
            bench_start = aligned_bench.iloc[0]
            if bench_start > 0:
                bench_series = aligned_bench / bench_start * self.initial_capital
                bench_map = bench_series.to_dict()

        rolling_max = eq_series.cummax()
        drawdowns = (eq_series - rolling_max) / rolling_max
        
        for dt, val in eq_series.items():
            dt_str = dt.isoformat() if isinstance(dt, date) else str(dt)[:10]
            result["equity_curve"].append({
                "date": dt_str,
                "value": float(val),
                "benchmark": float(bench_map.get(dt, val))
            })
            result["drawdown_curve"].append({
                "date": dt_str,
                "drawdown": float(drawdowns.get(dt, 0.0))
            })

        metrics = calculate_metrics(eq_series, bench_series)
        metrics["win_rate"] = float(sum(win_rates) / len(win_rates)) if win_rates else 0.0
        result["metrics"] = metrics
        
        ticker_returns = []
        for t, d in stock_returns_tracker.items():
            ticker_returns.append({
                "ticker": t,
                "total_return": float(d["total_ret_compound"] - 1.0)
            })
            
        ticker_returns.sort(key=lambda x: x["total_return"], reverse=True)
        result["top_winners"] = ticker_returns[:5]
        result["top_losers"] = ticker_returns[-5:]
        
        return result

    def _add_portfolio_log(self, result: Dict, reb_date, holdings_log):
        dt_str = reb_date.isoformat() if hasattr(reb_date, 'isoformat') else str(reb_date)[:10]
        result["portfolio_logs"].append({
            "rebalance_date": dt_str,
            "holdings": holdings_log
        })
