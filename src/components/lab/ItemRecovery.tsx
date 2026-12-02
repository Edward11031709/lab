import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import type { Database } from '@/integrations/supabase/types';

type Entry = Database['public']['Tables']['item_operation_history']['Row'];
const ItemRecovery = () => {
  const { lang } = useLanguage();
  const zh = lang === 'zh';
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    const result = await supabase.from('item_operation_history').select('*').neq('action', 'create').order('created_at', { ascending: false }).limit(200);
    setEntries(result.data || []); setError(result.error?.message || ''); setLoading(false);
  };
  const undo = async (key: string) => {
    setBusy(true);
    const { error: failure } = await supabase.rpc('undo_item_operation', { _operation_key: key });
    setBusy(false);
    if (failure) {
      toast.error(zh ? '無法復原：物品可能已有後續變更、原位置已不存在，或您沒有權限。' : 'Cannot restore: later changes, missing original location, or insufficient permission.');
      await load(); return;
    }
    toast.success(zh ? '已復原' : 'Restored');
    window.location.reload();
  };
  const groups = Array.from(new Set(entries.map(e => e.operation_key))).map(key => ({ key, rows: entries.filter(e => e.operation_key === key) }));
  const labels: Record<string, string> = zh ? { move: '移動', delete: '刪除', used_up: '用完', quantity: '取用／數量', edit: '修改' } : { move: 'Move', delete: 'Delete', used_up: 'Used up', quantity: 'Quantity', edit: 'Edit' };
  return <>
    <Button variant="outline" size="sm" title={zh ? '復原操作' : 'Undo operations'} aria-label={zh ? '復原操作' : 'Undo operations'} onClick={() => { setOpen(true); void load(); }}><Undo2 className="h-4 w-4" /></Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{zh ? '復原操作' : 'Undo operations'}</DialogTitle><DialogDescription>{zh ? '物品操作紀錄' : 'Item operation history'}</DialogDescription></DialogHeader>
        {loading && <p role="status">{zh ? '讀取中…' : 'Loading…'}</p>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        {!loading && !error && groups.length === 0 && <p className="text-muted-foreground">{zh ? '尚無可復原的紀錄' : 'No recovery history yet'}</p>}
        <div className="divide-y divide-border">{groups.map(({ key, rows }) => {
          const first = rows[0];
          const snapshot = first.before_state as Record<string, unknown> | null;
          const restored = rows.every(r => r.undone_at);
          return <div key={key} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0 space-y-1"><p className="font-medium break-words">{String(snapshot?.item_name || '—')}{rows.length > 1 ? ` × ${rows.length}` : ''}</p><p className="text-sm text-muted-foreground">{labels[first.action] || first.action} · {new Date(first.created_at).toLocaleString(zh ? 'zh-TW' : 'en-GB', { timeZone: 'Asia/Taipei', hour12: false })}</p></div>
            <Button className="shrink-0" variant="outline" size="sm" disabled={busy || restored} onClick={() => void undo(key)}>{restored ? (zh ? '已復原' : 'Restored') : (zh ? '復原' : 'Undo')}</Button>
          </div>;
        })}</div>
      </DialogContent>
    </Dialog>
  </>;
};
export default ItemRecovery;