import { useEffect, useState } from 'react';
import PlacementGrid from './PlacementGrid';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from 'sonner';
import { STORAGE_UNIT_META, StorageUnitType } from '@/lib/storage';
import { validateTargetPosition, getUnitLayout, ALL_ROWS, ZONE_TOTAL } from '@/lib/moveValidation';

interface MoveItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemIds: string[];
  currentUnitId?: string;
  onComplete: () => void;
  mode?: 'move' | 'copy';
}

interface UnitOption {
  id: string;
  name: string;
  unit_type: StorageUnitType;
  layer_count: number;
  rack_count: number;
  grid_rows: number;
  grid_cols: number;
  rack_box_rows: number;
  rack_box_cols: number;
}


const MoveItemDialog = ({ open, onOpenChange, itemIds, currentUnitId, onComplete, mode = 'move' }: MoveItemDialogProps) => {
  const { lang } = useLanguage();
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [targetUnit, setTargetUnit] = useState('');
  const [targetLayer, setTargetLayer] = useState('1');
  const [targetZone, setTargetZone] = useState('');
  const [targetRack, setTargetRack] = useState('');
  const [targetRackRow, setTargetRackRow] = useState('');
  const [targetRackCol, setTargetRackCol] = useState('');
  const [targetBoxRow, setTargetBoxRow] = useState('A');
  const [targetBoxCol, setTargetBoxCol] = useState('1');
  const [moving, setMoving] = useState(false);
  const [standaloneId, setStandaloneId] = useState('');
  const [boxes, setBoxes] = useState<{ id: string; storage_unit_id: string | null; layer: number; rack: number; rack_row: number; rack_col: number; box_name: string }[]>([]);

  const [initializing, setInitializing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [boxItems, setBoxItems] = useState<{ id: string; item_name: string; box_row: string; box_col: number }[]>([]);
  const [loadingBox, setLoadingBox] = useState(false);
  const [boxError, setBoxError] = useState('');
  const [sourceItems, setSourceItems] = useState<import('@/integrations/supabase/types').Database['public']['Tables']['freezer_items']['Row'][]>([]);
  const itemKey = itemIds.join(',');
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setInitializing(true); setLoadError(''); setBoxItems([]);
    setTargetBoxRow(''); setTargetBoxCol('');
    (async () => {
      const [unitResult, itemResult, boxResult] = await Promise.all([
        supabase.from('storage_units').select('id, name, unit_type, layer_count, rack_count, grid_rows, grid_cols, rack_box_rows, rack_box_cols'),
        supabase.from('freezer_items').select('*').in('id', itemKey.split(',').filter(Boolean)),
        supabase.from('rack_boxes').select('id,storage_unit_id,layer,rack,rack_row,rack_col,box_name').eq('rack', 0),
      ]);
      if (!alive) return;
      if (unitResult.error || itemResult.error || boxResult.error || !itemResult.data?.length) {
        setLoadError(unitResult.error?.message || itemResult.error?.message || boxResult.error?.message || (lang === 'zh' ? '無法讀取來源物品' : 'Source unavailable'));
        setInitializing(false); return;
      }
      setUnits((unitResult.data as UnitOption[]) || []);
      setSourceItems(itemResult.data);
      const first = itemResult.data[0];
      setBoxes(boxResult.data || []);
      setStandaloneId((boxResult.data || []).find(b => b.storage_unit_id === first.storage_unit_id && b.layer === first.layer && b.rack_row === first.rack_row && b.rack_col === first.rack_col && first.rack === 0)?.id || '');
      setTargetUnit(first.storage_unit_id || currentUnitId || '');
      setTargetLayer(String(first.layer));
      setTargetZone(first.zone == null ? '' : String(first.zone));
      setTargetRack(first.rack == null ? '' : String(first.rack));
      setTargetRackRow(first.rack_row == null ? '' : String(first.rack_row));
      setTargetRackCol(first.rack_col == null ? '' : String(first.rack_col));
      setTargetBoxRow(mode === 'copy' ? '' : first.box_row);
      setTargetBoxCol(mode === 'copy' ? '' : String(first.box_col));
      setInitializing(false);
    })();
    return () => { alive = false; };
  }, [open, itemKey, currentUnitId, mode, lang]);

  const selectedUnit = units.find(u => u.id === targetUnit);
  const meta = selectedUnit ? STORAGE_UNIT_META[selectedUnit.unit_type] : null;
  const isFourDegree = selectedUnit?.unit_type === 'freezer_4c';
  const isLN2 = selectedUnit?.unit_type === 'ln2_large' || selectedUnit?.unit_type === 'ln2_small';
  const isPublicLayer = meta?.hasRackBoxes && selectedUnit && Number(targetLayer) === selectedUnit.layer_count;
  // Racks exist for rack-box freezers (non-public layer) and for LN2 tanks
  const needsRack = !!selectedUnit && !isFourDegree && ((meta?.hasRackBoxes && !isPublicLayer) || isLN2);
  // LN2 racks hold layers directly - no box row/col inside a rack
  const needsRackBoxPos = !!meta?.hasRackBoxes && !!needsRack;
  const layout = selectedUnit ? getUnitLayout(selectedUnit) : null;
  const gridRows = layout?.gridRows || 10;
  const gridCols = layout?.gridCols || 10;
  const ROWS = ALL_ROWS.slice(0, gridRows);
  const COLS = Array.from({ length: gridCols }, (_, i) => i + 1);
  const standaloneBox = boxes.find(b => b.id === standaloneId && b.storage_unit_id === targetUnit && b.layer === Number(targetLayer) && (!isFourDegree || b.rack_row === Number(targetZone)));
  const availableBoxes = boxes.filter(b => b.storage_unit_id === targetUnit && b.layer === Number(targetLayer) && (!isFourDegree || b.rack_row === Number(targetZone)));

  const boxPosition = {
    layer: Number(targetLayer),
    zone: isFourDegree && targetZone ? Number(targetZone) : null,
    rack: standaloneBox ? 0 : needsRack && targetRack ? Number(targetRack) : null,
    rack_row: standaloneBox ? standaloneBox.rack_row : needsRackBoxPos && targetRackRow ? Number(targetRackRow) : null,
    rack_col: standaloneBox ? standaloneBox.rack_col : needsRackBoxPos && targetRackCol ? Number(targetRackCol) : null,
  };
  const boxReady = !initializing && !validateTargetPosition(selectedUnit, boxPosition, lang, { requireGridCell: false });
  useEffect(() => {
    if (!open || !boxReady) { setBoxItems([]); return; }
    let alive = true;
    setLoadingBox(true); setBoxError(''); setBoxItems([]);
    let query = supabase.from('freezer_items').select('id,item_name,box_row,box_col').eq('storage_unit_id', targetUnit).eq('layer', Number(targetLayer)).eq('is_used_up', false);
    for (const field of ['zone', 'rack', 'rack_row', 'rack_col'] as const) {
      const value = boxPosition[field];
      query = value == null ? query.is(field, null) : query.eq(field, value);
    }
    query.then(({ data, error }) => {
      if (!alive) return;
      setBoxError(error?.message || ''); setBoxItems(data || []); setLoadingBox(false);
    });
    return () => { alive = false; };
  }, [open, boxReady, targetUnit, targetLayer, boxPosition.zone, boxPosition.rack, boxPosition.rack_row, boxPosition.rack_col]);
  const changeUnit = (id: string) => {
    setStandaloneId('');
    setTargetUnit(id); setTargetLayer('1'); setTargetZone(''); setTargetRack('');
    setTargetRackRow(''); setTargetRackCol(''); setTargetBoxRow(''); setTargetBoxCol('');
  };

  const handleMove = async () => {
    if (!targetUnit || !targetLayer || itemIds.length === 0 || moving || loadingBox || !boxReady || loadError || boxError) return;

    const payloadPos = {
      ...boxPosition,
      box_row: targetBoxRow || null,
      box_col: targetBoxCol ? Number(targetBoxCol) : null,
    };

    const validationError = validateTargetPosition(selectedUnit, payloadPos, lang as 'zh' | 'en', {
      requireGridCell: true,
    });
    if (validationError) {
      toast.error(validationError);
      return;
    }

    setMoving(true);

    try {
      const unit = units.find(u => u.id === targetUnit);
      if (!unit) throw new Error('Unit not found');

      const updatePayload: Record<string, any> = {
        storage_unit_id: targetUnit,
        freezer_type: STORAGE_UNIT_META[unit.unit_type].legacyFreezerType,
        layer: payloadPos.layer,
        zone: payloadPos.zone,
        rack: payloadPos.rack,
        rack_row: payloadPos.rack_row,
        rack_col: payloadPos.rack_col,
      };

      updatePayload.box_row = payloadPos.box_row;
      updatePayload.box_col = payloadPos.box_col;
      if (mode === 'copy') {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || sourceItems.length !== itemIds.length) throw new Error(lang === 'zh' ? '請重新登入或重新選擇物品' : 'Sign in or reselect items');
        const copies = sourceItems.map(source => {
          const { id, created_at, updated_at, used_up_at, ...metadata } = source;
          return { ...metadata, ...updatePayload, user_id: user.id, parent_item_id: id, open_date: null, is_used_up: false, used_up_at: null, quantity: 1 };
        });
        const { error } = await supabase.from('freezer_items').insert(copies as any);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('freezer_items').update(updatePayload as any).in('id', itemIds);
        if (error) throw error;
      }
      toast.success(lang === 'zh' ? `${mode === 'copy' ? '已分裝' : '已移動'} ${itemIds.length} 個物品` : `${mode === 'copy' ? 'Copied' : 'Moved'} ${itemIds.length} item(s)`);
      onComplete();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setMoving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{lang === 'zh' ? `${mode === 'copy' ? '複製／分裝' : '移動'} ${itemIds.length} 個物品` : `${mode === 'copy' ? 'Copy / aliquot' : 'Move'} ${itemIds.length} item(s)`}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {loadError && <p role="alert" className="text-destructive">{loadError}</p>}
          <div>
            <Label>{lang === 'zh' ? '目標設備' : 'Target Unit'}</Label>
            <Select value={targetUnit} onValueChange={changeUnit}>
              <SelectTrigger><SelectValue placeholder={lang === 'zh' ? '選擇設備' : 'Select unit'} /></SelectTrigger>
              <SelectContent>
                {units.map(u => (
                  <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedUnit && (
            <div>
              <Label>{lang === 'zh' ? '目標層' : 'Target Layer'}</Label>
              <Select value={targetLayer} onValueChange={setTargetLayer}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: selectedUnit.layer_count }, (_, i) => (
                    <SelectItem key={i + 1} value={String(i + 1)}>
                      {lang === 'zh' ? `第 ${i + 1} 層` : `Layer ${i + 1}`}
                      {meta?.hasRackBoxes && i + 1 === selectedUnit.layer_count ? ` (${lang === 'zh' ? '公用區' : 'Public'})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Zone for 4°C */}
          {isFourDegree && (
            <div>
              <Label>{lang === 'zh' ? '目標區域' : 'Target Zone'}</Label>
              <Select value={targetZone} onValueChange={setTargetZone}>
                <SelectTrigger><SelectValue placeholder={lang === 'zh' ? '選擇區域' : 'Select zone'} /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: ZONE_TOTAL }, (_, i) => (
                    <SelectItem key={i + 1} value={String(i + 1)}>
                      {lang === 'zh' ? `區域 ${i + 1}` : `Zone ${i + 1}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {needsRack && selectedUnit && (
            <div>
              <Label>{lang === 'zh' ? '目標鐵架' : 'Target Rack'}</Label>
              <Select value={targetRack} onValueChange={setTargetRack}>
                <SelectTrigger><SelectValue placeholder={lang === 'zh' ? '選擇鐵架' : 'Select rack'} /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: selectedUnit.rack_count }, (_, i) => (
                    <SelectItem key={i + 1} value={String(i + 1)}>
                      {lang === 'zh' ? `鐵架 ${i + 1}` : `Rack ${i + 1}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {needsRackBoxPos && targetRack && meta && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>{lang === 'zh' ? '盒子列' : 'Box Row'}</Label>
                <Select value={targetRackRow} onValueChange={setTargetRackRow}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: layout?.rackBoxRows || 1 }, (_, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>{i + 1}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{lang === 'zh' ? '盒子欄' : 'Box Col'}</Label>
                <Select value={targetRackCol} onValueChange={setTargetRackCol}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: layout?.rackBoxCols || 1 }, (_, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>{i + 1}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {selectedUnit && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>{lang === 'zh' ? '目標列' : 'Row'}</Label>
                <Select value={targetBoxRow} onValueChange={setTargetBoxRow}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROWS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{lang === 'zh' ? '目標欄' : 'Col'}</Label>
                <Select value={targetBoxCol} onValueChange={setTargetBoxCol}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {COLS.map(c => <SelectItem key={c} value={String(c)}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          {(isFourDegree || isPublicLayer) && <div>
            <Label>{lang === 'zh' ? '紙盒／散放區' : 'Box / loose area'}</Label>
            <Select value={standaloneBox?.id || '__loose__'} onValueChange={v => setStandaloneId(v === '__loose__' ? '' : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
                <SelectItem value="__loose__">{lang === 'zh' ? '散放區' : 'Loose area'}</SelectItem>
                {availableBoxes.map(b => <SelectItem key={b.id} value={b.id}>{b.box_name || `${b.rack_row}-${b.rack_col}`}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>}
          {boxReady && <div className="space-y-2">
            <Label>{lang === 'zh' ? '盒子內容／選擇目標格子' : 'Box contents / select destination'}</Label>
            {loadingBox ? <p role="status">{lang === 'zh' ? '讀取盒子內容…' : 'Loading box…'}</p> : boxError ? <p role="alert" className="text-destructive">{boxError}</p> :
              <PlacementGrid rows={ROWS} cols={COLS} items={boxItems}
                selected={targetBoxRow && targetBoxCol ? [{ row: targetBoxRow, col: Number(targetBoxCol) }] : []}
                onSelect={cell => { setTargetBoxRow(cell.row); setTargetBoxCol(String(cell.col)); }} disabled={moving} />}
          </div>}
          {/* Target position preview */}
          {selectedUnit && (
            <div className="rounded-md border bg-muted/40 p-3 text-sm space-y-1">
              <div className="font-medium">{lang === 'zh' ? '目標位置預覽' : 'Target Preview'}</div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
                <span className="font-medium text-foreground">{selectedUnit.name}</span>
                <span>›</span>
                <span>
                  {lang === 'zh' ? `第 ${targetLayer} 層` : `Layer ${targetLayer}`}
                  {meta?.hasRackBoxes && Number(targetLayer) === selectedUnit.layer_count ? ` (${lang === 'zh' ? '公用區' : 'Public'})` : ''}
                </span>
                {isFourDegree && targetZone && (<><span>›</span><span>{lang === 'zh' ? `區域 ${targetZone}` : `Zone ${targetZone}`}</span></>)}
                {needsRack && targetRack && (<><span>›</span><span>{lang === 'zh' ? `鐵架 ${targetRack}` : `Rack ${targetRack}`}</span></>)}
                {needsRackBoxPos && targetRackRow && targetRackCol && (<><span>›</span><span>{lang === 'zh' ? `盒子 ${targetRackRow}-${targetRackCol}` : `Box ${targetRackRow}-${targetRackCol}`}</span></>)}
                {selectedUnit && (<><span>›</span><span className="font-semibold text-foreground">{lang === 'zh' ? `格子 ${targetBoxRow}${targetBoxCol}` : `Cell ${targetBoxRow}${targetBoxCol}`}</span></>)}
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>{lang === 'zh' ? '取消' : 'Cancel'}</Button>
          <Button size="sm" onClick={handleMove} disabled={moving || initializing || loadingBox || !!loadError || !!boxError || !boxReady || !targetBoxRow || !targetBoxCol}>
            {moving ? '...' : lang === 'zh' ? (mode === 'copy' ? '確認複製／分裝' : '確認移動') : (mode === 'copy' ? 'Confirm Copy' : 'Confirm Move')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MoveItemDialog;
