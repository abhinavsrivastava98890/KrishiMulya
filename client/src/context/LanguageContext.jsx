import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { translations } from '../utils/i18n';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem('krishimulya_lang') === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('krishimulya_lang', lang);
    } catch {
      // Ignore unavailable storage.
    }
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      setLanguage: setLang,
      toggleLanguage: () => setLang((prev) => (prev === 'en' ? 'hi' : 'en')),
      t: translations[lang] || translations.en,
    }),
    [lang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
