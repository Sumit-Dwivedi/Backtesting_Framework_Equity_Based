# Architecture Deep Dive

## Containerized Deployment

The application is fully containerized using Docker Compose with **four services** that boot in a strict dependency order:

```
                     ┌─────────────────┐
                     │   db             │
                     │   Postgres 16    │
                     │   Alpine         │
                     └────────┬────────┘
                              │
                     healthcheck (pg_isready)
                     interval: 5s, retries: 10
                              │
                     ┌────────▼────────┐
                     │   seeder         │
                     │   Python 3.11    │
                     │   (run-once)     │
                     └────────┬────────┘
                              │
                 service_completed_successfully
                              │
                     ┌────────▼────────┐           ┌─────────────────┐
                     │   backend        │◄──────────│   frontend       │
                     │   FastAPI        │  /api     │   Vite + React   │
                     │   :8000          │  proxy    │   :3000          │
                     └─────────────────┘           └─────────────────┘
```

### Container Details

| Container | Base Image | Build Context | Ports | Lifecycle |
|-----------|-----------|---------------|-------|-----------|
| **db** | `postgres:16-alpine` | Pre-built image | 5432 | Persistent — data survives restarts via `pgdata` volume |
| **seeder** | `python:3.11-slim` | `backend/Dockerfile` (root context) | None | Ephemeral — runs `seed_data.py`, then exits (code 0) |
| **backend** | `python:3.11-slim` | `backend/Dockerfile` (root context) | 8000 | Long-running — auto-restarts on failure |
| **frontend** | `node:20-alpine` | `frontend/Dockerfile` (`./frontend` context) | 3000 | Long-running — Vite dev server with HMR |

### Boot Dependency Chain

1. **`db`** starts. PostgreSQL executes `database/schema.sql` (mounted to `/docker-entrypoint-initdb.d/`) to create all tables and indexes on first initialization.
2. **`db` healthcheck** runs `pg_isready -U qode_user -d qode_backtest` every 5 seconds. The service is not marked healthy until this passes.
3. **`seeder`** starts only when `db` is `service_healthy`. It runs `python scripts/seed_data.py --mock` to populate the database with synthetic stock data, then exits.
4. **`backend`** starts only when `seeder` is `service_completed_successfully` (exit code 0). This guarantees the API serves fully populated data from the first request.
5. **`frontend`** starts independently (no dependency on backend). The Vite dev server proxies `/api/*` requests to `http://backend:8000` via the `API_URL` environment variable.

### Filesystem Layout in Backend Container

The backend Dockerfile uses root context (`.`) with `WORKDIR /workspace` to preserve the sibling directory relationship required by `seed_data.py`:

```
/workspace/
├── backend/          ← WORKDIR for uvicorn (main.py lives here)
│   ├── main.py
│   ├── requirements.txt
│   └── app/
│       ├── api/      ← FastAPI route handlers
│       ├── core/     ← Backtest engine logic
│       └── db/       ← SQLAlchemy models & connection
└── scripts/          ← Seeder entry point
    ├── seed_data.py
    └── nifty100_tickers.py
```

This layout is critical because `seed_data.py` adds `../backend` to `sys.path` to import SQLAlchemy models.

---

## Avoiding Data Leakage in the Backtest Engine
A cornerstone of any quantitative backtesting application is strictly preventing "look-ahead bias" or data leakage—when a strategy evaluates using data it wouldn't have known at the simulated current time. Our engine achieves this isolation through the following strategies:
1. **As-Of Joining:** When constructing the point-in-time universe for any rebalance date $T$, the engine only queries the fundamental tables (`fundamentals`) with dates $\le T$. 
2. **Lag Application:** Corporate reports take weeks to publish after the quarter/year end. We implicitly mimic this by ensuring that the fundamental metrics loaded to score a portfolio at date $T$ reflect the prior filed period rather than the immediate financial state that hasn't officially propagated to public exchanges yet.
3. **Execution Delay:** End-of-day closing prices are used, simulating that trades are filled seamlessly at exactly those daily markers without anticipating the intra-day swings of $T+1$.

## Composite Ranking Dynamics
When multiple ranking rules are supplied (e.g., High ROE with weight 0.6 + Low PE Ratio with weight 0.4), the engine harmonizes them into a singular decisive index:
- **Normalization:** Raw values vary wildly in magnitude. To synthesize them, the valid universe of stocks for a distinct metric is cross-sectionally ranked (turning raw values into percentiles from 0% to 100%).
- **Directionality Verification:** A 'Low to High' rule (like PE Ratio) inverts the percentile score so that lower values yield higher percentile distributions.
- **Weighted Aggregation:** The normalized percentiles are multiplied by their respective user-supplied weights and summed. The final metric sorting isolates the top $N$ portfolio size based aggressively on the aggregate sum.

## Position Sizing Modes
The capital allocation mechanism dictates risk propagation across the equity curves. The engine offers three discrete settings:
- **Equal Weighted:** Uniformity is preserved by dividing the available monetary equity $E$ linearly across $N$ stocks. (Capital per stock = $E /N$)
- **Market Cap Weighted:** Mimics index allocations. Capital distributes proportionally corresponding to the respective sizes of the companies resulting in higher allocations targeting megacap names.
- **Metric Weighted:** The user decides. If a user dictates weighting inherently by ROE, higher quality companies fundamentally consume more capital directly amplifying the selected factor model mechanically.

## Database Indexing Strategy
To prevent temporal multi-year backtests from crashing under heavy IO loads from the ORM query sets:
- `idx_prices_stock_date`: Essential composite index over `(stock_id, date)` within the `stock_prices` table. Time-series joins sequentially traverse hundreds of dates per ticker making an isolated B-Tree highly performant.
- `idx_fundamentals_stock_year`: Optimizes the "As-Of" lateral retrieval of closest historical facts.
Since reads per second massively dwarf write payloads post-seeding, optimizing standard retrieval indexes guarantees the analytical runtime is constrained exclusively by Pandas in-memory dataframe manipulations instead of disk fetching.

## Handling Incomplete yfinance Dependencies
Often, public APIs like `yfinance` return `NaN`, experience split discontinuities, or lack metric data for specific historic years:
- **Interpolation Limits:** If minor data points are absent, they remain explicitly unhandled (`NaN`) avoiding false optimistic interpolated signals.
- **Filtering Logic Constraint:** Any filtering step evaluating a metric strictly drops the ticker structurally at that rebalance date if the field calculates to `NaN` (Missing values implicitly fail `min` or `max` rules).
- **Price Continuity Validation:** If a stock hasn't traded for a significant contiguous subset or ceases due to a merger, the internal Pandas re-indexing logic drops positional allocations safely and moves residual cash sequentially into risk-free/cash deposits seamlessly.

> **Note on Mock Mode:** When running with `--mock`, the seeder bypasses yfinance entirely and generates deterministic synthetic data. This eliminates all external API dependencies, making the platform fully self-contained for development, CI/CD pipelines, and code review.
