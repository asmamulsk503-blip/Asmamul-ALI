import React from 'react';
import Header from './components/Header';
import DailyInspiration from './components/DailyInspiration';
import PrayerTimes from './components/PrayerTimes';
import AiScholar from './components/AiScholar';
import QiblaFinder from './components/QiblaFinder';
import HadithSearch from './components/HadithSearch';

const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-gray-100 dark:from-green-950 dark:to-slate-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <Header />
        <main className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <HadithSearch />
            <AiScholar />
          </div>
          <div className="space-y-8">
            <DailyInspiration />
            <PrayerTimes />
            <QiblaFinder />
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;