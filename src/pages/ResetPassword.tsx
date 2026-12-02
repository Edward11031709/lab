import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import TopBar from '@/components/lab/TopBar';
import { toast } from 'sonner';

const ResetPassword = () => {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return toast.error(lang === 'zh' ? '密碼至少需要 8 個字元' : 'Password must be at least 8 characters');
    if (password !== confirm) return toast.error(lang === 'zh' ? '兩次密碼不一致' : 'Passwords do not match');
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(lang === 'zh' ? '密碼已更新' : 'Password updated');
    navigate('/', { replace: true });
  };

  return <div className="min-h-screen bg-background"><TopBar /><main className="max-w-md mx-auto p-4 pt-10"><Card><CardHeader><CardTitle>{lang === 'zh' ? '設定新密碼' : 'Set a new password'}</CardTitle></CardHeader><CardContent><form onSubmit={submit} className="space-y-4"><div><Label>{lang === 'zh' ? '新密碼' : 'New password'}</Label><Input type="password" minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} required /></div><div><Label>{lang === 'zh' ? '確認密碼' : 'Confirm password'}</Label><Input type="password" minLength={8} maxLength={128} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required /></div><Button type="submit" className="w-full" disabled={saving}>{saving ? '...' : (lang === 'zh' ? '更新密碼' : 'Update password')}</Button></form></CardContent></Card></main></div>;
};
export default ResetPassword;
