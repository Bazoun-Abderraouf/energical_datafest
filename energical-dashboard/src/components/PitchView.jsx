
const beats = [
  {
    n: '01', kicker: 'Le terrain', accent: 'cyan',
    title: '3 ans, 219.96M DA, 4 116 clients',
    body: 'ENERGICAL nous confie 17 263 lignes de transactions. Première étape : une seule source propre et défendable — 16 814 lignes conservées (97.4%), chaque imperfection volontaire flaggée, pas supprimée.',
  },
  {
    n: '02', kicker: 'Risque #1 — fragilité', accent: 'rose',
    title: 'Un seul client = 32.8% du chiffre d\'affaires',
    body: '79 « Champions » (2% des clients) pèsent 45.4% du CA, et un méga-compte à lui seul un tiers. La maison tient sur très peu de piliers — il faut les protéger et élargir la base.',
  },
  {
    n: '03', kicker: 'Risque #2 — argent endormi', accent: 'amber',
    title: '61.6M DA dorment chez 2 015 clients',
    body: 'La segmentation RFM isole les inactifs. Notre simulateur chiffre la réactivation : à 12% de reprise sur 500 contacts, le ROI dépasse 1 000%. C\'est le levier le moins cher de l\'entreprise.',
  },
  {
    n: '04', kicker: 'Opportunité — timing', accent: 'emerald',
    title: 'Le Sanitaire culmine en décembre (×2.1 vs été)',
    body: 'Les chaudières (produit n°1, 19.3M DA) sont saisonnières. Délai fournisseur 30 j → commander avant fin novembre, sinon rupture sur le pic le plus rentable de l\'année. Le tableau de bord le signale automatiquement.',
  },
  {
    n: '05', kicker: 'Opportunité — panier', accent: 'violet',
    title: 'Des paires d\'achat à lift 175.9×',
    body: 'L\'analyse Apriori révèle des affinités fortes (interrupteur → prise assortie, sonnette → moniteur). Systématiser ces bundles transforme des co-achats déjà réels en CA additionnel récurrent.',
  },
  {
    n: '06', kicker: 'La décision', accent: 'cyan',
    title: 'Prévoir, puis agir — 6.5M DA visés en déc. 2024',
    body: 'Notre prévision conserve la saisonnalité réelle et guide trésorerie et stock. Tout est réuni dans un seul tableau de bord : voir le risque, chiffrer l\'action, déclencher la campagne.',
  },
];

const accents = {
  cyan: 'border-cyan-500/30 from-cyan-500/[0.07] text-cyan-400',
  rose: 'border-rose-500/30 from-rose-500/[0.07] text-rose-400',
  amber: 'border-amber-500/30 from-amber-500/[0.07] text-amber-400',
  emerald: 'border-emerald-500/30 from-emerald-500/[0.07] text-emerald-400',
  violet: 'border-violet-500/30 from-violet-500/[0.07] text-violet-400',
};

export default function PitchView({ isDarkMode }) {
  const title = isDarkMode ? 'text-white' : 'text-slate-900';

  return (
    <div className="p-8 space-y-6 overflow-y-auto flex-1 bg-transparent">
      <div className="space-y-1 mb-2">
        <h2 className="text-2xl font-black tracking-tight text-white">ENERGICAL · Data Intelligence</h2>
        <p className="text-xs text-slate-500">Challenge 2 — du fichier brut à la décision commerciale, en une histoire</p>
      </div>

      {beats.map((b) => {
        const a = accents[b.accent];
        return (
          <div key={b.n} className={`relative overflow-hidden rounded-2xl border bg-gradient-to-r to-transparent p-6 md:p-8 flex gap-6 items-start ${a.split(' ').slice(0, 2).join(' ')}`}>
            <div className={`text-4xl md:text-5xl font-black font-mono shrink-0 ${a.split(' ')[2]} opacity-80`}>{b.n}</div>
            <div className="min-w-0">
              <p className={`text-[10px] font-mono font-bold uppercase tracking-widest mb-1 ${a.split(' ')[2]}`}>{b.kicker}</p>
              <h3 className={`text-lg md:text-2xl font-extrabold tracking-tight mb-2 ${title}`}>{b.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed max-w-3xl">{b.body}</p>
            </div>
          </div>
        );
      })}

      <p className="text-center text-[10px] text-slate-600 font-mono pt-2">
        Chaque chiffre est calculé depuis transactions_clean.csv — aucune donnée inventée.
      </p>
    </div>
  );
}
