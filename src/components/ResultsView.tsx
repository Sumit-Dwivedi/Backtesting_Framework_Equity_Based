import React, { useEffect, useState } from "react";
import { Download, SearchX } from "lucide-react";
import { getBacktestResult, exportCSV, exportPortfolioLog } from "../api/backtest";
import MetricCard from "./MetricCard";
import EquityChart from "./charts/EquityChart";
import DrawdownChart from "./charts/DrawdownChart";
import PortfolioLog from "./PortfolioLog";
import { useToast } from "./ToastProvider";

export default function ResultsView({ runId }: { runId: string }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { addToast } = useToast();

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await getBacktestResult(runId);
      setData(result);
      addToast("Backtest results loaded successfully.", "success");
    } catch (err: any) {
      setError("Something went wrong. Please try again.");
      addToast(err.message || "Failed to load backtest results.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!runId) return;
    fetchData();
  }, [runId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500 w-full h-full">
        {/* Header Skeleton */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="h-6 w-48 bg-slate-800/80 rounded animate-pulse mb-2"></div>
            <div className="h-4 w-64 bg-slate-800/50 rounded animate-pulse"></div>
          </div>
          <div className="flex gap-2">
            <div className="h-8 w-24 bg-slate-800/80 rounded animate-pulse"></div>
            <div className="h-8 w-24 bg-slate-800/80 rounded animate-pulse"></div>
          </div>
        </div>

        {/* Metrics Grid Skeleton */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-slate-800/30 border border-slate-700/30 p-4 rounded-lg">
              <div className="h-3 w-16 bg-slate-800 rounded animate-pulse mb-3"></div>
              <div className="h-8 w-24 bg-slate-700/50 rounded animate-pulse"></div>
              <div className="h-3 w-20 bg-slate-800 rounded animate-pulse mt-3"></div>
            </div>
          ))}
        </div>

        {/* Charts & Tables Skeleton */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-6">
            <div className="bg-slate-800/30 border border-slate-700/30 rounded-lg p-4 h-[400px] animate-pulse"></div>
            <div className="bg-slate-800/30 border border-slate-700/30 rounded-lg p-4 h-[250px] animate-pulse"></div>
          </div>
          
          <div className="space-y-6">
            <div className="bg-slate-800/30 border border-slate-700/30 rounded-lg h-[250px] animate-pulse"></div>
            <div className="bg-slate-800/30 border border-slate-700/30 rounded-lg h-[250px] animate-pulse"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="bg-red-900/20 border border-red-900/50 text-red-400 p-6 rounded-lg text-center font-mono">
          <h2 className="text-lg font-bold mb-2">Simulation Error</h2>
          <p className="mb-4 text-sm">{error}</p>
          <button 
            onClick={fetchData}
            className="px-4 py-2 bg-red-900/50 text-red-200 rounded hover:bg-red-900 transition-colors text-xs font-semibold tracking-wider uppercase border border-red-800"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data || !data.metrics) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="flex flex-col items-center max-w-md text-center text-slate-400 bg-slate-900/50 border border-slate-800 p-8 rounded-xl shadow-2xl backdrop-blur-sm">
          <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-4 border border-slate-700/50">
            <SearchX className="w-8 h-8 text-slate-500" />
          </div>
          <h2 className="text-lg font-mono font-bold text-slate-200 mb-2 uppercase tracking-widest">No Results Found</h2>
          <p className="text-sm font-mono text-slate-500 mb-6 px-4">
            The backtest engine could not find any stocks matching your filter criteria, or the historical data bounds yielded zero trades.
          </p>
          <div className="text-xs font-mono bg-amber-950/30 text-amber-500 px-4 py-3 rounded uppercase tracking-wider border border-amber-900/50 inline-block shadow-sm">
            Tip: Decrease Min ROCE, reduce Min MCap, or shorten the date range.
          </div>
        </div>
      </div>
    );
  }

  const { metrics, equity_curve, drawdown_curve, top_winners, top_losers, portfolio_logs } = data;

  const formatPct = (val: number) => `${val > 0 ? '+' : ''}${(val * 100).toFixed(2)}%`;
  
  const cagr = formatPct(metrics.cagr);
  const cagrColor = metrics.cagr >= 0 ? "text-emerald-400" : "text-red-400";
  
  const sharpe = metrics.sharpe.toFixed(2);
  const sharpeColor = metrics.sharpe >= 1 ? "text-emerald-400" : (metrics.sharpe < 0 ? "text-red-400" : "text-slate-300");
  
  const maxDrawdown = formatPct(metrics.max_drawdown);
  const calmar = metrics.calmar.toFixed(2);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 tracking-tight">Strategy Performance</h1>
          <p className="text-slate-500 text-xs font-mono mt-1">
            RUN_ID: {runId} &bull; WIN_RATE: {formatPct(metrics.win_rate)} &bull; TOTAL_RET: {formatPct(metrics.total_return)}
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={() => exportCSV(runId)}
            className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded px-3 py-2 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            CSV Matrix
          </button>
          <button 
            onClick={() => exportPortfolioLog(runId)}
            className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded px-3 py-2 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Trade Log
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard title="CAGR" value={cagr} subtitle={`vs Nifty: ${formatPct(metrics.benchmark_cagr)}`} color={cagrColor} />
        <MetricCard title="SHARPE" value={sharpe} subtitle={`vs Nifty: ${metrics.benchmark_sharpe.toFixed(2)}`} color={sharpeColor} />
        <MetricCard title="MAX DD" value={maxDrawdown} color="text-red-400" />
        <MetricCard title="CALMAR" value={calmar} color={parseFloat(calmar) > 1 ? "text-emerald-400" : "text-slate-300"} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6">
          {equity_curve && equity_curve.length > 0 && <EquityChart data={equity_curve} />}
          {drawdown_curve && drawdown_curve.length > 0 && <DrawdownChart data={drawdown_curve} />}
        </div>
        
        <div className="space-y-6">
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg overflow-hidden backdrop-blur-sm">
            <div className="p-3 border-b border-slate-700/50 bg-slate-800/80">
              <h3 className="text-slate-200 font-mono text-xs font-semibold tracking-widest uppercase">Top Contributors</h3>
            </div>
            <table className="w-full text-xs font-mono text-left">
              <thead>
                <tr className="bg-slate-900/50 text-slate-500">
                  <th className="px-4 py-2 font-medium">TICKER</th>
                  <th className="px-4 py-2 font-medium text-right">RETURN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {top_winners?.map((w: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-800/80 transition-colors">
                    <td className="px-4 py-2.5 text-slate-300">{w.ticker}</td>
                    <td className="px-4 py-2.5 text-right text-emerald-400">{formatPct(w.total_return)}</td>
                  </tr>
                ))}
                {!top_winners?.length && <tr><td colSpan={2} className="px-4 py-4 text-center text-slate-600">NULL</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg overflow-hidden backdrop-blur-sm">
            <div className="p-3 border-b border-slate-700/50 bg-slate-800/80">
              <h3 className="text-slate-200 font-mono text-xs font-semibold tracking-widest uppercase">Top Detractors</h3>
            </div>
            <table className="w-full text-xs font-mono text-left">
              <thead>
                <tr className="bg-slate-900/50 text-slate-500">
                  <th className="px-4 py-2 font-medium">TICKER</th>
                  <th className="px-4 py-2 font-medium text-right">RETURN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {top_losers?.map((w: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-800/80 transition-colors">
                    <td className="px-4 py-2.5 text-slate-300">{w.ticker}</td>
                    <td className="px-4 py-2.5 text-right text-red-400">{formatPct(w.total_return)}</td>
                  </tr>
                ))}
                {!top_losers?.length && <tr><td colSpan={2} className="px-4 py-4 text-center text-slate-600">NULL</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {portfolio_logs && <PortfolioLog logs={portfolio_logs} />}
    
    </div>
  );
}
