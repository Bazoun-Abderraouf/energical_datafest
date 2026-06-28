
export default function Header({ t, isDarkMode, setIsDarkMode, currentSubTab, setCurrentSubTab }) {
  const headerBorder = isDarkMode ? 'border-white/[0.05]' : 'border-black/[0.06]';
  const inputBg = isDarkMode ? 'bg-white/[0.02] border-white/[0.05]' : 'bg-black/[0.02] border-black/[0.06]';
  const textMain = isDarkMode ? 'text-white' : 'text-slate-900';
  const controlBg = isDarkMode ? 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]' : 'bg-white border-slate-300 hover:bg-slate-50 text-slate-800 shadow-sm';

  return (
    <header className={`h-20 border-b px-8 flex justify-between items-center bg-transparent shrink-0 z-10 ${headerBorder}`}>
      
      {/* HEADER SECTIONS SUB TAB CONTROLLER LINKED */}
      <div className={`flex backdrop-blur-sm p-1 rounded-full border text-[11px] font-bold ${isDarkMode ? 'bg-white/[0.02] border-white/[0.05]' : 'bg-black/[0.02] border-black/[0.06]'}`}>
        <button 
          onClick={() => setCurrentSubTab('marche')}
          className={`px-4 py-1.5 rounded-full transition-all ${currentSubTab === 'marche' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
        >
          {t.tabMarket}
        </button>
        <button 
          onClick={() => setCurrentSubTab('outils')}
          className={`px-4 py-1.5 rounded-full transition-all ${currentSubTab === 'outils' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
        >
          {t.tabTools}
        </button>
      </div>

      <div className="w-80 relative hidden md:block">
        <input 
          type="text" 
          readOnly 
          placeholder={t.searchPlaceholder}
          className={`w-full text-xs font-medium rounded-full py-2 px-10 focus:outline-none ${inputBg}`}
        />
        <span className="absolute left-4 top-2.5 text-slate-500 text-xs">🔍</span>
      </div>

      <div className="flex items-center space-x-6">
        <button 
          onClick={() => setIsDarkMode(!isDarkMode)}
          className={`px-3 py-1.5 rounded-full text-[10px] font-mono font-black tracking-wider uppercase border transition-all ${controlBg}`}
        >
          {isDarkMode ? "Light Mode" : "Dark Mode"}
        </button>

        <div className="flex items-center space-x-3">
          <div className="text-right">
            <p className={`text-xs font-bold ${textMain}`}>Directeur Commercial</p>
            <p className="text-[10px] text-slate-500">commercial@energical.com</p>
          </div>
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-cyan-500 border border-white/[0.1] shrink-0"></div>
        </div>
      </div>
    </header>
  );
}
