import React, { useEffect, useState } from 'react';
import { useForm, useFieldArray } from "react-hook-form";
import { useNavigate, useParams } from "react-router-dom";
import { Plus, Trash2, Info, FileCode2, Play, GitPullRequest, Search, Zap, Crosshair, Activity } from "lucide-react";
import { getPrebuiltStrategies, runBacktest } from "../api/backtest";
import ResultsView from "../components/ResultsView";
import { useToast } from "../components/ToastProvider";

export default function Workspace() {
  const navigate = useNavigate();
  const { runId } = useParams<{ runId?: string }>();
  const { addToast } = useToast();
  
  const [isLoading, setIsLoading] = useState(false);
  const [isPrebuiltLoading, setIsPrebuiltLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { register, control, handleSubmit, watch, reset, formState: { errors } } = useForm({
    defaultValues: {
      start_date: "2018-01-01",
      end_date: new Date().toISOString().split('T')[0],
      initial_capital: 1000000,
      rebalance_frequency: "monthly",
      portfolio_size: 20,
      filters: {
        min_market_cap: 100,
        max_market_cap: 1000000,
        min_roce: 10,
        min_pat: true,
      },
      ranking: [
        { field: "roce", direction: "desc", weight: 1.0 }
      ],
      position_sizing: "equal",
      metric_weight_field: "market_cap",
    }
  });

  const { fields: rankingFields, append: appendRanking, remove: removeRanking } = useFieldArray({
    control,
    name: "ranking"
  });

  const watchRanking = watch("ranking");
  const watchPositionSizing = watch("position_sizing");
  const watchStartDate = watch("start_date");

  const totalWeight = watchRanking?.reduce((sum, item) => sum + (parseFloat(item.weight as any) || 0), 0) || 0;
  const isWeightValid = Math.abs(totalWeight - 1.0) < 0.001;

  const loadPrebuilt = async () => {
    try {
      setIsPrebuiltLoading(true);
      setError(null);
      const strategies = await getPrebuiltStrategies();
      if (strategies && strategies.length > 0) {
        const qarp = strategies.find((s: any) => s.id === "qarp") || strategies[0];
        reset({
          start_date: qarp.config.start_date,
          end_date: qarp.config.end_date,
          initial_capital: qarp.config.initial_capital,
          rebalance_frequency: qarp.config.rebalance_frequency,
          portfolio_size: qarp.config.portfolio_size,
          position_sizing: qarp.config.position_sizing,
          metric_weight_field: qarp.config.metric_weight_field || "market_cap",
          filters: {
            min_market_cap: qarp.config.filters.min_market_cap,
            max_market_cap: qarp.config.filters.max_market_cap || 1000000,
            min_roce: qarp.config.filters.min_roce,
            min_pat: true,
          },
          ranking: qarp.config.ranking
        });
        addToast("Prebuilt strategy loaded", "success");
      }
    } catch (err: any) {
      setError("Failed to load strategy template");
      addToast("Failed to load prebuilt strategy", "error");
    } finally {
      setIsPrebuiltLoading(false);
    }
  };

  const onSubmit = async (data: any) => {
    if (!isWeightValid && watchRanking.length > 0) {
      setError("Ranking weights must sum to 1.0");
      addToast("Ranking weights must sum exactly to 1.0", "error");
      return;
    }
    if (new Date(data.end_date) <= new Date(data.start_date)) {
      setError("End Date must be after Start Date");
      addToast("End Date must be after Start Date", "error");
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      
      const payload = {
        run_name: `Strategy_${data.rebalance_frequency}_${data.portfolio_size}`,
        start_date: data.start_date,
        end_date: data.end_date,
        initial_capital: data.initial_capital,
        rebalance_frequency: data.rebalance_frequency,
        portfolio_size: data.portfolio_size,
        position_sizing: data.position_sizing,
        metric_weight_field: data.position_sizing === "metric_weighted" ? data.metric_weight_field : null,
        filters: {
          min_market_cap: data.filters.min_market_cap,
          max_market_cap: data.filters.max_market_cap,
          min_roce: data.filters.min_roce,
          min_pat: 1, 
        },
        ranking: data.ranking.map((r: any) => ({
          field: r.field,
          direction: r.direction,
          weight: parseFloat(r.weight)
        }))
      };

      const responseData = await runBacktest(payload);
      addToast("Simulation executed successfully", "success");
      navigate(`/results/${responseData.run_id}`);

    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || err.message || "Failed to initialize kernel";
      setError(errorMsg);
      addToast(errorMsg, "error");
    } finally {
      setIsLoading(false);
    }
  };

  const SidebarInput = ({ label, errorMsg, ...props }: any) => (
    <div className="mb-4">
      <label className="block text-slate-400 font-mono text-[10px] uppercase tracking-widest mb-1.5">{label}</label>
      <input 
        className={`w-full bg-slate-900 border rounded p-2 text-slate-200 text-sm font-mono focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all placeholder-slate-600 ${errorMsg ? 'border-red-500/50' : 'border-slate-700/50'}`} 
        {...props} 
      />
      {errorMsg && <p className="text-red-400 text-[10px] font-mono mt-1">{errorMsg}</p>}
    </div>
  );

  const SidebarSelect = ({ label, children, ...props }: any) => (
    <div className="mb-4">
      <label className="block text-slate-400 font-mono text-[10px] uppercase tracking-widest mb-1.5">{label}</label>
      <select 
        className="w-full bg-slate-900 border border-slate-700/50 rounded p-2 text-slate-200 text-sm font-mono focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none appearance-none transition-all" 
        {...props}
      >
        {children}
      </select>
    </div>
  );

  return (
    <div className="flex w-full h-full">
      {/* LEFT SIDEBAR - STRATEGY BUILDER */}
      <aside className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 h-full overflow-hidden shadow-xl z-10">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
          <div className="flex items-center gap-2 text-slate-200">
            <FileCode2 className="w-4 h-4 text-emerald-400" />
            <h2 className="font-mono text-sm tracking-wide font-semibold">STRATEGY_CFG</h2>
          </div>
          <button
            type="button"
            onClick={loadPrebuilt}
            disabled={isPrebuiltLoading || isLoading}
            className="flex items-center gap-1 text-[10px] font-mono tracking-wider bg-slate-800 hover:bg-slate-700 text-emerald-400 px-2 py-1 rounded border border-slate-700 transition-colors disabled:opacity-50"
          >
            {isPrebuiltLoading ? <div className="w-3 h-3 border border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin"/> : <Zap className="w-3 h-3" />}
            QARP
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {error && (
            <div className="bg-red-900/20 border border-red-900 text-red-400 p-3 rounded mb-4 text-xs font-mono">
              [ERR] {error}
            </div>
          )}

          <div className="space-y-6">
            {/* PARAMETERS */}
            <div>
              <div className="flex items-center gap-2 mb-3 text-slate-500">
                <Search className="w-3 h-3" />
                <h3 className="font-mono text-xs font-semibold tracking-widest uppercase">Scope & Capital</h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <SidebarInput label="Start Date" type="date" {...register("start_date", { required: "Required" })} errorMsg={errors.start_date?.message} />
                <SidebarInput 
                  label="End Date" 
                  type="date" 
                  {...register("end_date", { 
                    required: "Required",
                    validate: val => new Date(val) > new Date(watchStartDate) || "Must be after Start"
                  })} 
                  errorMsg={errors.end_date?.message}
                />
              </div>
              <SidebarInput label="Capital (INR)" type="number" step="1000" {...register("initial_capital", { min: { value: 10000, message: "Min 10,000" }})} errorMsg={errors.initial_capital?.message} />
              <div className="grid grid-cols-2 gap-3">
                <SidebarSelect label="Rebalance" {...register("rebalance_frequency")}>
                  <option value="monthly">1M</option>
                  <option value="quarterly">3M</option>
                  <option value="yearly">12M</option>
                </SidebarSelect>
                <SidebarInput label="Max Positions" type="number" {...register("portfolio_size", { min: { value: 1, message: "Min 1" }, max: { value: 50, message: "Max 50" }})} errorMsg={errors.portfolio_size?.message} />
              </div>
            </div>

            <div className="w-full h-px bg-slate-800 border-none my-2" />

            {/* UNIVERSE FILTERS */}
            <div>
              <div className="flex items-center gap-2 mb-3 text-slate-500">
                <Crosshair className="w-3 h-3" />
                <h3 className="font-mono text-xs font-semibold tracking-widest uppercase">Universe Constraints</h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <SidebarInput label="Min MCap (Cr)" type="number" {...register("filters.min_market_cap")} />
                <SidebarInput label="Max MCap (Cr)" type="number" {...register("filters.max_market_cap")} />
              </div>
              <SidebarInput label="Min ROCE (%)" type="number" step="0.1" {...register("filters.min_roce")} />
              
              <div className="mt-2 flex items-center gap-2 group cursor-not-allowed">
                {/* Modern toggle switch for PAT */}
                <div className="relative inline-block w-8 outline-none align-middle select-none transition duration-200 ease-in">
                  <input type="checkbox" checked disabled className="toggle-checkbox absolute block w-4 h-4 rounded-full bg-slate-200 border-2 border-emerald-500 appearance-none cursor-pointer translate-x-4 transition-transform z-10" />
                  <label className="toggle-label block overflow-hidden h-4 rounded-full bg-emerald-500/20 cursor-pointer"></label>
                </div>
                <span className="font-mono text-[10px] text-slate-400 tracking-wider">REQ_POSITIVE_PAT <span className="opacity-50">(LCKD)</span></span>
              </div>
            </div>

            <div className="w-full h-px bg-slate-800 border-none my-2" />

            {/* MULTI-FACTOR RANKING */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-slate-500">
                  <GitPullRequest className="w-3 h-3" />
                  <h3 className="font-mono text-xs font-semibold tracking-widest uppercase">Multi-Factor Score</h3>
                </div>
                <button 
                  type="button" 
                  onClick={() => { if (rankingFields.length < 3) appendRanking({ field: "roe", direction: "desc", weight: 0.5 }); }}
                  disabled={rankingFields.length >= 3}
                  className="text-emerald-400 hover:text-emerald-300 font-mono text-[10px] tracking-wider transition-colors disabled:opacity-30 disabled:hover:text-emerald-400"
                >
                  + ADD
                </button>
              </div>

              <div className="space-y-3">
                {rankingFields.map((field, index) => (
                  <div key={field.id} className="bg-slate-900 border border-slate-800 rounded p-3 relative group">
                    <button 
                      type="button" 
                      onClick={() => removeRanking(index)} 
                      className="absolute top-2 right-2 text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity p-1 bg-slate-950 rounded border border-slate-800"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    
                    <div className="mb-2 w-11/12">
                      <select {...register(`ranking.${index}.field`)} className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-slate-300 text-xs font-mono outline-none">
                        <option value="roe">ROE</option>
                        <option value="roce">ROCE</option>
                        <option value="pe_ratio">PE_RATIO</option>
                        <option value="pb_ratio">PB_RATIO</option>
                        <option value="revenue">REVENUE</option>
                      </select>
                    </div>
                    
                    <div className="flex gap-2 items-center">
                      <select {...register(`ranking.${index}.direction`)} className="flex-1 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-slate-400 text-[10px] font-mono outline-none">
                        <option value="desc">DESC (HIGH-LOW)</option>
                        <option value="asc">ASC (LOW-HIGH)</option>
                      </select>
                      
                      <div className="w-20 relative flex items-center">
                        <span className="absolute left-2 text-[10px] text-slate-500 font-mono">W:</span>
                        <input type="number" step="0.05" min="0" max="1" {...register(`ranking.${index}.weight`)} className="w-full bg-slate-950 border border-slate-800 rounded py-1 pl-6 pr-1 text-slate-300 text-[10px] font-mono outline-none" />
                      </div>
                    </div>
                  </div>
                ))}
                
                {rankingFields.length > 0 && !isWeightValid && (
                  <p className="text-amber-500 text-[10px] font-mono flex items-start gap-1">
                    <Info className="w-3 h-3 shrink-0 mt-0.5" />
                    W_SUM={totalWeight.toFixed(2)}. MUST EQUAL 1.00
                  </p>
                )}
              </div>
            </div>

            <div className="w-full h-px bg-slate-800 border-none my-2" />

            {/* POSITION SIZING */}
            <div>
              <div className="flex items-center gap-2 mb-3 text-slate-500">
                <PieChartIcon className="w-3 h-3" />
                <h3 className="font-mono text-xs font-semibold tracking-widest uppercase">Execution Sizing</h3>
              </div>
              
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer p-2 border border-slate-800 rounded bg-slate-900/50 hover:bg-slate-800/50 transition-colors">
                  <input type="radio" value="equal" {...register("position_sizing")} className="accent-emerald-500 w-3 h-3" />
                  <span className="text-slate-300 text-xs font-mono tracking-wider">EQUAL_WEIGHT</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer p-2 border border-slate-800 rounded bg-slate-900/50 hover:bg-slate-800/50 transition-colors">
                  <input type="radio" value="market_cap" {...register("position_sizing")} className="accent-emerald-500 w-3 h-3" />
                  <span className="text-slate-300 text-xs font-mono tracking-wider">MCAP_WEIGHT</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer p-2 border border-slate-800 rounded bg-slate-900/50 hover:bg-slate-800/50 transition-colors">
                  <input type="radio" value="metric_weighted" {...register("position_sizing")} className="accent-emerald-500 w-3 h-3" />
                  <span className="text-slate-300 text-xs font-mono tracking-wider">CUSTOM_FACTOR</span>
                </label>
              </div>

              {watchPositionSizing === "metric_weighted" && (
                <div className="mt-3 p-3 bg-slate-900/50 border border-slate-800 rounded">
                  <SidebarSelect label="Weighting Factor" {...register("metric_weight_field")}>
                    <option value="market_cap">Market Cap</option>
                    <option value="roe">ROE</option>
                    <option value="pe_ratio">PE Ratio</option>
                    <option value="revenue">Revenue</option>
                  </SidebarSelect>
                </div>
              )}
            </div>

            <div className="pt-4 pb-8">
              <button 
                type="submit" 
                disabled={isLoading || (rankingFields.length > 0 && !isWeightValid)}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-900 font-mono font-bold tracking-widest text-sm py-3 rounded transition-colors flex items-center justify-center gap-2 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:shadow-[0_0_25px_rgba(16,185,129,0.5)]"
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-slate-900/30 border-t-slate-900 rounded-full animate-spin" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                {isLoading ? "EXECUTING..." : "RUN.COMPILE()"}
              </button>
            </div>
            
          </div>
        </form>
      </aside>

      {/* RIGHT MAIN VIEW - RESULTS */}
      <main className="flex-1 overflow-y-auto bg-slate-950 p-6 relative">
        {runId ? (
          <ResultsView runId={runId} />
        ) : (
          <div className="flex h-full items-center justify-center text-center">
            <div className="max-w-md space-y-4 text-slate-500 font-mono">
              <div className="w-20 h-20 bg-slate-900 border border-slate-800 rounded-full flex items-center justify-center mx-auto mb-6 shadow-2xl">
                <Activity className="w-8 h-8 text-slate-700" />
              </div>
              <h2 className="text-xl font-bold text-slate-300 tracking-wider">AWAITING INSTRUCTIONS</h2>
              <p className="text-sm">Configure strategy parameters in the sidebar to the left and initialize the compile sequence.</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

const PieChartIcon = ({className}: {className?: string}) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
)
