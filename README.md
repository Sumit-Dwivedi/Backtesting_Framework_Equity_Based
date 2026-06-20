# Qode Backtest Platform

## Overview
Qode Backtest is a comprehensive quantitative trading backtesting platform designed to empower investors and quants to build, simulate, and analyze active trading strategies. With an interactive strategy builder and a highly detailed results dashboard, the platform seamlessly translates financial logic into robust performance metrics. You can filter stock universes by fundamentals, apply composite ranking across multiple dimensions, size your positions dynamically, and track portfolio equity curves and drawdowns—all within a modern, responsive interface.

## Architecture
```text
  [ Frontend ]                                  [ Backend ]                                 [ DB & Data Setup ]
 (React + Vite)                               (FastAPI + Python)                              (PostgreSQL)

+-------------+       REST API Calls          +--------------------+        SQLAlchemy        +------------------+
|             |  POST /api/backtest/run       |                    |  Reads/Writes Data       |                  |
|  React UI   | ----------------------------> |  Backtest Engine   | <----------------------> |  PostgreSQL DB   |
| (Recharts)  |  GET /api/backtest/{id}       |                    |        pandas            |                  |
|             | <---------------------------- |                    |                          +------------------+
+-------------+                               +--------------------+                                   ^
                                                        |                                              |
                                             Generates Reports & Metrics                       Initial Seeding
                                                                                                       |
                                                                                                +--------------+
                                                                                                | yfinance API |
                                                                                                +--------------+
```

## Tech Stack
| Component | Technology | Why Chosen |
|-------------|------------|------------|
| **Frontend Framework** | React (Vite) | Lightning-fast development server, component-based robust UI. |
| **Styling** | Tailwind CSS | Utility-first styling for rapid, highly customizable design. |
| **Data Viz** | Recharts | Composable graphing tools perfect for financial time-series charts. |
| **Backend Framework**| FastAPI (Python) | High-performance, async execution, built-in Swagger UI and Pydantic validation. |
| **Data processing** | pandas & numpy | Efficient vectorized backtesting logic for quick performance. |
| **Database** | PostgreSQL | Robust transactional relation data modeling for financial quotes. |
| **ORM** | SQLAlchemy | Elegant database abstractions mitigating raw SQL bugs and injection. |
| **Data Source** | yfinance | Reliable historical stock prices and fundamentals accessible in Python. |

## Setup Instructions

### Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL 14+

### Backend Setup
Follow these steps to set up your backend environment:
1. **Create virtual environment:** `python -m venv venv`
2. **Activate environment:** `source venv/bin/activate` *(Linux/Mac)* or `venv\Scripts\activate` *(Windows)*
3. **Install dependencies:** `pip install -r backend/requirements.txt`
4. **Set up .env file:** Create a `.env` file (copy from `.env.example`, fill in `DATABASE_URL`)
5. **Run schema.sql to create tables:** Connect to your database and execute the schema or use Alembic migrations.
6. **Run seed_data.py:** `python backend/seed_data.py` (Warning: wait time takes ~20 mins for 100 stocks due to yfinance rate limiting).
7. **Start FastAPI:** `cd backend && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload`

### Frontend Setup
1. **Install modules:** `npm install`
2. **Run dev server:** `npm run dev`

## Module Descriptions

- `src/pages/`: Contains page-level React components. `NewBacktest.jsx` acts as the strategy builder, and `Results.jsx`/`Compare.jsx` serve backtest metric visualization.
- `src/components/`: Houses reusable and pure UI atoms. Specialized charts like `EquityChart` live within `components/charts/`.
- `backend/app/main.py`: The FastAPI server entry point routing API requests and coordinating the system.
- `backend/app/engine/`: The core quantitative engine. Responsible for sorting, screening, and evaluating the backtesting simulation logic.
- `backend/seed_data.py`: A vital pipeline script fetching years of historical corporate price metadata from yfinance.

## Backtest Engine Logic
The engine iterates structurally through time per the designated *Rebalance Frequency*. For each timestamp:
1. **Filtering**: Discards any stock that fails the minimum market cap or fundamental rule checks (e.g., minimum ROCE, positive PAT) based on the *latest available data at that point in time*. 
2. **Ranking**: Evaluates the valid universe using the specified user criteria (e.g., Return on Equity, Price to Book). When multiple criteria exist, it synthesizes a composite score linearly weighting ranked dimensions.
3. **Selection**: Isolates the top N stocks specified as the Portfolio Size and discards the rest.
4. **Sizing**: Distributes the available capital evenly, or proportionally by Market Cap/Specific metric parameters. 
5. **Performance Recording**: Values the position forwards based on daily price closes until the next rebalance date.
*Leakage Prevention Note:* To avert look-ahead bias (data leakage), filtering and sizing inputs only reference structural states strictly *before* the market rebalancing date. Subsequent financial outcomes represent true ex-post return.

## Assumptions
- **Fiscal Year Mapping**: Annual fundamentals correlate temporally with standard offset publication cycles (e.g., December or March wrap-ups aligned via the index timestamp).
- **Market Cap Scaling**: Market Caps derived from standard INR exchanges scaled by a factor of Crores (10 Million).
- **Risk-Free Rate**: Fixed at an approximate 6% conservatively for India Sharpe calculation.
- **Coverage Restrictions**: Strictly enforces that only highly liquid, listed stocks (predominantly NSE) with robust yfinance coverage are evaluated to avoid orphaned ticker failures.

## Optional Features Implemented
- Checkbox compare flow in history page.
- Direct dual strategy overlay charting.
- Side-by-side config and backtest metrics diff visualization page `Compare.jsx`.
