import { useEffect, useState } from 'react';
import TopBar from '@/components/lab/TopBar';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLabContext } from '@/hooks/useLabContext';
import { Input } from '@/components/ui/input';

type Log = { id: string; item_name: string; action: string; actor_id: string | null; details: any; created_at: string };

const AuditLog = () => {
  const { lang } = useLanguage();
  const zh = lang === 'zh';
  const { canManageStorage, loading, labId, isAdmin } = useLabContext();
  const [logs, setLogs] = useState<Log[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [units, setUnits] = useState<Record<string, string>>({});
  const [q, setQ] = useState('');
  const [action, setAction] = useState('');

  useEffect(() => {
    if (!canManageStorage) return;
    (async () => {
      let query = supabase.from('item_audit_log').select('*').order('created_at', { ascending: false }).limit(300);
      if (action) query = query.eq('action', action);
      if (q.trim()) query = query.ilike('item_name', `%${q.trim()}%`);
      const profileRequest = isAdmin
        ? supabase.from('profiles').select('user_id, display_name, username')
        : labId ? supabase.rpc('get_lab_members', { _lab_id: labId }) : Promise.resolve({ data: [], error: null });
      const [{ data }, { data: p }, { data: u }] = await Promise.all([
        query,
        profileRequest,
        supabase.from('storage_units').select('id, name'),
      ]);
      setLogs((data as Log[]) || []);
      const m: Record<string, string> = {}; (p || []).forEach(x => { m[x.user_id] = x.display_name || x.username || ''; }); setNames(m);
      const um: Record<string, string> = {}; (u || []).forEach(x => { um[x.id] = x.name; }); setUnits(um);
    })();
  }, [canManageStorage, action, q]);

  const label: Record<string, string> = zh
    ? { create: '新增', delete: '刪除', move: '移動', used_up: '用完', quantity: '數量變更', restore: '復原' }
    : { create: 'Added', delete: 'Deleted', move: 'Moved', used_up: 'Used up', quantity: 'Quantity', restore: 'Restored' };
  const loc = (l: any) => l ? [units[l.unit] || '', `L${l.layer}`, l.zone ? `Z${l.zone}` : '', l.rack ? `R${l.rack}` : '', l.cell].filter(Boolean).join(' › ') : '';
  const detail = (g: Log) => g.action === 'move' ? `${loc(g.details.from)} → ${loc(g.details.to)}`
    : g.action === 'quantity' ? `${g.details.from} → ${g.details.to}` : loc(g.details);

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="max-w-6xl mx-auto p-4 space-y-4">
        <h2 className="text-xl font-bold">{zh ? '操作紀錄' : 'Activity Log'}</h2>
        {!loading && !canManageStorage ? <p className="text-muted-foreground">{zh ? '僅實驗室管理員可查看' : 'Lab managers only'}</p> : (
          <>
            <div className="flex flex-wrap gap-2">
              <Input className="max-w-xs" placeholder={zh ? '搜尋物品名稱' : 'Search item'} value={q} onChange={e => setQ(e.target.value)} />
              <select className="border border-input rounded-md bg-background px-2 text-sm" value={action} onChange={e => setAction(e.target.value)}>
                <option value="">{zh ? '全部動作' : 'All actions'}</option>
                {Object.entries(label).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="overflow-x-auto border rounded-md bg-card">
              <table className="w-full text-sm">
                <thead className="bg-muted"><tr>
                  <th className="p-2 text-left">{zh ? '時間' : 'Time'}</th><th className="p-2 text-left">{zh ? '人員' : 'Who'}</th>
                  <th className="p-2 text-left">{zh ? '動作' : 'Action'}</th><th className="p-2 text-left">{zh ? '物品' : 'Item'}</th>
                  <th className="p-2 text-left">{zh ? '內容' : 'Details'}</th>
                </tr></thead>
                <tbody>
                  {logs.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">{zh ? '尚無紀錄' : 'No records'}</td></tr>}
                  {logs.map(g => (
                    <tr key={g.id} className="border-t">
                      <td className="p-2 whitespace-nowrap">{new Date(g.created_at).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false })}</td>
                      <td className="p-2">{(g.actor_id && names[g.actor_id]) || '—'}</td>
                      <td className={`p-2 ${g.action === 'delete' ? 'text-destructive' : ''}`}>{label[g.action] || g.action}</td>
                      <td className="p-2">{g.item_name}</td>
                      <td className="p-2 text-muted-foreground">{detail(g)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
};
export default AuditLog;
