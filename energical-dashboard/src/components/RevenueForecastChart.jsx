import { monthlyRevenue, revenueForecast, fmtDA } from '../data/realData';

// Hand-rolled SVG (matches the existing map aesthetic, no chart dependency).
export default function RevenueForecastChart({ isDarkMode }) {
  const cardBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';
  const axis = isDarkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
  const labelFill = isDarkMode ? '#64748b' : '#94a3b8';

  const W = 800, H = 280, ML = 14, MR = 14, MT = 22, MB = 26;
  const actual = monthlyRevenue.map(([m, v]) => ({ m, v }));
  const fc = revenueForecast.map(([m, v]) => ({ m, v }));
  const all = [...actual, ...fc];
  const n = all.length;
  const maxV = Math.max(...all.map((d) => d.v)) * 1.08;

  const x = (i) => ML + (i / (n - 1)) * (W - ML - MR);
  const y = (v) => MT + (1 - v / maxV) * (H - MT - MB);

  const linePath = (pts, off = 0) =>
    pts.map((d, i) => `${i === 0 ? 'M' : 'L'} ${x(i + off).toFixed(1)} ${y(d.v).toFixed(1)}`).join(' ');

  const actualPath = linePath(actual);
  const areaPath = `${actualPath} L ${x(actual.length - 1)} ${H - MB} L ${x(0)} ${H - MB} Z`;
  // forecast line starts at the last actual point so the curve is continuous
  const fcLine = `M ${x(actual.length - 1)} ${y(actual[actual.length - 1].v)} ` +
    fc.map((d, i) => `L ${x(actual.length + i)} ${y(d.v)}`).join(' ');
  const boundaryX = x(actual.length - 0.5);

  // peak label (2023-12) and trough
  const peak = actual.reduce((a, b) => (b.v > a.v ? b : a));
  const peakIdx = actual.indexOf(peak);

  // year tick positions
  const yearTicks = [];
  all.forEach((d, i) => { if (d.m.endsWith('-01') || i === 0) yearTicks.push({ i, label: d.m.slice(0, 4) }); });

  return (
    <div className={`p-6 rounded-2xl shadow-xl ${cardBg}`}>
      <div className="flex items-center justify-between mb-1">
        <div>
          <h3 className="text-lg font-extrabold tracking-tight">Revenu mensuel & projection 6 mois</h3>
          <p className="text-xs text-slate-500">36 mois réels (2021–2024) · lissage exponentiel saisonnier</p>
        </div>
        <div className="flex items-center gap-4 text-[10px] font-mono font-bold">
          <span className="flex items-center gap-1.5 text-cyan-400"><span className="w-3 h-0.5 bg-cyan-400 inline-block" />Réel</span>
          <span className="flex items-center gap-1.5 text-emerald-400"><span className="w-3 h-0.5 bg-emerald-400 inline-block border-dashed" style={{ borderTop: '2px dashed' }} />Prévu</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto mt-3 overflow-visible">
        <defs>
          <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* gridlines at 4M / 8M / 12M */}
        {[4_000_000, 8_000_000, 12_000_000].map((g) => (
          <g key={g}>
            <line x1={ML} y1={y(g)} x2={W - MR} y2={y(g)} stroke={axis} strokeWidth="1" />
            <text x={ML} y={y(g) - 4} fill={labelFill} fontSize="9" fontFamily="monospace">{fmtDA(g)}</text>
          </g>
        ))}

        {/* forecast zone */}
        <rect x={boundaryX} y={MT} width={W - MR - boundaryX} height={H - MT - MB} fill="#10b981" opacity="0.04" />
        <line x1={boundaryX} y1={MT} x2={boundaryX} y2={H - MB} stroke="#10b981" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
        <text x={boundaryX + 6} y={MT + 10} fill="#10b981" fontSize="9" fontFamily="monospace" fontWeight="bold">PRÉVISION</text>

        {/* actual area + line */}
        <path d={areaPath} fill="url(#revFill)" />
        <path d={actualPath} fill="none" stroke="#06b6d4" strokeWidth="2" strokeLinejoin="round" />

        {/* forecast line */}
        <path d={fcLine} fill="none" stroke="#10b981" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
        {fc.map((d, i) => (
          <circle key={d.m} cx={x(actual.length + i)} cy={y(d.v)} r="2.5" fill="#10b981" />
        ))}

        {/* peak marker */}
        <circle cx={x(peakIdx)} cy={y(peak.v)} r="3.5" fill="#fff" stroke="#06b6d4" strokeWidth="2" />
        <text x={x(peakIdx)} y={y(peak.v) - 8} fill={isDarkMode ? '#fff' : '#0f172a'} fontSize="10" fontWeight="bold" textAnchor="middle">
          {fmtDA(peak.v)} · {peak.m}
        </text>

        {/* year ticks */}
        {yearTicks.map((t) => (
          <text key={t.i} x={x(t.i)} y={H - 8} fill={labelFill} fontSize="10" fontFamily="monospace" textAnchor="middle">{t.label}</text>
        ))}
      </svg>

      <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
        Pic récurrent en décembre (chauffage/sanitaire) · creux structurel en juin. La projection conserve la saisonnalité réelle
        et remonte vers <span className="text-emerald-400 font-bold">6.5M DA en décembre 2024</span>.
      </p>
    </div>
  );
}
