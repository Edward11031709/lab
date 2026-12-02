import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from 'sonner';

// Once per login session: alert the user about their own expired / soon-expiring items.
const ExpiryAlert = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  useEffect(() => {
    if (!user) return;
    const key = `expiry-alert-${user.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    const soon = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    supabase.from('freezer_items').select('item_name, expiry_date').eq('user_id', user.id).eq('is_used_up', false)
      .not('expiry_date', 'is', null).lte('expiry_date', soon).order('expiry_date').then(({ data }) => {
        if (!data?.length) return;
        const expired = data.filter(d => d.expiry_date! < today).length;
        const zh = lang === 'zh';
        const title = zh ? `有 ${expired} 項已過期、${data.length - expired} 項將於 14 天內過期` : `${expired} expired, ${data.length - expired} expiring within 14 days`;
        const desc = data.slice(0, 5).map(d => `${d.item_name}（${d.expiry_date}）`).join('、') + (data.length > 5 ? '…' : '');
        toast.warning(title, { description: desc, duration: 15000 });
        if ('Notification' in window) {
          const show = () => new Notification(title, { body: desc });
          if (Notification.permission === 'granted') show();
          else if (Notification.permission === 'default') Notification.requestPermission().then(p => p === 'granted' && show());
        }
      });
  }, [user, lang]);
  return null;
};
export default ExpiryAlert;
