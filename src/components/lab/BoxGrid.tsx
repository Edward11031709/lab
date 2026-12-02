import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { TranslationKey } from '@/i18n/translations';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Constants } from '@/integrations/supabase/types';
import { Move, CheckSquare, Copy, PackageX, History, Upload } from 'lucide-react';
import MoveItemDialog from './MoveItemDialog';
import CellHistoryDialog from './CellHistoryDialog';
import ExcelImportDialog from './ExcelImportDialog';
import QrLabel from './QrLabel';
import PlacementGrid from './PlacementGrid';
import { Cell, toggleCell, placementRows } from '@/lib/placement';
import { useSearchParams } from 'react-router-dom';

const DEFAULT_ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const DEFAULT_COLS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const CATEGORIES = Constants.public.Enums.item_category;
const OWN = '__own__';
const PUBLIC = '__public__';

interface FreezerItem {
  id: string;
  box_row: string;
  box_col: number;
  item_name: string;
  description: string | null;
  owner: string | null;
  user_id: string;
  category: string | null;
  purchase_date: string | null;
  open_date: string | null;
  expiry_date: string | null;
  primer_sequence: string | null;
  species: string | null;
  source: string | null;
  is_public: boolean | null;
  parent_item_id: string | null;
  is_used_up: boolean;
  used_up_at: string | null;
  quantity?: number;
  low_stock_threshold?: number | null;
}

interface BoxGridProps {
  items: FreezerItem[];
  freezerType: string;
  layer: number;
  zone?: number;
  rack?: number;
  rackRow?: number;
  rackCol?: number;
  rowLabels?: string[];
  colLabels?: number[];
  storageUnitId?: string;
  labId?: string | null;
  currentDisplayName?: string;
  defaultCategory?: string;
  onRefresh: () => void;
}

const BoxGrid = ({
  items, freezerType, layer, zone, rack, rackRow, rackCol,
  rowLabels, colLabels, storageUnitId, labId, currentDisplayName, defaultCategory, onRefresh,
}: BoxGridProps) => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const highlightedCell = searchParams.get('cell');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{ row: string; col: number } | null>(null);
  const [existingItem, setExistingItem] = useState<FreezerItem | null>(null);

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<string>(defaultCategory || 'other');
  const [ownership, setOwnership] = useState<string>(OWN);
  const [purchaseDate, setPurchaseDate] = useState('');
  const [openDate, setOpenDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [primerSequence, setPrimerSequence] = useState('');
  const [species, setSpecies] = useState('');
  const [source, setSource] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [stockThreshold, setStockThreshold] = useState('');

  const [moveOpen, setMoveOpen] = useState(false);
  const [placementMode, setPlacementMode] = useState<'move' | 'copy'>('move');
  const [createCells, setCreateCells] = useState<Cell[]>([]);
  const [saving, setSaving] = useState(false);
  const [moveItemIds, setMoveItemIds] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [parentItemName, setParentItemName] = useState('');
  const [dragItemId, setDragItemId] = useState<string | null>(null);

  // Cell items list (multiple items per cell)
  const [cellItems, setCellItems] = useState<FreezerItem[]>([]);

  // History dialog
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyCell, setHistoryCell] = useState<{ row: string; col: number } | null>(null);

  // Excel import
  const [importOpen, setImportOpen] = useState(false);

  const rows = useMemo(() => rowLabels || DEFAULT_ROWS, [rowLabels]);
  const cols = useMemo(() => colLabels || DEFAULT_COLS, [colLabels]);

  const activeItems = useMemo(() => items.filter(i => !i.is_used_up), [items]);
  const usedUpItems = useMemo(() => items.filter(i => i.is_used_up), [items]);

  useEffect(() => {
    if (defaultCategory && !existingItem) setCategory(defaultCategory);
  }, [defaultCategory, existingItem]);

  const resolveLabId = async () => {
    if (labId) return labId;
    if (!user) return null;
    const { data } = await supabase.rpc('get_user_lab_ids', { _user_id: user.id });
    return data?.[0] || null;
  };

  // Get ALL active items at a position (multiple tubes)
  const getItemsAt = (row: string, col: number) => activeItems.filter(i => i.box_row === row && i.box_col === col);
  const getItem = (row: string, col: number) => activeItems.find(i => i.box_row === row && i.box_col === col);

  const resetForm = () => {
    setQuantity(1);
    setStockThreshold('');
    setItemName(''); setCategory(defaultCategory || 'other'); setOwnership(OWN);
    setPurchaseDate(''); setOpenDate(''); setExpiryDate('');
    setPrimerSequence(''); setSpecies(''); setSource(''); setDescription('');
    setParentItemName('');
  };

  const handleCellClick = async (row: string, col: number) => {
    const cellItemsList = getItemsAt(row, col);

    if (selectMode && cellItemsList.length > 0) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        cellItemsList.forEach(item => {
          next.has(item.id) ? next.delete(item.id) : next.add(item.id);
        });
        return next;
      });
      return;
    }

    setSelectedCell({ row, col });
    setCreateCells([{ row, col }]);
    setCellItems(cellItemsList);

    if (cellItemsList.length === 1) {
      await selectItem(cellItemsList[0]);
    } else if (cellItemsList.length > 1) {
      // Show cell items list, user picks one or adds new
      setExistingItem(null);
      resetForm();
    } else {
      setExistingItem(null);
      resetForm();
    }
    setDialogOpen(true);
  };

  const selectItem = async (item: FreezerItem) => {
    setExistingItem(item);
    setItemName(item.item_name); setCategory(item.category || defaultCategory || 'other');
    setOwnership(item.is_public ? PUBLIC : OWN);
    setPurchaseDate(item.purchase_date || ''); setOpenDate(item.open_date || '');
    setExpiryDate(item.expiry_date || ''); setPrimerSequence(item.primer_sequence || '');
    setSpecies(item.species || ''); setSource(item.source || '');
    setDescription(item.description || '');
    setQuantity(item.quantity ?? 1);
    setStockThreshold(item.low_stock_threshold == null ? '' : String(item.low_stock_threshold));
    if (item.parent_item_id) {
      const { data: parent } = await supabase.from('freezer_items').select('item_name').eq('id', item.parent_item_id).maybeSingle();
      setParentItemName(parent?.item_name || '');
    } else {
      setParentItemName('');
    }
  };

  const handleSave = async () => {
    if (!user || !selectedCell || !itemName.trim() || saving) return;
    if (!existingItem && !createCells.length) { toast.error(lang === 'zh' ? '請選擇至少一格' : 'Select at least one cell'); return; }
    if (!Number.isInteger(quantity) || quantity < 1) { toast.error(lang === 'zh' ? '數量需為正整數' : 'Quantity must be a positive integer'); return; }
    if (stockThreshold && (!Number.isInteger(Number(stockThreshold)) || Number(stockThreshold) < 0)) { toast.error(lang === 'zh' ? '補貨門檻需為非負整數' : 'Threshold must be a nonnegative integer'); return; }
    const resolvedLabId = await resolveLabId();
    if (!resolvedLabId) { toast.error('No lab assigned'); return; }

    const payload = {
      item_name: itemName.trim(),
      description: description.trim() || null,
      category: category as any,
      purchase_date: purchaseDate || null, open_date: openDate || null,
      expiry_date: expiryDate || null,
      primer_sequence: category === 'primer' ? primerSequence.trim() || null : null,
      species: category === 'primer' ? species || null : null,
      source: source.trim() || null,
      quantity: Math.max(1, quantity),
      low_stock_threshold: stockThreshold === '' ? null : Number(stockThreshold),
      owner: ownership === PUBLIC ? t('public') : (currentDisplayName || t('owner')),
      is_public: ownership === PUBLIC,
      lab_id: resolvedLabId, storage_unit_id: storageUnitId || null,
    };

    setSaving(true);
    let error: any = null;
    if (existingItem) {
      const res = await supabase.from('freezer_items').update(payload as any).eq('id', existingItem.id);
      error = res.error;
    } else {
      const res = await supabase.from('freezer_items').insert(placementRows({
        ...payload, user_id: user.id, freezer_type: freezerType, layer,
        zone: zone ?? null, rack: rack ?? null, rack_row: rackRow ?? null, rack_col: rackCol ?? null,
      }, createCells) as any);
      error = res.error;
    }

    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(existingItem ? t('editItem') : t('addItem'));
    onRefresh(); setDialogOpen(false);
  };

  const handleDelete = async () => {
    if (!existingItem) return;
    const { error } = await supabase.from('freezer_items').delete().eq('id', existingItem.id);
    if (error) { toast.error(error.message); return; }
    toast.success(t('deleteItem')); onRefresh(); setDialogOpen(false);
  };

  const handleMarkUsedUp = async () => {
    if (!existingItem) return;
    const { error } = await supabase.from('freezer_items').update({
      is_used_up: true, used_up_at: new Date().toISOString(),
    } as any).eq('id', existingItem.id);
    if (error) { toast.error(error.message); return; }
    toast.success(t('usedUp')); onRefresh(); setDialogOpen(false);
  };

  const handleUseOne = async () => {
    if (!existingItem) return;
    const left = (existingItem.quantity ?? 1) - 1;
    const upd: any = left <= 0 ? { quantity: 0, is_used_up: true, used_up_at: new Date().toISOString() } : { quantity: left };
    const { error } = await supabase.from('freezer_items').update(upd).eq('id', existingItem.id);
    if (error) { toast.error(error.message); return; }
    toast.success(left <= 0 ? t('usedUp') : (lang === 'zh' ? `已取用 1 支，剩 ${left} 支` : `Used 1, ${left} left`));
    onRefresh(); setDialogOpen(false);
  };

  const handleCopyItem = () => {
    if (!existingItem) return;
    setPlacementMode('copy'); setMoveItemIds([existingItem.id]);
    setDialogOpen(false); setMoveOpen(true);
  };

  const handleMoveClick = () => {
    setPlacementMode('move');
    if (existingItem) {
      setMoveItemIds([existingItem.id]);
      setDialogOpen(false);
      setMoveOpen(true);
    }
  };

  const handleBatchMove = () => {
    setPlacementMode('move');
    if (selectedIds.size > 0) {
      setMoveItemIds(Array.from(selectedIds));
      setMoveOpen(true);
    }
  };

  const handleDragStart = useCallback((e: React.DragEvent, itemId: string) => {
    setDragItemId(itemId);
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent, targetRow: string, targetCol: number) => {
    e.preventDefault();
    if (!dragItemId) return;
    await supabase.from('freezer_items').update({ box_row: targetRow, box_col: targetCol } as any).eq('id', dragItemId);
    setDragItemId(null);
    onRefresh();
  }, [dragItemId, onRefresh]);

  const openHistory = (row: string, col: number) => {
    setHistoryCell({ row, col });
    setHistoryOpen(true);
  };

  const categoryLabel = (cat: string) => {
    try { return t(cat as TranslationKey); } catch { return cat; }
  };

  return (
    <>
      {/* Toolbar */}
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        <Button
          variant={selectMode ? 'default' : 'outline'}
          size="sm"
          onClick={() => { setSelectMode(!selectMode); setSelectedIds(new Set()); }}
          className="gap-1"
        >
          <CheckSquare className="h-3.5 w-3.5" /> {t('selectMode')}
        </Button>
        {selectMode && selectedIds.size > 0 && (
          <Button variant="outline" size="sm" onClick={handleBatchMove} className="gap-1">
            <Move className="h-3.5 w-3.5" /> {t('batchMove')} ({selectedIds.size})
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => setImportOpen(true)} className="gap-1">
          <Upload className="h-3.5 w-3.5" /> {lang === 'zh' ? '匯入 Excel' : 'Import Excel'}
        </Button>
      </div>

      <div className="block w-full max-w-full overflow-x-auto pb-2 -mx-1 px-1 touch-pan-x">
        <div className="grid gap-0.5 w-max sm:w-auto" style={{ gridTemplateColumns: `auto repeat(${cols.length}, minmax(2.25rem, 1fr))` }}>
          {/* Corner notch */}
          <div className="w-7 h-6 relative">
            <svg viewBox="0 0 24 24" className="w-5 h-5 text-muted-foreground/60">
              <polygon points="0,0 10,0 0,10" fill="currentColor" />
            </svg>
          </div>
          {cols.map(col => (
            <div key={col} className="w-14 h-6 flex items-center justify-center text-[11px] font-medium text-muted-foreground">
              {col}
            </div>
          ))}

          {rows.map(row => (
            <Fragment key={row}>
              <div className="w-7 h-14 flex items-center justify-center text-[11px] font-medium text-muted-foreground">
                {row}
              </div>
              {cols.map(col => {
                const cellItemsList = getItemsAt(row, col);
                const count = cellItemsList.length;
                const anySelected = selectMode && cellItemsList.some(i => selectedIds.has(i.id));
                return (
                  <Tooltip key={`${row}${col}`}>
                    <TooltipTrigger asChild>
                      <button
                        aria-label={`${row}${col}${count ? `: ${cellItemsList.map(i => i.item_name).join(', ')}` : ''}`}
                        draggable={count === 1 && !selectMode}
                        onDragStart={count === 1 ? (e) => handleDragStart(e, cellItemsList[0].id) : undefined}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, row, col)}
                        onClick={() => handleCellClick(row, col)}
                        className={`w-14 h-14 rounded-sm border transition-colors text-[9px] leading-tight p-0.5 overflow-hidden flex flex-col items-center justify-center cursor-pointer ${highlightedCell === `${row}${col}` ? 'ring-2 ring-ring ring-offset-2' : ''} ${
                          anySelected
                            ? 'bg-accent border-accent ring-2 ring-primary'
                            : count > 0
                              ? 'bg-primary/80 border-primary text-primary-foreground hover:bg-primary'
                              : 'bg-muted/40 border-border hover:bg-accent/20'
                        }`}
                      >
                        {count > 0 && (
                          <>
                            <span className="truncate max-w-full font-medium leading-tight">{cellItemsList[0].item_name}</span>
                            {count > 1 && (
                              <span className="text-[8px] opacity-80">+{count - 1}</span>
                            )}
                          </>
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs max-w-48">
                      <p className="font-semibold">{row}{col}</p>
                      {count > 0 ? (
                        cellItemsList.map(item => (
                          <div key={item.id} className="mt-0.5">
                            <p>{item.item_name}</p>
                            {item.category && <p className="text-muted-foreground">{categoryLabel(item.category)}</p>}
                          </div>
                        ))
                      ) : (
                        <p className="text-muted-foreground">{t('empty')}</p>
                      )}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      {/* Used up items list */}
      {usedUpItems.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-medium text-muted-foreground mb-1">{t('usedUp')} ({usedUpItems.length})</p>
          <div className="flex flex-wrap gap-1">
            {usedUpItems.map(item => (
              <span key={item.id} className="text-[10px] px-2 py-0.5 rounded bg-muted text-muted-foreground line-through">
                {item.item_name} ({item.box_row}{item.box_col})
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Item edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedCell ? `${selectedCell.row}${selectedCell.col}` : ''} — {existingItem ? t('editItem') : t('addItem')}
              {cellItems.length > 1 && !existingItem && ` (${cellItems.length} ${lang === 'zh' ? '管' : 'tubes'})`}
            </DialogTitle>
          </DialogHeader>

          {/* Multi-item cell: show list to pick from */}
          {cellItems.length > 1 && !existingItem && (
            <div className="space-y-1 mb-3">
              <p className="text-xs text-muted-foreground">{lang === 'zh' ? '此格有多管物品，點選編輯：' : 'Multiple items in this cell:'}</p>
              {cellItems.map(item => (
                <button key={item.id} onClick={() => selectItem(item)}
                  className="w-full text-left px-3 py-2 rounded-md border bg-card hover:bg-accent text-sm flex justify-between items-center"
                >
                  <span className="font-medium">{item.item_name}</span>
                  <span className="text-xs text-muted-foreground">{item.category ? categoryLabel(item.category) : ''}</span>
                </button>
              ))}
              <div className="border-t pt-2 mt-2">
                <p className="text-xs text-muted-foreground mb-1">{lang === 'zh' ? '或新增一管：' : 'Or add new:'}</p>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {!existingItem && <div className="space-y-2">
              <Label>{lang === 'zh' ? `建立位置（已選 ${createCells.length} 格）` : `Create in (${createCells.length} cells)`}</Label>
              <PlacementGrid rows={rows} cols={cols} items={activeItems} selected={createCells}
                onSelect={cell => setCreateCells(cells => toggleCell(cells, cell))} disabled={saving} />
            </div>}
            {existingItem?.parent_item_id && parentItemName && (
              <div className="text-xs bg-muted rounded-md p-2">
                <span className="text-muted-foreground">{t('fromItem')}：</span>
                <span className="font-medium">{parentItemName}</span>
              </div>
            )}
            <div>
              <Label className="flex items-center gap-1">
                {t('itemName')} <span className="text-destructive text-xs">*{t('required')}</span>
              </Label>
              <Input value={itemName} onChange={e => setItemName(e.target.value)} />
            </div>
            <div>
              <Label>{t('ownership')}</Label>
              <Select value={ownership} onValueChange={setOwnership}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={OWN}>{t('privateItem')}</SelectItem>
                  <SelectItem value={PUBLIC}>{t('public')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('category')}</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(cat => (
                    <SelectItem key={cat} value={cat}>{categoryLabel(cat)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {category === 'primer' && (
              <>
                <div>
                  <Label>{t('primerSequence')}</Label>
                  <Input value={primerSequence} onChange={e => setPrimerSequence(e.target.value.toUpperCase())} placeholder="ATCGATCG..." className="font-mono text-sm" />
                </div>
                <div>
                  <Label>{t('species')}</Label>
                  <Select value={species} onValueChange={setSpecies}>
                    <SelectTrigger><SelectValue placeholder={t('species')} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="human">{t('human')}</SelectItem>
                      <SelectItem value="mouse">{t('mouse')}</SelectItem>
                      <SelectItem value="both">{t('both')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">{t('purchaseDate')}</Label><Input type="date" value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)} /></div>
              <div><Label className="text-xs">{t('openDate')}</Label><Input type="date" value={openDate} onChange={e => setOpenDate(e.target.value)} /></div>
            </div>
            <div><Label className="text-xs">{t('expiryDate')}</Label><Input type="date" value={expiryDate} onChange={e => setExpiryDate(e.target.value)} /></div>
            <div><Label className="text-xs">{lang === 'zh' ? '數量（分裝支數）' : 'Quantity (aliquots)'}</Label><Input type="number" min={1} value={quantity} onChange={e => setQuantity(parseInt(e.target.value) || 1)} /></div>
            <div><Label>{t('source')}</Label><Input value={source} onChange={e => setSource(e.target.value)} /></div>
            <div><Label>{lang === 'zh' ? '補貨門檻（空白＝不提醒）' : 'Low-stock threshold (blank = off)'}</Label><Input type="number" min={0} value={stockThreshold} onChange={e => setStockThreshold(e.target.value)} /></div>
            <div><Label>{t('description')}</Label><Input value={description} onChange={e => setDescription(e.target.value)} /></div>
          </div>
          <DialogFooter className="flex gap-2 flex-wrap">
            {existingItem && (
              <>
                <QrLabel path={`/locate/item/${existingItem.id}`} name={`${existingItem.item_name} · ${existingItem.box_row}${existingItem.box_col}`} />
                <Button variant="outline" size="sm" onClick={handleCopyItem} className="gap-1">
                  <Copy className="h-3.5 w-3.5" /> {t('copyItem')}
                </Button>
                <Button variant="outline" size="sm" onClick={handleMoveClick} className="gap-1">
                  <Move className="h-3.5 w-3.5" /> {t('moveItem')}
                </Button>
                <Button variant="outline" size="sm" onClick={handleUseOne}>
                  {lang === 'zh' ? `取用 1 支（剩 ${existingItem.quantity ?? 1}）` : `Use 1 (${existingItem.quantity ?? 1} left)`}
                </Button>
                <Button variant="secondary" size="sm" onClick={handleMarkUsedUp} className="gap-1">
                  <PackageX className="h-3.5 w-3.5" /> {t('markUsedUp')}
                </Button>
              </>
            )}
            {selectedCell && (
              <Button variant="ghost" size="sm" onClick={() => { setDialogOpen(false); openHistory(selectedCell.row, selectedCell.col); }} className="gap-1">
                <History className="h-3.5 w-3.5" /> {lang === 'zh' ? '歷史紀錄' : 'History'}
              </Button>
            )}
            {existingItem && existingItem.user_id === user?.id && (
              <Button variant="destructive" size="sm" onClick={handleDelete}>{t('deleteItem')}</Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>{t('cancel')}</Button>
            <Button size="sm" onClick={handleSave} disabled={saving || !itemName.trim() || (!existingItem && !createCells.length)}>{saving ? '...' : t('save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History dialog */}
      {historyCell && (
        <CellHistoryDialog
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          storageUnitId={storageUnitId}
          freezerType={freezerType}
          layer={layer}
          rack={rack}
          rackRow={rackRow}
          rackCol={rackCol}
          boxRow={historyCell.row}
          boxCol={historyCell.col}
        />
      )}

      {/* Excel import */}
      <ExcelImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        freezerType={freezerType}
        layer={layer}
        zone={zone}
        rack={rack}
        rackRow={rackRow}
        rackCol={rackCol}
        storageUnitId={storageUnitId}
        labId={labId}
        onComplete={onRefresh}
      />

      {/* Move dialog */}
      <MoveItemDialog
        open={moveOpen}
        onOpenChange={setMoveOpen}
        itemIds={moveItemIds}
        mode={placementMode}
        currentUnitId={storageUnitId}
        onComplete={() => { onRefresh(); setSelectedIds(new Set()); setSelectMode(false); }}
      />
    </>
  );
};

export default BoxGrid;
