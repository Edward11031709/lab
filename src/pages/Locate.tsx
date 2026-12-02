import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { itemLocation } from '@/lib/itemLocation';
import { useLanguage } from '@/contexts/LanguageContext';
export default function Locate() {
  const { kind, id } = useParams(); const navigate = useNavigate(); const { lang } = useLanguage();
  const [error, setError] = useState('');
  useEffect(() => {
    if (!id || (kind !== 'item' && kind !== 'box')) { setError(lang === 'zh' ? '標籤無效' : 'Invalid label'); return; }
    (async () => {
      const result = kind === 'item' ? await supabase.from('freezer_items').select('*').eq('id', id).maybeSingle() : await supabase.from('rack_boxes').select('*').eq('id', id).maybeSingle();
      if (result.error || !result.data) { setError(lang === 'zh' ? '找不到物品或沒有權限' : 'Not found or access denied'); return; }
      const path = itemLocation({ ...result.data, zone: 'zone' in result.data ? result.data.zone : result.data.rack === 0 && result.data.rack_row > 0 ? result.data.rack_row : null });
      if (!path) { setError(lang === 'zh' ? '此物品沒有設備位置' : 'No storage location'); return; }
      navigate(path, { replace: true });
    })();
  }, [id, kind, navigate, lang]);
  return <p role={error ? 'alert' : 'status'} className="p-6 text-foreground">{error || (lang === 'zh' ? '正在尋找位置…' : 'Finding location…')}</p>;
}