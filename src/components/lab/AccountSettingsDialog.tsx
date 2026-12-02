import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLabContext } from '@/hooks/useLabContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onUpdated?: (displayName: string) => void;
}

const AccountSettingsDialog = ({ open, onOpenChange, onUpdated }: Props) => {
  const { user } = useAuth();
  const { lang, setLang } = useLanguage();
  const { roles, isAdmin, labIds } = useLabContext();
  const [labNames, setLabNames] = useState<Record<string, string>>({});
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [savingLanguage, setSavingLanguage] = useState(false);

  const contactEmail = typeof user?.user_metadata?.contact_email === 'string'
    ? user.user_metadata.contact_email
    : (user?.email && !user.email.endsWith('.lab.invalid') ? user.email : '');

  useEffect(() => {
    if (!labIds.length) { setLabNames({}); return; }
    supabase.from('labs').select('id,name').in('id', labIds).then(({ data }) => {
      const map: Record<string, string> = {}; (data || []).forEach(l => { map[l.id] = l.name; }); setLabNames(map);
    });
  }, [labIds.join('|')]);

  useEffect(() => {
    if (!open || !user) return;
    setPassword(''); setConfirmPassword('');
    supabase.from('profiles').select('display_name, username').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => { setDisplayName(data?.display_name || ''); setUsername(data?.username || String(user.user_metadata?.username || '')); });
  }, [open, user]);

  const saveName = async () => {
    if (!user) return;
    const name = displayName.trim();
    if (!name) { toast.error(lang === 'zh' ? '顯示名稱不可空白' : 'Display name cannot be empty'); return; }
    if (name.length > 60) { toast.error(lang === 'zh' ? '顯示名稱不可超過 60 個字元' : 'Display name cannot exceed 60 characters'); return; }
    setSavingName(true);
    const { error } = await supabase.from('profiles').update({ display_name: name }).eq('user_id', user.id);
    setSavingName(false);
    if (error) { toast.error(error.message); return; }
    await supabase.auth.updateUser({ data: { display_name: name } });
    toast.success(lang === 'zh' ? '顯示名稱已更新' : 'Display name updated');
    onUpdated?.(name);
  };

  const savePassword = async () => {
    if (password.length < 8) { toast.error(lang === 'zh' ? '密碼至少需要 8 個字元' : 'Password must be at least 8 characters'); return; }
    if (password !== confirmPassword) { toast.error(lang === 'zh' ? '兩次密碼不一致' : 'Passwords do not match'); return; }
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSavingPw(false);
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '密碼已更新' : 'Password updated');
    setPassword(''); setConfirmPassword('');
  };

  const saveLanguage = async (next: 'zh' | 'en') => {
    setLang(next);
    if (!user) return;
    setSavingLanguage(true);
    const { error } = await supabase.auth.updateUser({ data: { preferred_language: next } });
    setSavingLanguage(false);
    if (error) toast.error(error.message);
    else toast.success(next === 'zh' ? '語言偏好已更新' : 'Language preference updated');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{lang === 'zh' ? '帳號設定' : 'Account Settings'}</DialogTitle></DialogHeader>
        <div className="space-y-5 pt-2">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">{lang === 'zh' ? '我的權限' : 'My access'}</h3>
            <div className="rounded-md border border-border bg-muted/40 p-3 text-sm space-y-1">
              {isAdmin && <p>{lang === 'zh' ? '系統管理員' : 'System administrator'}</p>}
              {roles.filter(r => !!r.lab_id).map((r, i) => <p key={`${r.lab_id}-${i}`}>{labNames[r.lab_id!] || (lang === 'zh' ? '實驗室' : 'Lab')} — {r.role === 'lab_manager' ? (lang === 'zh' ? '實驗室管理員' : 'Lab manager') : (lang === 'zh' ? '實驗室成員' : 'Lab member')}</p>)}
              {!isAdmin && roles.length === 0 && <p>{lang === 'zh' ? '尚未指派實驗室權限' : 'No lab access assigned yet'}</p>}
            </div>
          </section>

          <section className="space-y-3 border-t border-border pt-4">
            <h3 className="text-sm font-semibold">{lang === 'zh' ? '基本資料' : 'Basic information'}</h3>
            <div><Label>{lang === 'zh' ? '帳號' : 'Username'}</Label><Input value={username} readOnly disabled /></div>
            <div><Label>Email</Label><Input value={contactEmail || (lang === 'zh' ? '未設定' : 'Not set')} readOnly disabled /></div>
            <div><Label>{lang === 'zh' ? '顯示名稱' : 'Display name'}</Label><Input value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={60} /></div>
            <Button className="w-full" onClick={saveName} disabled={savingName}>{savingName ? '...' : (lang === 'zh' ? '更新基本資料' : 'Save profile')}</Button>
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <h3 className="text-sm font-semibold">{lang === 'zh' ? '語言偏好' : 'Language preference'}</h3>
            <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={lang} onChange={e => saveLanguage(e.target.value as 'zh' | 'en')} disabled={savingLanguage}>
              <option value="en">English</option><option value="zh">繁體中文</option>
            </select>
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <h3 className="text-sm font-semibold">{lang === 'zh' ? '變更密碼' : 'Change password'}</h3>
            <Label>{lang === 'zh' ? '新密碼' : 'New password'}</Label>
            <Input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} />
            <Label>{lang === 'zh' ? '確認新密碼' : 'Confirm password'}</Label>
            <Input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} />
            <p className="text-xs text-muted-foreground">{lang === 'zh' ? '至少 8 個字元，不要求大小寫或特殊符號組合。' : 'At least 8 characters; no mixed-case or symbol rules.'}</p>
            <Button className="w-full" variant="secondary" onClick={savePassword} disabled={savingPw}>{savingPw ? '...' : (lang === 'zh' ? '更新密碼' : 'Update password')}</Button>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AccountSettingsDialog;
