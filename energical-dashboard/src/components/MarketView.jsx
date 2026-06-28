import { useState } from 'react';
import {
  BrainCircuit,
  Crosshair,
  Database,
  MapPinned,
  Radar,
  RefreshCw,
  TrendingUp,
  UploadCloud,
} from 'lucide-react';
import HeadlineInsight from './HeadlineInsight';
import { fmtDA, fmtDAfull, wilayas as seededWilayas } from '../data/realData';
import { buildMarketIntelligence } from '../utils/marketIntelligence';

const baselineRanking = seededWilayas
  .map((wilaya) => ({
    name: wilaya.name,
    currentRevenue: wilaya.volume,
    predictedRevenue: wilaya.rev23,
    predictedUplift: null,
    predictedGrowthPct: null,
    share: wilaya.share,
    growthPct: wilaya.yoy,
    momentumPct: wilaya.yoy,
    confidence: null,
    clients: null,
    orders: null,
    units: null,
    categories: null,
    dominantCategory: 'Données historiques',
    opportunityScore: wilaya.volume,
    recommendation: "Chargez un CSV pour activer le ciblage wilaya par modèle d'apprentissage.",
    monthlyHistory: [
      { month: '2022', revenue: wilaya.rev22 },
      { month: '2023', revenue: wilaya.rev23 },
    ],
    isBaseline: true,
  }))
  .sort((left, right) => right.currentRevenue - left.currentRevenue);

export default function MarketView({ isDarkMode }) {
  const [analysis, setAnalysis] = useState(null);
  const [selectedName, setSelectedName] = useState(baselineRanking[0].name);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [fileMeta, setFileMeta] = useState(null);

  const cardBg = isDarkMode ? 'glass-panel text-white' : 'glass-panel-light text-slate-900';
  const softCardBg = isDarkMode ? 'bg-white/[0.03] border-white/[0.06]' : 'bg-black/[0.02] border-black/[0.06]';
  const mutedText = isDarkMode ? 'text-slate-400' : 'text-slate-600';

  const ranking = analysis?.ranking ?? baselineRanking;
  const selected = ranking.find((entry) => entry.name === selectedName) || ranking[0];
  const targetWilaya = analysis?.topTarget || ranking[0];
  const isModelActive = Boolean(analysis);

  async function handleUpload(event) {
    const [file] = event.target.files || [];
    if (!file) {
      return;
    }

    setIsProcessing(true);
    setError('');

    try {
      const csvText = await file.text();
      const nextAnalysis = buildMarketIntelligence(csvText);
      setAnalysis(nextAnalysis);
      setSelectedName(nextAnalysis.topTarget.name);
      setFileMeta({
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
    } catch (uploadError) {
      setAnalysis(null);
      setFileMeta(null);
      setSelectedName(baselineRanking[0].name);
      setError(uploadError.message || "Impossible d'analyser le fichier chargé.");
    } finally {
      setIsProcessing(false);
      event.target.value = '';
    }
  }

  function clearUpload() {
    setAnalysis(null);
    setFileMeta(null);
    setError('');
    setSelectedName(baselineRanking[0].name);
  }

  return (
    <div className="p-8 space-y-6 overflow-y-auto flex-1 bg-transparent">
      <div className="space-y-1">
        <h2 className="text-xl font-extrabold tracking-tight text-white">Intelligence Marché</h2>
        <p className={`text-xs ${mutedText}`}>
          Ciblage territorial, upload CSV et prédiction de la prochaine wilaya à pousser en marketing
        </p>
      </div>

      <HeadlineInsight kicker="Décision marché" accent="cyan" isDarkMode={isDarkMode}>
        {isModelActive ? (
          <>
            Le modèle wilaya × mois recommande <span className="text-cyan-400">{targetWilaya.name}</span> comme
            prochaine cible, avec <span className="text-emerald-400">{fmtDA(targetWilaya.predictedUplift)}</span> de
            hausse attendue le mois suivant et une confiance à{' '}
            <span className="text-white">{targetWilaya.confidence}%</span>.
          </>
        ) : (
          <>
            La vue marché ne repose plus sur une carte décorative : elle classe les wilayas par opportunité.
            Chargez un CSV transactions pour entraîner le modèle directement dans le dashboard et obtenir la
            prochaine wilaya à cibler.
          </>
        )}
      </HeadlineInsight>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className={`xl:col-span-4 p-6 rounded-2xl ${cardBg}`}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className={`text-[11px] uppercase font-mono font-bold ${mutedText}`}>Upload marché</p>
              <h3 className="text-lg font-black tracking-tight mt-2">Activez le ciblage par CSV</h3>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <UploadCloud className="w-4 h-4" />
            </div>
          </div>

          <label
            htmlFor="market-upload"
            className={`mt-5 block rounded-2xl border border-dashed p-5 cursor-pointer transition-all ${softCardBg} hover:border-cyan-400/40 hover:bg-cyan-500/[0.04]`}
          >
            <input
              id="market-upload"
              type="file"
              accept=".csv,text/csv"
              onChange={handleUpload}
              className="hidden"
            />
            <p className="text-sm font-bold text-white">Déposer ou choisir un fichier CSV</p>
            <p className={`text-[11px] leading-relaxed mt-2 ${mutedText}`}>
              Compatible avec `energical_transactions_anonymized.csv` ou `transactions_clean.csv`.
              Colonnes minimales : date, wilaya, montant.
            </p>
            {isProcessing && (
              <div className="mt-4 flex items-center gap-3 text-cyan-400 text-[11px] font-mono font-bold uppercase">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Analyse et entraînement du modèle...
              </div>
            )}
          </label>

          <div className={`mt-4 p-4 rounded-xl border ${softCardBg}`}>
            <p className={`text-[10px] font-mono font-bold uppercase ${mutedText}`}>Fichier courant</p>
            <p className="text-sm font-bold mt-2 text-white">
              {fileMeta ? `${fileMeta.name} · ${fileMeta.sizeKb} KB` : 'Aucun upload actif'}
            </p>
            <p className={`text-[11px] mt-2 ${mutedText}`}>
              {analysis
                ? `${analysis.fileSummary.acceptedRows.toLocaleString('fr-FR')} lignes gardées · ${analysis.fileSummary.wilayas} wilayas · ${analysis.fileSummary.months} mois`
                : 'Le dashboard reste exploitable avec le snapshot historique intégré.'}
            </p>
            {analysis && (
              <button
                type="button"
                onClick={clearUpload}
                className="mt-4 inline-flex items-center gap-2 px-3 py-2 rounded-full text-[10px] font-mono font-bold uppercase tracking-widest border border-white/10 text-slate-300 hover:text-white hover:border-cyan-400/30"
              >
                <RefreshCw className="w-3 h-3" />
                Revenir au snapshot
              </button>
            )}
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/20 bg-rose-500/10 p-4">
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-rose-400">Upload refusé</p>
              <p className="text-xs text-rose-100 mt-2 leading-relaxed">{error}</p>
            </div>
          )}
        </div>

        <div className={`xl:col-span-4 p-6 rounded-2xl ${cardBg}`}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className={`text-[11px] uppercase font-mono font-bold ${mutedText}`}>Wilaya cible</p>
              <h3 className="text-3xl font-black tracking-tight mt-2 text-white">{targetWilaya.name}</h3>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Crosshair className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4">
            <MetricBox
              label={isModelActive ? 'Hausse prévue' : 'Volume actuel'}
              value={isModelActive ? fmtDA(targetWilaya.predictedUplift) : fmtDA(targetWilaya.currentRevenue)}
              tone={isModelActive ? 'emerald' : 'cyan'}
            />
            <MetricBox
              label={isModelActive ? 'Confiance' : 'Croissance 2023'}
              value={isModelActive ? `${targetWilaya.confidence}%` : formatSignedPercent(targetWilaya.growthPct)}
              tone={isModelActive ? 'cyan' : targetWilaya.growthPct >= 0 ? 'emerald' : 'rose'}
            />
          </div>

          <div className={`mt-4 p-4 rounded-xl border ${softCardBg}`}>
            <p className={`text-[10px] font-mono font-bold uppercase ${mutedText}`}>Pourquoi elle sort en tête</p>
            <p className="text-sm font-semibold mt-2 text-white leading-relaxed">
              {isModelActive
                ? targetWilaya.recommendation
                : `${targetWilaya.name} domine le snapshot actuel avec ${targetWilaya.share}% du volume et ${formatSignedPercent(targetWilaya.growthPct)} de variation 2022→2023.`}
            </p>
          </div>
        </div>

        <div className={`xl:col-span-4 p-6 rounded-2xl ${cardBg}`}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className={`text-[11px] uppercase font-mono font-bold ${mutedText}`}>Moteur ML</p>
              <h3 className="text-lg font-black tracking-tight mt-2 text-white">
                {isModelActive ? 'Ridge Regression sur panel wilaya' : 'Mode veille'}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-violet-500/10 border border-violet-500/20 text-violet-400">
              <BrainCircuit className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <ModelStatRow
              label="Revenu couvert"
              value={analysis ? fmtDA(analysis.fileSummary.revenue) : fmtDA(baselineRanking[0].currentRevenue)}
            />
            <ModelStatRow
              label="Échantillons train"
              value={analysis ? analysis.model.trainingSamples.toLocaleString('fr-FR') : 'upload requis'}
            />
            <ModelStatRow
              label="Erreur MAE"
              value={analysis?.model.diagnostics.mae ? fmtDA(analysis.model.diagnostics.mae) : 'n/a'}
            />
            <ModelStatRow
              label="Précision directionnelle"
              value={analysis?.model.diagnostics.directionalAccuracy ? `${Math.round(analysis.model.diagnostics.directionalAccuracy)}%` : 'n/a'}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className={`xl:col-span-7 p-6 rounded-2xl ${cardBg}`}>
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <p className={`text-[11px] uppercase font-mono font-bold ${mutedText}`}>Matrice d'opportunité</p>
              <h3 className="text-lg font-black tracking-tight text-white mt-2">
                {isModelActive ? 'Part de marché vs croissance prédite' : 'Part de marché vs croissance observée'}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-500/10 border border-blue-500/20 text-blue-400">
              <Radar className="w-4 h-4" />
            </div>
          </div>

          <OpportunityMatrix
            points={ranking.slice(0, 10)}
            selectedName={selected.name}
            onSelect={setSelectedName}
            isModelActive={isModelActive}
            isDarkMode={isDarkMode}
          />
        </div>

        <div className={`xl:col-span-5 p-6 rounded-2xl ${cardBg}`}>
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <p className={`text-[11px] uppercase font-mono font-bold ${mutedText}`}>Classement terrain</p>
              <h3 className="text-lg font-black tracking-tight text-white mt-2">Priorités wilaya</h3>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <MapPinned className="w-4 h-4" />
            </div>
          </div>

          <div className="space-y-3">
            {ranking.slice(0, 8).map((entry, index) => {
              const isActive = entry.name === selected.name;
              return (
                <button
                  key={entry.name}
                  type="button"
                  onClick={() => setSelectedName(entry.name)}
                  className={`w-full text-left rounded-2xl border p-4 transition-all ${isActive ? 'border-cyan-400/40 bg-cyan-500/[0.08]' : `${softCardBg} hover:border-white/15`}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className={`text-[10px] font-mono font-bold uppercase ${mutedText}`}>#{index + 1} Wilaya</p>
                      <h4 className="text-base font-black tracking-tight text-white mt-1">{entry.name}</h4>
                      <p className={`text-[11px] mt-2 ${mutedText}`}>
                        {isModelActive
                          ? `${fmtDA(entry.predictedUplift)} attendus · ${entry.confidence}% confiance`
                          : `${fmtDA(entry.currentRevenue)} · ${formatSignedPercent(entry.growthPct)}`}
                      </p>
                    </div>
                    <div className={`px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${isActive ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/20' : 'bg-white/[0.04] text-slate-300 border border-white/[0.06]'}`}>
                      {isModelActive ? `${Math.round(entry.share)}% share` : 'snapshot'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className={`xl:col-span-8 p-6 rounded-2xl ${cardBg}`}>
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <p className={`text-[11px] uppercase font-mono font-bold ${mutedText}`}>Lecture détaillée</p>
              <h3 className="text-2xl font-black tracking-tight text-white mt-2">{selected.name}</h3>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <MetricBox label="Volume actuel" value={fmtDA(selected.currentRevenue)} tone="cyan" />
            <MetricBox
              label={isModelActive ? 'Revenu mois suivant' : 'Croissance 2023'}
              value={isModelActive ? fmtDA(selected.predictedRevenue) : formatSignedPercent(selected.growthPct)}
              tone={isModelActive ? 'emerald' : selected.growthPct >= 0 ? 'emerald' : 'rose'}
            />
            <MetricBox label="Part de marché" value={`${selected.share.toFixed(1)}%`} tone="violet" />
            <MetricBox
              label={isModelActive ? 'Clients actifs' : 'Dominante'}
              value={isModelActive ? String(selected.clients || 0) : selected.dominantCategory}
              tone="amber"
            />
          </div>

          <div className={`mt-5 rounded-2xl border p-5 ${softCardBg}`}>
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <p className={`text-[10px] uppercase font-mono font-bold ${mutedText}`}>
                  {isModelActive ? 'Historique 6 derniers mois' : 'Lecture historique'}
                </p>
                <p className="text-sm text-white font-semibold mt-1">
                  {isModelActive
                    ? `Tendance récente sur ${selected.name}`
                    : `Comparaison 2022 → 2023 pour ${selected.name}`}
                </p>
              </div>
              <div className={`text-[11px] font-mono ${mutedText}`}>
                {isModelActive ? selected.recommendation : 'Upload requis pour les séries mensuelles'}
              </div>
            </div>

            <HistoryBars history={selected.monthlyHistory} isDarkMode={isDarkMode} />
          </div>
        </div>

        <div className={`xl:col-span-4 p-6 rounded-2xl ${cardBg}`}>
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <p className={`text-[11px] uppercase font-mono font-bold ${mutedText}`}>Brief opérationnel</p>
              <h3 className="text-lg font-black tracking-tight text-white mt-2">Plan d'activation</h3>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-500/10 border border-rose-500/20 text-rose-400">
              <Database className="w-4 h-4" />
            </div>
          </div>

          <div className="space-y-4">
            <ActionCard
              title="Signal principal"
              body={
                isModelActive
                  ? `${selected.name} affiche ${fmtDA(selected.predictedUplift)} de potentiel additionnel, pour ${selected.share.toFixed(1)}% de part actuelle.`
                  : `${selected.name} pèse ${fmtDAfull(selected.currentRevenue)} sur le snapshot historique actuel.`
              }
              tone="cyan"
            />
            <ActionCard
              title="Catégorie dominante"
              body={selected.dominantCategory || 'Non détectée'}
              tone="violet"
            />
            <ActionCard
              title="Action recommandée"
              body={selected.recommendation}
              tone={isModelActive ? 'emerald' : 'amber'}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function OpportunityMatrix({ points, selectedName, onSelect, isModelActive, isDarkMode }) {
  const width = 560;
  const height = 320;
  const padding = 42;
  const xMax = Math.max(...points.map((point) => point.share), 10);
  const yValues = points.map((point) => (isModelActive ? point.predictedGrowthPct : point.growthPct));
  const yMin = Math.min(...yValues, 0);
  const yMax = Math.max(...yValues, 10);
  const revenueMax = Math.max(...points.map((point) => point.currentRevenue), 1);
  const neutralLine = plotY(0, yMin, yMax, height, padding);

  function plotX(value) {
    return padding + (value / xMax) * (width - padding * 2);
  }

  function plotRadius(revenue) {
    return 7 + (revenue / revenueMax) * 16;
  }

  return (
    <div className="rounded-2xl border border-white/[0.05] p-3 bg-black/[0.08]">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        <rect x="0" y="0" width={width} height={height} rx="18" fill={isDarkMode ? 'rgba(15,23,42,0.55)' : 'rgba(255,255,255,0.7)'} />
        <line x1={padding} y1={neutralLine} x2={width - padding} y2={neutralLine} stroke="rgba(148,163,184,0.2)" strokeDasharray="4 4" />
        <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="rgba(148,163,184,0.3)" />
        <line x1={padding} y1={padding} x2={padding} y2={height - padding} stroke="rgba(148,163,184,0.3)" />

        <text x={padding} y="22" fill="rgba(148,163,184,0.85)" fontSize="10" fontWeight="700">
          {isModelActive ? 'Croissance prédite mois suivant' : 'Croissance observée 2022→2023'}
        </text>
        <text x={width - 118} y={height - 12} fill="rgba(148,163,184,0.85)" fontSize="10" fontWeight="700">
          Part de marché
        </text>

        {points.map((point) => {
          const yMetric = isModelActive ? point.predictedGrowthPct : point.growthPct;
          const cx = plotX(point.share);
          const cy = plotY(yMetric, yMin, yMax, height, padding);
          const radius = plotRadius(point.currentRevenue);
          const isActive = point.name === selectedName;

          return (
            <g key={point.name} onClick={() => onSelect(point.name)} className="cursor-pointer">
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill={isActive ? 'rgba(34,211,238,0.25)' : 'rgba(59,130,246,0.16)'}
                stroke={isActive ? 'rgba(34,211,238,0.95)' : 'rgba(148,163,184,0.45)'}
                strokeWidth="2"
              />
              <text
                x={cx}
                y={cy + 4}
                textAnchor="middle"
                fill={isActive ? 'white' : 'rgba(226,232,240,0.85)'}
                fontSize="10"
                fontWeight="700"
              >
                {point.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function MetricBox({ label, value, tone }) {
  const tones = {
    cyan: 'text-cyan-300 bg-cyan-500/[0.08] border-cyan-500/20',
    emerald: 'text-emerald-300 bg-emerald-500/[0.08] border-emerald-500/20',
    violet: 'text-violet-300 bg-violet-500/[0.08] border-violet-500/20',
    amber: 'text-amber-300 bg-amber-500/[0.08] border-amber-500/20',
    rose: 'text-rose-300 bg-rose-500/[0.08] border-rose-500/20',
  };

  return (
    <div className={`rounded-2xl border p-4 ${tones[tone] || tones.cyan}`}>
      <p className="text-[10px] font-mono font-bold uppercase tracking-widest opacity-75">{label}</p>
      <p className="text-lg font-black tracking-tight mt-2">{value}</p>
    </div>
  );
}

function ModelStatRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.05] bg-white/[0.03] px-4 py-3">
      <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-slate-400">{label}</span>
      <span className="text-sm font-bold text-white">{value}</span>
    </div>
  );
}

function ActionCard({ title, body, tone }) {
  const tones = {
    cyan: 'border-cyan-500/20 bg-cyan-500/[0.08] text-cyan-100',
    emerald: 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-100',
    violet: 'border-violet-500/20 bg-violet-500/[0.08] text-violet-100',
    amber: 'border-amber-500/20 bg-amber-500/[0.08] text-amber-100',
  };

  return (
    <div className={`rounded-2xl border p-4 ${tones[tone] || tones.cyan}`}>
      <p className="text-[10px] font-mono font-bold uppercase tracking-widest opacity-75">{title}</p>
      <p className="text-sm font-semibold mt-2 leading-relaxed">{body}</p>
    </div>
  );
}

function HistoryBars({ history, isDarkMode }) {
  const maxRevenue = Math.max(...history.map((point) => point.revenue), 1);

  return (
    <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
      {history.map((point) => (
        <div
          key={point.month}
          className={`rounded-xl border p-3 ${isDarkMode ? 'border-white/[0.05] bg-white/[0.03]' : 'border-black/[0.06] bg-black/[0.02]'}`}
        >
          <div className="h-24 flex items-end">
            <div
              className="w-full rounded-lg bg-gradient-to-t from-cyan-500 via-blue-500 to-emerald-400"
              style={{ height: `${Math.max(8, (point.revenue / maxRevenue) * 100)}%` }}
            />
          </div>
          <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 mt-3">{shortMonth(point.month)}</p>
          <p className="text-xs font-bold text-white mt-1">{fmtDA(point.revenue)}</p>
        </div>
      ))}
    </div>
  );
}

function plotY(value, minValue, maxValue, height, padding) {
  const span = maxValue - minValue || 1;
  return height - padding - ((value - minValue) / span) * (height - padding * 2);
}

function formatSignedPercent(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'n/a';
  }
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(1)}%`;
}

function shortMonth(month) {
  if (!month.includes('-')) {
    return month;
  }

  const [year, monthIndex] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, monthIndex - 1, 1)));
}
