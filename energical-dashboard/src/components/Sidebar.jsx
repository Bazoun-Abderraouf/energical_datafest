import logo from '../assets/Logo_for_email-300x74-1.webp';

export default function Sidebar({ activeTab, setActiveTab, currentLang, setCurrentLang, isDarkMode }) {
  const panelBg = isDarkMode ? 'bg-black/40 border-white/[0.04]' : 'bg-white/60 border-black/[0.06]';
  const textSub = isDarkMode ? 'text-slate-400' : 'text-slate-600';
  const borderCol = isDarkMode ? 'border-white/[0.05]' : 'border-black/[0.08]';

  return (
    <div className={`w-64 backdrop-blur-2xl flex flex-col justify-between p-6 shrink-0 border-r z-20 transition-all ${panelBg} ${borderCol}`}>
      <div>
        <div className="px-2 py-4">
          <img src={logo} alt="Energical Logo" className="h-8 w-auto brightness-200 contrast-150" />
        </div>
        
        <div className="mt-8">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-3 mb-3 font-mono">Main Menu</p>
          <nav className="space-y-1">
            {[
              ['pitch', 'Pitch'],
              ['dashboard', 'Dashboard'],
              ['analysis', 'Analyse'],
              ['market', 'Marché'],
              ['quality', 'Qualité'],
            ].map(([tab, label]) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`w-full text-left px-4 py-3 text-xs font-bold tracking-wide rounded-xl uppercase transition-all duration-200 ${activeTab === tab ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : `${textSub} hover:bg-white/[0.04] hover:text-blue-500`}`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div className="space-y-4">
        <div className={`border p-1.5 rounded-xl flex justify-between text-[10px] font-bold font-mono ${isDarkMode ? 'bg-white/[0.02] border-white/[0.05]' : 'bg-black/[0.02] border-black/[0.06]'}`}>
          <button onClick={() => setCurrentLang('fr')} className={`px-2.5 py-1 rounded-md transition-all ${currentLang === 'fr' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>FR</button>
          <button onClick={() => setCurrentLang('en')} className={`px-2.5 py-1 rounded-md transition-all ${currentLang === 'en' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>EN</button>
          <button onClick={() => setCurrentLang('dz')} className={`px-2.5 py-1 rounded-md transition-all ${currentLang === 'dz' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>AR</button>
        </div>

        <div className={`p-4 rounded-xl border ${isDarkMode ? 'bg-black/20 border-white/[0.04]' : 'bg-slate-100 border-slate-200'}`}>
          <p className="text-[10px] font-mono font-bold text-emerald-500 tracking-wider">NDA COMPLIANT</p>
          <p className="text-[9px] text-slate-500 leading-normal mt-1">Confidential records protected via file structures.</p>
        </div>
      </div>
    </div>
  );
}
