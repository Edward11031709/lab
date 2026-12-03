import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useLabContext } from '@/hooks/useLabContext';
import { supabase } from '@/integrations/supabase/client';
import TopBar from '@/components/lab/TopBar';
import LabFeatureSettings from '@/components/lab/LabFeatureSettings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { ArrowLeft, UserPlus, UserCheck, Trash2 } from 'lucide-react';

interface Account { user_id: string; display_name: string; username: string | null; }
interface Lab { id: string; name: string; }

const LabManage = () => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const { roles, isAdmin } = useLabContext();
  const navigate = useNavigate();
  const zh = lang === 'zh';
  const managedLabIds = useMemo(() => roles.filter(r => r.role === 'lab_manager' && !!r.lab_id).map(r => r.lab_id as string), [roles]);
  const [labs, setLabs] = useState<Lab[]>([]);
  const [labId, setLabId] = useState('');
  const [members, setMembers] = useState<Account[]>([]);
  const [assignable, setAssignable] = useState<Account[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [assignOpen, setAssignOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadLabList = useCallback(async () => {
    const { data, error } = await supabase.from('labs').select('id,name').in('id', managedLabIds).order('name');
    if (error) { toast.error(error.message); return; }
    setLabs((data || []) as Lab[]);
    if (!labId && data?.length) setLabId(data[0].id);
  }, [managedLabIds, labId]);

  const loadMembers = useCallback(async (id: string) => {
    const { data, error } = await supabase.rpc('get_lab_members', { _lab_id: id });
    if (error) { toast.error(error.message); setMembers([]); return; }
    setMembers((data || []) as Account[]);
  }, []);

  const loadAssignable = useCallback(async (id: string) => {
    const { data, error } = await supabase.rpc('get_assignable_users', { _lab_id: id });
    if (error) { toast.error(error.message); setAssignable([]); return; }
    setAssignable((data || []) as Account[]);
    setSelectedUserId((data || [])[0]?.user_id || '');
  }, []);

  useEffect(() => {
    if (!user) return;
    if (!managedLabIds.length) { setLoading(false); return; }
    loadLabList().finally(() => setLoading(false));
  }, [user, managedLabIds, loadLabList]);

  useEffect(() => {
    if (!labId || !managedLabIds.includes(labId)) return;
    loadMembers(labId);
    loadAssignable(labId);
  }, [labId, managedLabIds, loadMembers, loadAssignable]);

  const assignExisting = async () => {
    if (!labId || !selectedUserId) return;
    setSaving(true);
    const { error } = await supabase.rpc('assign_lab_user', { _lab_id: labId, _user_id: selectedUserId, _role: 'lab_member' });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(zh ? '已將帳號加入此實驗室' : 'Account added to this lab');
    setAssignOpen(false);
    await Promise.all([loadMembers(labId), loadAssignable(labId)]);
  };

  const createMember = async () => {
    if (!labId || !newUsername.trim() || newPassword.length < 8) return;
    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: {
          username: newUsername.trim(), email: newEmail.trim() || undefined,
          password: newPassword, display_name: newDisplayName.trim() || newUsername.trim(),
          role: 'lab_member', lab_id: labId,
        },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      toast.success(zh ? '帳號已建立並加入實驗室' : 'Account created and added to the lab');
      setNewUsername(''); setNewEmail(''); setNewPassword(''); setNewDisplayName(''); setCreateOpen(false);
      await Promise.all([loadMembers(labId), loadAssignable(labId)]);
    } catch (error: any) { toast.error(error.message); }
    finally { setSaving(false); }
  };

  const removeMember = async (member: Account) => {
    if (!labId || !confirm(zh ? `確定要將 ${member.display_name || member.username} 移出此實驗室嗎？` : `Remove ${member.display_name || member.username} from this lab?`)) return;
    const { data, error } = await supabase.rpc('remove_lab_user', { _lab_id: labId, _user_id: member.user_id });
    if (error) { toast.error(error.message); return; }
    if (!data) { toast.info(zh ? '此帳號目前沒有可移除的實驗室成員權限' : 'No removable lab membership was found'); return; }
    toast.success(zh ? '已移除實驗室成員權限' : 'Lab membership removed');
    await Promise.all([loadMembers(labId), loadAssignable(labId)]);
  };

  const selectedLab = labs.find(l => l.id === labId);
  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">Loading...</div>;
  if (isAdmin && !managedLabIds.length) return <div className="min-h-screen bg-background"><TopBar /><main className="max-w-3xl mx-auto p-6"><Card><CardContent className="pt-6"><p>{zh ? '系統管理員請使用管理中心管理所有實驗室。' : 'System administrators should use the Management Center to manage all labs.'}</p><Button className="mt-4" onClick={() => navigate('/admin')}>{zh ? '前往管理中心' : 'Open Management Center'}</Button></CardContent></Card></main></div>;
  if (!managedLabIds.length || !labs.length) return <div className="min-h-screen bg-background"><TopBar /><main className="flex items-center justify-center p-8"><Card className="max-w-sm text-center"><CardContent className="pt-6"><p className="text-muted-foreground">{zh ? '您目前沒有可管理的實驗室。' : 'You do not manage a lab.'}</p><Button variant="outline" className="mt-4" onClick={() => navigate('/')}><ArrowLeft className="h-4 w-4 mr-1" />{t('back')}</Button></CardContent></Card></main></div>;

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="flex flex-wrap items-center gap-3"><Button variant="ghost" size="sm" onClick={() => navigate('/')}><ArrowLeft className="h-4 w-4 mr-1" />{t('back')}</Button><h2 className="text-xl font-bold">{zh ? '實驗室管理中心' : 'Lab Management Center'}</h2></div>
        {labs.length > 1 && <div className="max-w-sm"><Label>{zh ? '選擇實驗室' : 'Select lab'}</Label><Select value={labId} onValueChange={setLabId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{labs.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select></div>}
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3"><div><CardTitle className="text-base">{selectedLab?.name} — {zh ? '成員帳號' : 'Lab accounts'}</CardTitle><p className="text-sm text-muted-foreground mt-1">{zh ? '此頁只管理目前實驗室；管理員只能新增或移除成員，不能建立系統管理員或其他實驗室管理員。' : 'This page is scoped to the selected lab. Lab managers can add or remove members, but cannot create system administrators or other lab managers.'}</p></div>
            <div className="flex gap-2">
              <Dialog open={assignOpen} onOpenChange={setAssignOpen}><DialogTrigger asChild><Button size="sm" variant="outline" className="gap-1.5"><UserCheck className="h-4 w-4" />{zh ? '指派既有帳號' : 'Assign existing account'}</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>{zh ? '選擇既有帳號加入實驗室' : 'Add an existing account'}</DialogTitle></DialogHeader><div className="space-y-3"><div><Label>{zh ? '帳號' : 'Account'}</Label><Select value={selectedUserId} onValueChange={setSelectedUserId}><SelectTrigger><SelectValue placeholder={zh ? '選擇帳號' : 'Choose account'} /></SelectTrigger><SelectContent>{assignable.map(a => <SelectItem key={a.user_id} value={a.user_id}>{a.display_name || a.username} (@{a.username || '—'})</SelectItem>)}</SelectContent></Select></div><Button className="w-full" onClick={assignExisting} disabled={!selectedUserId || saving}>{saving ? '...' : t('confirm')}</Button>{assignable.length === 0 && <p className="text-sm text-muted-foreground">{zh ? '目前沒有可加入此實驗室的其他帳號。' : 'No additional accounts are available to add.'}</p>}</div></DialogContent></Dialog>
              <Dialog open={createOpen} onOpenChange={setCreateOpen}><DialogTrigger asChild><Button size="sm" className="gap-1.5"><UserPlus className="h-4 w-4" />{zh ? '建立新成員' : 'Create member'}</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>{zh ? '建立實驗室成員帳號' : 'Create a lab member account'}</DialogTitle></DialogHeader><div className="space-y-3"><div><Label>{t('username')}</Label><Input value={newUsername} onChange={e => setNewUsername(e.target.value)} minLength={3} maxLength={32} /></div><div><Label>Email ({zh ? '選填' : 'optional'})</Label><Input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} /></div><div><Label>{t('displayName')}</Label><Input value={newDisplayName} onChange={e => setNewDisplayName(e.target.value)} maxLength={60} /></div><div><Label>{t('password')}</Label><Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} minLength={8} maxLength={128} /><p className="text-xs text-muted-foreground">{zh ? '至少 8 個字元。' : 'At least 8 characters.'}</p></div><Button className="w-full" onClick={createMember} disabled={saving || !newUsername.trim() || newPassword.length < 8}>{saving ? '...' : t('confirm')}</Button></div></DialogContent></Dialog>
            </div>
          </CardHeader>
          <CardContent><Table><TableHeader><TableRow><TableHead>{t('username')}</TableHead><TableHead>{t('displayName')}</TableHead><TableHead className="w-24">{zh ? '操作' : 'Actions'}</TableHead></TableRow></TableHeader><TableBody>
            {members.map(member => <TableRow key={member.user_id}><TableCell>{member.username || '—'}</TableCell><TableCell>{member.display_name || '—'}</TableCell><TableCell><Button variant="ghost" size="sm" onClick={() => removeMember(member)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /><span className="sr-only">{zh ? '移除' : 'Remove'}</span></Button></TableCell></TableRow>)}
            {members.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">{zh ? '尚無成員' : 'No members yet'}</TableCell></TableRow>}
          </TableBody></Table></CardContent>
        </Card>
        {selectedLab && <LabFeatureSettings labId={selectedLab.id} />}
      </main>
    </div>
  );
};

export default LabManage;
