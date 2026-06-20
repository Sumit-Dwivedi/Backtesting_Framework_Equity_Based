import React from "react";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  color?: string; // e.g. "text-emerald-400"
}

export default function MetricCard({ title, value, subtitle, color = "text-slate-200" }: MetricCardProps) {
  return (
    <div className="bg-slate-800/50 border border-slate-700/50 p-4 rounded-lg backdrop-blur-sm">
      <h3 className="text-slate-500 font-mono text-xs font-semibold tracking-widest uppercase mb-1">{title}</h3>
      <div className={`text-2xl font-mono tracking-tight font-medium ${color}`}>
        {value}
      </div>
      {subtitle && (
        <p className="text-slate-500 font-mono text-xs mt-1 tracking-wider uppercase">{subtitle}</p>
      )}
    </div>
  );
}
