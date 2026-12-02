import { useCallback, useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from 'sonner';
import { STORAGE_UNIT_META, StorageUnitType } from '@/lib/storage';
import { validateTargetPosition, getUnitLayout } from '@/lib/moveValidation';

interface MoveBoxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The rack_box record to move */
  box: { id: string; rack: number; rack_row: number; rack_col: number; layer: number; storage_unit_id: string | null } | null;
  currentUnitId?: string;
  onComplete: () => void;
}

interface UnitOption {
  id: string;
  name: string;
  unit_type: StorageUnitType;
  layer_count: number;
  rack_count: number;
  rack_box_rows: number;
  rack_box_cols: number;
  grid_rows: number;
  grid_cols: number;
  lab_id: string;
}

const MoveBoxDialog = ({ open, onOpenChange, box, currentUnitId, onComplete }: MoveBoxDialogProps) => {
  const { lang } = useLanguage();
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [targetUnit, setTargetUnit] = useState('');
  const [targetLayer, setTargetLayer] = useState('1');
  const [targetRack, setTargetRack] = useState('1');
  const [targetRackRow, setTargetRackRow] = useState('1');
  const [targetRackCol, setTargetRackCol] = useState('1');
  const [moving, setMoving] = useState(false);

  const loadUnits = useCallback(async () => {
    const { data } = await supabase.from('storage_units').select('id, name, unit_type, layer_count, rack_count, rack_box_rows, rack_box_cols, grid_rows, grid_cols, lab_id');
    // Only rack-box freezers can hold whole boxes
    const all = (data as unknown as UnitOption[]) || [];
    setUnits(all.filter(u => STORAGE_UNIT_META[u.unit_type]?.hasRackBoxes));
  }, []);

  useEffect(() => {
    if (open) {
      loadUnits();
      setTargetUnit(currentUnitId || '');
      setTargetLayer('1');
      setTargetRack('1');
      setTargetRackRow('1');
      setTargetRackCol('1');
    }
  }, [open, loadUnits, currentUnitId]);

  const selectedUnit = units.find(u => u.id === targetUnit);
  const meta = selectedUnit ? STORAGE_UNIT_META[selectedUnit.unit_type] : null;
  const isLN2 = selectedUnit?.unit_type === 'ln2_large' || selectedUnit?.unit_type === 'ln2_small';
  const isPublicLayer = !!meta?.hasRackBoxes && !!selectedUnit && Number(targetLayer) === selectedUnit.layer_count;
  // Rack selection applies to rack-box freezers (non-public layer) and LN2 tanks
  const hasRacks = !!selectedUnit && ((!!meta?.hasRackBoxes && !isPublicLayer) || isLN2);
  // Only rack-box freezers have a box grid inside each rack
  const hasRackBoxPos = !!meta?.hasRackBoxes && hasRacks;

  const handleMove = async () => {
    if (!box || !targetUnit || !selectedUnit) return;

    const newLayer = Number(targetLayer);
    const pos = {
      layer: newLayer,
      rack: hasRacks && targetRack ? Number(targetRack) : null,
      rack_row: hasRackBoxPos && targetRackRow ? Number(targetRackRow) : null,
      rack_col: hasRackBoxPos && targetRackCol ? Number(targetRackCol) : null,
    };
    const validationError = validateTargetPosition(selectedUnit, pos, lang as 'zh' | 'en');
    if (validationError) {
      toast.error(validationError);
      return;
    }
    if (!hasRackBoxPos) {
      toast.error(lang === 'zh' ? '此設備不支援存放整個紙盒' : 'This unit does not support storing whole boxes');
      return;
    }
    setMoving(true);
    try {
      const newRack = pos.rack!;
      const newRackRow = pos.rack_row!;
      const newRackCol = pos.rack_col!;

      // Update the rack_box record
      const { error: boxErr } = await supabase.from('rack_boxes').update({
        storage_unit_id: targetUnit,
        layer: newLayer,
        rack: newRack,
        rack_row: newRackRow,
        rack_col: newRackCol,
        freezer_type: STORAGE_UNIT_META[selectedUnit.unit_type].legacyFreezerType,
        lab_id: selectedUnit.lab_id || undefined,
      } as any).eq('id', box.id);
      if (boxErr) throw boxErr;

      // Update all items in this box
      const { error: itemErr } = await supabase.from('freezer_items').update({
        storage_unit_id: targetUnit,
        layer: newLayer,
        rack: newRack,
        rack_row: newRackRow,
        rack_col: newRackCol,
        freezer_type: STORAGE_UNIT_META[selectedUnit.unit_type].legacyFreezerType,
      } as any)
        .eq('storage_unit_id', box.storage_unit_id!)
        .eq('layer', box.layer)
        .eq('rack', box.rack)
        .eq('rack_row', box.rack_row)
        .eq('rack_col', box.rack_col);
      if (itemErr) throw itemErr;

      toast.success(lang === 'zh' ? '紙盒已移動' : 'Box moved');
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{lang === 'zh' ? '移動整個紙盒' : 'Move Entire Box'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>{lang === 'zh' ? '目標設備' : 'Target Unit'}</Label>
            <Select value={targetUnit} onValueChange={setTargetUnit}>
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
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {hasRacks && selectedUnit && (
            <div>
              <Label>{lang === 'zh' ? '目標鐵架' : 'Target Rack'}</Label>
              <Select value={targetRack} onValueChange={setTargetRack}>
                <SelectTrigger><SelectValue /></SelectTrigger>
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

          {hasRackBoxPos && selectedUnit && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>{lang === 'zh' ? '盒子列' : 'Box Row'}</Label>
                <Select value={targetRackRow} onValueChange={setTargetRackRow}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: getUnitLayout(selectedUnit).rackBoxRows }, (_, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>{i + 1}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{lang === 'zh' ? '盒子欄' : 'Box Col'}</Label>
                <Select value={targetRackCol} onValueChange={setTargetRackCol}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: getUnitLayout(selectedUnit).rackBoxCols }, (_, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>{i + 1}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          {/* Target position preview */}
          {selectedUnit && (
            <div className="rounded-md border bg-muted/40 p-3 text-sm space-y-1">
              <div className="font-medium">{lang === 'zh' ? '目標位置預覽' : 'Target Preview'}</div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
                <span className="font-medium text-foreground">{selectedUnit.name}</span>
                <span>›</span>
                <span>
                  {lang === 'zh' ? `第 ${targetLayer} 層` : `Layer ${targetLayer}`}
                  {isPublicLayer ? ` (${lang === 'zh' ? '公用區' : 'Public'})` : ''}
                </span>
                {hasRacks && targetRack && (<><span>›</span><span>{lang === 'zh' ? `鐵架 ${targetRack}` : `Rack ${targetRack}`}</span></>)}
                {hasRackBoxPos && targetRackRow && targetRackCol && (<><span>›</span><span className="font-semibold text-foreground">{lang === 'zh' ? `盒子 ${targetRackRow}-${targetRackCol}` : `Box ${targetRackRow}-${targetRackCol}`}</span></>)}
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>{lang === 'zh' ? '取消' : 'Cancel'}</Button>
          <Button size="sm" onClick={handleMove} disabled={moving || !targetUnit}>
            {moving ? '...' : lang === 'zh' ? '確認移動' : 'Confirm Move'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MoveBoxDialog;
