import { useCallback, useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { TranslationKey } from '@/i18n/translations';

interface HistoryItem {
  id: string;
  item_name: string;
  category: string | null;
  owner: string | null;
  is_used_up: boolean;
  used_up_at: string | null;
  created_at: string;
  description: string | null;
  parent_item_id: string | null;
}

interface CellHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storageUnitId?: string;
  freezerType: string;
  layer: number;
  rack?: number;
  rackRow?: number;
  rackCol?: number;
  boxRow: string;
  boxCol: number;
}

const CellHistoryDialog = ({
  open, onOpenChange, storageUnitId, freezerType, layer,
  rack, rackRow, rackCol, boxRow, boxCol,
}: CellHistoryDialogProps) => {
  const { t, lang } = useLanguage();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!open) return;
    let query = supabase.from('freezer_items')
      .select('id, item_name, category, owner, is_used_up, used_up_at, created_at, description, parent_item_id')
      .eq('box_row', boxRow).eq('box_col', boxCol)
      .eq('freezer_type', freezerType).eq('layer', layer)
      .order('created_at', { ascending: false });

    if (storageUnitId) query = query.eq('storage_unit_id', storageUnitId);
    if (rack != null) query = query.eq('rack', rack);
    if (rackRow != null) query = query.eq('rack_row', rackRow);
    if (rackCol != null) query = query.eq('rack_col', rackCol);

    const { data } = await query;
    setItems((data as HistoryItem[]) || []);
  }, [open, storageUnitId, freezerType, layer, rack, rackRow, rackCol, boxRow, boxCol]);

  useEffect(() => { load(); }, [load]);

  const filtered = search.trim()
    ? items.filter(i =>
        i.item_name.toLowerCase().includes(search.toLowerCase()) ||
        (i.owner || '').toLowerCase().includes(search.toLowerCase()) ||
        (i.description || '').toLowerCase().includes(search.toLowerCase())
      )
    : items;

  const categoryLabel = (cat: string) => {
    try { return t(cat as TranslationKey); } catch { return cat; }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{boxRow}{boxCol} — {lang === 'zh' ? '歷史紀錄' : 'History'}</DialogTitle>
        </DialogHeader>
        <Input
          placeholder={lang === 'zh' ? '搜尋名稱、擁有者、描述...' : 'Search name, owner, description...'}
          value={search} onChange={e => setSearch(e.target.value)} className="mb-3"
        />
        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noResults')}</p>
        ) : (
          <div className="space-y-2">
            {filtered.map(item => (
              <div key={item.id} className={`p-2 rounded-md border text-sm ${item.is_used_up ? 'bg-muted/50 opacity-70' : 'bg-card'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-medium ${item.is_used_up ? 'line-through' : ''}`}>{item.item_name}</span>
                  {item.is_used_up && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{t('usedUp')}</span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5 space-y-0.5">
                  {item.category && <p>{categoryLabel(item.category)}</p>}
                  {item.owner && <p>{item.owner}</p>}
                  {item.description && <p>{item.description}</p>}
                  <p>{lang === 'zh' ? '建立：' : 'Created: '}{new Date(item.created_at).toLocaleDateString()}</p>
                  {item.used_up_at && <p>{t('usedUpAt')}：{new Date(item.used_up_at).toLocaleDateString()}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default CellHistoryDialog;
