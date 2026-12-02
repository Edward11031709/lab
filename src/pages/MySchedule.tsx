import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import TopBar from '@/components/lab/TopBar';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { taiwanDate, weekMonday } from '@/lib/schedule';
export default function MySchedule() {
  const { user } = useAuth(); const { lang } = useLanguage(); const zh = lang === 'zh'; const navigate = useNavigate();
  const [rows, setRows] = useState<{ id: string; date: string; title: string; note: string; path: string }[]>([]);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      const today = taiwanDate();
      const [b, m, d, instruments] = await Promise.all([
        supabase.from('instrument_bookings').select('*').eq('user_id', user.id).gte('end_time', new Date().toISOString()).is('finished_at', null),
        supabase.from('lab_meetings').select('*').eq('has_meeting', true).eq('guest_speaker', '').or(`data_presenter.eq.${user.id},journal_presenter.eq.${user.id}`),
        supabase.from('lab_duties').select('*').eq('duty_user', user.id).gte('week_start', weekMonday(today)),
        supabase.from('instruments').select('id,name'),
      ]);
      if (!alive) return;
      setError(b.error?.message || m.error?.message || d.error?.message || instruments.error?.message || '');
      const list = [
        ...(b.data || []).map(r => ({ id: r.id, date: new Date(Date.parse(r.start_time) + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' '), title: instruments.data?.find(i => i.id === r.instrument_id)?.name || (zh ? '儀器預約' : 'Booking'), note: r.note, path: '/instruments' })),
        ...(m.data || []).filter(r => (r.meeting_date || r.week_start) >= today).map(r => ({ id: r.id, date: `${r.meeting_date || r.week_start} ${r.meeting_time?.slice(0, 5) || ''}`, title: [r.data_presenter === user.id ? 'Data' : '', r.journal_presenter === user.id ? 'Journal' : ''].filter(Boolean).join(' / '), note: r.note, path: '/meetings' })),
        ...(d.data || []).map(r => ({ id: r.id, date: r.week_start, title: zh ? '值日生' : 'Duty', note: r.note, path: '/duties' })),
      ];
      setRows(list.sort((a, b) => a.date.localeCompare(b.date))); setLoading(false);
    })();
    return () => { alive = false; };
  }, [user, zh]);
  return <div className="min-h-screen bg-background"><TopBar /><main className="max-w-4xl mx-auto p-4 space-y-4">
    <h2 className="text-xl font-bold">{zh ? '我的行程' : 'My Schedule'}</h2>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {loading ? <p>{zh ? '讀取中…' : 'Loading…'}</p> : !rows.length ? <p className="text-muted-foreground">{zh ? '沒有接下來的行程' : 'No upcoming schedule'}</p> : rows.map(r => <div key={r.id} className="border-b border-border py-3 flex flex-wrap items-center justify-between gap-2">
      <div><p className="font-medium">{r.title}</p><p className="text-sm text-muted-foreground">{r.date} · {r.note}</p></div>
      <Button variant="outline" size="sm" onClick={() => navigate(r.path)}>{zh ? '查看' : 'Open'}</Button>
    </div>)}
  </main></div>;
}