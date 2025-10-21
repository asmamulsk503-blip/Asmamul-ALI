import React, { useState, useEffect } from 'react';
import { dailyInspirations } from '../constants';
import { BookOpenText } from '../Icons';
import { useLanguage } from '../contexts/LanguageContext';

const DailyInspiration: React.FC = () => {
  const [inspiration, setInspiration] = useState('');
  const { t } = useLanguage();

  useEffect(() => {
    const randomIndex = Math.floor(Math.random() * dailyInspirations.length);
    setInspiration(dailyInspirations[randomIndex]);
  }, []);

  return (
    <div className="bg-white dark:bg-slate-800/60 p-6 rounded-xl border border-slate-200 dark:border-emerald-800/50 shadow-md h-full flex flex-col">
      <div className="flex items-center mb-4">
        <BookOpenText className="h-6 w-6 text-emerald-600 dark:text-emerald-400 mr-3" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.dailyInspiration_title}</h2>
      </div>
      <blockquote className="relative flex-grow p-4 border-l-4 border-emerald-500 bg-slate-50 dark:bg-slate-900/50 rounded-r-lg">
        <p className="text-lg italic text-slate-700 dark:text-gray-300">
          "{inspiration.split('(')[0].trim()}"
        </p>
        <cite className="block text-right mt-2 text-emerald-600 dark:text-emerald-400 not-italic">
          {inspiration.split('(')[1]?.replace(')', '') || 'Hadith'}
        </cite>
      </blockquote>
    </div>
  );
};

export default DailyInspiration;
