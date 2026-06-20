import { Outlet, Link, useLocation } from "react-router-dom";
import { Activity, History, Columns, Hexagon } from "lucide-react";

export default function Layout() {
  const location = useLocation();

  const navLinks = [
    { name: "WORKSPACE", path: "/new", icon: Activity },
    { name: "HISTORY", path: "/history", icon: History },
    { name: "COMPARE", path: "/compare", icon: Columns },
  ];

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col font-sans text-slate-200 selection:bg-emerald-500/30">
      <header className="bg-slate-900/80 border-b border-slate-800 h-14 flex items-center justify-between px-4 shrink-0 z-20 sticky top-0 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="bg-emerald-500/20 p-1.5 rounded text-emerald-400">
            <Hexagon className="w-5 h-5 fill-emerald-500/20 stroke-[1.5]" />
          </div>
          <span className="font-mono font-bold text-sm text-slate-100 tracking-widest uppercase">Qode<span className="text-emerald-400">.Edge</span></span>
        </div>
        <nav className="flex items-center gap-2">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.path || (link.path === '/new' && location.pathname.startsWith('/results'));
            return (
              <Link
                key={link.name}
                to={link.path}
                className={`flex items-center gap-2 px-3 py-1.5 rounded font-mono text-[11px] font-semibold tracking-widest transition-colors uppercase ${
                  isActive
                    ? "bg-slate-800 text-emerald-400 border border-slate-700/50"
                    : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-emerald-400" : "text-slate-500"}`} />
                {link.name}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <main className="flex-1 overflow-hidden flex relative">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
