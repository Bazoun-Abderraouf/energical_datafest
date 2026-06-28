import { CalendarClock } from 'lucide-react';
import { seasonality, categories, fmtDA } from '../data/realData';

export default function SeasonalityPanel({ isDarkMode }) {
  const cardBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';
  const maxIdx = Math.max(...seasonality.map((s) => s.idx));

  const barColor = (idx) =>
    idx >= 120 ? 'bg-emerald-500' : idx <= 75 ? 'bg-rose-500/70' : 'bg-cyan-500/60';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* SEASONALITY INDEX */}
      <div className={`lg:col-span-7 p-6 rounded-2xl shadow-xl ${cardBg}`}>
        <h3 className="text-lg font-extrabold tracking-tight">Indice de saisonnalité</h3>
        <p className="text-xs text-slate-500 mb-6">Base 100 = mois moyen · sur 3 ans de transactions</p>

        <div className="flex items-end justify-between gap-2 h-48">
          {seasonality.map((s) => (
            <div key={s.m} className="flex-1 flex flex-col items-center justify-end h-full group">
              <span className="text-[9px] font-mono font-bold text-slate-400 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">{s.idx}</span>
              <div
                className={`w-full rounded-t-md ${barColor(s.idx)} transition-all duration-700`}
                style={{ height: `${(s.idx / maxIdx) * 100}%` }}
              />
              <span className="text-[9px] font-mono text-slate-500 mt-2">{s.m}</span>
            </div>
          ))}
        </div>
        {/* baseline 100 marker */}
        <div className="flex items-center gap-2 mt-4 text-[10px] text-slate-500">
          <span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" /> haute saison (≥120)
          <span className="w-2 h-2 rounded-sm bg-rose-500/70 inline-block ml-3" /> creux (≤75)
          <span className="ml-auto font-mono">Déc 159 ▲ · Juin 50 ▼</span>
        </div>
      </div>

      {/* RESTOCK CALENDAR */}
      <div className={`lg:col-span-5 p-6 rounded-2xl shadow-xl ${cardBg}`}>
        <div className="flex items-center gap-2 mb-1">
          <CalendarClock className="w-4 h-4 text-amber-400" />
          <h3 className="text-lg font-extrabold tracking-tight">Calendrier de réappro</h3>
        </div>
        <p className="text-xs text-slate-500 mb-5">Commander avant = pic − délai fournisseur</p>

        <div className="space-y-2.5">
          {categories.map((c) => (
            <div key={c.name} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.05]">
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{c.name}</p>
                <p className="text-[10px] text-slate-500 font-mono">{fmtDA(c.revenue)} · pic {c.peak} · {c.leadDays}j</p>
              </div>
              <div className="text-right shrink-0 ml-3">
                <p className="text-[9px] text-slate-500 font-mono uppercase">commander avant</p>
                <p className="text-sm font-mono font-black text-amber-400">{c.orderBefore}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
