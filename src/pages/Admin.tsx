import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Plus, Trash2, ArrowLeft, Building2, Users, UserPlus, UserCheck } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];
interface Lab { id: string; name: string; created_at: string; }
interface RoleRow { id: string; user_id: string; role: AppRole; lab_id: string | null; }
interface Account { user_id: string; display_name: string; username: string | null; }

const Admin = () => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const zh = lang === 'zh';
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [labs, setLabs] = useState<Lab[]>([]);
  const [newLabName, setNewLabName] = useState('');
  const [labDialogOpen, setLabDialogOpen] = useState(false);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Account>>({});
  const [selectedLabId, setSelectedLabId] = useState('');

  const [assignLabId, setAssignLabId] = useState('');
  const [assignRole, setAssignRole] = useState<AppRole>('lab_member');
  const [assignable, setAssignable] = useState<Account[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [roleTarget, setRoleTarget] = useState<Account | null>(null);
  const [roleTargetRole, setRoleTargetRole] = useState<AppRole>('lab_member');
  const [savingRole, setSavingRole] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<AppRole>('lab_manager');
  const [newLabId, setNewLabId] = useState('');
  const [creating, setCreating] = useState(false);

  const checkAdmin = async () => {
    if (!user) return;
    const { data, error } = await supabase.rpc('is_system_admin', { _user_id: user.id });
    if (error) toast.error(error.message);
    setIsAdmin(!!data);
    if (data) await Promise.all([fetchLabs(), fetchRoles(), fetchProfiles()]);
    setLoading(false);
  };
  useEffect(() => { if (user) checkAdmin(); }, [user]);

  const fetchLabs = async () => {
    const { data, error } = await supabase.from('labs').select('*').order('created_at', { ascending: false });
    if (error) { toast.error(error.message); return; }
    setLabs((data || []) as Lab[]);
    if (data?.length) {
      setAssignLabId(current => current || data[0].id);
      setNewLabId(current => current || data[0].id);
    }
  };
  const fetchRoles = async () => {
    const { data, error } = await supabase.from('user_roles').select('*');
    if (error) { toast.error(error.message); return; }
    setRoles((data || []) as RoleRow[]);
  };
  const fetchProfiles = async () => {
    const { data, error } = await supabase.from('profiles').select('user_id, display_name, username');
    if (error) { toast.error(error.message); return; }
    const map: Record<string, Account> = {};
    (data || []).forEach(p => { map[p.user_id] = { user_id: p.user_id, display_name: p.display_name, username: p.username }; });
    setProfiles(map);
  };

  const fetchAssignable = useCallback(async (labId: string) => {
    if (!labId) { setAssignable([]); return; }
    const { data, error } = await supabase.rpc('get_assignable_users', { _lab_id: labId });
    if (error) { toast.error(error.message); setAssignable([]); return; }
    setAssignable((data || []) as Account[]);
    setSelectedUserId((data || [])[0]?.user_id || '');
  }, []);
  useEffect(() => { if (isAdmin && assignLabId) fetchAssignable(assignLabId); }, [isAdmin, assignLabId, fetchAssignable]);

  const createLab = async () => {
    if (!newLabName.trim()) return;
    const { error } = await supabase.from('labs').insert({ name: newLabName.trim() });
    if (error) { toast.error(error.message); return; }
    toast.success(zh ? '實驗室建立成功' : 'Lab created');
    setNewLabName(''); setLabDialogOpen(false); await fetchLabs();
  };

  const deleteLab = async (id: string) => {
    if (!confirm(zh ? '確定刪除此實驗室？若仍有設備或資料，資料庫會拒絕刪除。' : 'Delete this lab? The database will reject deletion if it still has equipment or data.')) return;
    const { error } = await supabase.from('labs').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    toast.success(zh ? '實驗室已刪除' : 'Lab deleted');
    if (selectedLabId === id) setSelectedLabId('');
    await Promise.all([fetchLabs(), fetchRoles()]);
  };

  const assignExisting = async () => {
    if (!assignLabId || !selectedUserId) return;
    setAssigning(true);
    const { error } = await supabase.rpc('assign_lab_user', { _lab_id: assignLabId, _user_id: selectedUserId, _role: assignRole });
    setAssigning(false);
    if (error) { toast.error(error.message); return; }
    toast.success(zh ? '已將既有帳號指派至實驗室' : 'Existing account assigned to lab');
    await Promise.all([fetchRoles(), fetchAssignable(assignLabId)]);
  };

  const createUser = async () => {
    if (!newUsername.trim() || newPassword.length < 8) { toast.error(zh ? '請輸入帳號及至少 8 個字元的密碼。' : 'Enter a username and a password of at least 8 characters.'); return; }
    if (newRole !== 'system_admin' && !newLabId) { toast.error(zh ? '請選擇所屬實驗室。' : 'Choose a lab.'); return; }
    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: { username: newUsername.trim(), email: newEmail.trim() || undefined, password: newPassword,
          display_name: newDisplayName.trim() || newUsername.trim(), role: newRole,
          lab_id: newRole === 'system_admin' ? null : newLabId },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      toast.success(zh ? '帳號建立並完成權限指派' : 'Account created and permissions assigned');
      setNewUsername(''); setNewEmail(''); setNewPassword(''); setNewDisplayName(''); setNewRole('lab_manager');
      setCreateOpen(false);
      await Promise.all([fetchRoles(), fetchProfiles(), fetchAssignable(assignLabId)]);
    } catch (error: any) { toast.error(error.message); }
    finally { setCreating(false); }
  };

  const openRoleDialog = (account: Account) => {
    setRoleTarget(account);
    setRoleTargetRole('lab_member');
    setRoleDialogOpen(true);
  };

  const saveRoleChange = async () => {
    if (!selectedLabId || !roleTarget) return;
    setSavingRole(true);
    const { error } = await supabase.rpc('set_lab_user_role', {
      _lab_id: selectedLabId, _user_id: roleTarget.user_id, _role: roleTargetRole,
    });
    setSavingRole(false);
    if (error) { toast.error(error.message); return; }
    toast.success(zh ? '實驗室權限已更新' : 'Lab access updated');
    setRoleDialogOpen(false); setRoleTarget(null);
    await fetchRoles();
  };

  const deleteRole = async (roleId: string) => {
    const target = roles.find(r => r.id === roleId);
    if (!target) return;
    if (target.role === 'system_admin') {
      if (roles.filter(r => r.role === 'system_admin').length <= 1) {
        toast.error(zh ? '不能移除最後一位系統管理員。' : 'The last system administrator cannot be removed.'); return;
      }
      const { error } = await supabase.from('user_roles').delete().eq('id', roleId);
      if (error) { toast.error(error.message); return; }
    } else if (target.lab_id) {
      const { error } = await supabase.rpc('remove_lab_user', { _lab_id: target.lab_id, _user_id: target.user_id });
      if (error) { toast.error(error.message); return; }
    }
    toast.success(zh ? '權限已移除' : 'Access removed');
    await Promise.all([fetchRoles(), fetchAssignable(assignLabId)]);
  };

  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">Loading...</div>;
  if (!isAdmin) return <div className="min-h-screen bg-background"><TopBar /><div className="flex items-center justify-center p-8"><Card className="max-w-sm text-center"><CardContent className="pt-6"><p className="text-destructive font-medium">{zh ? '您沒有系統管理員權限' : 'Access denied'}</p><Button variant="outline" className="mt-4" onClick={() => navigate('/')}><ArrowLeft className="h-4 w-4 mr-1" />{t('back')}</Button></CardContent></Card></div></div>;

  const selectedLab = labs.find(l => l.id === selectedLabId);
  const labRoles = selectedLabId ? roles.filter(r => r.lab_id === selectedLabId) : [];

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="max-w-5xl mx-auto px-4 py-6">
        <div className="flex items-center gap-2 mb-6"><Button variant="ghost" size="sm" onClick={() => navigate('/')}><ArrowLeft className="h-4 w-4 mr-1" />{t('back')}</Button><h2 className="text-xl font-bold text-foreground">{zh ? '管理中心' : 'Management Center'}</h2></div>

        <Tabs defaultValue="labs">
          <TabsList className="mb-4 flex flex-wrap"><TabsTrigger value="labs" className="gap-1.5"><Building2 className="h-4 w-4" />{zh ? '實驗室' : 'Labs'}</TabsTrigger><TabsTrigger value="users" className="gap-1.5"><Users className="h-4 w-4" />{zh ? '帳號總覽' : 'Accounts'}</TabsTrigger><TabsTrigger value="assign" className="gap-1.5"><UserCheck className="h-4 w-4" />{zh ? '指派既有帳號' : 'Assign accounts'}</TabsTrigger></TabsList>

          <TabsContent value="labs"><Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-base">{zh ? '所有實驗室' : 'All labs'}</CardTitle>
            <Dialog open={labDialogOpen} onOpenChange={setLabDialogOpen}><DialogTrigger asChild><Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" />{zh ? '建立實驗室' : 'Create lab'}</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>{zh ? '建立新實驗室' : 'Create a new lab'}</DialogTitle></DialogHeader><div className="space-y-3"><div><Label>{zh ? '實驗室名稱' : 'Lab name'}</Label><Input value={newLabName} onChange={e => setNewLabName(e.target.value)} maxLength={100} /></div><Button onClick={createLab} className="w-full">{t('confirm')}</Button></div></DialogContent></Dialog>
          </CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>{zh ? '名稱' : 'Name'}</TableHead><TableHead>{zh ? '成員數' : 'Members'}</TableHead><TableHead className="w-28">{zh ? '操作' : 'Actions'}</TableHead></TableRow></TableHeader><TableBody>
            {labs.map(lab => <TableRow key={lab.id}><TableCell className="font-medium">{lab.name}</TableCell><TableCell>{new Set(roles.filter(r => r.lab_id === lab.id).map(r => r.user_id)).size}</TableCell><TableCell><div className="flex gap-1"><Button variant="outline" size="sm" onClick={() => { setSelectedLabId(lab.id); setAssignLabId(lab.id); }}><Users className="h-3.5 w-3.5 mr-1" />{zh ? '成員' : 'Members'}</Button><Button variant="ghost" size="sm" onClick={() => deleteLab(lab.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button></div></TableCell></TableRow>)}
            {labs.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">{zh ? '尚無實驗室' : 'No labs yet'}</TableCell></TableRow>}
          </TableBody></Table>
          {selectedLab && <Card className="mt-4 border-primary/30"><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm">{selectedLab.name} — {zh ? '成員帳號' : 'Lab accounts'}</CardTitle><Button size="sm" variant="ghost" onClick={() => setSelectedLabId('')}>{t('cancel')}</Button></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>{t('username')}</TableHead><TableHead>{t('displayName')}</TableHead><TableHead className="w-44" /></TableRow></TableHeader><TableBody>
            {labRoles.map(r => <TableRow key={r.id}><TableCell>{profiles[r.user_id]?.username || '—'}</TableCell><TableCell>{profiles[r.user_id]?.display_name || '—'}</TableCell><TableCell><div className="flex gap-1"><Button variant="outline" size="sm" onClick={() => openRoleDialog(profiles[r.user_id] || {user_id:r.user_id,username:null,display_name:''})}>{zh ? '設定權限' : 'Set access'}</Button><Button variant="ghost" size="sm" onClick={() => deleteRole(r.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button></div></TableCell></TableRow>)}
            {labRoles.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">{zh ? '尚無成員' : 'No members'}</TableCell></TableRow>}
          </TableBody></Table></CardContent></Card>}
          </CardContent></Card>{selectedLab && <LabFeatureSettings labId={selectedLab.id} />}</TabsContent>

          <TabsContent value="users"><Card><CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base">{zh ? '所有帳號與所屬實驗室' : 'Accounts and lab access'}</CardTitle>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}><DialogTrigger asChild><Button size="sm" className="gap-1.5"><UserPlus className="h-4 w-4" />{zh ? '建立帳號' : 'Create account'}</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>{zh ? '建立帳號並指派權限' : 'Create account and assign access'}</DialogTitle></DialogHeader><div className="space-y-3"><div><Label>{t('username')}</Label><Input value={newUsername} onChange={e => setNewUsername(e.target.value)} minLength={3} maxLength={32} /></div><div><Label>Email ({zh ? '選填' : 'optional'})</Label><Input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} /></div><div><Label>{t('displayName')}</Label><Input value={newDisplayName} onChange={e => setNewDisplayName(e.target.value)} maxLength={60} /></div><div><Label>{t('password')}</Label><Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} minLength={8} maxLength={128} /></div><div><Label>{zh ? '授權類型' : 'Access type'}</Label><Select value={newRole} onValueChange={v => setNewRole(v as AppRole)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="system_admin">{zh ? '系統管理員' : 'System administrator'}</SelectItem><SelectItem value="lab_manager">{zh ? '實驗室管理員' : 'Lab manager'}</SelectItem><SelectItem value="lab_member">{zh ? '實驗室成員' : 'Lab member'}</SelectItem></SelectContent></Select></div>{newRole !== 'system_admin' && <div><Label>{zh ? '所屬實驗室' : 'Lab'}</Label><Select value={newLabId} onValueChange={setNewLabId}><SelectTrigger><SelectValue placeholder={zh ? '選擇實驗室' : 'Select lab'} /></SelectTrigger><SelectContent>{labs.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select></div>}<Button onClick={createUser} className="w-full" disabled={creating}>{creating ? '...' : t('confirm')}</Button></div></DialogContent></Dialog>
          </CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>{t('username')}</TableHead><TableHead>{t('displayName')}</TableHead><TableHead>{zh ? '實驗室' : 'Lab'}</TableHead><TableHead className="w-16" /></TableRow></TableHeader><TableBody>
            {roles.map(r => <TableRow key={r.id}><TableCell>{profiles[r.user_id]?.username || '—'}</TableCell><TableCell>{profiles[r.user_id]?.display_name || '—'}</TableCell><TableCell>{r.lab_id ? labs.find(l => l.id === r.lab_id)?.name || '—' : '—'}</TableCell><TableCell>{r.role === 'system_admin' && roles.filter(x => x.role === 'system_admin').length <= 1 ? null : <Button variant="ghost" size="sm" onClick={() => deleteRole(r.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>}</TableCell></TableRow>)}
          </TableBody></Table><p className="text-xs text-muted-foreground mt-3">{zh ? '為保護隱私，其他帳號的角色名稱不會顯示；只有帳號本人會在自己的帳號設定中看到個人權限。' : 'For privacy, other users’ role labels are hidden. Each account holder can view their own access level in account settings.'}</p></CardContent></Card></TabsContent>

          <TabsContent value="assign"><Card><CardHeader><CardTitle className="text-base">{zh ? '將任何既有帳號加入實驗室' : 'Assign any existing account to a lab'}</CardTitle><p className="text-sm text-muted-foreground">{zh ? '包含目前尚未加入實驗室的訪客、其他實驗室成員，也可以選擇 Edward 系統管理員帳號。' : 'Includes unassigned visitors, accounts already in other labs, and the Edward system administrator account.'}</p></CardHeader><CardContent className="space-y-4"><div className="grid grid-cols-1 sm:grid-cols-3 gap-3"><div><Label>{zh ? '實驗室' : 'Lab'}</Label><Select value={assignLabId} onValueChange={setAssignLabId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{labs.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select></div><div><Label>{zh ? '帳號' : 'Account'}</Label><Select value={selectedUserId} onValueChange={setSelectedUserId}><SelectTrigger><SelectValue placeholder={zh ? '選擇帳號' : 'Select account'} /></SelectTrigger><SelectContent>{assignable.map(a => <SelectItem key={a.user_id} value={a.user_id}>{a.display_name || a.username} (@{a.username || '—'})</SelectItem>)}</SelectContent></Select></div><div><Label>{zh ? '指派權限' : 'Assign access'}</Label><Select value={assignRole} onValueChange={v => setAssignRole(v as AppRole)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="lab_manager">{zh ? '實驗室管理員' : 'Lab manager'}</SelectItem><SelectItem value="lab_member">{zh ? '實驗室成員' : 'Lab member'}</SelectItem></SelectContent></Select></div></div><Button onClick={assignExisting} disabled={!assignLabId || !selectedUserId || assigning}>{assigning ? '...' : (zh ? '確認指派' : 'Assign account')}</Button>{assignable.length === 0 && <p className="text-sm text-muted-foreground">{zh ? '此實驗室目前沒有其他可指派的帳號。' : 'No additional accounts are available for this lab.'}</p>}</CardContent></Card></TabsContent>
        </Tabs>
        <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{zh ? '設定帳號在此實驗室的權限' : 'Set account access for this lab'}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{roleTarget?.display_name || roleTarget?.username || ''}</p>
              <div><Label>{zh ? '指派權限' : 'Assign access'}</Label><Select value={roleTargetRole} onValueChange={v => setRoleTargetRole(v as AppRole)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="lab_manager">{zh ? '實驗室管理員' : 'Lab manager'}</SelectItem><SelectItem value="lab_member">{zh ? '實驗室成員' : 'Lab member'}</SelectItem></SelectContent></Select></div>
              <Button className="w-full" onClick={saveRoleChange} disabled={savingRole}>{savingRole ? '...' : t('confirm')}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
};

export default Admin;
