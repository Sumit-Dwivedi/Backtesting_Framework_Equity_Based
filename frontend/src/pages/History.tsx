import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getHistory, deleteRun } from "../api/backtest";
import { Loader2, ArrowRight, Trash2, GitCompare, History as HistoryIcon, Database } from "lucide-react";

export default function History() {
  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRuns, setSelectedRuns] = useState<Set<number>>(new Set());
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const navigate = useNavigate();

  const fetchHistory = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getHistory();
      setRuns(data);
    } catch (e: any) {
      setError("Failed to fetch backtest history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const toggleSelection = (id: number) => {
    const newSet = new Set(selectedRuns);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedRuns(newSet);
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("CONFIRM DELETION: Execute?")) return;
    try {
      setDeletingId(id);
      await deleteRun(id);
      setSelectedRuns(prev => {
        const newSet = new Set(prev);
        newSet.delete(id);
        return newSet;
      });
      setRuns(runs.filter(r => r.id !== id));
    } catch (e) {
      alert("Execution Failed: Could not delete record.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleCompare = () => {
    if (selectedRuns.size !== 2) return;
    const ids = Array.from(selectedRuns);
    navigate(`/compare?run_ids=${ids.join(",")}`);
  };

  if (loading && runs.length === 0) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="flex flex-col items-center gap-4 text-slate-400">
          <div className="w-10 h-10 border-4 border-slate-800 border-t-emerald-400 rounded-full animate-spin"></div>
          <p className="font-mono text-sm tracking-widest uppercase">Fetching Records...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center p-12 min-h-[400px]">
        <div className="bg-red-900/20 border border-red-900/50 text-red-400 p-6 rounded-lg text-center font-mono">
          <h2 className="text-lg font-bold mb-2">SYSTEM EXCEPTION</h2>
          <p className="mb-4 text-sm">{error}</p>
          <button onClick={fetchHistory} className="px-4 py-2 bg-red-900/50 text-red-200 rounded hover:bg-red-900 transition-colors text-xs font-semibold tracking-wider uppercase border border-red-800">
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const canCompare = selectedRuns.size === 2;

  return (
    <div className="p-6 max-w-6xl mx-auto w-full animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <HistoryIcon className="w-5 h-5 text-emerald-400" />
            BACKTEST HISTORY
          </h1>
          <p className="text-slate-500 font-mono text-xs mt-1 uppercase tracking-wider">Historical Simulation Logs</p>
        </div>
        <div className="flex items-center gap-3">
          {selectedRuns.size > 0 && (
             <span className="text-xs font-mono text-slate-400">[{selectedRuns.size} SELECTED]</span>
          )}
          <button
            onClick={handleCompare}
            disabled={!canCompare}
            className={`flex items-center gap-2 px-4 py-2 rounded text-xs font-mono font-bold tracking-widest transition-colors uppercase ${
              canCompare 
                ? "bg-slate-800 text-emerald-400 hover:bg-slate-700 border border-emerald-500/30" 
                : "bg-slate-900 text-slate-600 border border-slate-800 cursor-not-allowed"
            }`}
          >
            <GitCompare className="w-4 h-4" />
            Compare
          </button>
        </div>
      </div>

      <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg overflow-hidden backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="bg-slate-900/50 border-b border-slate-800 text-slate-500 uppercase tracking-widest">
                <th className="px-4 py-4 w-10 text-center"></th>
                <th className="px-4 py-4 font-medium">RUN_ID</th>
                <th className="px-4 py-4 font-medium">SIGNATURE</th>
                <th className="px-4 py-4 font-medium">HORIZON</th>
                <th className="px-4 py-4 font-medium">CAGR</th>
                <th className="px-4 py-4 font-medium">MAX_DD</th>
                <th className="px-4 py-4 font-medium">STATE</th>
                <th className="px-4 py-4 text-right font-medium">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-slate-300">
              {runs.map(run => (
                <tr key={run.id} className="hover:bg-slate-800/80 transition-colors">
                  <td className="px-4 py-4 text-center">
                    <input
                      type="checkbox"
                      checked={selectedRuns.has(run.id)}
                      onChange={() => toggleSelection(run.id)}
                      className="w-4 h-4 accent-emerald-500 bg-slate-900 border-slate-700 cursor-pointer"
                    />
                  </td>
                  <td className="px-4 py-4 text-slate-500">#{run.id}</td>
                  <td className="px-4 py-4 font-medium text-slate-200">{run.run_name.toUpperCase()}</td>
                  <td className="px-4 py-4 text-slate-500 whitespace-nowrap">
                    {run.config_summary?.start_date} <span className="text-slate-700">|</span> {run.config_summary?.end_date}
                  </td>
                  <td className={`px-4 py-4 font-semibold tracking-tight ${run.cagr >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                    {run.cagr > 0 ? '+' : ''}{(run.cagr * 100).toFixed(2)}%
                  </td>
                  <td className="px-4 py-4 text-red-400 tracking-tight font-semibold">
                    {(run.max_drawdown * 100).toFixed(2)}%
                  </td>
                  <td className="px-4 py-4">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] tracking-widest font-semibold uppercase ${
                      run.status === "completed" ? "bg-emerald-900/30 text-emerald-400 border border-emerald-500/30" :
                      run.status === "failed" ? "bg-red-900/30 text-red-400 border border-red-500/30" :
                      "bg-blue-900/30 text-blue-400 border border-blue-500/30"
                    }`}>
                      {run.status}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex items-center justify-end gap-4">
                      {run.status === "completed" && (
                        <Link to={`/results/${run.id}`} className="inline-flex items-center text-emerald-400 hover:text-emerald-300 font-semibold uppercase tracking-wider transition-colors">
                          View <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </Link>
                      )}
                      <button 
                        onClick={() => handleDelete(run.id)}
                        disabled={deletingId === run.id}
                        className="text-slate-500 hover:text-red-400 transition-colors p-1"
                        title="Delete Run"
                      >
                        {deletingId === run.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {runs.length === 0 && !loading && (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center text-slate-500">
                    <Database className="w-8 h-8 opacity-20 mx-auto mb-4" />
                    <p className="mb-4 uppercase tracking-widest">RECORD_STORE EMPTY</p>
                    <Link to="/new" className="inline-flex items-center bg-slate-800 text-emerald-400 px-4 py-2 rounded-md hover:bg-slate-700 transition-colors border border-slate-700 font-semibold uppercase tracking-wider">
                      Initialize Backtest
                    </Link>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
