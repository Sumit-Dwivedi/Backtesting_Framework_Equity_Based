import React, { useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface EquityChartProps {
  data: any[];
}

export default function EquityChart({ data }: EquityChartProps) {
  const normalizedData = useMemo(() => {
    if (!data || data.length === 0) return [];
    
    // Fallback to exactly the first available values
    const firstVal = data[0].value || 1;
    const firstBench = data[0].benchmark || 1;

    return data.map(d => ({
      ...d,
      value_norm: (d.value / firstVal) * 100,
      benchmark_norm: (d.benchmark / firstBench) * 100,
      strategy_return: ((d.value / firstVal) - 1) * 100,
    }));
  }, [data]);

  const formatXAxis = (tickItem: string) => {
    const date = new Date(tickItem);
    if (isNaN(date.getTime())) return tickItem;
    return date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
  };

  const formatYAxis = (tickItem: number) => {
    return tickItem.toFixed(0);
  };

  const inrFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const dateStr = new Date(label).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      
      const strategyValue = payload.find((p: any) => p.dataKey === "value_norm")?.payload.value;
      const benchmarkValue = payload.find((p: any) => p.dataKey === "benchmark_norm")?.payload.benchmark;
      const strategyReturn = payload.find((p: any) => p.dataKey === "value_norm")?.payload.strategy_return;
      
      return (
        <div className="bg-slate-900 border border-slate-700/50 p-3 rounded-lg shadow-2xl text-xs font-mono">
          <p className="font-semibold text-slate-300 mb-2 border-b border-slate-800 pb-1">{dateStr}</p>
          {strategyValue !== undefined && (
            <p className="text-emerald-400 mb-1 tracking-tight">
              STRATEGY: <span className="font-semibold">{inrFormatter.format(strategyValue)}</span>
            </p>
          )}
          {benchmarkValue !== undefined && (
            <p className="text-slate-500 mb-1 tracking-tight">
              NIFTY 50: <span className="font-semibold">{inrFormatter.format(benchmarkValue)}</span>
            </p>
          )}
          {strategyReturn !== undefined && (
            <p className={`font-medium mt-2 pt-1 border-t border-slate-800 ${strategyReturn >= 0 ? "text-emerald-400" : "text-red-400"}`}>
              RET: {strategyReturn > 0 ? "+" : ""}{strategyReturn.toFixed(2)}%
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-4 pb-8 backdrop-blur-sm relative">
      <h3 className="text-slate-200 font-mono text-xs font-semibold tracking-widest uppercase mb-4">Equity Curve (Norm 100)</h3>
      <div className="h-[350px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={normalizedData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <filter id="neon-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.5} />
            <XAxis 
              dataKey="date" 
              tickFormatter={formatXAxis} 
              stroke="#475569" 
              tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }} 
              minTickGap={30}
              axisLine={false}
              tickLine={false}
            />
            <YAxis 
              tickFormatter={formatYAxis} 
              stroke="#475569" 
              tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }} 
              width={60}
              domain={['auto', 'auto']}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip 
              content={<CustomTooltip />} 
              cursor={{ stroke: '#475569', strokeWidth: 1, strokeDasharray: '4 4' }} 
            />
            <Legend 
              wrapperStyle={{ paddingTop: "20px", fontSize: "12px", fontFamily: "monospace" }} 
              iconType="circle"
            />
            
            <Line 
              type="monotone" 
              dataKey="benchmark_norm" 
              name="Nifty 50" 
              stroke="#475569" 
              strokeWidth={1.5} 
              dot={false} 
              activeDot={false}
            />
            <Line 
              type="monotone" 
              dataKey="value_norm" 
              name="Strategy" 
              stroke="#34d399" 
              strokeWidth={2} 
              dot={false}
              activeDot={{ r: 4, fill: '#34d399', stroke: '#0f172a', strokeWidth: 2 }} 
              filter="url(#neon-glow)"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
