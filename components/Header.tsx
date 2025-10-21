import React from 'react';
import DarkModeToggle from './DarkModeToggle';
import { MoonStar } from '../Icons';
import { useLanguage } from '../contexts/LanguageContext';

const Header: React.FC = () => {
  const { language, setLanguage, t } = useLanguage();

  const getButtonClasses = (lang: 'en' | 'bn') => {
    const base = "px-3 py-1 rounded-md text-sm font-medium transition-colors";
    if (language === lang) {
      return `${base} bg-emerald-600 text-white`;
    }
    return `${base} bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600`;
  }

  return (
    <header className="flex items-center justify-between p-4 bg-white/70 dark:bg-slate-900/50 backdrop-blur-sm rounded-lg border border-slate-200 dark:border-emerald-800/50 shadow-lg">
      <div className="flex items-center space-x-3">
        <MoonStar className="h-8 w-8 text-emerald-500 dark:text-emerald-400" />
        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t.header_title}
        </h1>
      </div>
      <div className="flex items-center space-x-2">
        <div className="flex items-center space-x-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button onClick={() => setLanguage('en')} className={getButtonClasses('en')}>
            English
          </button>
          <button onClick={() => setLanguage('bn')} className={getButtonClasses('bn')}>
            বাংলা
          </button>
        </div>
        <DarkModeToggle />
      </div>
    </header>
  );
};

export default Header;
