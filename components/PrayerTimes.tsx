import React, { useState, useEffect } from 'react';
import { Clock, RefreshCw } from '../Icons';
import { useLanguage } from '../contexts/LanguageContext';
import { getPrayerTimes } from '../services/geminiService';
import { PrayerTimes as PrayerTimesData } from '../types';
import LoadingSpinner from './LoadingSpinner';

interface PrayerTime {
  name: string;
  time: string;
}

const PrayerTimes: React.FC = () => {
  const { t, language } = useLanguage();
  const [times, setTimes] = useState<PrayerTime[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTimes = () => {
    setIsLoading(true);
    setError(null);
    setTimes(null);

    if (!navigator.geolocation) {
      setError(t.prayerTimes_error_geolocation_unsupported);
      setIsLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const result = await getPrayerTimes(latitude, longitude);
          
          // The order of prayers is important, so we define it here.
          const prayerOrder = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
          const prayerNames: { [key: string]: string } = {
            Fajr: t.prayerTimeNames.Fajr,
            Dhuhr: t.prayerTimeNames.Dhuhr,
            Asr: t.prayerTimeNames.Asr,
            Maghrib: t.prayerTimeNames.Maghrib,
            Isha: t.prayerTimeNames.Isha,
          };

          const timesArray = prayerOrder
            .map(key => ({
                name: prayerNames[key] || key,
                time: (result as any)[key]
            }))
            .filter(item => item.time); // Filter out any missing times

          setTimes(timesArray);

        } catch (err) {
          console.error(err);
          setError(t.prayerTimes_error_fetch);
        } finally {
          setIsLoading(false);
        }
      },
      (err) => {
        setError(t.prayerTimes_error_location);
        setIsLoading(false);
      }
    );
  };

  useEffect(() => {
    fetchTimes();
  }, [language]); // Refetch if language changes to get translated prayer names

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center h-48">
          <LoadingSpinner />
          <p className="mt-2 text-slate-500 dark:text-slate-400">{t.prayerTimes_loading}</p>
        </div>
      );
    }
    
    if (error) {
      return (
         <div className="flex flex-col items-center justify-center h-48 text-center">
          <p className="text-red-500 dark:text-red-400 mb-4">{error}</p>
          <button onClick={fetchTimes} className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-500 transition-colors">
            <RefreshCw className="h-4 w-4" />
            {t.prayerTimes_retry_button}
          </button>
        </div>
      );
    }

    if (times) {
      return (
         <>
          <ul className="space-y-3">
            {times.map(({ name, time }) => (
              <li
                key={name}
                className="flex justify-between items-center bg-slate-50 dark:bg-slate-900/50 p-3 rounded-lg"
              >
                <span className="font-semibold text-slate-700 dark:text-gray-300">{name}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 tracking-wider">{time}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-4 text-center">{t.prayerTimes_note}</p>
        </>
      );
    }

    return null;
  }

  return (
    <div className="bg-white dark:bg-slate-800/60 p-6 rounded-xl border border-slate-200 dark:border-emerald-800/50 shadow-md">
      <div className="flex items-center mb-4">
        <Clock className="h-6 w-6 text-emerald-600 dark:text-emerald-400 mr-3" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.prayerTimes_title}</h2>
      </div>
      {renderContent()}
    </div>
  );
};

export default PrayerTimes;
