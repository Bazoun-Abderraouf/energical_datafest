import { TrendingUp, Users, ShoppingCart, AlertTriangle, ShieldCheck, Crown } from 'lucide-react';
import { kpis } from '../data/realData';

const cards = [
  { icon: TrendingUp, label: 'Chiffre d\'affaires net', value: '219.96M', unit: 'DA', sub: 'hors retours & impayés', tone: 'emerald' },
  { icon: Users, label: 'Clients', value: kpis.clients.toLocaleString('fr-FR'), unit: '', sub: `${kpis.orders.toLocaleString('fr-FR')} commandes`, tone: 'cyan' },
  { icon: AlertTriangle, label: 'Revenu dormant à risque', value: '61.6M', unit: 'DA', sub: `${kpis.atRiskClients.toLocaleString('fr-FR')} clients inactifs`, tone: 'rose' },
  { icon: Crown, label: 'Concentration méga-client', value: `${kpis.megaClientShare}`, unit: '%', sub: '1 compte = 1/3 du CA', tone: 'amber' },
  { icon: ShieldCheck, label: 'Données conservées', value: `${kpis.retention}`, unit: '%', sub: `${kpis.linesClean.toLocaleString('fr-FR')} / ${kpis.linesRaw.toLocaleString('fr-FR')} lignes`, tone: 'blue' },
  { icon: ShoppingCart, label: 'Panier-type (cross-sell)', value: '175.9', unit: 'x', sub: 'lift Apriori max', tone: 'violet' },
];

const tones = {
  emerald: 'text-emerald-400 from-emerald-500/10',
  cyan: 'text-cyan-400 from-cyan-500/10',
  rose: 'text-rose-400 from-rose-500/10',
  amber: 'text-amber-400 from-amber-500/10',
  blue: 'text-blue-400 from-blue-500/10',
  violet: 'text-violet-400 from-violet-500/10',
};

export default function KpiStrip({ isDarkMode }) {
  const cardBg = isDarkMode ? 'glass-panel' : 'glass-panel-light';
  const labelMuted = isDarkMode ? 'text-slate-400' : 'text-slate-500';
  const valueColor = isDarkMode ? 'text-white' : 'text-slate-900';

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
      {cards.map((c) => {
        const Icon = c.icon;
        const tone = tones[c.tone];
        return (
          <div key={c.label} className={`relative overflow-hidden p-4 rounded-2xl ${cardBg} bg-gradient-to-br ${tone} to-transparent`}>
            <div className="flex items-center justify-between mb-3">
              <p className={`text-[9px] font-mono font-bold uppercase tracking-wider ${labelMuted} leading-tight pr-2`}>{c.label}</p>
              <Icon className={`w-4 h-4 shrink-0 ${tone.split(' ')[0]}`} />
            </div>
            <p className={`text-2xl font-black tracking-tight ${valueColor}`}>
              {c.value}<span className="text-sm font-bold ml-0.5 opacity-70">{c.unit}</span>
            </p>
            <p className={`text-[10px] mt-1 ${labelMuted}`}>{c.sub}</p>
          </div>
        );
      })}
    </div>
  );
}
