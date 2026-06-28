import { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import DashboardView from './components/DashboardView';
import { AnalysisView } from './components/SecondaryViews';
import MarketView from './components/MarketView';
import OutilsView from './components/OutilsView';
import DataQualityView from './components/DataQualityView';
import PitchView from './components/PitchView';

import { fr } from './locales/fr';
import { en } from './locales/en';
import { dz } from './locales/dz';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentSubTab, setCurrentSubTab] = useState('marche');
  const [currentLang, setCurrentLang] = useState('fr');
  const [isDarkMode, setIsDarkMode] = useState(true);
  
  const [isSyncing, setIsSyncing] = useState(true);

  const translations = { fr, en, dz };
  const t = translations[currentLang];

  const bgCanvas = isDarkMode ? 'bg-transparent text-[#f8fafc]' : 'bg-[#f4f6f9] text-[#0f172a]';

  useEffect(() => {
    setIsSyncing(true);
    const timer = setTimeout(() => setIsSyncing(false), 1500);
    return () => clearTimeout(timer);
  }, [activeTab, currentSubTab]);

  return (
    <div className={`flex h-screen w-screen font-sans overflow-hidden antialiased relative transition-colors duration-500 ${bgCanvas}`}>
      
      {isDarkMode && (
        <>
          <div className="ambient-orb-1"></div>
          <div className="ambient-orb-2"></div>
        </>
      )}

      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        currentLang={currentLang} 
        setCurrentLang={setCurrentLang}
        isDarkMode={isDarkMode}
      />
      
      <div className="flex-1 flex flex-col min-w-0 z-10 relative">
        <Header 
          t={t} 
          isDarkMode={isDarkMode} 
          setIsDarkMode={setIsDarkMode} 
          currentSubTab={currentSubTab}
          setCurrentSubTab={setCurrentSubTab}
        />
        
        <div className="flex-1 flex flex-col overflow-hidden relative">
          {isSyncing && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
              <div className="glass-panel px-6 py-4 rounded-xl flex items-center space-x-3">
                <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                <span className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-widest">Syncing Data Bridge...</span>
              </div>
            </div>
          )}

          {currentSubTab === 'outils' ? (
            <OutilsView t={t} isDarkMode={isDarkMode} />
          ) : (
            <>
              {activeTab === 'pitch' && <PitchView t={t} isDarkMode={isDarkMode} />}
              {activeTab === 'dashboard' && <DashboardView t={t} isDarkMode={isDarkMode} />}
              {activeTab === 'analysis' && <AnalysisView t={t} isDarkMode={isDarkMode} />}
              {activeTab === 'market' && <MarketView t={t} isDarkMode={isDarkMode} />}
              {activeTab === 'quality' && <DataQualityView t={t} isDarkMode={isDarkMode} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
