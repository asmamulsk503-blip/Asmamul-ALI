import React, { useState } from 'react';
import { Hadith } from '../types';
import { searchHadith } from '../services/geminiService';
import LoadingSpinner from './LoadingSpinner';
import { BookMarkedIcon } from '../Icons';
import { useLanguage } from '../contexts/LanguageContext';

const HadithSearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Hadith[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const { t } = useLanguage();

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsLoading(true);
    setError(null);
    setHasSearched(true);
    setResults([]);

    try {
      const hadithResults = await searchHadith(query);
      setResults(hadithResults);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-800/60 p-6 rounded-xl border border-slate-200 dark:border-emerald-800/50 shadow-md">
      <div className="flex items-center mb-4">
        <BookMarkedIcon className="h-6 w-6 text-emerald-600 dark:text-emerald-400 mr-3" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.hadith_title}</h2>
      </div>

      <form onSubmit={handleSearch} className="flex items-center gap-3 mb-6">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.hadith_placeholder}
          className="flex-grow bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg p-3 focus:ring-2 focus:ring-emerald-500 focus:outline-none transition"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading || !query.trim()}
          className="bg-emerald-600 text-white px-5 py-3 rounded-lg disabled:bg-slate-400 dark:disabled:bg-slate-600 disabled:cursor-not-allowed hover:bg-emerald-500 transition-colors flex items-center justify-center"
        >
          {isLoading ? <LoadingSpinner /> : t.hadith_search_button}
        </button>
      </form>
      
      <div className="min-h-[200px] overflow-y-auto pr-2">
        {isLoading && (
            <div className="flex justify-center items-center h-full">
                <div className="flex flex-col items-center">
                    <LoadingSpinner />
                    <p className="mt-2 text-slate-500 dark:text-slate-400">{t.hadith_searching}</p>
                </div>
            </div>
        )}
        
        {error && <p className="text-red-500 dark:text-red-400 text-center">{error}</p>}
        
        {!isLoading && !error && hasSearched && results.length === 0 && (
          <p className="text-slate-500 dark:text-slate-400 text-center">{t.hadith_no_results.replace('{query}', query)}</p>
        )}
        
        {!isLoading && !error && !hasSearched && (
            <p className="text-slate-500 dark:text-slate-400 text-center pt-10">
                {t.hadith_initial_prompt}
            </p>
        )}

        {!isLoading && results.length > 0 && (
          <div className="space-y-4">
            {results.map((hadith, index) => (
              <div key={index} className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                <blockquote className="border-l-4 border-emerald-500 pl-4">
                  <p className="text-slate-700 dark:text-gray-300 italic">"{hadith.text}"</p>
                </blockquote>
                <div className="mt-3 text-right text-sm">
                  <p className="text-slate-500 dark:text-slate-400">{hadith.narrator}</p>
                  <p className="font-semibold text-emerald-600 dark:text-emerald-400">{hadith.source}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

export default HadithSearch;