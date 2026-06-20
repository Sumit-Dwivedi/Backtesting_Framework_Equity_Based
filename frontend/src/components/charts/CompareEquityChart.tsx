import React, { useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface CompareEquityChartProps {
  data: any[];
  run1Name: string;
  run2Name: string;
}

export default function CompareEquityChart({ data, run1Name, run2Name }: CompareEquityChartProps) {
  const normalizedData = useMemo(() => {
    if (!data || data.length === 0) return [];
    
    const firstR1 = data[0].run1_value || 1;
    const firstR2 = data[0].run2_value || 1;
    const firstBench = data[0].benchmark || 1;

    return data.map(d => ({
      ...d,
      r1_norm: (d.run1_value / firstR1) * 100,
      r2_norm: (d.run2_value / firstR2) * 100,
      bench_norm: (d.benchmark / firstBench) * 100,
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
      
      const r1Value = payload.find((p: any) => p.dataKey === "r1_norm")?.payload.run1_value;
      const r2Value = payload.find((p: any) => p.dataKey === "r2_norm")?.payload.run2_value;
      const benchValue = payload.find((p: any) => p.dataKey === "bench_norm")?.payload.benchmark;
      
      return (
        <div className="bg-slate-900 border border-slate-700/50 p-3 rounded-lg shadow-2xl text-xs font-mono">
          <p className="font-semibold text-slate-300 mb-2 border-b border-slate-800 pb-1">{dateStr}</p>
          {r1Value !== undefined && (
            <p className="text-emerald-400 mb-1 tracking-tight">
              STRAT_A: <span className="font-semibold">{inrFormatter.format(r1Value)}</span>
            </p>
          )}
          {r2Value !== undefined && (
            <p className="text-blue-400 mb-1 tracking-tight">
              STRAT_B: <span className="font-semibold">{inrFormatter.format(r2Value)}</span>
            </p>
          )}
          {benchValue !== undefined && (
            <p className="text-slate-500 mb-1 tracking-tight">
              NIFTY 50: <span className="font-semibold">{inrFormatter.format(benchValue)}</span>
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-4 pb-8 mb-6 backdrop-blur-sm relative">
      <h3 className="text-slate-200 font-mono text-xs font-semibold tracking-widest uppercase mb-4">COMBINED EQUITY CURVE (NORM 100)</h3>
      <div className="h-[400px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={normalizedData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <filter id="neon-glow-emerald" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
              <filter id="neon-glow-blue" x="-20%" y="-20%" width="140%" height="140%">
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
              dataKey="r1_norm" 
              name={run1Name} 
              stroke="#34d399" 
              strokeWidth={2} 
              dot={false}
              activeDot={{ r: 4, fill: '#34d399', stroke: '#0f172a', strokeWidth: 2 }} 
              filter="url(#neon-glow-emerald)"
            />
            <Line 
              type="monotone" 
              dataKey="r2_norm" 
              name={run2Name} 
              stroke="#60a5fa" 
              strokeWidth={2} 
              dot={false}
              activeDot={{ r: 4, fill: '#60a5fa', stroke: '#0f172a', strokeWidth: 2 }} 
              filter="url(#neon-glow-blue)"
            />
            <Line 
              type="monotone" 
              dataKey="bench_norm" 
              name="Nifty 50" 
              stroke="#475569" 
              strokeWidth={1.5} 
              strokeDasharray="4 4"
              dot={false} 
              activeDot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
