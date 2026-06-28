import { useState } from 'react';
import { Activity } from 'lucide-react';
import { churnML, fmtDA, fmtDAfull } from '../data/realData';

// Random Forest churn result — the model's money, trust, and "why" in one screen.
export default function ChurnModelPanel({ isDarkMode }) {
  const [done, setDone] = useState({});
  const panelBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';
  const title = isDarkMode ? 'text-white' : 'text-slate-900';
  const tableBorder = isDarkMode ? 'border-white/[0.05]' : 'border-black/[0.05]';
  const sub = isDarkMode ? 'bg-white/[0.02] border-white/[0.05]' : 'bg-black/[0.02] border-black/[0.06]';
  const maxW = Math.max(...churnML.drivers.map((d) => d.weight));

  const trust = [
    { k: 'ROC-AUC', v: churnML.rocAuc.toFixed(2), note: 'CV groupée (5 plis)' },
    { k: 'Rappel churn', v: `${churnML.recallChurn}%`, note: 'des partants captés' },
    { k: 'Précision', v: `${churnML.precisionChurn}%`, note: 'des signalés réels' },
    { k: 'Cohorte', v: `${churnML.churnRate}%`, note: 'équilibrée (vs 82% naïf)' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

      {/* MONEY HERO + MODEL TRUST */}
      <div className={`p-6 rounded-2xl flex flex-col justify-between shadow-[0_0_30px_rgba(244,63,94,0.06)] border-rose-500/20 ${panelBg}`}>
        <div>
          <div className="flex justify-between items-center mb-4">
            <p className="text-[10px] font-mono font-bold text-rose-400 uppercase tracking-widest">Valeur sur le départ</p>
            <Activity className="w-4 h-4 text-rose-400" />
          </div>
          <h3 className={`text-4xl font-black tracking-tight ${title}`}>5.5M <span className="text-lg opacity-60">DA</span></h3>
          <p className="text-xs text-slate-500 mt-1">
            <span className="text-rose-400 font-bold">{churnML.clientsAtRisk} clients réguliers</span> signalés sur {churnML.cohort} —
            pendant qu'un commercial peut encore les sauver.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mt-6">
          {trust.map((m) => (
            <div key={m.k} className={`p-3 rounded-xl border ${sub}`}>
              <p className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-wide">{m.k}</p>
              <p className="text-lg font-mono font-black text-rose-400 mt-0.5">{m.v}</p>
              <p className="text-[9px] text-slate-500 leading-tight mt-0.5">{m.note}</p>
            </div>
          ))}
        </div>
      </div>

      {/* SCORED BOOK — real per-client probabilities */}
      <div className={`lg:col-span-2 p-6 rounded-2xl shadow-[0_0_30px_rgba(244,63,94,0.05)] flex flex-col ${panelBg}`}>
        <div className="flex justify-between items-center mb-5">
          <div>
            <h3 className={`text-lg font-extrabold tracking-tight ${title}`}>Comptes à sauver en priorité</h3>
            <p className="text-[11px] text-slate-500">Probabilité de départ prédite par le Random Forest · valeur réelle</p>
          </div>
          <span className="px-3 py-1 text-[9px] font-mono font-bold uppercase tracking-widest text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-full">RF scoré</span>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-xs font-medium">
            <thead>
              <tr className={`border-b text-slate-500 font-bold uppercase tracking-wider ${tableBorder}`}>
                <th className="py-2.5 px-2">Client</th>
                <th className="py-2.5 px-2 w-[34%]">Risque de départ</th>
                <th className="py-2.5 px-2 text-right">Retard</th>
                <th className="py-2.5 px-2 text-right">Valeur</th>
                <th className="py-2.5 px-2 text-center">Action</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${tableBorder}`}>
              {churnML.scored.map((c) => (
                <tr key={c.id} className="hover:bg-rose-500/[0.02] transition-colors">
                  <td className={`py-3 px-2 font-mono font-bold ${title}`}>{c.id}</td>
                  <td className="py-3 px-2">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-black/30 overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-rose-500 to-rose-400" style={{ width: `${c.proba}%` }} />
                      </div>
                      <span className="font-mono font-bold text-rose-400 w-9 text-right">{c.proba}%</span>
                    </div>
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-slate-400" title="Retard vs sa propre cadence (>1 = en retard)">{c.overdue}×</td>
                  <td className="py-3 px-2 font-mono font-bold text-right text-emerald-400" title={fmtDAfull(c.value)}>{fmtDA(c.value)}</td>
                  <td className="py-3 px-2 text-center">
                    {done[c.id] ? (
                      <span className="text-[10px] font-bold text-emerald-500">✓ RELANCÉ</span>
                    ) : (
                      <button
                        onClick={() => setDone((p) => ({ ...p, [c.id]: true }))}
                        className="px-3 py-1 text-[9px] font-bold bg-rose-600 hover:bg-rose-500 text-white rounded transition-colors uppercase tracking-wider"
                      >
                        Relancer
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* WHY THE MODEL FLAGS THEM */}
        <div className={`mt-5 pt-4 border-t ${tableBorder}`}>
          <p className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest mb-3">Pourquoi le modèle les signale</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
            {churnML.drivers.map((d) => (
              <div key={d.label} className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline">
                    <span className="text-[11px] font-bold truncate">{d.label}</span>
                    <span className="text-[9px] font-mono text-slate-500 ml-2 shrink-0">{(d.weight * 100).toFixed(0)}%</span>
                  </div>
                  <div className="h-1 rounded-full bg-black/30 overflow-hidden mt-1">
                    <div className="h-full rounded-full bg-rose-400/70" style={{ width: `${(d.weight / maxW) * 100}%` }} />
                  </div>
                  <p className="text-[9px] text-slate-500 leading-tight mt-0.5">{d.gloss}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
