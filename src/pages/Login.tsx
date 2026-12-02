import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FlaskConical } from 'lucide-react';
import LanguageToggle from '@/components/lab/LanguageToggle';
import { toast } from 'sonner';

const Login = () => {
  const { t, lang } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('username-login', {
        body: { username: username.trim(), password },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      if (!data?.session?.access_token || !data?.session?.refresh_token) throw new Error('Invalid login response.');
      const { error: sessionError } = await supabase.auth.setSession(data.session);
      if (sessionError) throw sessionError;
    } catch (err: any) {
      toast.error(lang === 'zh' ? '帳號或密碼錯誤' : (err.message || 'Invalid username or password'));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    if (password.length < 8) { toast.error(lang === 'zh' ? '密碼至少需要 8 個字元' : 'Password must be at least 8 characters'); return; }
    setLoading(true);
    try {
      const res = await supabase.functions.invoke('register-visitor', {
        body: {
          username: username.trim(),
          password,
          email: email.trim() || undefined,
          display_name: displayName.trim() || username.trim(),
        },
      });
      if (res.error) throw new Error(res.error.message);
      if (res.data?.error) throw new Error(res.data.error);
      toast.success(lang === 'zh'
        ? '註冊成功！帳號目前是未指派訪客，待管理員授權後即可使用實驗室資料。'
        : 'Account created. It remains an unassigned visitor until a lab administrator grants access.');
      setMode('login');
      setPassword(''); setDisplayName(''); setEmail('');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = resetEmail.trim();
    if (!target) return;
    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(target, { redirectTo });
      if (error) throw error;
      toast.success(lang === 'zh'
        ? '若此電子郵件有綁定帳號，將會收到重設密碼連結。未填 Email 的帳號請聯絡系統管理員。'
        : 'If this email is linked to an account, a password reset link will be sent. Accounts without an email must contact an administrator.');
      setMode('login'); setResetEmail('');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const title = mode === 'register' ? t('register') : mode === 'forgot' ? (lang === 'zh' ? '重設密碼' : 'Reset password') : t('signIn');

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="absolute top-4 right-4"><LanguageToggle /></div>
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 h-12 w-12 rounded-xl bg-primary flex items-center justify-center">
            <FlaskConical className="h-7 w-7 text-primary-foreground" />
          </div>
          <CardTitle className="text-xl">{t('appTitle')}</CardTitle>
          <p className="text-sm text-muted-foreground">{title}</p>
        </CardHeader>
        <CardContent>
          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div><Label>{t('username')}</Label><Input value={username} onChange={e => setUsername(e.target.value)} required autoComplete="username" placeholder={t('username')} /></div>
              <div><Label>{t('password')}</Label><Input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" /></div>
              <Button type="submit" className="w-full" disabled={loading}>{loading ? '...' : t('signIn')}</Button>
              <div className="flex justify-between text-sm">
                <button type="button" onClick={() => setMode('forgot')} className="text-primary hover:underline">{lang === 'zh' ? '忘記密碼？' : 'Forgot password?'}</button>
                <button type="button" onClick={() => setMode('register')} className="text-primary hover:underline">{t('register')}</button>
              </div>
            </form>
          ) : mode === 'register' ? (
            <form onSubmit={handleRegister} className="space-y-4">
              <div><Label>{t('username')}</Label><Input value={username} onChange={e => setUsername(e.target.value)} required minLength={3} maxLength={32} autoComplete="username" placeholder={t('username')} /></div>
              <div><Label>{t('displayName')}</Label><Input value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={60} placeholder={t('displayName')} /></div>
              <div><Label>{lang === 'zh' ? '電子郵件（選填）' : 'Email (optional)'}</Label><Input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder={lang === 'zh' ? '可留空' : 'Optional'} /></div>
              <div><Label>{t('password')}</Label><Input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} maxLength={128} autoComplete="new-password" /><p className="text-xs text-muted-foreground mt-1">{lang === 'zh' ? '至少 8 個字元，不要求大小寫或特殊符號組合。' : 'At least 8 characters; no mixed-case or symbol rules.'}</p></div>
              <Button type="submit" className="w-full" disabled={loading}>{loading ? '...' : t('register')}</Button>
              <p className="text-center text-sm text-muted-foreground">{t('hasAccount')}{' '}<button type="button" onClick={() => setMode('login')} className="text-primary hover:underline">{t('signIn')}</button></p>
            </form>
          ) : (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <p className="text-sm text-muted-foreground">{lang === 'zh' ? '請輸入註冊時使用的電子郵件。若帳號未填 Email，請聯絡管理員協助重設。' : 'Enter the email address associated with your account. Accounts without an email need administrator assistance.'}</p>
              <div><Label>Email</Label><Input type="email" value={resetEmail} onChange={e => setResetEmail(e.target.value)} required autoComplete="email" /></div>
              <Button type="submit" className="w-full" disabled={loading}>{loading ? '...' : (lang === 'zh' ? '寄送重設連結' : 'Send reset link')}</Button>
              <p className="text-center text-sm"><button type="button" onClick={() => setMode('login')} className="text-primary hover:underline">{t('signIn')}</button></p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Login;
