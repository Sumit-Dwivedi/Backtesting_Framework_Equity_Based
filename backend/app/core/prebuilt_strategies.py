PREBUILT_STRATEGIES = [
    {
        "id": "qarp",
        "name": "Quality at Reasonable Price (QARP)",
        "description": "Filters for profitable, high ROCE companies > 1000 Cr market cap, then ranks by high ROE and low PE.",
        "config": {
            "start_date": "2018-01-01",
            "end_date": "2023-12-31",
            "initial_capital": 1000000.0,
            "rebalance_frequency": "quarterly",
            "portfolio_size": 20,
            "position_sizing": "equal",
            "filters": {
                "min_market_cap": 1000,
                "min_roce": 15,
                "min_pat": 0.01 
            },
            "ranking": [
                { "field": "roe", "direction": "desc", "weight": 0.5 },
                { "field": "pe_ratio", "direction": "asc", "weight": 0.5 }
            ]
        }
    }
]
