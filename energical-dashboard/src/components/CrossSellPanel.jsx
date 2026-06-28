import { ArrowRight, Boxes } from 'lucide-react';
import { basketRules, fmtDA, fmtDAfull } from '../data/realData';

// Apriori market-basket → a recommendation engine framed as money, not stats.
export default function CrossSellPanel({ isDarkMode }) {
  const panelBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';
  const sub = isDarkMode ? 'bg-white/[0.02] border-white/[0.05]' : 'bg-black/[0.02] border-black/[0.06]';
  const title = isDarkMode ? 'text-white' : 'text-slate-900';

  const addressable = basketRules.reduce((s, r) => s + r.pairRevenue, 0);
  const maxLift = Math.max(...basketRules.map((r) => r.lift));

  const stats = [
    { v: fmtDA(addressable), note: 'CA co-acheté adressable' },
    { v: `${maxLift}×`, note: 'lift maximal (Apriori)' },
    { v: basketRules.length, note: 'règles prêtes à bundler' },
  ];

  return (
    <div className={`p-6 rounded-2xl shadow-xl ${panelBg}`}>
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <Boxes className="w-4 h-4 text-violet-400" />
          <h3 className={`text-lg font-extrabold tracking-tight ${title}`}>Moteur de ventes croisées</h3>
        </div>
        <span className="px-3 py-1 text-[9px] font-mono font-bold uppercase tracking-widest text-violet-400 bg-violet-500/10 border border-violet-500/20 rounded-full">Apriori</span>
      </div>

      <div className="grid grid-cols-3 gap-2.5 mb-5">
        {stats.map((s) => (
          <div key={s.note} className={`p-3 rounded-xl border ${sub}`}>
            <p className="text-xl font-mono font-black text-violet-400">{s.v}</p>
            <p className="text-[9px] text-slate-500 leading-tight mt-0.5">{s.note}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {basketRules.map((r) => (
          <div key={r.ifBuy} className={`p-4 rounded-xl border ${sub} hover:border-violet-500/40 transition-colors`}>
            <p className="text-[10px] text-slate-500 mb-1">Client achète</p>
            <p className={`text-xs font-bold leading-snug ${title}`}>{r.ifBuy}</p>
            <div className="flex items-center gap-1.5 text-violet-400 my-2">
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              <p className="text-xs font-bold leading-snug">{r.then}</p>
            </div>
            <div className="flex justify-between items-center border-t border-white/5 pt-2 mt-2">
              <span className="text-[10px] font-mono text-slate-500">lift {r.lift}× · {r.confidence}% conf</span>
              <span className="text-[10px] font-mono font-bold text-emerald-400" title={`CA combiné réel de la paire — ${fmtDAfull(r.pairRevenue)}`}>+{fmtDA(r.pairRevenue)}</span>
            </div>
          </div>
        ))}
      </div>

      <p className="text-[10px] text-slate-500 mt-4 leading-relaxed">
        Chaque règle = une suggestion automatique au point de vente. Un client qui prend
        « {basketRules[0].ifBuy} » reprend « {basketRules[0].then} » <span className="text-violet-400 font-bold">{basketRules[0].confidence}%</span> du temps
        ({basketRules[0].lift}× plus que le hasard) — la transformer en bundle proposé capte un panier plus large sans nouveau client.
      </p>
    </div>
  );
}
