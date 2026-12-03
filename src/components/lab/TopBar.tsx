import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import LanguageToggle from './LanguageToggle';
import ThemeToggle from './ThemeToggle';
import ItemRecovery from './ItemRecovery';
import ExpiryAlert from './ExpiryAlert';
import ScheduleAlert from './ScheduleAlert';
import AccountSettingsDialog from './AccountSettingsDialog';
import { Button } from '@/components/ui/button';
import { LogOut, FlaskConical, Shield, Users, Package, UserCog, CalendarDays, Presentation, Brush as Broom, ScrollText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

const TopBar = () => {
  const { t, lang } = useLanguage();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLabLeader, setIsLabLeader] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [featureFlags, setFeatureFlags] = useState<Record<string, boolean>>({duties:true,meetings:true,instrument_booking:true,personal_schedule:true,audit_log:true,backups:true});


  useEffect(() => {
    if (!user) return;
    supabase.from('profiles').select('display_name, username').eq('user_id', user.id).single()
      .then(({ data }) => {
        if (data) setDisplayName(data.display_name || data.username || '');
      });
    supabase.rpc('is_system_admin', { _user_id: user.id }).then(({ data }) => setIsAdmin(!!data));
    supabase.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'lab_manager')
      .then(({ data }) => setIsLabLeader(!!(data && data.length > 0)));
    (supabase as any).from('lab_feature_flags').select('feature_key,enabled').then(({data}) => {
      if (!data?.length) return;
      const keys = [...new Set(data.map(r => r.feature_key))];
      setFeatureFlags(prev => ({...prev, ...Object.fromEntries(keys.map(k => [k, data.filter(r => r.feature_key === k).some(r => r.enabled)]))}));
    });
  }, [user]);

  return (
    <header className="bg-card border-b border-border px-4 py-3 flex items-center justify-between sticky top-0 z-50">
      <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
        <FlaskConical className="h-6 w-6 text-primary" />
        <h1 className="text-lg font-bold text-foreground">{t('appTitle')}</h1>
      </div>
      <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto max-w-[70vw] sm:max-w-none">
        {user && displayName && (
          <span className="text-sm text-muted-foreground hidden sm:inline">{displayName}</span>
        )}
        {user && (
          <Button variant="outline" size="sm" onClick={() => navigate('/my-items')} className="gap-1.5">
            <Package className="h-4 w-4" />
            <span className="hidden sm:inline">{lang === 'zh' ? '我的物品' : 'My Items'}</span>
          </Button>
        )}
        {user && featureFlags.instrument_booking && (
          <Button variant="outline" size="sm" onClick={() => navigate('/instruments')} className="gap-1.5">
            <CalendarDays className="h-4 w-4" />
            <span className="hidden sm:inline">{lang === 'zh' ? '儀器預約' : 'Booking'}</span>
          </Button>
        )}
        {user && featureFlags.meetings && (
          <Button variant="outline" size="sm" onClick={() => navigate('/meetings')} className="gap-1.5">
            <Presentation className="h-4 w-4" />
            <span className="hidden sm:inline">{lang === 'zh' ? '會議' : 'Meetings'}</span>
          </Button>
        )}
        {user && featureFlags.duties && (
          <Button variant="outline" size="sm" onClick={() => navigate('/duties')} className="gap-1.5">
            <Broom className="h-4 w-4" />
            <span className="hidden sm:inline">{lang === 'zh' ? '值日生' : 'Duty'}</span>
          </Button>
        )}
        {isLabLeader && !isAdmin && (
          <Button variant="outline" size="sm" onClick={() => navigate('/lab-manage')} className="gap-1.5">
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">{lang === 'zh' ? '管理中心' : 'Management'}</span>
          </Button>
        )}
        {(isLabLeader || isAdmin) && featureFlags.audit_log && (
          <Button variant="outline" size="sm" onClick={() => navigate('/audit')} className="gap-1.5">
            <ScrollText className="h-4 w-4" />
            <span className="hidden sm:inline">{lang === 'zh' ? '紀錄' : 'Log'}</span>
          </Button>
        )}
        {(isLabLeader || isAdmin) && featureFlags.backups && <Button variant="outline" size="sm" onClick={() => navigate('/backups')}>{lang === 'zh' ? '備份' : 'Backups'}</Button>}
        {isAdmin && (
          <Button variant="outline" size="sm" onClick={() => navigate('/admin')} className="gap-1.5">
            <Shield className="h-4 w-4" />
            <span className="hidden sm:inline">{lang === 'zh' ? '管理中心' : 'Management'}</span>
          </Button>
        )}
        <ExpiryAlert />
        <ScheduleAlert />
        {user && featureFlags.personal_schedule && <Button variant="outline" size="sm" title={lang === 'zh' ? '我的行程' : 'My Schedule'} onClick={() => navigate('/my-schedule')}><CalendarDays className="h-4 w-4" /><span className="hidden sm:inline">{lang === 'zh' ? '我的行程' : 'My Schedule'}</span></Button>}
        <ThemeToggle />
        {user && <ItemRecovery />}
        <LanguageToggle />
        {user && (
          <Button variant="ghost" size="sm" onClick={() => setAccountOpen(true)} className="gap-1.5">
            <UserCog className="h-4 w-4" />
            <span className="hidden sm:inline">{lang === 'zh' ? '帳號' : 'Account'}</span>
          </Button>
        )}
        {user && (
          <Button variant="ghost" size="sm" onClick={signOut} className="gap-1.5">
            <LogOut className="h-4 w-4" />
            {t('logout')}
          </Button>
        )}
      </div>
      <AccountSettingsDialog open={accountOpen} onOpenChange={setAccountOpen} onUpdated={setDisplayName} />
    </header>
  );
};

export default TopBar;

