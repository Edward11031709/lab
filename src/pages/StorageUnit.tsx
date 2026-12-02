import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, Plus, Package, Download, Settings, Move, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import TopBar from '@/components/lab/TopBar';
import BoxGrid from '@/components/lab/BoxGrid';
import ItemCardList from '@/components/lab/ItemCardList';
import MoveBoxDialog from '@/components/lab/MoveBoxDialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLabContext } from '@/hooks/useLabContext';
import { StorageUnit, STORAGE_UNIT_META, StorageUnitType, getColLabels, getRowLabels } from '@/lib/storage';
import { downloadItemsCsv, downloadLocationCsv } from '@/lib/csvExport';
import { downloadVisualExcel } from '@/lib/excelExport';
import QrLabel from '@/components/lab/QrLabel';


const UNASSIGNED = '__unassigned__';
const PUBLIC_OWNER = '__public__';

interface RackBox {
  id: string;
  box_name: string;
  assigned_user_id: string | null;
  is_public: boolean;
  rack_row: number;
  rack_col: number;
  rack: number;
  layer: number;
}

interface ZoneConfig {
  id: string;
  zone_row: number;
  zone_col: number;
  zone_name: string;
  assigned_user_id: string | null;
}

const StorageUnitPage = () => {
  const { unitId } = useParams<{ unitId: string }>();
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const [searchParams] = useSearchParams();
  const { roles, isAdmin, displayName } = useLabContext();

  const [unit, setUnit] = useState<StorageUnit | null>(null);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<any[]>([]);
  const [rackBoxes, setRackBoxes] = useState<RackBox[]>([]);
  const [profileMap, setProfileMap] = useState<Record<string, string>>({});

  const [standaloneBoxes, setStandaloneBoxes] = useState<RackBox[]>([]);
  const [selectedStandaloneBox, setSelectedStandaloneBox] = useState<RackBox | null>(null);
  useEffect(() => {
    if (searchParams.get('rack') !== '0') return;
    const target = standaloneBoxes.find(b => b.rack_row === Number(searchParams.get('rr')) && b.rack_col === Number(searchParams.get('rc')));
    if (target) setSelectedStandaloneBox(target);
  }, [standaloneBoxes, searchParams]);
  const [standaloneBoxItems, setStandaloneBoxItems] = useState<any[]>([]);

  const [selectedLayer, setSelectedLayer] = useState(() => Number(searchParams.get('layer')) || 1);
  const [selectedZone, setSelectedZone] = useState(() => Number(searchParams.get('zone')) || 1);
  const [selectedZoneRow, setSelectedZoneRow] = useState(1);
  const [selectedZoneCol, setSelectedZoneCol] = useState(1);
  const [selectedRack, setSelectedRack] = useState(() => Number(searchParams.get('rack')) || 1);
  const [selectedRackRow, setSelectedRackRow] = useState(() => Number(searchParams.get('rr')) || 1);
  const [selectedRackCol, setSelectedRackCol] = useState(() => Number(searchParams.get('rc')) || 1);

  const [boxConfigOpen, setBoxConfigOpen] = useState(false);
  const [configTarget, setConfigTarget] = useState<{ row: number; col: number } | null>(null);
  const [boxNameInput, setBoxNameInput] = useState('');
  const [boxOwnerInput, setBoxOwnerInput] = useState(UNASSIGNED);

  const [addStandaloneBoxOpen, setAddStandaloneBoxOpen] = useState(false);
  const [standaloneBoxName, setStandaloneBoxName] = useState('');
  const [standaloneBoxOwner, setStandaloneBoxOwner] = useState(UNASSIGNED);

  const [editUnitOpen, setEditUnitOpen] = useState(false);
  const [editUnitName, setEditUnitName] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // Zone config for 4°C
  const [zones, setZones] = useState<ZoneConfig[]>([]);
  const [zoneEditOpen, setZoneEditOpen] = useState(false);
  const [zoneEditTarget, setZoneEditTarget] = useState<{ row: number; col: number } | null>(null);
  const [zoneNameInput, setZoneNameInput] = useState('');
  const [zoneOwnerInput, setZoneOwnerInput] = useState(UNASSIGNED);

  // Customize unit dialog
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [cfgRackCount, setCfgRackCount] = useState(1);
  const [cfgLayerCount, setCfgLayerCount] = useState(1);
  const [cfgGridRows, setCfgGridRows] = useState(10);
  const [cfgGridCols, setCfgGridCols] = useState(10);
  const [cfgRackBoxRows, setCfgRackBoxRows] = useState(1);
  const [cfgRackBoxCols, setCfgRackBoxCols] = useState(1);

  // Move box dialog
  const [moveBoxOpen, setMoveBoxOpen] = useState(false);
  const [moveBoxTarget, setMoveBoxTarget] = useState<{ id: string; rack: number; rack_row: number; rack_col: number; layer: number; storage_unit_id: string | null } | null>(null);

  const unitType = (unit?.unit_type || 'freezer_4c') as StorageUnitType;
  const meta = STORAGE_UNIT_META[unitType];

  const hasRackBoxes = !!unit && meta.hasRackBoxes;
  const isPublicLayer = !!unit && hasRackBoxes && selectedLayer === unit.layer_count;
  const isFourDegree = unitType === 'freezer_4c';
  const isNitrogen = unitType === 'ln2_large' || unitType === 'ln2_small';

  const canHaveStandaloneBoxes = isFourDegree || isPublicLayer;

  const rackBoxRows = unit ? ((unit as any).rack_box_rows || meta.defaultRackBoxRows) : meta.defaultRackBoxRows;
  const rackBoxCols = unit ? ((unit as any).rack_box_cols || meta.defaultRackBoxCols) : meta.defaultRackBoxCols;

  const rowLabels = useMemo(() => {
    const rows = unit?.grid_rows || meta.defaultGridRows;
    return Array.from({ length: rows }, (_, i) => String.fromCharCode(65 + i));
  }, [unit, meta]);
  const colLabels = useMemo(() => {
    const cols = unit?.grid_cols || meta.defaultGridCols;
    return Array.from({ length: cols }, (_, i) => i + 1);
  }, [unit, meta]);

  // 4°C uses 4 rows × 5 cols zone grid
  const ZONE_ROWS = 4;
  const ZONE_COLS = 5;

  const canManageBoxes = useMemo(() => {
    if (!unit) return false;
    if (isAdmin) return true;
    return roles.some(r => r.lab_id === unit.lab_id && r.role === 'lab_manager');
  }, [roles, isAdmin, unit]);

  // --- Data loaders ---
  const loadUnit = useCallback(async () => {
    if (!unitId) return;
    setLoading(true);
    const { data, error } = await supabase.from('storage_units' as any).select('*').eq('id', unitId).single();
    if (error || !data) { toast.error(lang === 'zh' ? '找不到設備或沒有權限' : 'Storage unit not found'); navigate('/'); return; }
    setUnit(data as unknown as StorageUnit);
    setLoading(false);
  }, [unitId, navigate, lang]);

  const loadProfiles = useCallback(async () => {
    if (!unit) return;
    const { data: profiles, error } = await supabase.rpc('get_lab_members', { _lab_id: unit.lab_id });
    if (error) { setProfileMap({}); return; }
    const map: Record<string, string> = {};
    (profiles || []).forEach((p: any) => { map[p.user_id] = p.display_name || p.username || ''; });
    setProfileMap(map);
  }, [unit]);

  const loadItems = useCallback(async () => {
    if (!unit) return;
    let query = supabase.from('freezer_items').select('*').eq('storage_unit_id', unit.id).eq('layer', selectedLayer);
    if (isFourDegree) query = query.eq('zone', selectedZone);
    else if (hasRackBoxes && !isPublicLayer) query = query.eq('rack', selectedRack).eq('rack_row', selectedRackRow).eq('rack_col', selectedRackCol);
    else if (isNitrogen) query = query.eq('rack', selectedRack);
    if (canHaveStandaloneBoxes) query = query.or('rack.is.null,rack.neq.0');
    const { data } = await query;
    setItems(data || []);
  }, [unit, selectedLayer, selectedZone, selectedRack, selectedRackRow, selectedRackCol, isFourDegree, hasRackBoxes, isPublicLayer, isNitrogen, canHaveStandaloneBoxes]);

  const loadRackBoxes = useCallback(async () => {
    if (!unit || !hasRackBoxes || isPublicLayer) { setRackBoxes([]); return; }
    const { data } = await supabase.from('rack_boxes').select('*').eq('storage_unit_id', unit.id).eq('layer', selectedLayer).eq('rack', selectedRack);
    setRackBoxes((data as RackBox[]) || []);
  }, [unit, hasRackBoxes, isPublicLayer, selectedLayer, selectedRack]);

  const loadStandaloneBoxes = useCallback(async () => {
    if (!unit || !canHaveStandaloneBoxes) { setStandaloneBoxes([]); return; }
    let query = supabase.from('rack_boxes').select('*').eq('storage_unit_id', unit.id).eq('layer', selectedLayer).eq('rack', 0);
    if (isFourDegree) query = query.eq('rack_row', selectedZone);
    const { data } = await query;
    setStandaloneBoxes((data as RackBox[]) || []);
  }, [unit, canHaveStandaloneBoxes, selectedLayer, selectedZone, isFourDegree]);

  const loadStandaloneBoxItems = useCallback(async () => {
    if (!unit || !selectedStandaloneBox) { setStandaloneBoxItems([]); return; }
    const { data } = await supabase.from('freezer_items').select('*').eq('storage_unit_id', unit.id).eq('layer', selectedLayer).eq('rack', 0).eq('rack_row', selectedStandaloneBox.rack_row).eq('rack_col', selectedStandaloneBox.rack_col);
    setStandaloneBoxItems(data || []);
  }, [unit, selectedStandaloneBox, selectedLayer]);

  const loadZones = useCallback(async () => {
    if (!unit || !isFourDegree) { setZones([]); return; }
    const { data } = await supabase.from('storage_zones' as any).select('*').eq('storage_unit_id', unit.id).eq('layer', selectedLayer);
    setZones((data as unknown as ZoneConfig[]) || []);
  }, [unit, isFourDegree, selectedLayer]);

  useEffect(() => { loadUnit(); }, [loadUnit]);
  useEffect(() => { loadProfiles(); }, [loadProfiles]);
  useEffect(() => { loadItems(); }, [loadItems]);
  useEffect(() => { loadRackBoxes(); }, [loadRackBoxes]);
  useEffect(() => { loadStandaloneBoxes(); }, [loadStandaloneBoxes]);
  useEffect(() => { loadStandaloneBoxItems(); }, [loadStandaloneBoxItems]);
  useEffect(() => { loadZones(); }, [loadZones]);

  // Sync zone row/col to zone index for backward compat
  useEffect(() => {
    if (isFourDegree) {
      setSelectedZone((selectedZoneRow - 1) * ZONE_COLS + selectedZoneCol);
    }
  }, [selectedZoneRow, selectedZoneCol, isFourDegree]);

  const getZoneConfig = (row: number, col: number) => zones.find(z => z.zone_row === row && z.zone_col === col);
  const getZoneLabel = (row: number, col: number) => {
    const cfg = getZoneConfig(row, col);
    if (cfg?.zone_name) return cfg.zone_name;
    const idx = (row - 1) * ZONE_COLS + col;
    return `${t('zone')} ${idx}`;
  };
  const getZoneOwnerLabel = (row: number, col: number) => {
    const cfg = getZoneConfig(row, col);
    if (!cfg?.assigned_user_id) return '';
    return profileMap[cfg.assigned_user_id] || '';
  };

  const openZoneEdit = (row: number, col: number) => {
    const cfg = getZoneConfig(row, col);
    setZoneEditTarget({ row, col });
    setZoneNameInput(cfg?.zone_name || '');
    setZoneOwnerInput(cfg?.assigned_user_id || UNASSIGNED);
    setZoneEditOpen(true);
  };

  const saveZoneConfig = async () => {
    if (!unit || !zoneEditTarget) return;
    const existing = getZoneConfig(zoneEditTarget.row, zoneEditTarget.col);
    const payload = {
      zone_name: zoneNameInput.trim(),
      assigned_user_id: zoneOwnerInput === UNASSIGNED ? null : zoneOwnerInput,
      storage_unit_id: unit.id,
      layer: selectedLayer,
      zone_row: zoneEditTarget.row,
      zone_col: zoneEditTarget.col,
      lab_id: unit.lab_id,
    };
    let error: any;
    if (existing) {
      const res = await supabase.from('storage_zones' as any).update({ zone_name: payload.zone_name, assigned_user_id: payload.assigned_user_id } as any).eq('id', existing.id);
      error = res.error;
    } else {
      const res = await supabase.from('storage_zones' as any).insert(payload as any);
      error = res.error;
    }
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '區域已更新' : 'Zone updated');
    setZoneEditOpen(false);
    loadZones();
  };

  // --- Rack box helpers ---
  const getRackBox = (row: number, col: number) => rackBoxes.find(b => b.rack_row === row && b.rack_col === col);
  const getRackBoxName = (row: number, col: number) => { const box = getRackBox(row, col); return box?.box_name || `${(row - 1) * rackBoxCols + col}`; };

  // --- Customize unit ---
  const openCustomize = () => {
    if (!unit) return;
    setCfgRackCount(unit.rack_count);
    setCfgLayerCount(unit.layer_count);
    setCfgGridRows(unit.grid_rows);
    setCfgGridCols(unit.grid_cols);
    setCfgRackBoxRows((unit as any).rack_box_rows || meta.defaultRackBoxRows);
    setCfgRackBoxCols((unit as any).rack_box_cols || meta.defaultRackBoxCols);
    setCustomizeOpen(true);
  };

  const saveCustomize = async () => {
    if (!unit) return;
    const { error } = await supabase.from('storage_units' as any).update({
      rack_count: cfgRackCount,
      layer_count: cfgLayerCount,
      grid_rows: cfgGridRows,
      grid_cols: cfgGridCols,
      rack_box_rows: cfgRackBoxRows,
      rack_box_cols: cfgRackBoxCols,
    } as any).eq('id', unit.id);
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '設備設定已更新' : 'Unit config updated');
    setCustomizeOpen(false);
    loadUnit();
  };

  // --- Move box ---
  const openMoveBox = (box: RackBox, e: React.MouseEvent) => {
    e.stopPropagation();
    setMoveBoxTarget({ ...box, storage_unit_id: unit?.id || null } as any);
    setMoveBoxOpen(true);
  };
  const getRackOwnerLabel = (row: number, col: number) => {
    const box = getRackBox(row, col);
    if (!box) return t('unassigned');
    if (box.is_public) return t('public');
    if (!box.assigned_user_id) return t('unassigned');
    return profileMap[box.assigned_user_id] || t('unassigned');
  };

  const openRackConfig = (row: number, col: number) => {
    const box = getRackBox(row, col);
    setConfigTarget({ row, col });
    setBoxNameInput(box?.box_name || `${(row - 1) * rackBoxCols + col}`);
    if (box?.is_public) setBoxOwnerInput(PUBLIC_OWNER);
    else setBoxOwnerInput(box?.assigned_user_id || UNASSIGNED);
    setBoxConfigOpen(true);
  };

  const saveRackConfig = async () => {
    if (!unit || !configTarget) return;
    const target = getRackBox(configTarget.row, configTarget.col);
    const payload = {
      box_name: boxNameInput.trim() || `${(configTarget.row - 1) * rackBoxCols + configTarget.col}`,
      assigned_user_id: boxOwnerInput === UNASSIGNED || boxOwnerInput === PUBLIC_OWNER ? null : boxOwnerInput,
      is_public: boxOwnerInput === PUBLIC_OWNER,
      storage_unit_id: unit.id, freezer_type: meta.legacyFreezerType,
      layer: selectedLayer, rack: selectedRack,
      rack_row: configTarget.row, rack_col: configTarget.col, lab_id: unit.lab_id,
    };
    let error: any = null;
    if (target) { const res = await supabase.from('rack_boxes').update(payload as any).eq('id', target.id); error = res.error; }
    else { const res = await supabase.from('rack_boxes').insert(payload as any); error = res.error; }
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '盒子設定已更新' : 'Box settings saved');
    setBoxConfigOpen(false); loadRackBoxes();
  };

  // --- Standalone box ---
  const addStandaloneBox = async () => {
    if (!unit || !standaloneBoxName.trim()) return;
    const nextCol = standaloneBoxes.length + 1;
    const payload = {
      box_name: standaloneBoxName.trim(),
      assigned_user_id: standaloneBoxOwner === UNASSIGNED || standaloneBoxOwner === PUBLIC_OWNER ? null : standaloneBoxOwner,
      is_public: standaloneBoxOwner === PUBLIC_OWNER,
      storage_unit_id: unit.id, freezer_type: meta.legacyFreezerType,
      layer: selectedLayer, rack: 0,
      rack_row: isFourDegree ? selectedZone : 0, rack_col: nextCol, lab_id: unit.lab_id,
    };
    const { error } = await supabase.from('rack_boxes').insert(payload as any);
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '紙盒已新增' : 'Box added');
    setAddStandaloneBoxOpen(false); setStandaloneBoxName(''); setStandaloneBoxOwner(UNASSIGNED); loadStandaloneBoxes();
  };

  const deleteStandaloneBox = async (box: RackBox) => {
    await supabase.from('freezer_items').delete().eq('storage_unit_id', unit!.id).eq('rack', 0).eq('rack_row', box.rack_row).eq('rack_col', box.rack_col);
    const { error } = await supabase.from('rack_boxes').delete().eq('id', box.id);
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '紙盒已刪除' : 'Box deleted');
    if (selectedStandaloneBox?.id === box.id) setSelectedStandaloneBox(null);
    loadStandaloneBoxes();
  };

  // --- Unit management ---
  const openEditUnit = () => { if (!unit) return; setEditUnitName(unit.name); setEditUnitOpen(true); };
  const saveEditUnit = async () => {
    if (!unit || !editUnitName.trim()) return;
    const { error } = await supabase.from('storage_units' as any).update({ name: editUnitName.trim() } as any).eq('id', unit.id);
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '設備已更新' : 'Unit updated'); setEditUnitOpen(false); loadUnit();
  };
  const handleDeleteUnit = async () => {
    if (!unit) return;
    await supabase.from('freezer_items').delete().eq('storage_unit_id', unit.id);
    await supabase.from('rack_boxes').delete().eq('storage_unit_id', unit.id);
    await supabase.from('storage_zones').delete().eq('storage_unit_id', unit.id);
    const { error } = await supabase.from('storage_units' as any).delete().eq('id', unit.id);
    if (error) { toast.error(error.message); return; }
    toast.success(lang === 'zh' ? '設備已刪除' : 'Unit deleted'); navigate('/');
  };

  // --- CSV export ---
  const exportCurrentCsv = () => {
    const exportItems = selectedStandaloneBox ? standaloneBoxItems : items;
    if (exportItems.length === 0) { toast.info(lang === 'zh' ? '沒有物品可匯出' : 'No items to export'); return; }
    downloadItemsCsv(exportItems as any, `${unit?.name || 'items'}-L${selectedLayer}`, { [unit!.id]: unit!.name });
    toast.success(lang === 'zh' ? '已匯出' : 'Exported');
  };

  const exportLocationCsv = () => {
    const exportItems = selectedStandaloneBox ? standaloneBoxItems : items;
    if (exportItems.length === 0) { toast.info(lang === 'zh' ? '沒有物品可匯出' : 'No items to export'); return; }
    downloadLocationCsv(exportItems as any, `${unit?.name || 'items'}-L${selectedLayer}-map`, rowLabels, colLabels);
    toast.success(lang === 'zh' ? '已匯出位置圖' : 'Location map exported');
  };

  const exportUnitCsv = async () => {
    if (!unit) return;
    const { data } = await supabase.from('freezer_items').select('*').eq('storage_unit_id', unit.id);
    if (!data || data.length === 0) { toast.info(lang === 'zh' ? '沒有物品可匯出' : 'No items to export'); return; }
    downloadItemsCsv(data as any, unit.name, { [unit.id]: unit.name });
    toast.success(lang === 'zh' ? '已匯出' : 'Exported');
  };

  const exportVisualExcel = async () => {
    if (!unit) return;
    const { data } = await supabase.from('freezer_items').select('*').eq('storage_unit_id', unit.id);
    if (!data || data.length === 0) { toast.info(lang === 'zh' ? '沒有物品可匯出' : 'No items to export'); return; }
    const boxNames: Record<string, string> = {};
    [...rackBoxes, ...standaloneBoxes].forEach(b => {
      if (b.box_name) boxNames[[unit.id, b.layer, '', b.rack || '', b.rack_row, b.rack_col].join('|')] = b.box_name;
    });
    downloadVisualExcel(data as any, `${unit.name}-visual`, {
      unitName: unit.name,
      boxNames,
      rowLabels,
      colLabels,
      lang: lang === 'zh' ? 'zh' : 'en',
    });
    toast.success(lang === 'zh' ? '已匯出視覺化 Excel' : 'Visual Excel exported');
  };


  if (loading || !unit) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">Loading...</div>;
  }

  const layers = Array.from({ length: unit.layer_count }, (_, i) => i + 1);
  const racks = Array.from({ length: unit.rack_count }, (_, i) => i + 1);
  const showRackFirst = isNitrogen;

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="max-w-5xl mx-auto px-4 py-6">
        <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="mb-4 gap-1">
          <ArrowLeft className="h-4 w-4" /> {t('back')}
        </Button>

        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="text-xl font-bold text-foreground">
            {unit.name} · {lang === 'zh' ? meta.zh : meta.en}
          </h2>
          <div className="flex gap-1 flex-wrap">
            <Button variant="outline" size="sm" onClick={exportCurrentCsv} className="gap-1">
              <Download className="h-3.5 w-3.5" /> {t('exportCurrent')}
            </Button>
            <Button variant="outline" size="sm" onClick={exportLocationCsv} className="gap-1">
              <Download className="h-3.5 w-3.5" /> {t('exportByLocation')}
            </Button>
            <Button variant="outline" size="sm" onClick={exportUnitCsv} className="gap-1">
              <Download className="h-3.5 w-3.5" /> {t('exportAll')}
            </Button>
            <Button variant="default" size="sm" onClick={exportVisualExcel} className="gap-1">
              <FileSpreadsheet className="h-3.5 w-3.5" /> {lang === 'zh' ? '視覺化 Excel' : 'Visual Excel'}
            </Button>

            {canManageBoxes && (
              <>
                <Button variant="ghost" size="sm" onClick={openCustomize} className="gap-1">
                  <Settings className="h-4 w-4" /> {t('customizeUnit')}
                </Button>
                <Button variant="ghost" size="sm" onClick={openEditUnit} className="gap-1">
                  <Pencil className="h-4 w-4" /> {t('editUnit')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setDeleteConfirmOpen(true)} className="gap-1 text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" /> {t('deleteUnit')}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* LN2: Rack first, then Layer */}
        {showRackFirst && (
          <div className="flex gap-2 mb-4 flex-wrap">
            {racks.map(rack => (
              <button
                key={rack}
                onClick={() => setSelectedRack(rack)}
                className={`px-3 py-2 rounded-md border text-sm transition-colors ${
                  selectedRack === rack ? 'border-accent bg-accent text-accent-foreground' : 'border-border bg-card text-muted-foreground hover:bg-muted'
                }`}
              >
                {t('rack')} {rack}
              </button>
            ))}
          </div>
        )}

        {/* Layer selector */}
        <div className="flex gap-2 mb-4 flex-wrap">
          {layers.map(layer => {
            const isSelected = selectedLayer === layer;
            const label = hasRackBoxes && layer === unit.layer_count
              ? `${t('layer')} ${layer} (${t('publicArea')})`
              : `${t('layer')} ${layer}`;
            return (
              <button
                key={layer}
                onClick={() => { setSelectedLayer(layer); setSelectedStandaloneBox(null); }}
                className={`px-3 py-2 rounded-md border text-sm transition-colors ${
                  isSelected ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground hover:bg-muted'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Zone grid for 4°C: 4 rows × 5 cols */}
        {isFourDegree && (
          <div className="mb-5">
            <p className="text-sm text-muted-foreground mb-2">{t('zone')} ({ZONE_ROWS}×{ZONE_COLS})</p>
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${ZONE_COLS}, 1fr)`, maxWidth: '500px' }}>
              {Array.from({ length: ZONE_ROWS }, (_, r) =>
                Array.from({ length: ZONE_COLS }, (_, c) => {
                  const row = r + 1; const col = c + 1;
                  const selected = selectedZoneRow === row && selectedZoneCol === col;
                  const zoneName = getZoneLabel(row, col);
                  const zoneOwner = getZoneOwnerLabel(row, col);
                  return (
                    <div key={`z${row}-${col}`} className="relative">
                      <button
                        onClick={() => { setSelectedZoneRow(row); setSelectedZoneCol(col); setSelectedStandaloneBox(null); }}
                        className={`w-full py-3 rounded-md border-2 text-xs flex flex-col justify-center items-center transition-colors ${
                          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary/40'
                        }`}
                      >
                        <span className="font-semibold text-[11px] truncate max-w-full">{zoneName}</span>
                        {zoneOwner && <span className={`text-[9px] truncate max-w-full ${selected ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>{zoneOwner}</span>}
                      </button>
                      {canManageBoxes && (
                        <button
                          onClick={(e) => { e.stopPropagation(); openZoneEdit(row, col); }}
                          className="absolute -top-1 -right-1 h-5 w-5 rounded-full border border-border bg-card flex items-center justify-center"
                        >
                          <Pencil className="h-3 w-3 text-muted-foreground" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Rack selector (non-LN2, non-4°C) */}
        {!isFourDegree && !isPublicLayer && !showRackFirst && (
          <div className="flex gap-2 mb-4 flex-wrap">
            {racks.map(rack => (
              <button key={rack} onClick={() => setSelectedRack(rack)}
                className={`px-3 py-2 rounded-md border text-sm transition-colors ${
                  selectedRack === rack ? 'border-accent bg-accent text-accent-foreground' : 'border-border bg-card text-muted-foreground hover:bg-muted'
                }`}
              >
                {t('rack')} {rack}
              </button>
            ))}
          </div>
        )}

        {/* Rack box grid */}
        {hasRackBoxes && !isPublicLayer && (
          <div className="mb-5">
            <p className="text-sm text-muted-foreground mb-2">
              {t('rack')} {selectedRack} · {t('box')} {rackBoxRows}×{rackBoxCols}
            </p>
            <div className="grid gap-2 max-w-lg" style={{ gridTemplateColumns: `repeat(${rackBoxCols}, 1fr)` }}>
              {Array.from({ length: rackBoxRows }, (_, r) =>
                Array.from({ length: rackBoxCols }, (_, c) => {
                  const row = r + 1; const col = c + 1;
                  const selected = selectedRackRow === row && selectedRackCol === col;
                  return (
                    <div key={`${row}-${col}`} className="relative">
                      <button
                        onClick={() => { setSelectedRackRow(row); setSelectedRackCol(col); }}
                        className={`w-full aspect-square rounded-md border-2 text-xs p-1 flex flex-col justify-center items-center ${
                          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:border-primary/40'
                        }`}
                      >
                        <span className="font-semibold text-[11px] truncate max-w-full">{getRackBoxName(row, col)}</span>
                        <span className={`text-[9px] truncate max-w-full ${selected ? 'text-primary-foreground/80' : 'text-muted-foreground/80'}`}>
                          {getRackOwnerLabel(row, col)}
                        </span>
                      </button>
                      {canManageBoxes && (
                        <div className="absolute -top-1 -right-1 flex gap-0.5">
                          <button
                            onClick={(e) => { e.stopPropagation(); openRackConfig(row, col); }}
                            className="h-5 w-5 rounded-full border border-border bg-card flex items-center justify-center"
                          >
                            <Pencil className="h-3 w-3 text-muted-foreground" />
                          </button>
                          <button
                            onClick={(e) => {
                              const box = getRackBox(row, col);
                              if (box) openMoveBox(box, e);
                            }}
                            className="h-5 w-5 rounded-full border border-border bg-card flex items-center justify-center"
                          >
                            <Move className="h-3 w-3 text-muted-foreground" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Standalone boxes */}
        {canHaveStandaloneBoxes && standaloneBoxes.length > 0 && (
          <div className="mb-5">
            <div className="flex items-center gap-2 mb-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">{t('box')}</p>
            </div>
            <div className="flex gap-2 flex-wrap mb-2">
              {standaloneBoxes.map(box => {
                const isSelected = selectedStandaloneBox?.id === box.id;
                return (
                  <div key={box.id} className="relative group/box">
                    <button onClick={() => setSelectedStandaloneBox(isSelected ? null : box)}
                      className={`px-3 py-2 rounded-md border text-sm transition-colors ${
                        isSelected ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground hover:bg-muted'
                      }`}
                    >
                      📦 {box.box_name}
                    </button>
                    {canManageBoxes && (
                      <div className="absolute -top-1 -right-1 flex gap-0.5 opacity-0 group-hover/box:opacity-100 transition-opacity">
                        <button onClick={(e) => openMoveBox(box as any, e)}
                          className="h-4 w-4 rounded-full bg-card border border-border flex items-center justify-center text-[10px]"
                        ><Move className="h-2.5 w-2.5 text-muted-foreground" /></button>
                        <button onClick={(e) => { e.stopPropagation(); deleteStandaloneBox(box); }}
                          className="h-4 w-4 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center text-[10px]"
                        >×</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {canHaveStandaloneBoxes && canManageBoxes && (
          <Button variant="outline" size="sm" onClick={() => setAddStandaloneBoxOpen(true)} className="gap-1 mb-4">
            <Plus className="h-4 w-4" /> {t('addBox')}
          </Button>
        )}

        {/* Content area */}
        <div className="bg-card rounded-xl border border-border p-4">
          {unit && <div className="mb-3"><QrLabel
            path={selectedStandaloneBox ? `/locate/box/${selectedStandaloneBox.id}` : `/storage/${unit.id}?${new URLSearchParams({ layer: String(selectedLayer), ...(isFourDegree ? { zone: String(selectedZone) } : {}), ...(!canHaveStandaloneBoxes ? { rack: String(selectedRack), rr: String(selectedRackRow), rc: String(selectedRackCol) } : {}) })}`}
            name={`${unit.name} · ${selectedLayer} · ${selectedStandaloneBox?.box_name || `${selectedRack}/${selectedRackRow}-${selectedRackCol}`}`} /></div>}
          {selectedStandaloneBox ? (
            <>
              <p className="text-sm text-muted-foreground mb-3">📦 {selectedStandaloneBox.box_name}</p>
              <BoxGrid
                items={standaloneBoxItems} freezerType={meta.legacyFreezerType} layer={selectedLayer}
                zone={isFourDegree ? selectedZone : undefined} rack={0}
                rackRow={selectedStandaloneBox.rack_row} rackCol={selectedStandaloneBox.rack_col}
                rowLabels={rowLabels} colLabels={colLabels}
                labId={unit.lab_id} storageUnitId={unit.id} currentDisplayName={displayName}
                onRefresh={loadStandaloneBoxItems}
              />
            </>
          ) : canHaveStandaloneBoxes ? (
            <ItemCardList items={items} freezerType={meta.legacyFreezerType} layer={selectedLayer}
              zone={isFourDegree ? selectedZone : undefined} labId={unit.lab_id} storageUnitId={unit.id}
              currentDisplayName={displayName} defaultCategory={isNitrogen ? 'cells' : undefined} onRefresh={loadItems}
            />
          ) : (
            <BoxGrid
              items={items} freezerType={meta.legacyFreezerType} layer={selectedLayer}
              rack={selectedRack} rackRow={hasRackBoxes ? selectedRackRow : undefined}
              rackCol={hasRackBoxes ? selectedRackCol : undefined}
              rowLabels={rowLabels} colLabels={colLabels} labId={unit.lab_id} storageUnitId={unit.id}
              currentDisplayName={displayName} defaultCategory={isNitrogen ? 'cells' : undefined} onRefresh={loadItems}
            />
          )}
        </div>
      </main>

      {/* Dialogs */}
      <Dialog open={boxConfigOpen} onOpenChange={setBoxConfigOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>{lang === 'zh' ? '設定盒子' : 'Configure box'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>{lang === 'zh' ? '盒子名稱' : 'Box name'}</Label><Input value={boxNameInput} onChange={e => setBoxNameInput(e.target.value)} /></div>
            <div>
              <Label>{lang === 'zh' ? '所有權' : 'Ownership'}</Label>
              <Select value={boxOwnerInput} onValueChange={setBoxOwnerInput}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNASSIGNED}>{t('unassigned')}</SelectItem>
                  <SelectItem value={PUBLIC_OWNER}>{t('public')}</SelectItem>
                  {Object.entries(profileMap).map(([userId, name]) => (
                    <SelectItem key={userId} value={userId}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setBoxConfigOpen(false)}>{t('cancel')}</Button>
            <Button size="sm" onClick={saveRackConfig}>{t('save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addStandaloneBoxOpen} onOpenChange={setAddStandaloneBoxOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>{t('addBox')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>{lang === 'zh' ? '紙盒名稱' : 'Box name'}</Label><Input value={standaloneBoxName} onChange={e => setStandaloneBoxName(e.target.value)} /></div>
            <div>
              <Label>{lang === 'zh' ? '所有權' : 'Ownership'}</Label>
              <Select value={standaloneBoxOwner} onValueChange={setStandaloneBoxOwner}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNASSIGNED}>{t('unassigned')}</SelectItem>
                  <SelectItem value={PUBLIC_OWNER}>{t('public')}</SelectItem>
                  {Object.entries(profileMap).map(([userId, name]) => (
                    <SelectItem key={userId} value={userId}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAddStandaloneBoxOpen(false)}>{t('cancel')}</Button>
            <Button size="sm" onClick={addStandaloneBox} disabled={!standaloneBoxName.trim()}>{t('confirm')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editUnitOpen} onOpenChange={setEditUnitOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>{t('editUnit')}</DialogTitle></DialogHeader>
          <div className="space-y-3"><div><Label>{t('unitName')}</Label><Input value={editUnitName} onChange={e => setEditUnitName(e.target.value)} /></div></div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditUnitOpen(false)}>{t('cancel')}</Button>
            <Button size="sm" onClick={saveEditUnit} disabled={!editUnitName.trim()}>{t('save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Zone edit dialog */}
      <Dialog open={zoneEditOpen} onOpenChange={setZoneEditOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>{t('editZone')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>{t('zoneName')}</Label><Input value={zoneNameInput} onChange={e => setZoneNameInput(e.target.value)} /></div>
            <div>
              <Label>{t('assignTo')}</Label>
              <Select value={zoneOwnerInput} onValueChange={setZoneOwnerInput}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNASSIGNED}>{t('unassigned')}</SelectItem>
                  {Object.entries(profileMap).map(([userId, name]) => (
                    <SelectItem key={userId} value={userId}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setZoneEditOpen(false)}>{t('cancel')}</Button>
            <Button size="sm" onClick={saveZoneConfig}>{t('save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteUnit')}</AlertDialogTitle>
            <AlertDialogDescription>{t('confirmDeleteUnit')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUnit} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{t('confirm')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Customize unit dialog */}
      <Dialog open={customizeOpen} onOpenChange={setCustomizeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{t('customizeUnit')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t('layerCount')}</Label>
                <Input type="number" min={1} max={20} value={cfgLayerCount} onChange={e => setCfgLayerCount(Number(e.target.value))} />
              </div>
              <div>
                <Label>{t('rackCount')}</Label>
                <Input type="number" min={1} max={20} value={cfgRackCount} onChange={e => setCfgRackCount(Number(e.target.value))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t('gridRows')}</Label>
                <Input type="number" min={1} max={26} value={cfgGridRows} onChange={e => setCfgGridRows(Number(e.target.value))} />
              </div>
              <div>
                <Label>{t('gridCols')}</Label>
                <Input type="number" min={1} max={20} value={cfgGridCols} onChange={e => setCfgGridCols(Number(e.target.value))} />
              </div>
            </div>
            {meta.hasRackBoxes && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>{t('rackBoxRows')}</Label>
                  <Input type="number" min={1} max={10} value={cfgRackBoxRows} onChange={e => setCfgRackBoxRows(Number(e.target.value))} />
                </div>
                <div>
                  <Label>{t('rackBoxCols')}</Label>
                  <Input type="number" min={1} max={10} value={cfgRackBoxCols} onChange={e => setCfgRackBoxCols(Number(e.target.value))} />
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCustomizeOpen(false)}>{t('cancel')}</Button>
            <Button size="sm" onClick={saveCustomize}>{t('saveConfig')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Move box dialog */}
      <MoveBoxDialog
        open={moveBoxOpen}
        onOpenChange={setMoveBoxOpen}
        box={moveBoxTarget}
        currentUnitId={unit.id}
        onComplete={() => { loadRackBoxes(); loadItems(); }}
      />
    </div>
  );
};

export default StorageUnitPage;
