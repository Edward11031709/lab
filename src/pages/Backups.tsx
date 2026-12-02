import { useEffect, useState } from 'react';
import TopBar from '@/components/lab/TopBar';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLabContext } from '@/hooks/useLabContext';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
export default function Backups() {
  const { lang } = useLanguage(); const zh = lang === 'zh'; const { canManageStorage } = useLabContext();
  const [rows, setRows] = useState<import('@/integrations/supabase/types').Database['public']['Tables']['lab_backup_runs']['Row'][]>([]);
  const [error, setError] = useState('');
  const [downloads, setDownloads] = useState<{ backup_id: string; created_at: string }[]>([]);
  useEffect(() => { supabase.from('lab_backup_runs').select('*').order('created_at', { ascending: false }).then(({ data, error }) => { setRows(data || []); setError(error?.message || ''); }); }, []);
  useEffect(() => { supabase.from('backup_download_log').select('backup_id,created_at').order('created_at', { ascending: false }).then(({ data }) => setDownloads(data || [])); }, []);
  const download = async (id: string, path: string) => {
    const { data, error } = await supabase.storage.from('lab-backups').download(path);
    if (error) { toast.error(error.message); return; }
    const { error: logError } = await supabase.rpc('record_backup_download', { _backup_id: id });
    if (logError) { toast.error(logError.message); return; }
    setDownloads(prior => [{ backup_id: id, created_at: new Date().toISOString() }, ...prior]);
    const url = URL.createObjectURL(data); const a = document.createElement('a'); a.href = url; a.download = 'lab-backup.xlsx'; a.click(); URL.revokeObjectURL(url);
  };
  return <div className="min-h-screen bg-background"><TopBar /><main className="max-w-4xl mx-auto p-4 space-y-4"><h2 className="text-xl font-bold">{zh ? '每週資料匯出' : 'Weekly data exports'}</h2>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {!canManageStorage ? <p>{zh ? '僅 PI、管理員可查看' : 'Lab leaders only'}</p> : !rows.length ? <p className="text-muted-foreground">{zh ? '尚無匯出紀錄' : 'No export history'}</p> : rows.map(r => <div key={r.id} className="flex flex-wrap justify-between gap-3 border-b border-border py-3"><div><p>{new Date(r.created_at).toLocaleString(zh ? 'zh-TW' : 'en-US', { timeZone: 'Asia/Taipei' })}</p><p className="text-sm text-muted-foreground">{r.status} · {r.row_count} {zh ? '筆' : 'rows'} · {zh ? '下載次數' : 'Downloads'} {downloads.filter(d => d.backup_id === r.id).length}</p>{r.error && <p className="text-destructive text-sm">{r.error}</p>}</div>{r.status === 'complete' && r.file_path && <Button variant="outline" onClick={() => r.file_path && download(r.id, r.file_path)}>{zh ? '下載 Excel' : 'Download Excel'}</Button>}</div>)}
  </main></div>;
}