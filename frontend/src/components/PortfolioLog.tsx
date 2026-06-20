import React, { useState } from "react";
import { ChevronDown, ChevronRight, Activity } from "lucide-react";

interface PortfolioLogProps {
  logs: any[];
}

export default function PortfolioLog({ logs }: PortfolioLogProps) {
  const [page, setPage] = useState(0);
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
  
  const itemsPerPage = 10;
  const totalPages = Math.ceil(logs.length / itemsPerPage);
  const paginatedLogs = logs.slice(page * itemsPerPage, (page + 1) * itemsPerPage);

  const toggleRow = (index: number) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedRows(newExpanded);
  };

  const TopHolding = ({ holdings }: { holdings: any[] }) => {
    if (!holdings || holdings.length === 0) return <span>-</span>;
    const sorted = [...holdings].sort((a, b) => b.weight - a.weight);
    const top = sorted[0];
    return <span className="text-emerald-400">{top.ticker} <span className="text-slate-500">({(top.weight * 100).toFixed(1)}%)</span></span>;
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg overflow-hidden backdrop-blur-sm">
      <div className="p-4 border-b border-slate-700/50 bg-slate-800/80 flex items-center gap-2">
        <Activity className="w-4 h-4 text-slate-400" />
        <h3 className="text-slate-200 font-mono text-xs font-semibold tracking-widest uppercase">Transaction Log</h3>
      </div>
      
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs font-mono">
          <thead>
            <tr className="bg-slate-900/50 border-b border-slate-800 text-slate-500 uppercase tracking-wider">
              <th className="px-4 py-3 w-10"></th>
              <th className="px-4 py-3 font-medium">Rebalance Date</th>
              <th className="px-4 py-3 font-medium"># Stocks</th>
              <th className="px-4 py-3 font-medium">Top Position</th>
              <th className="px-4 py-3 font-medium text-right">Period Return</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50 text-slate-300">
            {paginatedLogs.map((log, i) => {
              const globalIndex = page * itemsPerPage + i;
              const isExpanded = expandedRows.has(globalIndex);
              
              const periodReturnVal = log.holdings?.reduce((sum: number, h: any) => sum + (h.weight * h.period_return), 0) || 0;
              const periodReturn = `${periodReturnVal > 0 ? '+' : ''}${(periodReturnVal * 100).toFixed(2)}%`;
              const returnColor = periodReturnVal >= 0 ? "text-emerald-400" : "text-red-400";

              return (
                <React.Fragment key={globalIndex}>
                  <tr 
                    className="hover:bg-slate-800/80 cursor-pointer transition-colors"
                    onClick={() => toggleRow(globalIndex)}
                  >
                    <td className="px-4 py-3 text-slate-500">
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-200">{log.rebalance_date}</td>
                    <td className="px-4 py-3">{log.holdings?.length || 0}</td>
                    <td className="px-4 py-3"><TopHolding holdings={log.holdings} /></td>
                    <td className={`px-4 py-3 font-medium text-right ${returnColor}`}>{periodReturn}</td>
                  </tr>
                  
                  {isExpanded && (
                    <tr className="bg-slate-900/30">
                      <td colSpan={5} className="px-4 py-4 border-b border-slate-800/50">
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                          {log.holdings?.map((h: any, idx: number) => (
                            <div key={idx} className="bg-slate-800 border border-slate-700/50 rounded p-2 text-[10px] flex flex-col">
                              <span className="font-bold text-slate-200">{h.ticker}</span>
                              <div className="flex justify-between mt-1 text-slate-400">
                                <span>W:{(h.weight * 100).toFixed(1)}%</span>
                                <span className={h.period_return >= 0 ? "text-emerald-400" : "text-red-400"}>
                                  R:{(h.period_return * 100).toFixed(1)}%
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
            
            {logs.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-600">
                  NO TRANSACTIONS FOUND
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      
      {totalPages > 1 && (
        <div className="p-3 flex items-center justify-between text-xs font-mono bg-slate-900/30 text-slate-500 border-t border-slate-800">
          <div>
            SHOWING {page * itemsPerPage + 1}-{Math.min((page + 1) * itemsPerPage, logs.length)} OF {logs.length}
          </div>
          <div className="flex items-center gap-2">
            <button 
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
              className="px-2 py-1 border border-slate-700 hover:bg-slate-700 rounded text-slate-300 disabled:opacity-30 transition-colors uppercase tracking-widest text-[10px]"
            >
              Prev
            </button>
            <span className="font-medium px-2 text-slate-400">{page + 1} / {totalPages}</span>
            <button 
              disabled={page === totalPages - 1}
              onClick={() => setPage(page + 1)}
              className="px-2 py-1 border border-slate-700 hover:bg-slate-700 rounded text-slate-300 disabled:opacity-30 transition-colors uppercase tracking-widest text-[10px]"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
