import { ShieldCheck, Trash2, Flag } from 'lucide-react';
import { dataQuality } from '../data/realData';
import HeadlineInsight from './HeadlineInsight';

const toneText = {
  blue: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  violet: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  rose: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
  cyan: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
  emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
};

export default function DataQualityView({ isDarkMode }) {
  const cardBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';
  const dq = dataQuality;

  // funnel widths
  const pct = (n) => (n / dq.rawLines) * 100;

  return (
    <div className="p-8 space-y-6 overflow-y-auto flex-1 bg-transparent">
      <div className="space-y-1">
        <h2 className="text-xl font-extrabold tracking-tight text-white">Qualité & nettoyage des données</h2>
        <p className="text-xs text-slate-500">Les imperfections sont volontaires — leur traitement documenté est noté</p>
      </div>

      <HeadlineInsight kicker="Politique : signaler, pas supprimer" accent="emerald" isDarkMode={isDarkMode}>
        17 263 lignes brutes → <span className="text-emerald-400">16 814 conservées (97.4%)</span>. Seules 101 « commandes
        fantômes » irrécupérables sont supprimées ; tout le reste est gardé et porte un <span className="text-emerald-400">flag</span> auditable.
      </HeadlineInsight>

      {/* CLEANING FUNNEL */}
      <div className={`p-6 rounded-2xl shadow-xl ${cardBg}`}>
        <h3 className="text-lg font-extrabold tracking-tight mb-5">Entonnoir de nettoyage</h3>
        <div className="space-y-4">
          <FunnelRow label="Lignes brutes" value={dq.rawLines} width={100} color="bg-slate-600" sub="fichier source anonymisé" />
          <FunnelRow label="Commandes fantômes supprimées" value={dq.ghostDropped} width={pct(dq.ghostDropped) + 4} color="bg-rose-500" sub="produit + quantité + montant manquants ensemble (MNAR)" icon={Trash2} />
          <FunnelRow label="Lignes propres conservées" value={dq.cleanLines} width={pct(dq.cleanLines)} color="bg-emerald-500" sub="97.4% — chaque anomalie restante est flaggée, pas jetée" icon={ShieldCheck} />
        </div>
      </div>

      {/* FLAG SYSTEM */}
      <div className={`p-6 rounded-2xl shadow-xl ${cardBg}`}>
        <div className="flex items-center gap-2 mb-1">
          <Flag className="w-4 h-4 text-cyan-400" />
          <h3 className="text-lg font-extrabold tracking-tight">Système de flags (piste d'audit)</h3>
        </div>
        <p className="text-xs text-slate-500 mb-5">Chaque ligne douteuse est conservée et marquée — l'analyse aval décide quoi filtrer</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {dq.flags.map((f) => (
            <div key={f.label} className="flex items-start gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/[0.05]">
              <div className={`shrink-0 px-3 py-2 rounded-lg border font-mono font-black text-lg ${toneText[f.tone]}`}>
                {f.count.toLocaleString('fr-FR')}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold">{f.label}</p>
                <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{f.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* VALIDATION WINS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ProofCard cardBg={cardBg} big="0 j" label="Erreur médiane d'imputation des dates" sub="holdout : on cache une vraie date, on la reconstruit, on mesure" />
        <ProofCard cardBg={cardBg} big="2" label="Villes étrangères interceptées" sub="Bamako (Mali) & Les Ulis (France) — qu'un simple .title() aurait laissées" />
        <ProofCard cardBg={cardBg} big="0" label="Incohérences grossiste" sub="verdict wholesale au niveau client, pas par ligne" />
      </div>
    </div>
  );
}

function FunnelRow({ label, value, width, color, sub, icon: Icon }) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="font-bold flex items-center gap-2">{Icon && <Icon className="w-3.5 h-3.5 opacity-70" />}{label}</span>
        <span className="font-mono font-bold">{value.toLocaleString('fr-FR')}</span>
      </div>
      <div className="w-full bg-black/30 rounded-full h-3 overflow-hidden">
        <div className={`h-3 rounded-full ${color} transition-all duration-1000`} style={{ width: `${Math.max(width, 3)}%` }} />
      </div>
      <p className="text-[10px] text-slate-500 mt-1">{sub}</p>
    </div>
  );
}

function ProofCard({ cardBg, big, label, sub }) {
  return (
    <div className={`p-5 rounded-2xl shadow-xl ${cardBg}`}>
      <p className="text-3xl font-black tracking-tight text-emerald-400">{big}</p>
      <p className="text-xs font-bold mt-2">{label}</p>
      <p className="text-[10px] text-slate-500 mt-1 leading-snug">{sub}</p>
    </div>
  );
}
