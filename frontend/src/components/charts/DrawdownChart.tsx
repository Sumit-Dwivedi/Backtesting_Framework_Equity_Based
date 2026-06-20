import React from "react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from "recharts";

interface DrawdownChartProps {
  data: any[];
}

export default function DrawdownChart({ data }: DrawdownChartProps) {
  const formatXAxis = (tickItem: string) => {
    const date = new Date(tickItem);
    if (isNaN(date.getTime())) return tickItem;
    return date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
  };

  const formatYAxis = (tickItem: number) => {
    return `${(tickItem * 100).toFixed(0)}%`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const dateStr = new Date(label).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const drawdownValue = payload[0].value;
      
      return (
        <div className="bg-slate-900 border border-slate-700/50 p-3 rounded-lg shadow-2xl text-xs font-mono">
          <p className="font-semibold text-slate-300 mb-2 border-b border-slate-800 pb-1">{dateStr}</p>
          <p className="text-red-400 font-medium tracking-tight">
            DRAWDOWN: <span className="font-semibold">{(drawdownValue * 100).toFixed(2)}%</span>
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-4 pb-8 mb-6 backdrop-blur-sm relative">
      <h3 className="text-slate-200 font-mono text-xs font-semibold tracking-widest uppercase mb-4">Drawdown Profile</h3>
      <div className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
            <defs>
              <linearGradient id="colorDd" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f87171" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#f87171" stopOpacity={0}/>
              </linearGradient>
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
              width={50}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip 
              content={<CustomTooltip />}
              cursor={{ stroke: '#475569', strokeWidth: 1, strokeDasharray: '4 4' }} 
            />
            <ReferenceLine y={0} stroke="#475569" strokeDasharray="3 3" />
            <Area 
              type="monotone" 
              dataKey="drawdown" 
              stroke="#ef4444" 
              fill="url(#colorDd)" 
              strokeWidth={1.5}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
