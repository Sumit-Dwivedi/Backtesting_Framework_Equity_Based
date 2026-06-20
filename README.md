# Qode Backtest Platform

## Overview
Qode Backtest is a comprehensive quantitative trading backtesting platform designed to empower investors and quants to build, simulate, and analyze active trading strategies. With an interactive strategy builder and a highly detailed results dashboard, the platform seamlessly translates financial logic into robust performance metrics. You can filter stock universes by fundamentals, apply composite ranking across multiple dimensions, size your positions dynamically, and track portfolio equity curves and drawdowns—all within a modern, responsive interface.

## Architecture

The application runs as a **4-container Docker Compose** stack with a strict boot dependency chain:

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                          docker-compose up                                  │
│                                                                             │
│  ┌──────────────┐    healthcheck     ┌──────────────┐   completed    ┌─────────────┐
│  │     db        │ ─────────────────► │   seeder     │ ────────────► │  backend     │
│  │ Postgres 16   │   (pg_isready)     │  (run-once)  │  successfully │  FastAPI     │
│  │ :5432         │                    │  seeds DB    │               │  :8000       │
│  └──────────────┘                    │  then exits  │               └─────────────┘
│         ▲                             └──────────────┘                      ▲
│         │                                                                   │
│         │  DATABASE_URL                                    /api proxy       │
│         │                                                                   │
│         │                                                  ┌─────────────┐  │
│         └──────────────────────────────────────────────────│  frontend    │──┘
│                                                            │  Vite/React  │
│                                                            │  :3000       │
│                                                            └─────────────┘
└─────────────────────────────────────────────────────────────────────────────┘
```

| Container | Image / Build | Role |
|-----------|--------------|------|
| **db** | `postgres:16-alpine` | Persistent PostgreSQL database. Initializes schema from `database/schema.sql` on first run. |
| **seeder** | `backend/Dockerfile` | One-shot container that populates the database with stock data, then exits. |
| **backend** | `backend/Dockerfile` | FastAPI application server exposing the REST API on port 8000. |
| **frontend** | `frontend/Dockerfile` | Vite development server serving the React UI on port 3000. |

**Boot sequence:** `db` starts and becomes healthy → `seeder` runs and exits → `backend` starts. The `frontend` starts independently.

## Tech Stack
| Component | Technology | Why Chosen |
|-------------|------------|------------|
| **Containerization** | Docker Compose | Single-command full-stack orchestration with dependency ordering. |
| **Frontend Framework** | React (Vite) | Lightning-fast development server, component-based robust UI. |
| **Styling** | Tailwind CSS | Utility-first styling for rapid, highly customizable design. |
| **Data Viz** | Recharts | Composable graphing tools perfect for financial time-series charts. |
| **Backend Framework**| FastAPI (Python) | High-performance, async execution, built-in Swagger UI and Pydantic validation. |
| **Data processing** | pandas & numpy | Efficient vectorized backtesting logic for quick performance. |
| **Database** | PostgreSQL 16 | Robust transactional relation data modeling for financial quotes. |
| **ORM** | SQLAlchemy | Elegant database abstractions mitigating raw SQL bugs and injection. |
| **Data Source** | yfinance | Reliable historical stock prices and fundamentals accessible in Python. |

## Setup Instructions

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Engine + Docker Compose)

That's it. No local Python, Node.js, or PostgreSQL installation required.

### Quick Start

```bash
# 1. Clone the repository
git clone <repo-url>
cd qode-backtest

# 2. (Optional) Create a .env file from the example
cp .env.example .env

# 3. Build and launch the entire stack
docker compose up --build
```

On first run, Docker will:
1. Pull the PostgreSQL 16 and Node 20 base images
2. Build the backend (Python 3.11) and frontend (Node 20) images
3. Start PostgreSQL, execute `database/schema.sql` to create all tables
4. Wait for the database healthcheck to pass
5. Run the **seeder** container to populate stock data (exits when done)
6. Start the **backend** API server
7. Start the **frontend** dev server

Once you see output from all services, the app is live:

| Service | URL |
|---------|-----|
| **Frontend** | [http://localhost:3000](http://localhost:3000) |
| **Backend API** | [http://localhost:8000](http://localhost:8000) |
| **API Docs (Swagger)** | [http://localhost:8000/docs](http://localhost:8000/docs) |
| **Health Check** | [http://localhost:8000/api/health](http://localhost:8000/api/health) |

### Useful Commands

```bash
# Start in detached (background) mode
docker compose up --build -d

# View live logs
docker compose logs -f

# View logs for a specific service
docker compose logs -f backend

# Stop all containers
docker compose down

# Stop and delete the database volume (full reset)
docker compose down -v
```

### Environment Configuration

All environment variables are pre-configured in `docker-compose.yml` for inter-container communication. No `.env` file is required for a standard Docker run.

If you need to customize credentials or connect to an external database, copy `.env.example` to `.env` and edit the values. See `.env.example` for documentation on each variable.

> **Note:** Environment variables set in `docker-compose.yml` take precedence over `.env` file values because Python's `os.getenv()` reads actual environment variables first, and `load_dotenv()` does not override existing values.

## Data Ingestion & Mock Data

### Default: Synthetic Mock Data

By default, the **seeder** container runs with the `--mock` flag:

```yaml
# docker-compose.yml (seeder service)
command: ["python", "scripts/seed_data.py", "--mock"]
```

This generates **synthetic data** for a flawless first-run experience:
- **5 mock stocks** (MOCK1–MOCK5) with randomized sector/industry metadata
- **NIFTY50 index** benchmark with a synthetic random-walk price series
- **5 years** of daily OHLCV price history per stock (weekdays only)
- **Fundamentals** (revenue, PAT, EBITDA, assets, equity, debt, cash flow) per fiscal year
- **Ratios** (PE, PB, ROE, ROCE, D/E, market cap) per fiscal year

Mock seeding completes in **~10 seconds** with zero external dependencies.

### Switching to Live Data

To seed with real market data from Yahoo Finance, edit the seeder command in `docker-compose.yml`:

```yaml
# Change this line in the seeder service:
command: ["python", "scripts/seed_data.py", "--mock"]

# To this (remove the --mock flag):
command: ["python", "scripts/seed_data.py"]
```

Then rebuild and restart:

```bash
docker compose down -v    # Reset the database volume
docker compose up --build
```

> **⚠️ Important:** Live seeding fetches data for 20 Nifty stocks from yfinance and takes approximately **15–20 minutes** due to API rate limiting. The script includes automatic retry logic and will fall back to synthetic data for any ticker that fails to download.

## Module Descriptions

- `frontend/src/pages/`: Contains page-level React components. `Workspace.tsx` acts as the strategy builder, and `History.tsx`/`Compare.tsx` serve backtest metric visualization.
- `frontend/src/components/`: Houses reusable and pure UI atoms. Specialized charts live within `components/charts/`.
- `backend/main.py`: The FastAPI server entry point routing API requests and coordinating the system.
- `backend/app/core/`: The core quantitative engine. Responsible for sorting, screening, and evaluating the backtesting simulation logic.
- `scripts/seed_data.py`: A pipeline script that populates the database—either from yfinance (live mode) or with synthetic random-walk data (mock mode).
- `database/schema.sql`: PostgreSQL DDL defining all tables, constraints, and indexes.
- `docker-compose.yml`: Orchestrates all four containers with dependency ordering and health checks.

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
- Side-by-side config and backtest metrics diff visualization page `Compare.tsx`.
