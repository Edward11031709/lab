import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { Settings2 } from 'lucide-react';

const features = [
  { key: 'duties', zh: '值日生排班', en: 'Duty rotation' },
  { key: 'meetings', zh: 'Meeting／Journal／Data 報告排程', en: 'Meeting / Journal / Data schedule' },
  { key: 'instrument_booking', zh: '儀器管理與預約', en: 'Instrument management and booking' },
  { key: 'personal_schedule', zh: '個人行程整合', en: 'Personal schedule integration' },
  { key: 'audit_log', zh: '操作稽核紀錄', en: 'Audit log' },
  { key: 'backups', zh: '實驗室備份與下載', en: 'Lab backups and downloads' },
] as const;
type FeatureKey = typeof features[number]['key'];

export default function LabFeatureSettings({ labId }: { labId: string }) {
  const { lang } = useLanguage();
  const zh = lang === 'zh';
  const [values, setValues] = useState<Record<FeatureKey, boolean>>({
    duties:true, meetings:true, instrument_booking:true, personal_schedule:true, audit_log:true, backups:true,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const db = supabase as any;
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data, error } = await db.from('lab_feature_flags').select('feature_key,enabled').eq('lab_id',labId);
      if (error) { toast.error(error.message); return; }
      if (!alive) return;
      setValues(prev => ({...prev, ...(Object.fromEntries((data||[]).map((r:any)=>[r.feature_key,r.enabled])) as Partial<Record<FeatureKey,boolean>>)}));
    })();
    return () => { alive=false; };
  }, [labId]);
  const change = async (key: FeatureKey, enabled: boolean) => {
    setBusy(key);
    const { error } = await db.rpc('set_lab_feature_flag',{_lab_id:labId,_feature_key:key,_enabled:enabled});
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    setValues(prev=>({...prev,[key]:enabled}));
    toast.success(zh ? '功能設定已儲存' : 'Feature setting saved');
  };
  return <Card className="mt-4 border-primary/20">
    <CardHeader><CardTitle className="text-base flex items-center gap-2"><Settings2 className="h-4 w-4"/>{zh?'實驗室功能開關':'Lab feature controls'}</CardTitle><p className="text-sm text-muted-foreground">{zh?'由系統管理員或本實驗室管理員決定要啟用哪些模組。關閉後會隱藏／停用相關入口，資料仍保留，不會刪除。':'System or lab administrators can enable modules. Disabling hides or blocks the feature but preserves all existing data.'}</p></CardHeader>
    <CardContent className="grid gap-3 sm:grid-cols-2">
      {features.map(f=><label key={f.key} className="flex items-start gap-3 rounded-lg border p-3 cursor-pointer">
        <Checkbox checked={values[f.key]} disabled={busy===f.key} onCheckedChange={v=>change(f.key,!!v)}/>
        <span className="text-sm"><span className="font-medium block">{zh?f.zh:f.en}</span><span className="text-muted-foreground">{values[f.key]?(zh?'已啟用':'Enabled'):(zh?'已停用':'Disabled')}</span></span>
      </label>)}
    </CardContent>
  </Card>;
}
