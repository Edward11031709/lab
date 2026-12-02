import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Globe } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

const LanguageToggle = () => {
  const { lang, setLang } = useLanguage();

  const toggleLanguage = async () => {
    const next = lang === 'zh' ? 'en' : 'zh';
    setLang(next);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) await supabase.auth.updateUser({ data: { preferred_language: next } });
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={toggleLanguage}
      className="gap-1.5"
    >
      <Globe className="h-4 w-4" />
      {lang === 'zh' ? 'EN' : '中文'}
    </Button>
  );
};

export default LanguageToggle;
