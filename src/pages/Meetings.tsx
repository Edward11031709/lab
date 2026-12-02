import { useEffect, useState } from 'react';
import TopBar from '@/components/lab/TopBar';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLabContext } from '@/hooks/useLabContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Wand2, Plus, Trash2, CalendarX, Mic } from 'lucide-react';
import { toast } from 'sonner';
import { exportTable, exportCalendar } from '@/lib/calendarExport';

type Meeting = { id?: string; week_start: string; has_meeting: boolean; data_presenter: string | null; journal_presenter: string | null; note: string; meeting_date: string | null; meeting_time: string | null; guest_speaker: string };

export const monday = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addWeeks = (s: string, n: number) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() + 7 * n); return ymd(d); };

// Rotation: Data follows member order, Journal is offset by half the group so
// nobody presents both in the same week and each person's two talks are spread apart.
export const autoAssign = (weeks: string[], members: string[]) => {
  const n = members.length;
  if (!n) return [];
  const offset = Math.max(1, Math.floor(n / 2));
  return weeks.map((w, i) => ({
    week_start: w,
    data_presenter: members[i % n],
    journal_presenter: n > 1 ? members[(i + offset) % n] : members[0],
  }));
};

const isSlot = (r: Meeting) => r.has_meeting && !r.guest_speaker.trim();
const blank = (w: string): Meeting => ({ week_start: w, has_meeting: true, data_presenter: null, journal_presenter: null, note: '', meeting_date: null, meeting_time: null, guest_speaker: '' });

// Shift all presenters from row i onward to the next available meeting week.
export const postponeFrom = (rows: Meeting[], i: number, change: Partial<Meeting>) => {
  const out = rows.map(r => ({ ...r }));
  const queue = out.slice(i).filter(isSlot).map(r => [r.data_presenter, r.journal_presenter] as const);
  out[i] = { ...out[i], ...change, data_presenter: null, journal_presenter: null };
  const slots = out.map((r, j) => j).filter(j => j > i && isSlot(out[j]));
  queue.forEach(([d, jn], k) => {
    let j = slots[k];
    if (j === undefined) { out.push(blank(addWeeks(out[out.length - 1].week_start, 1))); j = out.length - 1; }
    out[j].data_presenter = d; out[j].journal_presenter = jn;
  });
  return out;
};

const Meetings = () => {
  const { lang } = useLanguage();
  const zh = lang === 'zh';
  const { labId, canManageStorage: canEdit } = useLabContext();
  const [rows, setRows] = useState<Meeting[]>([]);
  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);
  const [autoOpen, setAutoOpen] = useState(false);
  const [from, setFrom] = useState(ymd(monday(new Date())));
  const [to, setTo] = useState(() => { const d = monday(new Date()); d.setDate(d.getDate() + 7 * 11); return ymd(d); });
  const [picked, setPicked] = useState<string[]>([]);
  const [guestIdx, setGuestIdx] = useState<number | null>(null);
  const [guestName, setGuestName] = useState('');

  const load = async () => {
    if (!labId) return;
    const { data } = await supabase.from('lab_meetings').select('*').eq('lab_id', labId).order('week_start');
    setRows((data || []).map((r: any) => ({ ...r, guest_speaker: r.guest_speaker || '', meeting_time: r.meeting_time ? r.meeting_time.slice(0, 5) : null })));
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
  const update = (i: number, patch: Partial<Meeting>) => setRows(r => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const addWeek = () => {
    const w = rows.length ? addWeeks(rows[rows.length - 1].week_start, 1) : ymd(monday(new Date()));
    setRows([...rows, blank(w)]);
  };

  const saveAll = async () => {
    if (!labId) return;
    const payload = rows.map(r => ({ lab_id: labId, week_start: r.week_start, has_meeting: r.has_meeting, data_presenter: r.data_presenter, journal_presenter: r.journal_presenter, note: r.note, meeting_date: r.meeting_date || null, meeting_time: r.meeting_time || null, guest_speaker: r.guest_speaker }));
    const { error } = await supabase.from('lab_meetings').upsert(payload as any, { onConflict: 'lab_id,week_start' });
    if (error) return toast.error(error.message);
    toast.success(zh ? '已儲存' : 'Saved'); load();
  };

  const removeRow = async (i: number) => {
    const r = rows[i];
    if (r.id) { const { error } = await supabase.from('lab_meetings').delete().eq('id', r.id); if (error) return toast.error(error.message); }
    setRows(rows.filter((_, j) => j !== i));
  };

  const cancelAndPostpone = (i: number) => {
    setRows(postponeFrom(rows, i, { has_meeting: false }));
    toast.success(zh ? '本週取消，之後報告已自動延後一週（記得儲存）' : 'Cancelled; later talks pushed back (remember to Save)');
  };
  const confirmGuest = () => {
    if (guestIdx === null || !guestName.trim()) return;
    setRows(postponeFrom(rows, guestIdx, { has_meeting: true, guest_speaker: guestName.trim() }));
    setGuestIdx(null); setGuestName('');
    toast.success(zh ? '已改為邀請演講，之後報告自動延後（記得儲存）' : 'Guest talk set; later talks pushed back (remember to Save)');
  };

  const runAuto = () => {
    if (picked.length < 1) return toast.error(zh ? '請至少選一位成員' : 'Pick at least one member');
    const weeks: string[] = [];
    const existing = new Map(rows.map(r => [r.week_start, r]));
    for (let d = monday(new Date(from + 'T00:00')); d <= new Date(to + 'T00:00'); d.setDate(d.getDate() + 7)) {
      const k = ymd(d); const ex = existing.get(k);
      if (ex && !isSlot(ex)) continue; // skip cancelled / guest weeks
      weeks.push(k);
    }
    const order = members.filter(m => picked.includes(m.id)).map(m => m.id);
    if (!order.length || !from || !to || from > to) return toast.error(zh ? '請確認成員與日期區間' : 'Check members and date range');
    if (rows.some(r => r.week_start >= from && r.week_start <= to && (r.data_presenter || r.journal_presenter)) && !confirm(zh ? '覆蓋區間內已安排的報告？' : 'Replace existing assignments in range?')) return;
    const plan = autoAssign(weeks, order);
    const merged = new Map(existing);
    plan.forEach(p => merged.set(p.week_start, { ...(existing.get(p.week_start) || blank(p.week_start)), ...p }));
    setRows(Array.from(merged.values()).sort((a, b) => a.week_start.localeCompare(b.week_start)));
    setAutoOpen(false);
    toast.success(zh ? '已自動排好，可微調後按儲存' : 'Auto-filled — adjust then Save');
  };

  const sel = (value: string | null, onChange: (v: string | null) => void, disabled: boolean) => (
    <select className="border border-input rounded-md bg-background px-2 py-1 text-sm w-full min-w-[90px]" disabled={disabled} value={value || ''} onChange={e => onChange(e.target.value || null)}>
      <option value="">—</option>
      {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
    </select>
  );

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="max-w-6xl mx-auto p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{zh ? '實驗室會議排程' : 'Lab Meeting Schedule'}</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => exportTable(rows.map(r => ({ week: r.week_start, date: r.meeting_date, time: r.meeting_time, meeting: r.has_meeting, Data: nameOf(r.data_presenter), Journal: nameOf(r.journal_presenter), guest: r.guest_speaker, note: r.note })), 'lab-meetings')}>Excel</Button>
            <Button size="sm" variant="outline" onClick={() => exportCalendar(rows.filter(r => r.has_meeting).map(r => ({ id: r.id || `${labId}-${r.week_start}`, date: r.meeting_date || r.week_start, time: r.meeting_time, title: r.guest_speaker || `Data: ${nameOf(r.data_presenter)} / Journal: ${nameOf(r.journal_presenter)}`, note: r.note })), 'lab-meetings')}>{zh ? '日曆檔' : 'Calendar'}</Button>
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setAutoOpen(true)}><Wand2 className="h-4 w-4 mr-1" />{zh ? '自動排班' : 'Auto-assign'}</Button>
              <Button variant="outline" size="sm" onClick={addWeek}><Plus className="h-4 w-4 mr-1" />{zh ? '新增一週' : 'Add week'}</Button>
              <Button size="sm" onClick={saveAll}>{zh ? '儲存' : 'Save'}</Button>
            </div>
          )}
        </div>
        <div className="overflow-x-auto border rounded-md bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-2 text-left">{zh ? '週（週一）' : 'Week (Mon)'}</th>
                <th className="p-2 text-left">{zh ? '日期 / 時間' : 'Date / Time'}</th>
                <th className="p-2">{zh ? '有會議' : 'Meeting'}</th>
                <th className="p-2 text-left">Data</th>
                <th className="p-2 text-left">Journal</th>
                <th className="p-2 text-left">{zh ? '備註' : 'Note'}</th>
                {canEdit && <th />}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={7} className="p-4 text-center text-muted-foreground">{zh ? '尚無排程' : 'No schedule yet'}</td></tr>}
              {rows.map((r, i) => {
                const same = r.data_presenter && r.data_presenter === r.journal_presenter;
                const guest = !!r.guest_speaker.trim();
                return (
                  <tr key={r.week_start + i} className={`border-t ${!r.has_meeting ? 'opacity-50' : ''}`}>
                    <td className="p-2 whitespace-nowrap">{canEdit && !r.id ? <Input type="date" value={r.week_start} onChange={e => update(i, { week_start: e.target.value })} /> : r.week_start}</td>
                    <td className="p-2">
                      {canEdit ? (
                        <div className="flex gap-1">
                          <Input type="date" className="w-[140px]" value={r.meeting_date || ''} onChange={e => update(i, { meeting_date: e.target.value || null })} />
                          <Input type="time" className="w-[100px]" value={r.meeting_time || ''} onChange={e => update(i, { meeting_time: e.target.value || null })} />
                        </div>
                      ) : <span className="whitespace-nowrap">{r.meeting_date || ''} {r.meeting_time || ''}</span>}
                    </td>
                    <td className="p-2 text-center"><Checkbox disabled={!canEdit} checked={r.has_meeting} onCheckedChange={v => update(i, { has_meeting: !!v })} /></td>
                    {guest ? (
                      <td colSpan={2} className="p-2">
                        <span className="font-medium">{zh ? '邀請演講：' : 'Guest talk: '}{r.guest_speaker}</span>
                        {canEdit && <Button variant="link" size="sm" onClick={() => update(i, { guest_speaker: '' })}>{zh ? '移除' : 'Remove'}</Button>}
                      </td>
                    ) : (
                      <>
                        <td className="p-2">{canEdit ? sel(r.data_presenter, v => update(i, { data_presenter: v }), !r.has_meeting) : nameOf(r.data_presenter)}</td>
                        <td className={`p-2 ${same ? 'text-destructive' : ''}`}>{canEdit ? sel(r.journal_presenter, v => update(i, { journal_presenter: v }), !r.has_meeting) : nameOf(r.journal_presenter)}</td>
                      </>
                    )}
                    <td className="p-2">{canEdit ? <Input value={r.note} onChange={e => update(i, { note: e.target.value })} /> : r.note}</td>
                    {canEdit && (
                      <td className="p-2 whitespace-nowrap">
                        <Button size="icon" variant="ghost" title={zh ? '取消本週並延後報告' : 'Cancel & postpone'} onClick={() => cancelAndPostpone(i)}><CalendarX className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" title={zh ? '改為邀請演講並延後報告' : 'Guest talk & postpone'} onClick={() => { setGuestIdx(i); setGuestName(''); }}><Mic className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => removeRow(i)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {canEdit && <p className="text-xs text-muted-foreground">{zh ? '📅✕ 取消本週、🎤 改邀請演講：本週及之後的報告會自動往後順延一週。' : 'Cancel or Guest talk: this and later presenters shift back one meeting automatically.'}</p>}
      </main>

      <Dialog open={autoOpen} onOpenChange={setAutoOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{zh ? '自動排班' : 'Auto-assign'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm">{zh ? '開始週' : 'From'}<Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
              <label className="text-sm">{zh ? '結束週' : 'To'}<Input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
            </div>
            <p className="text-sm font-medium">{zh ? '參與輪報的成員' : 'Members in rotation'}</p>
            <div className="grid grid-cols-2 gap-1">
              {members.map(m => (
                <label key={m.id} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={picked.includes(m.id)} onCheckedChange={v => setPicked(p => (v ? [...p, m.id] : p.filter(x => x !== m.id)))} />{m.name}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{zh ? '已取消或邀請演講的週會跳過；同一人不會同週報兩個，且 Data 與 Journal 會盡量錯開。' : 'Cancelled / guest weeks are skipped; nobody gets both talks in one week and their two talks are spread apart.'}</p>
          </div>
          <DialogFooter><Button onClick={runAuto}>{zh ? '產生排程' : 'Generate'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={guestIdx !== null} onOpenChange={o => !o && setGuestIdx(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{zh ? '邀請演講' : 'Guest speaker'}</DialogTitle></DialogHeader>
          <Input placeholder={zh ? '講者姓名／題目' : 'Speaker / topic'} value={guestName} onChange={e => setGuestName(e.target.value)} />
          <DialogFooter><Button onClick={confirmGuest}>{zh ? '確定並延後報告' : 'Confirm & postpone'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Meetings;
