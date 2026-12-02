import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { translations, Language, TranslationKey } from '@/i18n/translations';

interface LanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const getInitialLanguage = (): Language => {
  try {
    return localStorage.getItem('lab-language') === 'zh' ? 'zh' : 'en';
  } catch {
    return 'en';
  }
};

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(getInitialLanguage);
  useEffect(() => {
    const applyPreference = (session: any) => {
      const preferred = session?.user?.user_metadata?.preferred_language;
      if (preferred === 'zh' || preferred === 'en') {
        setLangState(preferred);
        try { localStorage.setItem('lab-language', preferred); } catch { /* ignore */ }
      }
    };
    supabase.auth.getSession().then(({ data }) => applyPreference(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => applyPreference(session));
    return () => subscription.unsubscribe();
  }, []);
  const setLang = (next: Language) => {
    setLangState(next);
    try { localStorage.setItem('lab-language', next); } catch { /* storage may be unavailable */ }
  };
  const t = (key: TranslationKey) => translations[lang][key];

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
};
