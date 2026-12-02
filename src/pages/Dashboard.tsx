import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useLabContext } from '@/hooks/useLabContext';
import { supabase } from '@/integrations/supabase/client';
import TopBar from '@/components/lab/TopBar';
import SearchBar from '@/components/lab/SearchBar';
import StorageUnitCard from '@/components/lab/StorageUnitCard';
import { StorageUnit, STORAGE_UNIT_META, STORAGE_UNIT_TYPES, StorageUnitType } from '@/lib/storage';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Pencil, Trash2, Download, Package, FileSpreadsheet, Settings2 } from 'lucide-react';
import { downloadItemsCsv } from '@/lib/csvExport';
import { downloadVisualExcel } from '@/lib/excelExport';

const Dashboard = () => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { labId, labIds, isAdmin, loading, roles } = useLabContext();

  const [units, setUnits] = useState<StorageUnit[]>([]);
  const [labs, setLabs] = useState<Record<string, string>>({});
  const [expiredItems, setExpiredItems] = useState<any[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitType, setNewUnitType] = useState<StorageUnitType>('freezer_4c');
  const [targetLabId, setTargetLabId] = useState('');
  const [equipmentOpen, setEquipmentOpen] = useState(false);
  const [equipmentLabId, setEquipmentLabId] = useState('');
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editUnit, setEditUnit] = useState<StorageUnit | null>(null);
  const [editUnitName, setEditUnitName] = useState('');
  const [editUnitType, setEditUnitType] = useState<StorageUnitType>('freezer_4c');
  const [editLayerCount, setEditLayerCount] = useState(1);
  const [editRackCount, setEditRackCount] = useState(1);
  const [editGridRows, setEditGridRows] = useState(10);
  const [editGridCols, setEditGridCols] = useState(10);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StorageUnit | null>(null);

  const isVisitor = !loading && !!user && !isAdmin && !roles.some(r => !!r.lab_id && (r.role === 'lab_manager' || r.role === 'lab_member'));
  const canManageLab = (id: string) => isAdmin || roles.some(r => r.lab_id === id && r.role === 'lab_manager');

  const loadUnits = useCallback(async () => {
    const { data, error } = await supabase.from('storage_units').select('*').order('created_at');
    if (error) { toast.error(error.message); return; }
    setUnits((data || []) as unknown as StorageUnit[]);
  }, []);

  const loadLabs = useCallback(async () => {
    const { data, error } = await supabase.from('labs').select('id, name').order('name');
    if (error) { setLabs({}); return; }
    const map: Record<string, string> = {};
    (data || []).forEach((lab: any) => { map[lab.id] = lab.name; });
    setLabs(map);
  }, []);

  const loadExpiredItems = useCallback(async () => {
    if (!user) return;
    const today = new Date().toISOString().slice(0, 10);
    const { data } = await supabase.from('freezer_items')
      .select('id, item_name, expiry_date, storage_unit_id, layer, zone, rack, rack_row, rack_col')
      .eq('user_id', user.id).eq('is_used_up', false).lt('expiry_date', today)
      .order('expiry_date', { ascending: true });
    setExpiredItems(data || []);
  }, [user]);

  useEffect(() => { loadUnits(); loadLabs(); loadExpiredItems(); }, [loadUnits, loadLabs, loadExpiredItems]);
  useEffect(() => { if (!targetLabId) setTargetLabId(labId || labIds[0] || Object.keys(labs)[0] || ''); }, [labId, labIds, labs, targetLabId]);

  const labGroups = useMemo(() => {
    const visibleLabIds = isAdmin ? Object.keys(labs) : labIds;
    return visibleLabIds.map(id => ({
      id,
      name: labs[id] || (lang === 'zh' ? '實驗室' : 'Laboratory'),
      units: units.filter(unit => unit.lab_id === id),
    }));
  }, [isAdmin, labs, labIds, units, lang]);

  const createStorageUnit = async () => {
    if (!user) return;
    const lid = isAdmin ? targetLabId : (labIds.includes(targetLabId) ? targetLabId : labId);
    if (!lid || !canManageLab(lid) || !newUnitName.trim()) {
      toast.error(lang === 'zh' ? '請選擇有管理權限的實驗室並輸入設備名稱。' : 'Choose a lab you manage and enter a unit name.');
      return;
    }
    const meta = STORAGE_UNIT_META[newUnitType];
    const { error } = await supabase.from('storage_units').insert({
      name: newUnitName.trim(), unit_type: newUnitType, lab_id: lid, created_by: user.id,
      rack_count: meta.defaultRackCount, layer_count: meta.defaultLayerCount,
      grid_rows: meta.defaultGridRows, grid_cols: meta.defaultGridCols,
      rack_box_rows: meta.defaultRackBoxRows, rack_box_cols: meta.defaultRackBoxCols,
    } as any);
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '設備新增成功' : 'Storage unit created');
    setCreateOpen(false); setNewUnitName(''); setNewUnitType('freezer_4c');
    await loadUnits();
  };

  const openEquipmentManager = (lab: { id: string }) => {
    setEquipmentLabId(lab.id); setTargetLabId(lab.id); setEquipmentOpen(true);
  };

  const openEditUnit = (unit: StorageUnit) => {
    if (!canManageLab(unit.lab_id)) return;
    setEditUnit(unit);
    setEditUnitName(unit.name);
    setEditUnitType(unit.unit_type as StorageUnitType);
    setEditLayerCount(unit.layer_count || 1);
    setEditRackCount(unit.rack_count || 1);
    setEditGridRows(unit.grid_rows || 10);
    setEditGridCols(unit.grid_cols || 10);
    setEditDialogOpen(true);
  };

  const saveEditUnit = async () => {
    if (!editUnit || !canManageLab(editUnit.lab_id) || !editUnitName.trim()) return;
    const typeChanged = editUnitType !== editUnit.unit_type;
    if (typeChanged) {
      const [items, boxes, zones] = await Promise.all([
        supabase.from('freezer_items').select('id', { count: 'exact', head: true }).eq('storage_unit_id', editUnit.id),
        supabase.from('rack_boxes').select('id', { count: 'exact', head: true }).eq('storage_unit_id', editUnit.id),
        supabase.from('storage_zones').select('id', { count: 'exact', head: true }).eq('storage_unit_id', editUnit.id),
      ]);
      if (items.error || boxes.error || zones.error) return toast.error(items.error?.message || boxes.error?.message || zones.error?.message || 'Unable to validate existing positions');
      if ((items.count || 0) + (boxes.count || 0) + (zones.count || 0) > 0) {
        return toast.error(lang === 'zh' ? '設備已有樣品或格位設定，不能直接變更設備類型。請先移轉資料。' : 'This unit already contains items or position settings. Move the data before changing its type.');
      }
    }
    const [itemsAtLayers, boxesAtLayers] = await Promise.all([
      supabase.from('freezer_items').select('layer').eq('storage_unit_id', editUnit.id).order('layer', { ascending: false }).limit(1),
      supabase.from('rack_boxes').select('layer, rack').eq('storage_unit_id', editUnit.id).order('layer', { ascending: false }).limit(1),
    ]);
    if (itemsAtLayers.error || boxesAtLayers.error) return toast.error(itemsAtLayers.error?.message || boxesAtLayers.error?.message || 'Unable to validate positions');
    const maxUsedLayer = Math.max(itemsAtLayers.data?.[0]?.layer || 0, boxesAtLayers.data?.[0]?.layer || 0);
    if (editLayerCount < maxUsedLayer) return toast.error(lang === 'zh' ? `目前資料使用到第 ${maxUsedLayer} 層，不能縮減層數。` : `Existing records use layer ${maxUsedLayer}; layer count cannot be reduced.`);
    const maxUsedRack = boxesAtLayers.data?.[0]?.rack || 0;
    if (editRackCount < maxUsedRack) return toast.error(lang === 'zh' ? `目前盒位使用到第 ${maxUsedRack} 架，不能縮減架數。` : `Existing boxes use rack ${maxUsedRack}; rack count cannot be reduced.`);

    const { error } = await supabase.from('storage_units').update({
      name: editUnitName.trim(), unit_type: editUnitType, layer_count: editLayerCount,
      rack_count: editUnitType === 'freezer_4c' ? 1 : editRackCount,
      grid_rows: editGridRows, grid_cols: editGridCols,
    } as any).eq('id', editUnit.id).eq('lab_id', editUnit.lab_id);
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '設備設定已更新' : 'Storage unit settings updated');
    setEditDialogOpen(false); setEditUnit(null); await loadUnits();
  };

  const openDeleteUnit = (unit: StorageUnit) => {
    if (!canManageLab(unit.lab_id)) return;
    setDeleteTarget(unit); setDeleteConfirmOpen(true);
  };

  const handleDeleteUnit = async () => {
    if (!deleteTarget || !canManageLab(deleteTarget.lab_id)) return;
    const [items, boxes, zones] = await Promise.all([
      supabase.from('freezer_items').select('id', { count: 'exact', head: true }).eq('storage_unit_id', deleteTarget.id),
      supabase.from('rack_boxes').select('id', { count: 'exact', head: true }).eq('storage_unit_id', deleteTarget.id),
      supabase.from('storage_zones').select('id', { count: 'exact', head: true }).eq('storage_unit_id', deleteTarget.id),
    ]);
    if (items.error || boxes.error || zones.error) return toast.error(items.error?.message || boxes.error?.message || zones.error?.message || 'Unable to validate equipment');
    if ((items.count || 0) + (boxes.count || 0) + (zones.count || 0) > 0) {
      return toast.error(lang === 'zh'
        ? '此設備仍有樣品、盒位或區域設定。為保護資料，系統不會自動刪除；請先移轉或清空後再刪除。'
        : 'This unit still has items, boxes, or zone settings. Data will not be deleted automatically; move or clear them first.');
    }
    const { error } = await supabase.from('storage_units').delete().eq('id', deleteTarget.id).eq('lab_id', deleteTarget.lab_id);
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '空設備已刪除' : 'Empty storage unit deleted');
    setDeleteConfirmOpen(false); setDeleteTarget(null); await loadUnits();
  };

  const exportAllCsv = async () => {
    const { data, error } = await supabase.from('freezer_items').select('*');
    if (error) return toast.error(error.message);
    if (!data || data.length === 0) { toast.info(lang === 'zh' ? '沒有物品可匯出' : 'No items to export'); return; }
    const unitNames: Record<string, string> = {};
    units.forEach(u => { unitNames[u.id] = u.name; });
    downloadItemsCsv(data as any, 'lab-all-items', unitNames);
    toast.success(lang === 'zh' ? '已匯出' : 'Exported');
  };

  const exportAllVisual = async () => {
    const { data, error } = await supabase.from('freezer_items').select('*');
    if (error) return toast.error(error.message);
    if (!data || data.length === 0) { toast.info(lang === 'zh' ? '沒有物品可匯出' : 'No items to export'); return; }
    const unitNames: Record<string, string> = {};
    units.forEach(u => { unitNames[u.id] = u.name; });
    downloadVisualExcel((data as any[]).map(i => ({ ...i, unitLabel: unitNames[i.storage_unit_id] })) as any, 'lab-visual-map', {
      unitName: '', rowLabels: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'],
      colLabels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], unitNames, lang: lang === 'zh' ? 'zh' : 'en',
    });
    toast.success(lang === 'zh' ? '已匯出視覺化 Excel' : 'Visual Excel exported');
  };

  const goToExpiredItem = (item: any) => {
    if (!item.storage_unit_id) return;
    const params = new URLSearchParams({ layer: String(item.layer) });
    if (item.zone) params.set('zone', String(item.zone));
    if (item.rack) params.set('rack', String(item.rack));
    if (item.rack_row) params.set('rr', String(item.rack_row));
    if (item.rack_col) params.set('rc', String(item.rack_col));
    navigate(`/storage/${item.storage_unit_id}?${params.toString()}`);
  };

  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">Loading...</div>;

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-foreground mb-1">{t('welcome')}</h2>
          <p className="text-muted-foreground">{t('selectFreezer')}</p>
        </div>

        {isVisitor && <Card className="mb-6 border-accent"><CardContent className="py-4 text-center text-accent-foreground">{t('visitorNotice')}</CardContent></Card>}

        {!isVisitor && <>
          <div className="mb-6"><SearchBar /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/my-items')} className="gap-1"><Package className="h-3.5 w-3.5" />{t('myItems')}</Button>
            <Button variant="outline" size="sm" onClick={exportAllCsv} className="gap-1"><Download className="h-3.5 w-3.5" />{t('exportAll')}</Button>
            <Button variant="outline" size="sm" onClick={exportAllVisual} className="gap-1"><FileSpreadsheet className="h-3.5 w-3.5" />{lang === 'zh' ? '視覺化 Excel' : 'Visual Excel'}</Button>
          </div>
        </>}

        {labGroups.map(group => (
          <Card key={group.id}>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div><CardTitle className="text-base">{group.name}</CardTitle><p className="text-xs text-muted-foreground mt-1">{lang === 'zh' ? '本實驗室儲存設備' : 'Storage units in this lab'}</p></div>
              {canManageLab(group.id) && <Button size="sm" variant="outline" onClick={() => openEquipmentManager(group)} className="gap-1.5"><Settings2 className="h-4 w-4" />{lang === 'zh' ? '管理冰箱設備' : 'Manage equipment'}</Button>}
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.units.map(unit => <StorageUnitCard key={unit.id} unit={unit} labName={group.name} onClick={() => navigate(`/storage/${unit.id}`)} />)}
                {group.units.length === 0 && <p className="text-sm text-muted-foreground">{lang === 'zh' ? '此實驗室尚未建立設備' : 'No storage units in this lab yet'}</p>}
              </div>
            </CardContent>
          </Card>
        ))}

        {!isVisitor && labGroups.length === 0 && <Card><CardContent className="py-8 text-center text-muted-foreground">{lang === 'zh' ? '目前沒有可使用的實驗室' : 'No accessible labs yet'}</CardContent></Card>}

        {!isVisitor && <Card>
          <CardHeader><CardTitle className="text-base">{t('expiredItems')}</CardTitle></CardHeader>
          <CardContent>
            {expiredItems.length === 0 ? <p className="text-sm text-muted-foreground">{lang === 'zh' ? '目前沒有過期物品' : 'No expired items'}</p> : (
              <div className="space-y-2">{expiredItems.map(item => <button key={item.id} onClick={() => goToExpiredItem(item)} className="w-full text-left p-2 rounded-md border border-border hover:bg-muted"><div className="flex items-center justify-between gap-2"><span className="font-medium text-sm text-foreground">{item.item_name}</span><span className="text-xs text-destructive">{item.expiry_date}</span></div></button>)}</div>
            )}
          </CardContent>
        </Card>}
      </main>

      <Dialog open={equipmentOpen} onOpenChange={setEquipmentOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{lang === 'zh' ? `設備管理 — ${labs[equipmentLabId] || ''}` : `Equipment management — ${labs[equipmentLabId] || ''}`}</DialogTitle></DialogHeader>
          <div className="flex justify-end"><Button size="sm" onClick={() => { setTargetLabId(equipmentLabId); setCreateOpen(true); }}>{lang === 'zh' ? '新增設備' : 'Add equipment'}</Button></div>
          <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>{t('unitName')}</TableHead><TableHead>{t('unitType')}</TableHead><TableHead>{lang === 'zh' ? '層數' : 'Layers'}</TableHead><TableHead>{lang === 'zh' ? '架數' : 'Racks'}</TableHead><TableHead>{lang === 'zh' ? '操作' : 'Actions'}</TableHead></TableRow></TableHeader><TableBody>
            {units.filter(u => u.lab_id === equipmentLabId).map(unit => <TableRow key={unit.id}><TableCell>{unit.name}</TableCell><TableCell>{lang === 'zh' ? STORAGE_UNIT_META[unit.unit_type as StorageUnitType].zh : STORAGE_UNIT_META[unit.unit_type as StorageUnitType].en}</TableCell><TableCell>{unit.layer_count}</TableCell><TableCell>{unit.rack_count}</TableCell><TableCell><div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => openEditUnit(unit)}><Pencil className="h-3.5 w-3.5 mr-1" />{lang === 'zh' ? '調整' : 'Edit'}</Button><Button size="sm" variant="ghost" onClick={() => openDeleteUnit(unit)} className="text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button></div></TableCell></TableRow>)}
            {units.filter(u => u.lab_id === equipmentLabId).length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">{lang === 'zh' ? '尚無設備' : 'No equipment yet'}</TableCell></TableRow>}
          </TableBody></Table></div>
          <p className="text-xs text-muted-foreground">{lang === 'zh' ? '調整設備不會刪除樣品；若要刪除設備，必須先將其中的樣品、盒位與區域資料移轉或清空。' : 'Editing does not delete samples. A unit can only be deleted after its items, boxes and zone settings have been moved or cleared.'}</p>
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{t('addStorageUnit')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>{t('unitName')}</Label><Input value={newUnitName} onChange={e => setNewUnitName(e.target.value)} maxLength={100} /></div>
            <div><Label>{t('unitType')}</Label><Select value={newUnitType} onValueChange={v => setNewUnitType(v as StorageUnitType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{STORAGE_UNIT_TYPES.map(type => <SelectItem key={type} value={type}>{lang === 'zh' ? STORAGE_UNIT_META[type].zh : STORAGE_UNIT_META[type].en}</SelectItem>)}</SelectContent></Select></div>
            {(isAdmin || labIds.length > 1) && <div><Label>{lang === 'zh' ? '所屬實驗室' : 'Lab'}</Label><Select value={targetLabId} onValueChange={setTargetLabId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{(isAdmin ? Object.entries(labs) : labIds.map(id => [id, labs[id]] as [string, string])).map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent></Select></div>}
            <Button className="w-full" onClick={createStorageUnit}>{t('confirm')}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>{lang === 'zh' ? '調整儲存設備' : 'Edit storage equipment'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>{t('unitName')}</Label><Input value={editUnitName} onChange={e => setEditUnitName(e.target.value)} maxLength={100} /></div>
            <div><Label>{t('unitType')}</Label><Select value={editUnitType} onValueChange={v => setEditUnitType(v as StorageUnitType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{STORAGE_UNIT_TYPES.map(type => <SelectItem key={type} value={type}>{lang === 'zh' ? STORAGE_UNIT_META[type].zh : STORAGE_UNIT_META[type].en}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid grid-cols-2 gap-3"><div><Label>{lang === 'zh' ? '層數' : 'Layers'}</Label><Input type="number" min={1} max={30} value={editLayerCount} onChange={e => setEditLayerCount(Number(e.target.value))} /></div><div><Label>{lang === 'zh' ? '架數' : 'Racks'}</Label><Input type="number" min={1} max={30} value={editRackCount} onChange={e => setEditRackCount(Number(e.target.value))} disabled={editUnitType === 'freezer_4c'} /></div></div>
            <div className="grid grid-cols-2 gap-3"><div><Label>{lang === 'zh' ? '格位列數' : 'Grid rows'}</Label><Input type="number" min={1} max={10} value={editGridRows} onChange={e => setEditGridRows(Number(e.target.value))} /></div><div><Label>{lang === 'zh' ? '格位欄數' : 'Grid columns'}</Label><Input type="number" min={1} max={10} value={editGridCols} onChange={e => setEditGridCols(Number(e.target.value))} /></div></div>
          </div>
          <div className="flex justify-end gap-2"><Button variant="outline" size="sm" onClick={() => setEditDialogOpen(false)}>{t('cancel')}</Button><Button size="sm" onClick={saveEditUnit} disabled={!editUnitName.trim() || editLayerCount < 1 || editRackCount < 1 || editGridRows < 1 || editGridCols < 1}>{t('save')}</Button></div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t('deleteUnit')}</AlertDialogTitle><AlertDialogDescription>{lang === 'zh' ? '僅能刪除完全沒有樣品、盒位或區域設定的空設備。系統不會自動刪除資料。' : 'Only empty equipment with no items, boxes or zone settings can be deleted. Data will never be deleted automatically.'}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t('cancel')}</AlertDialogCancel><AlertDialogAction onClick={handleDeleteUnit} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{t('confirm')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  );
};

export default Dashboard;
