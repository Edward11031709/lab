import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useLabContext } from '@/hooks/useLabContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { clippedHours, taiwanDate } from '@/lib/schedule';
import { exportTable } from '@/lib/calendarExport';
export default function InstrumentUsage() {
  const { labId, canManageStorage } = useLabContext(); const { lang } = useLanguage(); const zh = lang === 'zh';
  const [month, setMonth] = useState(taiwanDate().slice(0, 7));
  const [rows, setRows] = useState<{ instrument: string; member: string; planned: number; estimated: number; finished: number }[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!labId || !canManageStorage || !/^\d{4}-\d{2}$/.test(month)) return;
    let alive = true;
    (async () => {
      const from = new Date(`${month}-01T00:00:00+08:00`).toISOString();
      const [y, m] = month.split('-').map(Number); const to = new Date(Date.UTC(y, m, 1) - 8 * 3600000).toISOString();
      const [b, i, p] = await Promise.all([
        supabase.from('instrument_bookings').select('*').eq('lab_id', labId).lt('start_time', to).gt('end_time', from),
        supabase.from('instruments').select('id,name').eq('lab_id', labId),
        supabase.from('profiles').select('user_id,display_name'),
      ]);
      if (!alive) return;
      setError(b.error?.message || i.error?.message || p.error?.message || '');
      const groups = new Map<string, typeof rows[number]>();
      for (const r of b.data || []) {
        const key = `${r.instrument_id}|${r.user_id}`;
        const g = groups.get(key) || { instrument: i.data?.find(x => x.id === r.instrument_id)?.name || '—', member: p.data?.find(x => x.user_id === r.user_id)?.display_name || '—', planned: 0, estimated: 0, finished: 0 };
        g.planned += clippedHours(r.start_time, r.end_time, from, to);
        if (r.finished_at) { g.estimated += clippedHours(r.start_time, r.finished_at, from, to); g.finished++; }
        groups.set(key, g);
      }
      setRows([...groups.values()]);
    })();
    return () => { alive = false; };
  }, [labId, canManageStorage, month]);
  if (!canManageStorage) return null;
  return <section className="border-t border-border pt-6 space-y-3">
    <div className="flex flex-wrap items-center gap-3"><h3 className="font-semibold">{zh ? '每月儀器使用統計' : 'Monthly instrument usage'}</h3><Input className="w-44" type="month" value={month} onChange={e => setMonth(e.target.value)} /><Button variant="outline" onClick={() => exportTable(rows, `instrument-usage-${month}`)}>Excel</Button></div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left"><th className="p-2">{zh ? '儀器' : 'Instrument'}</th><th className="p-2">{zh ? '成員' : 'Member'}</th><th className="p-2">{zh ? '預約時數' : 'Booked hours'}</th><th className="p-2">{zh ? '已記錄結束的估計時數' : 'Estimated hours with finish records'}</th><th className="p-2">{zh ? '結束紀錄筆數' : 'Finished records'}</th></tr></thead><tbody>
      {rows.map((r, n) => <tr className="border-t border-border" key={n}><td className="p-2">{r.instrument}</td><td className="p-2">{r.member}</td><td className="p-2">{r.planned.toFixed(2)}</td><td className="p-2">{r.estimated.toFixed(2)}</td><td className="p-2">{r.finished}</td></tr>)}
    </tbody></table></div>
  </section>;
}