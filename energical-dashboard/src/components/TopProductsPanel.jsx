import { topProducts, fmtDA } from '../data/realData';

export default function TopProductsPanel({ isDarkMode }) {
  const cardBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';
  const tableBorder = isDarkMode ? 'border-white/[0.05]' : 'border-black/[0.05]';
  const maxRev = Math.max(...topProducts.map((p) => p.revenue));

  return (
    <div className={`p-6 rounded-2xl shadow-xl ${cardBg}`}>
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-lg font-extrabold tracking-tight">Top produits · CA & marge estimée</h3>
        <span className="px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full">marge catalogue</span>
      </div>
      <p className="text-xs text-slate-500 mb-5">Les 5 chaudières SL en tête = le cœur du CA et de la marge brute (Sanitaire)</p>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className={`border-b text-slate-500 font-bold uppercase tracking-wider ${tableBorder}`}>
              <th className="py-2.5 px-2">#</th>
              <th className="py-2.5 px-2">Produit</th>
              <th className="py-2.5 px-2 text-right">CA réalisé</th>
              <th className="py-2.5 px-2 text-right">Marge est.</th>
              <th className="py-2.5 px-2 text-right">Marge DA</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${tableBorder}`}>
            {topProducts.map((p) => {
              const marginDA = p.revenue * (p.marginPct / 100);
              return (
                <tr key={p.rank} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-2.5 px-2 font-mono text-slate-500">{p.rank}</td>
                  <td className="py-2.5 px-2">
                    <span className="font-bold">{p.name}</span>
                    <div className="w-28 bg-black/30 rounded-full h-1 mt-1 overflow-hidden">
                      <div className="bg-cyan-400 h-1 rounded-full" style={{ width: `${(p.revenue / maxRev) * 100}%` }} />
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono font-bold">{fmtDA(p.revenue)}</td>
                  <td className="py-2.5 px-2 text-right font-mono text-slate-400">{p.marginPct}%</td>
                  <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-400">{fmtDA(marginDA)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[10px] text-slate-500 mt-3">Marge = CA × marge_estimee_pct du catalogue (indicative, fournie par ENERGICAL pour l'analyse de rentabilité).</p>
    </div>
  );
}
