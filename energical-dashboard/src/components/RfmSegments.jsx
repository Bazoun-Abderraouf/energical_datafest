import { rfmSegments, fmtDA } from '../data/realData';

export default function RfmSegments({ isDarkMode }) {
  const cardBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';
  const maxShare = Math.max(...rfmSegments.map((s) => s.shareRev));

  return (
    <div className={`p-6 rounded-2xl shadow-xl ${cardBg}`}>
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-lg font-extrabold tracking-tight">Segmentation RFM · 4 116 clients</h3>
        <span className="px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-widest text-violet-400 bg-violet-500/10 border border-violet-500/20 rounded-full">7 segments</span>
      </div>
      <p className="text-xs text-slate-500 mb-6">Récence · Fréquence · Montant — qui porte le chiffre d'affaires, et qui s'éteint</p>

      <div className="space-y-3">
        {rfmSegments.map((s) => (
          <div key={s.segment} className="group">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${s.atRisk ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                <span className="font-bold">{s.segment}</span>
                <span className="text-slate-500 font-mono text-[10px]">{s.clients.toLocaleString('fr-FR')} clients</span>
              </div>
              <span className="font-mono font-bold text-slate-300">{fmtDA(s.revenue)} · {s.shareRev}%</span>
            </div>
            <div className="w-full bg-black/30 rounded-full h-2 overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all duration-1000 ${s.atRisk ? 'bg-gradient-to-r from-rose-600 to-rose-400' : 'bg-gradient-to-r from-emerald-600 to-emerald-400'}`}
                style={{ width: `${(s.shareRev / maxShare) * 100}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">{s.action}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 pt-4 border-t border-white/[0.05] flex items-center justify-between text-[11px]">
        <span className="text-slate-400">79 <span className="text-emerald-400 font-bold">Champions</span> (2%) = <span className="font-mono font-bold">45.4%</span> du CA</span>
        <span className="text-slate-400">2 015 clients à risque = <span className="text-rose-400 font-mono font-bold">61.6M DA</span> dormants</span>
      </div>
    </div>
  );
}
