import { Activity, TrendingUp, Boxes } from 'lucide-react';
import KpiStrip from './KpiStrip';
import RevenueForecastChart from './RevenueForecastChart';
import SeasonalityPanel from './SeasonalityPanel';
import ChurnModelPanel from './ChurnModelPanel';
import CrossSellPanel from './CrossSellPanel';
import HeadlineInsight from './HeadlineInsight';

// Static class strings per accent — Tailwind can't see interpolated class names.
const ACCENTS = {
  rose:    { box: 'bg-rose-500/10 border-rose-500/20',       icon: 'text-rose-400',    text: 'text-rose-400' },
  emerald: { box: 'bg-emerald-500/10 border-emerald-500/20', icon: 'text-emerald-400', text: 'text-emerald-400' },
  violet:  { box: 'bg-violet-500/10 border-violet-500/20',   icon: 'text-violet-400',  text: 'text-violet-400' },
};

// Section header: a model's name + its one-line money promise.
function ModelHeader({ icon: Icon, accent, n, name, promise }) {
  const a = ACCENTS[accent] || ACCENTS.rose;
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className={`flex items-center justify-center w-9 h-9 rounded-xl border shrink-0 ${a.box}`}>
        <Icon className={`w-4 h-4 ${a.icon}`} />
      </div>
      <div>
        <p className={`text-[10px] font-mono font-bold uppercase tracking-widest ${a.text}`}>Modèle {n} · {name}</p>
        <h2 className="text-xl font-extrabold tracking-tight">{promise}</h2>
      </div>
    </div>
  );
}

export default function DashboardView({ isDarkMode }) {
  const cardBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';
  const textMuted = isDarkMode ? 'text-slate-400' : 'text-slate-600';

  return (
    <div className="p-8 overflow-y-auto flex-1 bg-transparent space-y-10">

      <HeadlineInsight kicker="Trois modèles, un objectif : de la donnée à l'argent" accent="cyan" isDarkMode={isDarkMode}>
        Nos modèles ne montrent pas des chiffres, ils décident où agir :
        <span className="text-rose-400"> 5.5M DA</span> de clients réguliers sur le départ,
        <span className="text-emerald-400"> 28.2M DA</span> projetés sur 6 mois, et
        <span className="text-violet-400"> 2.4M DA</span> de ventes croisées dormantes à activer.
      </HeadlineInsight>

      {/* ───────────── MODÈLE 1 · CHURN (Random Forest) ───────────── */}
      <section>
        <ModelHeader icon={Activity} accent="rose" n="1" name="Churn — Random Forest"
          promise="Qui va arrêter d'acheter — avant qu'il ne parte" />
        <HeadlineInsight kicker="Pourquoi c'est de l'argent" accent="rose" isDarkMode={isDarkMode}>
          Le modèle classe chaque client régulier par risque de départ (ROC-AUC 0.72, validé sans fuite).
          Il isole <span className="text-rose-400">81 comptes = 5.5M DA</span> encore récupérables — une relance ciblée
          coûte un appel, la perte coûte le client entier.
        </HeadlineInsight>
        <div className="mt-4">
          <ChurnModelPanel isDarkMode={isDarkMode} />
        </div>
      </section>

      {/* ───────────── MODÈLE 2 · PRÉVISION + RÉAPPRO ───────────── */}
      <section>
        <ModelHeader icon={TrendingUp} accent="emerald" n="2" name="Prévision — lissage saisonnier"
          promise="Combien on vendra, et quand commander" />
        <HeadlineInsight kicker="Pourquoi c'est de l'argent" accent="emerald" isDarkMode={isDarkMode}>
          La prévision projette <span className="text-emerald-400">28.2M DA sur 6 mois</span>, pic à 6.5M DA en décembre.
          Le calendrier de réappro en déduit la date limite de commande : le Sanitaire (59% du CA) culmine en décembre
          à <span className="text-amber-400">2.1× l'été</span> — commander après le 1ᵉʳ novembre, c'est rompre le stock sur le pic le plus rentable.
        </HeadlineInsight>
        <div className="mt-4 space-y-6">
          <RevenueForecastChart isDarkMode={isDarkMode} />
          <SeasonalityPanel isDarkMode={isDarkMode} />
          <div className={`p-6 rounded-2xl shadow-xl ${cardBg}`}>
            <p className={`text-[11px] uppercase font-mono font-bold mb-4 ${textMuted}`}>Décision du modèle · Chaudières (Sanitaire)</p>
            <div className="p-4 rounded-xl border text-amber-400 bg-amber-500/[0.04] border-amber-500/[0.15]">
              <p className="text-[11px] font-bold leading-normal">
                COMMANDER AVANT FIN NOVEMBRE
                <br />
                <span className="text-[10px] font-normal text-amber-500/80">
                  Le Sanitaire (59% du CA, mené par la Chaudière SL-DL32 à 19.3M DA) culmine en décembre avec un ratio
                  hiver/été de 2.1×. Délai fournisseur estimé : 30 jours → toute commande passée après le 1ᵉʳ novembre
                  expose à une rupture sur le pic le plus rentable de l'année.
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── MODÈLE 3 · VENTES CROISÉES (Apriori) ───────────── */}
      <section>
        <ModelHeader icon={Boxes} accent="violet" n="3" name="Ventes croisées — Apriori"
          promise="Quoi proposer en plus, à chaque panier" />
        <HeadlineInsight kicker="Pourquoi c'est de l'argent" accent="amber" isDarkMode={isDarkMode}>
          Le moteur a trouvé des affinités à <span className="text-violet-400">lift 175.9×</span> assises sur
          <span className="text-violet-400"> 2.4M DA</span> de co-achats. Chaque règle devient une suggestion automatique :
          plus de panier, zéro nouveau client à acquérir.
        </HeadlineInsight>
        <div className="mt-4">
          <CrossSellPanel isDarkMode={isDarkMode} />
        </div>
      </section>

      {/* CONTEXTE D'AFFAIRES — la donnée brute, en appui, pas en vedette */}
      <section className="pt-2">
        <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-500 mb-3">Contexte d'affaires</p>
        <KpiStrip isDarkMode={isDarkMode} />
      </section>

    </div>
  );
}
