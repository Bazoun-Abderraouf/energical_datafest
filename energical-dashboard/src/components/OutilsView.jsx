import { useState } from 'react';
import { reactivation, fmtDAfull } from '../data/realData';
import HeadlineInsight from './HeadlineInsight';

export default function OutilsView({ isDarkMode }) {
  const { atRiskClients, avgClientValue } = reactivation;

  const [target, setTarget] = useState(500);    // # dormant clients contacted
  const [cost, setCost] = useState(600);         // DA per contact (SMS+call+offer)
  const [rate, setRate] = useState(12);          // % expected reactivation

  const cardBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';
  const subCardBg = isDarkMode ? 'bg-white/[0.02] border-white/[0.04]' : 'bg-black/[0.02] border-black/[0.04]';

  // Real, traceable economics — no fabricated multiplier.
  const reactivated = Math.round(target * (rate / 100));
  const campaignCost = target * cost;
  const recovered = reactivated * avgClientValue;       // avg dormant client value (61.6M / 2015)
  const net = recovered - campaignCost;
  const roi = campaignCost > 0 ? (net / campaignCost) * 100 : 0;

  return (
    <div className="p-8 space-y-6 overflow-y-auto flex-1 bg-transparent">
      <div className="space-y-1">
        <h2 className="text-xl font-extrabold tracking-tight text-white">Simulateur de campagne de réactivation</h2>
        <p className="text-xs text-slate-500">Combien récupérer des 61.6M DA endormis — économie 100% traçable</p>
      </div>

      <HeadlineInsight kicker="Le levier le plus rentable" accent="rose" isDarkMode={isDarkMode}>
        2 015 clients dormants valent <span className="text-rose-400">61.6M DA</span> de CA historique
        (≈ {fmtDAfull(avgClientValue)} / client). En réactiver ne serait-ce qu'une fraction surpasse tout budget d'acquisition.
      </HeadlineInsight>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CONTROLS */}
        <div className={`p-6 rounded-2xl shadow-xl space-y-6 ${cardBg}`}>
          <Slider label="Clients dormants ciblés" value={target.toLocaleString('fr-FR')} accent="text-blue-400"
            input={<input type="range" min="100" max={atRiskClients} step="50" value={target} onChange={(e) => setTarget(+e.target.value)} className="w-full accent-blue-600" />} />
          <div className="pt-4 border-t border-white/5">
            <Slider label="Coût par contact (DA)" value={`${cost.toLocaleString('fr-FR')} DA`} accent="text-rose-400"
              input={<input type="range" min="100" max="2000" step="50" value={cost} onChange={(e) => setCost(+e.target.value)} className="w-full accent-rose-500" />} />
          </div>
          <div className="pt-4 border-t border-white/5">
            <Slider label="Taux de réactivation attendu" value={`${rate}%`} accent="text-emerald-400"
              input={<input type="range" min="2" max="30" step="1" value={rate} onChange={(e) => setRate(+e.target.value)} className="w-full accent-emerald-500" />} />
          </div>
          <p className="text-[10px] text-slate-500 leading-snug pt-2">
            Hypothèse : un client réactivé revaut sa valeur moyenne historique ({fmtDAfull(avgClientValue)}). Curseurs = variables business, le reste est calculé.
          </p>
        </div>

        {/* RESULTS */}
        <div className={`p-6 rounded-2xl shadow-xl flex flex-col justify-between ${cardBg}`}>
          <div>
            <p className="text-[10px] font-mono font-bold text-cyan-400 uppercase tracking-widest mb-4">Projection de la campagne</p>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <Stat cardBg={subCardBg} label="Clients réactivés" value={reactivated.toLocaleString('fr-FR')} color="text-white" />
              <Stat cardBg={subCardBg} label="Coût campagne" value={fmtDAfull(campaignCost)} color="text-rose-400" />
            </div>
            <Stat cardBg={subCardBg} label="CA récupéré (estimé)" value={fmtDAfull(recovered)} color="text-emerald-400" full />
          </div>

          <div className="mt-6 pt-6 border-t border-white/10 flex items-end justify-between">
            <div>
              <p className="text-[11px] text-slate-400 font-bold uppercase mb-1">Gain net projeté</p>
              <p className={`text-3xl font-black font-mono tracking-tighter ${net > 0 ? 'text-emerald-400' : 'text-rose-500'}`}>{fmtDAfull(net)}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-400 font-bold uppercase mb-1">ROI</p>
              <p className={`text-3xl font-black font-mono tracking-tighter ${roi > 0 ? 'text-emerald-400' : 'text-rose-500'}`}>{roi.toFixed(0)}%</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Slider({ label, value, accent, input }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between">
        <label className="text-xs font-bold font-mono text-slate-400 uppercase">{label}</label>
        <span className={`text-xs font-mono font-bold ${accent}`}>{value}</span>
      </div>
      {input}
    </div>
  );
}

function Stat({ cardBg, label, value, color, full }) {
  return (
    <div className={`p-4 rounded-xl border ${cardBg} ${full ? 'col-span-2' : ''}`}>
      <p className="text-[10px] text-slate-400 font-mono mb-1">{label}</p>
      <p className={`text-xl font-mono font-bold ${color}`}>{value}</p>
    </div>
  );
}
