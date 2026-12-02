import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from 'sonner';
import { bookingSoon, dateAfter, lowStock, taiwanDate, weekMonday } from '@/lib/schedule';
export default function ScheduleAlert() {
  const { user, session } = useAuth(); const { lang } = useLanguage();
  useEffect(() => {
    if (!user || !session) return;
    const key = `schedule-alert-${user.id}`;
    if (sessionStorage.getItem(key)) return;
    let alive = true;
    (async () => {
      const now = Date.now(); const tomorrow = dateAfter(taiwanDate(now), 1);
      const [b, m, d, stock] = await Promise.all([
        supabase.from('instrument_bookings').select('start_time,finished_at').eq('user_id', user.id).gte('start_time', new Date(now).toISOString()).lte('start_time', new Date(now + 3600000).toISOString()),
        supabase.from('lab_meetings').select('*').eq('has_meeting', true).eq('guest_speaker', '').or(`data_presenter.eq.${user.id},journal_presenter.eq.${user.id}`),
        supabase.from('lab_duties').select('week_start').eq('duty_user', user.id).in('week_start', [tomorrow, weekMonday(taiwanDate(now))]),
        supabase.from('freezer_items').select('item_name,quantity,low_stock_threshold,is_used_up').or(`user_id.eq.${user.id},is_public.eq.true`).not('low_stock_threshold', 'is', null),
      ]);
      if (!alive || b.error || m.error || d.error || stock.error) return;
      const messages: string[] = [];
      const bookings = b.data?.filter(r => bookingSoon(r.start_time, r.finished_at, now)).length || 0;
      if (bookings) messages.push(lang === 'zh' ? `${bookings} 筆儀器預約將於 60 分鐘內開始` : `${bookings} bookings start within 60 minutes`);
      if (m.data?.some(r => (r.meeting_date || r.week_start) === tomorrow)) messages.push(lang === 'zh' ? '明天有您的報告' : 'Your presentation is tomorrow');
      if (d.data?.length) messages.push(lang === 'zh' ? '明天或本週輪到您值日' : 'You are on duty tomorrow or this week');
      const low = stock.data?.filter(lowStock) || [];
      if (low.length) messages.push((lang === 'zh' ? '庫存不足：' : 'Low stock: ') + low.map(r => r.item_name).slice(0, 5).join('、'));
      sessionStorage.setItem(key, '1');
      if (messages.length) toast.warning(lang === 'zh' ? '行程與庫存提醒' : 'Schedule & stock reminders', { description: messages.join('；'), duration: 15000 });
    })();
    return () => { alive = false; };
  }, [user, session, lang]);
  return null;
}