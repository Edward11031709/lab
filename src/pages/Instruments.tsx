import { useEffect, useMemo, useState } from 'react';
import TopBar from '@/components/lab/TopBar';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLabContext } from '@/hooks/useLabContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ChevronLeft, ChevronRight, Plus, Trash2, Settings } from 'lucide-react';
import { toast } from 'sonner';
import InstrumentUsage from '@/components/lab/InstrumentUsage';

type Instrument = { id: string; name: string; description: string; lab_id: string };
type Booking = { id: string; instrument_id: string; user_id: string; start_time: string; end_time: string; note: string; finished_at: string | null };

// All booking times use Taiwan time (UTC+8), regardless of the viewer's device timezone.
const TW = 8 * 3600000;
const twParts = (d: Date) => new Date(d.getTime() + TW); // read with getUTC*
const twDate = (y: number, m: number, day: number, h = 0, min = 0) => new Date(Date.UTC(y, m, day, h, min) - TW);
const startOfWeek = (d: Date) => { const p = twParts(d); const dow = (p.getUTCDay() + 6) % 7; return twDate(p.getUTCFullYear(), p.getUTCMonth(), p.getUTCDate() - dow); };
const toLocalInput = (iso: string) => new Date(new Date(iso).getTime() + TW).toISOString().slice(0, 16);
const fromTwInput = (v: string) => new Date(v + ':00+08:00').toISOString();
const fmtTime = (iso: string) => toLocalInput(iso).slice(11, 16);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

const Instruments = () => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const zh = lang === 'zh';
  const { labId, canManageStorage } = useLabContext();
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [selected, setSelected] = useState<string>('');
  const [week, setWeek] = useState(startOfWeek(new Date()));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [edit, setEdit] = useState<Partial<Booking> | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [newName, setNewName] = useState('');

  const loadInstruments = async () => {
    if (!labId) return;
    const { data } = await supabase.from('instruments').select('*').eq('lab_id', labId).order('name');
    setInstruments(data || []);
    if (data?.length && !data.find(i => i.id === selected)) setSelected(data[0].id);
  };
  const loadBookings = async () => {
    if (!selected) return setBookings([]);
    const end = addDays(week, 7);
    const { data } = await supabase.from('instrument_bookings').select('*').eq('instrument_id', selected)
      .lt('start_time', end.toISOString()).gt('end_time', week.toISOString()).order('start_time');
    setBookings(data || []);
  };
  useEffect(() => { loadInstruments(); }, [labId]);
  useEffect(() => { loadBookings(); }, [selected, week]);
  useEffect(() => {
    if (!labId) { setNames({}); return; }
    supabase.rpc('get_lab_members', { _lab_id: labId }).then(({ data }) => {
      const m: Record<string, string> = {}; (data || []).forEach(p => { m[p.user_id] = p.display_name || p.username || ''; }); setNames(m);
    });
  }, [labId]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);
  const canEdit = (b: Partial<Booking>) => !b.id || b.user_id === user?.id || canManageStorage;

  const openNew = (day: Date) => {
    const s = new Date(day.getTime() + 9 * 3600000); const e = new Date(s.getTime() + 3600000);
    setEdit({ start_time: s.toISOString(), end_time: e.toISOString(), note: '' });
  };

  const save = async () => {
    if (!edit || !user || !selected) return;
    if (new Date(edit.end_time!) <= new Date(edit.start_time!)) return toast.error(zh ? '結束時間需晚於開始時間' : 'End must be after start');
    const payload = { start_time: edit.start_time!, end_time: edit.end_time!, note: edit.note || '', finished_at: edit.finished_at ?? null };
    const { error } = edit.id
      ? await supabase.from('instrument_bookings').update(payload).eq('id', edit.id)
      : await supabase.from('instrument_bookings').insert({ ...payload, instrument_id: selected, lab_id: labId!, user_id: user.id });
    if (error) return toast.error(error.message);
    toast.success(zh ? '已儲存' : 'Saved'); setEdit(null); loadBookings();
  };
  const cancel = async () => {
    if (!edit?.id) return;
    const { error } = await supabase.from('instrument_bookings').delete().eq('id', edit.id);
    if (error) return toast.error(error.message);
    toast.success(zh ? '已取消預約' : 'Booking cancelled'); setEdit(null); loadBookings();
  };
  const extend = (mins: number) => edit && setEdit({ ...edit, end_time: new Date(new Date(edit.end_time!).getTime() + mins * 60000).toISOString() });
  const finishNow = () => {
    if (!edit?.start_time || !edit.end_time) return;
    const now = Date.now();
    if (now <= Date.parse(edit.start_time)) return toast.error(zh ? '預約尚未開始' : 'Booking has not started');
    const finish = new Date(Math.min(now, Date.parse(edit.end_time))).toISOString();
    setEdit({ ...edit, finished_at: finish });
  };

  const addInstrument = async () => {
    if (!newName.trim() || !labId) return;
    const { error } = await supabase.from('instruments').insert({ name: newName.trim(), lab_id: labId });
    if (error) return toast.error(error.message);
    setNewName(''); loadInstruments();
  };
  const delInstrument = async (id: string) => {
    if (!confirm(zh ? '確定刪除此儀器與所有預約？' : 'Delete instrument and all bookings?')) return;
    const { error } = await supabase.from('instruments').delete().eq('id', id);
    if (error) return toast.error(error.message);
    loadInstruments();
  };

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="max-w-7xl mx-auto p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <h2 className="text-xl font-bold">{zh ? '儀器預約' : 'Instrument Booking'}</h2>
          {canManageStorage && <Button variant="outline" size="sm" onClick={() => setManageOpen(true)}><Settings className="h-4 w-4 mr-1" />{zh ? '管理儀器' : 'Manage instruments'}</Button>}
        </div>
        {instruments.length === 0 ? (
          <p className="text-muted-foreground">{zh ? '尚無儀器，請由實驗室管理員新增。' : 'No instruments yet. Ask a lab manager to add some.'}</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {instruments.map(i => (
                <Button key={i.id} size="sm" variant={i.id === selected ? 'default' : 'outline'} onClick={() => setSelected(i.id)}>{i.name}</Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button size="icon" variant="outline" onClick={() => setWeek(addDays(week, -7))}><ChevronLeft className="h-4 w-4" /></Button>
              <Button size="sm" variant="outline" onClick={() => setWeek(startOfWeek(new Date()))}>{zh ? '本週' : 'This week'}</Button>
              <Button size="icon" variant="outline" onClick={() => setWeek(addDays(week, 7))}><ChevronRight className="h-4 w-4" /></Button>
              <span className="text-sm text-muted-foreground">{toLocalInput(days[0].toISOString()).slice(0, 10)} – {toLocalInput(days[6].toISOString()).slice(0, 10)}（{zh ? '台灣時間' : 'Taiwan time'}）</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {days.map(d => {
                const dayEnd = addDays(d, 1);
                const list = bookings.filter(b => new Date(b.start_time) < dayEnd && new Date(b.end_time) > d);
                const today = toLocalInput(d.toISOString()).slice(0, 10) === toLocalInput(new Date().toISOString()).slice(0, 10);
                return (
                  <div key={d.toISOString()} className={`border rounded-md p-2 min-h-[160px] bg-card ${today ? 'border-primary' : 'border-border'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold">{d.toLocaleDateString(zh ? 'zh-TW' : 'en-US', { timeZone: 'Asia/Taipei', weekday: 'short', month: 'numeric', day: 'numeric' })}</span>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => openNew(d)}><Plus className="h-3 w-3" /></Button>
                    </div>
                    <div className="space-y-1">
                      {list.map(b => (
                        <button key={b.id} onClick={() => setEdit(b)}
                          className={`w-full text-left text-xs rounded p-1.5 ${b.user_id === user?.id ? 'bg-primary/15 border border-primary/40' : 'bg-muted'} ${b.finished_at ? 'opacity-60' : ''}`}>
                          <div className="font-medium">{fmtTime(b.start_time)}–{fmtTime(b.end_time)}</div>
                          <div className="truncate">{names[b.user_id] || '—'}{b.finished_at ? (zh ? '（已提早用完）' : ' (done early)') : ''}</div>
                          {b.note && <div className="truncate text-muted-foreground">{b.note}</div>}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
        <InstrumentUsage />
      </main>

      <Dialog open={!!edit} onOpenChange={o => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{edit?.id ? (zh ? '預約內容' : 'Booking') : (zh ? '新增預約' : 'New booking')}</DialogTitle></DialogHeader>
          {edit && (
            <div className="space-y-3">
              {edit.id && <p className="text-sm text-muted-foreground">{zh ? '預約人：' : 'Booked by: '}{names[edit.user_id!]}</p>}
              <label className="text-sm block">{zh ? '開始' : 'Start'}
                <Input type="datetime-local" disabled={!canEdit(edit)} value={toLocalInput(edit.start_time!)} onChange={e => { if (!e.target.value) return; const ns = fromTwInput(e.target.value); const dur = new Date(edit.end_time!).getTime() - new Date(edit.start_time!).getTime(); setEdit({ ...edit, start_time: ns, end_time: new Date(new Date(ns).getTime() + Math.max(dur, 1800000)).toISOString() }); }} /></label>
              <label className="text-sm block">{zh ? '結束' : 'End'}
                <Input type="datetime-local" disabled={!canEdit(edit)} value={toLocalInput(edit.end_time!)} onChange={e => e.target.value && setEdit({ ...edit, end_time: fromTwInput(e.target.value) })} /></label>
              <label className="text-sm block">{zh ? '備註' : 'Note'}
                <Input disabled={!canEdit(edit)} value={edit.note || ''} onChange={e => setEdit({ ...edit, note: e.target.value })} /></label>
              {canEdit(edit) && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => extend(30)}>+30 {zh ? '分' : 'min'}</Button>
                  <Button size="sm" variant="outline" onClick={() => extend(60)}>+1 {zh ? '小時' : 'hr'}</Button>
                  {edit.id && !edit.finished_at && <Button size="sm" variant="secondary" onClick={finishNow}>{zh ? '標記已提早用完' : 'Mark finished early'}</Button>}
                </div>
              )}
              {edit.finished_at && <p className="text-xs text-muted-foreground">{zh ? '已於 ' : 'Finished at '}{new Date(edit.finished_at).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false })}{zh ? ' 用完' : ''}</p>}
            </div>
          )}
          {edit && canEdit(edit) && (
            <DialogFooter className="gap-2">
              {edit.id && <Button variant="destructive" onClick={cancel}>{zh ? '取消預約' : 'Cancel booking'}</Button>}
              <Button onClick={save}>{zh ? '儲存' : 'Save'}</Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{zh ? '管理儀器' : 'Manage instruments'}</DialogTitle></DialogHeader>
          <div className="flex gap-2">
            <Input placeholder={zh ? '例如 qPCR、Hood 1' : 'e.g. qPCR, Hood 1'} value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === 'Enter' && addInstrument()} />
            <Button onClick={addInstrument}><Plus className="h-4 w-4" /></Button>
          </div>
          <div className="space-y-1">
            {instruments.map(i => (
              <div key={i.id} className="flex items-center justify-between border rounded px-2 py-1">
                <span>{i.name}</span>
                <Button size="icon" variant="ghost" onClick={() => delInstrument(i.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Instruments;
