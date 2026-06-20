CREATE TABLE stocks (
    id SERIAL PRIMARY KEY,
    ticker VARCHAR(20) UNIQUE NOT NULL,
    company_name VARCHAR(255),
    sector VARCHAR(100),
    industry VARCHAR(100),
    isin VARCHAR(20),
    exchange VARCHAR(20) DEFAULT 'NSE',
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE stock_prices (
    id BIGSERIAL PRIMARY KEY,
    stock_id INTEGER REFERENCES stocks(id),
    date DATE NOT NULL,
    open NUMERIC(12,4),
    high NUMERIC(12,4),
    low NUMERIC(12,4),
    close NUMERIC(12,4),
    volume BIGINT,
    adj_close NUMERIC(12,4),
    UNIQUE(stock_id, date)
);

CREATE TABLE fundamentals (
    id BIGSERIAL PRIMARY KEY,
    stock_id INTEGER REFERENCES stocks(id),
    fiscal_year INTEGER NOT NULL,
    report_date DATE,
    revenue NUMERIC(18,2),
    pat NUMERIC(18,2),
    ebitda NUMERIC(18,2),
    total_assets NUMERIC(18,2),
    total_equity NUMERIC(18,2),
    total_debt NUMERIC(18,2),
    operating_cash_flow NUMERIC(18,2),
    capex NUMERIC(18,2),
    UNIQUE(stock_id, fiscal_year)
);

CREATE TABLE ratios (
    id BIGSERIAL PRIMARY KEY,
    stock_id INTEGER REFERENCES stocks(id),
    fiscal_year INTEGER NOT NULL,
    pe_ratio NUMERIC(10,4),
    pb_ratio NUMERIC(10,4),
    roe NUMERIC(10,4),
    roce NUMERIC(10,4),
    debt_to_equity NUMERIC(10,4),
    market_cap NUMERIC(18,2),
    UNIQUE(stock_id, fiscal_year)
);

CREATE TABLE backtest_runs (
    id SERIAL PRIMARY KEY,
    run_name VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    config JSONB,
    status VARCHAR(50) DEFAULT 'pending'
);

CREATE TABLE backtest_results (
    id BIGSERIAL PRIMARY KEY,
    run_id INTEGER REFERENCES backtest_runs(id),
    date DATE NOT NULL,
    portfolio_value NUMERIC(18,4),
    daily_return NUMERIC(10,6),
    benchmark_value NUMERIC(18,4)
);

CREATE INDEX idx_prices_stock_date ON stock_prices(stock_id, date);
CREATE INDEX idx_fundamentals_stock_year ON fundamentals(stock_id, fiscal_year);
CREATE INDEX idx_ratios_stock_year ON ratios(stock_id, fiscal_year);
