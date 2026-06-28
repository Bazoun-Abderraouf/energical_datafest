import { marketBasketRules } from '../data/aiData';
import RfmSegments from './RfmSegments';
import TopProductsPanel from './TopProductsPanel';
import HeadlineInsight from './HeadlineInsight';

export const AnalysisView = ({ isDarkMode }) => {
  const cardBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';

  return (
    <div className="p-8 space-y-6 overflow-y-auto flex-1 bg-transparent">
      <div className="space-y-1">
        <h2 className="text-xl font-extrabold tracking-tight text-white">Intelligence Analytique</h2>
        <p className="text-xs text-slate-500">Segmentation client, cross-selling et rentabilité</p>
      </div>

      <HeadlineInsight kicker="Où est la valeur" accent="violet" isDarkMode={isDarkMode}>
        79 <span className="text-violet-400">Champions</span> (2% des clients) font 45.4% du CA — et le panier-type
        cache des affinités à <span className="text-violet-400">lift 175.9×</span> prêtes à devenir des bundles.
      </HeadlineInsight>

      {/* RFM CUSTOMER SEGMENTATION */}
      <RfmSegments isDarkMode={isDarkMode} />

      {/* TOP PRODUCTS & MARGIN */}
      <TopProductsPanel isDarkMode={isDarkMode} />

      <div className={`p-6 rounded-2xl shadow-xl ${cardBg}`}>
        
        {/* MARKET BASKET ANALYSIS WIDGET */}
        <div className="mb-8 p-5 border border-blue-500/20 bg-blue-500/5 rounded-xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-blue-400 uppercase tracking-wider font-mono">Moteur de Cross-Selling (Apriori AI)</h3>
            <span className="px-2 py-0.5 text-[9px] bg-blue-500/20 text-blue-300 rounded border border-blue-500/30">LIFT &gt; 1.5</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {marketBasketRules.map((rule, idx) => (
              <div key={idx} className="p-3 bg-black/20 border border-white/5 rounded-lg transition-all hover:bg-black/40 cursor-pointer hover:border-blue-500/50">
                <p className="text-[10px] text-slate-400 mb-1">Si achat de : <span className="text-white font-bold">{rule.target}</span></p>
                <p className="text-xs text-blue-300 font-bold mb-2">→ Suggérer : {rule.recommendation}</p>
                <div className="flex justify-between items-center border-t border-white/5 pt-2">
                  <span className="text-[10px] font-mono text-slate-500">Lift {rule.lift} · Conf {rule.confidence}</span>
                  <span className="text-[10px] font-mono font-bold text-emerald-400" title="CA combiné réel de la paire">{rule.impact}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* PIPELINE LOGS */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">Pipeline DataFest Logs</h3>
          <div className="overflow-x-auto">
             <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-500 uppercase tracking-wider">
                  <tr><th className="py-3">Job Name</th><th className="py-3">Status</th><th className="py-3">Records Processed</th></tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-300">
                  <tr><td className="py-3 font-mono text-emerald-400">02_data_cleaning.ipynb</td><td className="py-3 text-emerald-400">Success</td><td className="py-3">16 814 / 17 263 lignes (97.4%)</td></tr>
                  <tr><td className="py-3 font-mono text-violet-400">rfm.py — segmentation</td><td className="py-3 text-emerald-400">Success</td><td className="py-3">4 116 clients · 7 segments</td></tr>
                  <tr><td className="py-3 font-mono text-blue-400">churn_model (Random Forest)</td><td className="py-3 text-emerald-400">Success</td><td className="py-3">143 clients · 49.5% churn · ROC-AUC 0.72</td></tr>
                  <tr><td className="py-3 font-mono text-rose-400">basket.py — Apriori</td><td className="py-3 text-emerald-400">Success</td><td className="py-3">124 règles · lift max 175.9×</td></tr>
                </tbody>
             </table>
          </div>
        </div>

      </div>
    </div>
  );
};
