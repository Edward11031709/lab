import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { calendarDate } from '@/lib/importValidation';

interface ExcelImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  freezerType: string;
  layer: number;
  zone?: number;
  rack?: number;
  rackRow?: number;
  rackCol?: number;
  storageUnitId?: string;
  labId?: string | null;
  onComplete: () => void;
}

const ExcelImportDialog = ({
  open, onOpenChange, freezerType, layer, zone, rack, rackRow, rackCol,
  storageUnitId, labId, onComplete,
}: ExcelImportDialogProps) => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const [rows, setRows] = useState<{ n: number; payload: any; errors: string[] }[]>([]);
  const [importing, setImporting] = useState(false);
  const zh = lang === 'zh';
  const CATS = ['primer', 'antibody', 'kit', 'reagent', 'cells', 'sample', 'DNA', 'RNA', 'cDNA', 'protein', 'other'];
  const pick = (r: any, ...keys: string[]) => { for (const k of keys) if (r[k] !== undefined && r[k] !== '') return r[k]; return null; };
  const toDate = calendarDate;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setRows([]);
    try {
    if (f.size > 10 * 1024 * 1024) throw new Error(zh ? '檔案不可超過 10 MB' : 'File must be under 10 MB');
    const { data: unit, error: unitError } = storageUnitId ? await supabase.from('storage_units').select('grid_rows,grid_cols').eq('id', storageUnitId).single() : { data: null, error: null };
    if (unitError) throw unitError;
    const wb = XLSX.read(await f.arrayBuffer(), { cellDates: true });
    const json = XLSX.utils.sheet_to_json<any>(wb.Sheets[wb.SheetNames[0]]);
    setRows(json.map((r, i) => {
      const errors: string[] = [];
      const name = pick(r, 'Item Name', 'item_name', '名稱', '物品名稱');
      if (!name || !String(name).trim()) errors.push(zh ? '缺少名稱' : 'Missing name');
      const boxRow = String(pick(r, 'Box Row', 'box_row', '列') ?? 'A').trim().toUpperCase();
      if (!/^[A-Z]$/.test(boxRow)) errors.push(zh ? `列「${boxRow}」需為單一英文字母` : `Row "${boxRow}" must be one letter`);
      const colRaw = pick(r, 'Box Col', 'box_col', '欄') ?? 1;
      const boxCol = Number(colRaw);
      if (!Number.isInteger(boxCol) || boxCol < 1) errors.push(zh ? `欄「${colRaw}」需為正整數` : `Col "${colRaw}" must be a positive number`);
      if (unit && (boxRow.charCodeAt(0) - 64 > unit.grid_rows || boxCol > unit.grid_cols)) errors.push(zh ? '格位超出此盒子尺寸' : 'Cell exceeds box dimensions');
      let category = String(pick(r, 'Category', 'category', '種類') ?? 'other').trim();
      const hit = CATS.find(c => c.toLowerCase() === category.toLowerCase());
      if (!hit) errors.push(zh ? `類別「${category}」不存在` : `Unknown category "${category}"`); else category = hit;
      const pd = toDate(pick(r, 'Purchase Date', 'purchase_date', '購買日期'));
      const ed = toDate(pick(r, 'Expiry Date', 'expiry_date', '到期日期'));
      if (pd === false) errors.push(zh ? '購買日期格式錯誤（YYYY-MM-DD）' : 'Bad purchase date (YYYY-MM-DD)');
      if (ed === false) errors.push(zh ? '到期日期格式錯誤（YYYY-MM-DD）' : 'Bad expiry date (YYYY-MM-DD)');
      const qty = Number(pick(r, 'Quantity', 'quantity', '數量') ?? 1);
      if (!Number.isInteger(qty) || qty < 1) errors.push(zh ? '數量需為正整數' : 'Quantity must be a positive number');
      return {
        n: i + 2, errors,
        payload: {
          item_name: name ? String(name).trim() : '', box_row: boxRow, box_col: boxCol, category,
          description: pick(r, 'Description', 'description', '描述'), source: pick(r, 'Source', 'source', '來源'),
          owner: pick(r, 'Owner', 'owner', '擁有者'), purchase_date: pd || null, expiry_date: ed || null,
          primer_sequence: pick(r, 'Primer Sequence', 'primer_sequence', '序列'), species: pick(r, 'Species', 'species', '物種'),
          quantity: qty,
        },
      };
    }));
    } catch (error) { toast.error(error instanceof Error ? error.message : (zh ? '無法讀取檔案' : 'Cannot read file')); }
  };

  const resolveLabId = async () => {
    if (labId) return labId;
    if (!user) return null;
    const { data } = await supabase.rpc('get_user_lab_ids', { _user_id: user.id });
    return data?.[0] || null;
  };

  const valid = rows.filter(r => !r.errors.length);
  const handleImport = async () => {
    if (!user || !valid.length) return;
    setImporting(true);
    try {
      const resolvedLabId = await resolveLabId();
      if (!resolvedLabId) { toast.error('No lab'); return; }
      const { error } = await supabase.from('freezer_items').insert(valid.map(r => ({
          ...r.payload, user_id: user.id, freezer_type: freezerType, layer, zone: zone ?? null, rack: rack ?? null,
          rack_row: rackRow ?? null, rack_col: rackCol ?? null, storage_unit_id: storageUnitId || null, lab_id: resolvedLabId,
        })) as any);
      if (error) throw error;
      toast.success(zh ? `已匯入 ${valid.length} 個物品` : `Imported ${valid.length} items`);
      onComplete(); onOpenChange(false); setRows([]);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) setRows([]); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{lang === 'zh' ? '匯入 Excel' : 'Import Excel'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>{lang === 'zh' ? '選擇檔案 (.xlsx, .xls, .csv)' : 'Select file (.xlsx, .xls, .csv)'}</Label>
            <Input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileChange} />
          </div>
          <div className="text-xs text-muted-foreground">
            <p>{lang === 'zh' ? '欄位名稱（中英皆可）：' : 'Column headers (EN or ZH):'}</p>
            <p className="font-mono mt-1">Item Name / 物品名稱, Box Row / 列, Box Col / 欄, Category / 種類, Description / 描述, Source / 來源, Owner / 擁有者, Purchase Date / 購買日期, Expiry Date / 到期日期, Primer Sequence / 序列, Species / 物種, Quantity / 數量</p>
          </div>
          {rows.length > 0 && (
            <>
              <p className="text-sm">{zh ? `共 ${rows.length} 列：${valid.length} 列可匯入，` : `${rows.length} rows: ${valid.length} OK, `}<span className="text-destructive font-medium">{rows.length - valid.length}{zh ? ' 列有錯誤（不會匯入）' : ' with errors (skipped)'}</span></p>
              <div className="border rounded-md overflow-auto max-h-64">
                <table className="text-xs w-full">
                  <thead className="bg-muted sticky top-0"><tr>
                    <th className="px-2 py-1 text-left">#</th><th className="px-2 py-1 text-left">{zh ? '名稱' : 'Name'}</th>
                    <th className="px-2 py-1">{zh ? '格' : 'Cell'}</th><th className="px-2 py-1 text-left">{zh ? '類別' : 'Category'}</th>
                    <th className="px-2 py-1 text-left">{zh ? '狀態' : 'Status'}</th>
                  </tr></thead>
                  <tbody>
                    {rows.map(r => (
                      <tr key={r.n} className={`border-t ${r.errors.length ? 'bg-destructive/10' : ''}`}>
                        <td className="px-2 py-0.5">{r.n}</td><td className="px-2 py-0.5">{r.payload.item_name}</td>
                        <td className="px-2 py-0.5 text-center">{r.payload.box_row}{r.payload.box_col}</td><td className="px-2 py-0.5">{r.payload.category}</td>
                        <td className={`px-2 py-0.5 ${r.errors.length ? 'text-destructive' : 'text-primary'}`}>{r.errors.length ? r.errors.join('；') : '✓'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>{lang === 'zh' ? '取消' : 'Cancel'}</Button>
          <Button size="sm" onClick={handleImport} disabled={importing || !valid.length}>
            {importing ? '...' : zh ? `匯入 ${valid.length} 列` : `Import ${valid.length} rows`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ExcelImportDialog;
