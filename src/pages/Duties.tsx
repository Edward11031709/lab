import { useEffect, useState } from 'react';
import TopBar from '@/components/lab/TopBar';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLabContext } from '@/hooks/useLabContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Wand2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { monday, ymd } from './Meetings';
import { exportTable, exportCalendar } from '@/lib/calendarExport';

type Duty = { id?: string; week_start: string; duty_user: string | null; note: string };

const Duties = () => {
  const { lang } = useLanguage();
  const zh = lang === 'zh';
  const { labId, canManageStorage: canEdit } = useLabContext();
  const [rows, setRows] = useState<Duty[]>([]);
  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(ymd(monday(new Date())));
  const [to, setTo] = useState(() => { const d = monday(new Date()); d.setDate(d.getDate() + 7 * 11); return ymd(d); });
  const [picked, setPicked] = useState<string[]>([]);

  const db = supabase as any;
  const load = async () => {
    if (!labId) return;
    const { data } = await db.from('lab_duties').select('*').eq('lab_id', labId).order('week_start');
    setRows(data || []);
  };
  useEffect(() => {
    load();
    if (!labId) return;
    (async () => {
      const { data: profs, error } = await supabase.rpc('get_lab_members', { _lab_id: labId });
      if (error) return;
      const list = (profs || []).map((p: any) => ({ id: p.user_id, name: p.display_name || p.username || '' }));
      setMembers(list); setPicked(list.map(m => m.id));
    })();
  }, [labId]);

  const nameOf = (id: string | null) => members.find(m => m.id === id)?.name || '';
  const update = (i: number, p: Partial<Duty>) => setRows(r => r.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const addWeek = () => {
    const d = rows.length ? new Date(rows[rows.length - 1].week_start + 'T00:00') : monday(new Date());
    if (rows.length) d.setDate(d.getDate() + 7);
    setRows([...rows, { week_start: ymd(d), duty_user: null, note: '' }]);
  };
  const save = async () => {
    if (!labId) return;
    const { error } = await db.from('lab_duties').upsert(rows.map(r => ({ lab_id: labId, week_start: r.week_start, duty_user: r.duty_user, note: r.note })), { onConflict: 'lab_id,week_start' });
    if (error) return toast.error(error.message);
    toast.success(zh ? '已儲存' : 'Saved'); load();
  };
  const remove = async (i: number) => {
    const r = rows[i];
    if (r.id) { const { error } = await db.from('lab_duties').delete().eq('id', r.id); if (error) return toast.error(error.message); }
    setRows(rows.filter((_, j) => j !== i));
  };
  const runAuto = () => {
    const order = members.filter(m => picked.includes(m.id)).map(m => m.id);
    if (!order.length) return toast.error(zh ? '請至少選一位成員' : 'Pick at least one member');
    if (!from || !to || from > to) return toast.error(zh ? '請確認日期區間' : 'Check date range');
    if (rows.some(r => r.week_start >= from && r.week_start <= to && r.duty_user) && !confirm(zh ? '覆蓋区間內已安排的值日生？' : 'Replace existing duties in range?')) return;
    const map = new Map(rows.map(r => [r.week_start, r]));
    let k = 0;
    for (let d = monday(new Date(from + 'T00:00')); d <= new Date(to + 'T00:00'); d.setDate(d.getDate() + 7)) {
      const w = ymd(d);
      map.set(w, { ...(map.get(w) || { week_start: w, note: '' }), duty_user: order[k++ % order.length] } as Duty);
    }
    setRows(Array.from(map.values()).sort((a, b) => a.week_start.localeCompare(b.week_start)));
    setOpen(false);
    toast.success(zh ? '已自動排好，可微調後按儲存' : 'Auto-filled — adjust then Save');
  };

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="max-w-4xl mx-auto p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{zh ? '值日生排程' : 'Weekly Duty Roster'}</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => exportTable(rows.map(r => ({ week: r.week_start, member: nameOf(r.duty_user), note: r.note })), 'lab-duties')}>Excel</Button>
            <Button size="sm" variant="outline" onClick={() => exportCalendar(rows.map(r => ({ id: r.id || `${labId}-${r.week_start}`, date: r.week_start, title: `${zh ? '值日生' : 'Duty'}: ${nameOf(r.duty_user)}`, note: r.note })), 'lab-duties')}>{zh ? '日曆檔' : 'Calendar'}</Button>
          </div>
          {canEdit && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Wand2 className="h-4 w-4 mr-1" />{zh ? '自動排班' : 'Auto-assign'}</Button>
              <Button variant="outline" size="sm" onClick={addWeek}><Plus className="h-4 w-4 mr-1" />{zh ? '新增一週' : 'Add week'}</Button>
              <Button size="sm" onClick={save}>{zh ? '儲存' : 'Save'}</Button>
            </div>
          )}
        </div>
        <div className="overflow-x-auto border rounded-md bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted"><tr>
              <th className="p-2 text-left">{zh ? '週（週一）' : 'Week (Mon)'}</th>
              <th className="p-2 text-left">{zh ? '值日生' : 'On duty'}</th>
              <th className="p-2 text-left">{zh ? '備註' : 'Note'}</th>
              {canEdit && <th />}
            </tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={4} className="p-4 text-center text-muted-foreground">{zh ? '尚無排程' : 'No schedule yet'}</td></tr>}
              {rows.map((r, i) => (
                <tr key={r.week_start + i} className="border-t">
                  <td className="p-2 whitespace-nowrap">{canEdit && !r.id ? <Input type="date" value={r.week_start} onChange={e => update(i, { week_start: e.target.value })} /> : r.week_start}</td>
                  <td className="p-2">{canEdit ? (
                    <select className="border border-input rounded-md bg-background px-2 py-1 text-sm w-full" value={r.duty_user || ''} onChange={e => update(i, { duty_user: e.target.value || null })}>
                      <option value="">—</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>) : nameOf(r.duty_user)}</td>
                  <td className="p-2">{canEdit ? <Input value={r.note} onChange={e => update(i, { note: e.target.value })} /> : r.note}</td>
                  {canEdit && <td className="p-2"><Button size="icon" variant="ghost" onClick={() => remove(i)}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{zh ? '自動排班' : 'Auto-assign'}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm">{zh ? '開始週' : 'From'}<Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
            <label className="text-sm">{zh ? '結束週' : 'To'}<Input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
          </div>
          <p className="text-sm font-medium">{zh ? '參與輪值的成員' : 'Members in rotation'}</p>
          <div className="grid grid-cols-2 gap-1">
            {members.map(m => (
              <label key={m.id} className="flex items-center gap-2 text-sm">
                <Checkbox checked={picked.includes(m.id)} onCheckedChange={v => setPicked(p => (v ? [...p, m.id] : p.filter(x => x !== m.id)))} />{m.name}
              </label>
            ))}
          </div>
          <DialogFooter><Button onClick={runAuto}>{zh ? '產生排程' : 'Generate'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Duties;
