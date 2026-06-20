import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { ArrowLeft, GitCompare } from "lucide-react";
import { compareRuns } from "../api/backtest";
import CompareEquityChart from "../components/charts/CompareEquityChart";

export default function Compare() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const runIdsQuery = searchParams.get("run_ids");
  
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!runIdsQuery) {
      setError("No runs specified for comparison.");
      setLoading(false);
      return;
    }

    const ids = runIdsQuery.split(",").map(id => parseInt(id.trim(), 10));
    if (ids.length !== 2 || ids.some(isNaN)) {
      setError("Exactly 2 valid run IDs are required for comparison.");
      setLoading(false);
      return;
    }

    const fetchCompareData = async () => {
      try {
        setLoading(true);
        const result = await compareRuns(ids);
        setData(result);
      } catch (err: any) {
        setError(err.message || "Failed to load comparison data.");
      } finally {
        setLoading(false);
      }
    };

    fetchCompareData();
  }, [runIdsQuery]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 h-full min-h-[400px]">
        <div className="flex flex-col items-center gap-4 text-slate-400">
          <div className="w-10 h-10 border-4 border-slate-800 border-t-emerald-400 rounded-full animate-spin"></div>
          <p className="font-mono text-sm tracking-widest uppercase">Analyzing Data Matrix...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-4xl mx-auto space-y-4 p-6">
        <button onClick={() => navigate('/history')} className="text-slate-400 hover:text-emerald-400 flex items-center font-mono text-xs uppercase tracking-wider font-semibold transition-colors">
          <ArrowLeft className="w-4 h-4 mr-1" /> Return to History
        </button>
        <div className="bg-red-900/20 border border-red-900/50 text-red-400 p-6 rounded-lg font-mono text-center">
          <h2 className="text-lg font-bold mb-2">COMPARISON_ERR</h2>
          <p className="text-sm">{error || "Unknown error occurred"}</p>
        </div>
      </div>
    );
  }

  const { run1, run2, combined_curve } = data;
  
  const formatPct = (val: number) => val !== undefined ? `${val > 0 ? '+' : ''}${(val * 100).toFixed(2)}%` : "NULL";
  
  const metricsList = [
    { label: "CAGR", key: "cagr", format: formatPct },
    { label: "SHARPE_RATIO", key: "sharpe", format: (v: number) => v?.toFixed(2) || "NULL" },
    { label: "MAX_DRAWDOWN", key: "max_drawdown", format: formatPct },
    { label: "CALMAR_RATIO", key: "calmar", format: (v: number) => v?.toFixed(2) || "NULL" },
    { label: "TOTAL_RETURN", key: "total_return", format: formatPct },
    { label: "WIN_RATE", key: "win_rate", format: formatPct }
  ];

  const renderConfigProp = (obj: any, path: string) => {
    if (!obj) return "NULL";
    const parts = path.split(".");
    let val = obj;
    for (const p of parts) {
      if (val === undefined || val === null) return "NULL";
      val = val[p];
    }
    if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
    if (path === "position_sizing") return String(val).toUpperCase();
    return String(val) || "NULL";
  };

  const configProps = [
    { label: "START_DATE", path: "start_date" },
    { label: "END_DATE", path: "end_date" },
    { label: "CAPITAL_INR", path: "initial_capital" },
    { label: "REBALANCE_FREQ", path: "rebalance_frequency" },
    { label: "MAX_POSITIONS", path: "portfolio_size" },
    { label: "MIN_MCAP", path: "filters.min_market_cap" },
    { label: "MIN_ROCE", path: "filters.min_roce" },
    { label: "POS_SIZING", path: "position_sizing" }
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 w-full animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-2">
        <div>
          <button onClick={() => navigate('/history')} className="text-slate-500 hover:text-emerald-400 flex items-center font-mono text-[10px] tracking-widest uppercase font-semibold mb-3 transition-colors">
            <ArrowLeft className="w-3.5 h-3.5 mr-1" /> [RETURN]
          </button>
          <h1 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2 uppercase">
            <GitCompare className="w-5 h-5 text-emerald-400" />
            Comparison Matrix
          </h1>
          <p className="text-slate-500 font-mono text-xs mt-1 uppercase tracking-wider">
            [{run1.name}] <span className="text-emerald-500">VS</span> [{run2.name}]
          </p>
        </div>
      </div>

      <CompareEquityChart data={combined_curve} run1Name={`[A] ${run1.name}`} run2Name={`[B] ${run2.name}`} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Metrics Table */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg overflow-hidden backdrop-blur-sm">
          <div className="p-3 border-b border-slate-700/50 bg-slate-800/80">
            <h3 className="text-slate-200 font-mono text-xs font-semibold tracking-widest uppercase">Performance Metrics</h3>
          </div>
          <table className="w-full text-xs font-mono text-left border-collapse">
            <thead>
              <tr className="bg-slate-900/50 text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3 font-medium">METRIC</th>
                <th className="px-4 py-3 font-medium border-l border-slate-800 text-emerald-400">STRAT_A</th>
                <th className="px-4 py-3 font-medium border-l border-slate-800 text-blue-400">STRAT_B</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {metricsList.map((m) => {
                const valA = m.format(run1.metrics[m.key]);
                const valB = m.format(run2.metrics[m.key]);
                
                let aClass = "px-4 py-3 border-l border-slate-800/50 text-slate-300";
                let bClass = "px-4 py-3 border-l border-slate-800/50 text-slate-300";
                
                if (m.key !== "max_drawdown") {
                   if (run1.metrics[m.key] > run2.metrics[m.key]) aClass += " font-bold text-emerald-400 bg-emerald-900/10";
                   if (run2.metrics[m.key] > run1.metrics[m.key]) bClass += " font-bold text-blue-400 bg-blue-900/10";
                } else {
                   if (run1.metrics[m.key] > run2.metrics[m.key]) aClass += " font-bold text-emerald-400 bg-emerald-900/10";
                   if (run2.metrics[m.key] > run1.metrics[m.key]) bClass += " font-bold text-blue-400 bg-blue-900/10";
                }

                return (
                  <tr key={m.key} className="hover:bg-slate-800/80 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-500">{m.label}</td>
                    <td className={aClass}>{valA}</td>
                    <td className={bClass}>{valB}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Configuration Table */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg overflow-hidden backdrop-blur-sm">
          <div className="p-3 border-b border-slate-700/50 bg-slate-800/80">
            <h3 className="text-slate-200 font-mono text-xs font-semibold tracking-widest uppercase">Configuration</h3>
          </div>
          <table className="w-full text-xs font-mono text-left border-collapse">
            <thead>
              <tr className="bg-slate-900/50 text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3 font-medium">PARAMETER</th>
                <th className="px-4 py-3 font-medium border-l border-slate-800 text-emerald-400">STRAT_A</th>
                <th className="px-4 py-3 font-medium border-l border-slate-800 text-blue-400">STRAT_B</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {configProps.map((p) => {
                const valA = renderConfigProp(run1.config, p.path);
                const valB = renderConfigProp(run2.config, p.path);
                
                const diff = valA !== valB;
                
                return (
                  <tr key={p.label} className="hover:bg-slate-800/80 transition-colors">
                    <td className={`px-4 py-3 font-medium ${diff ? 'text-amber-500' : 'text-slate-500'}`}>{p.label}</td>
                    <td className={`px-4 py-3 border-l border-slate-800/50 text-slate-300 ${diff ? "bg-amber-900/10" : ""}`}>{valA}</td>
                    <td className={`px-4 py-3 border-l border-slate-800/50 text-slate-300 ${diff ? "bg-amber-900/10" : ""}`}>{valB}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
