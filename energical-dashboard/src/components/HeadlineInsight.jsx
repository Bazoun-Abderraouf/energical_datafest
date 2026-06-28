
// One money-anchored sentence per screen. Judges remember a number tied to an action.
export default function HeadlineInsight({ kicker, children, accent = 'emerald', isDarkMode }) {
  const tones = {
    emerald: 'border-emerald-500/30 from-emerald-500/[0.08] text-emerald-400',
    rose: 'border-rose-500/30 from-rose-500/[0.08] text-rose-400',
    cyan: 'border-cyan-500/30 from-cyan-500/[0.08] text-cyan-400',
    amber: 'border-amber-500/30 from-amber-500/[0.08] text-amber-400',
  };
  const tone = tones[accent] || tones.emerald;
  const body = isDarkMode ? 'text-white' : 'text-slate-900';

  return (
    <div className={`relative overflow-hidden rounded-2xl border bg-gradient-to-r to-transparent p-5 ${tone.split(' ').slice(0, 2).join(' ')}`}>
      <p className={`text-[10px] font-mono font-bold uppercase tracking-widest mb-1 ${tone.split(' ')[2]}`}>{kicker}</p>
      <p className={`text-sm md:text-base font-bold leading-snug ${body}`}>{children}</p>
    </div>
  );
}
