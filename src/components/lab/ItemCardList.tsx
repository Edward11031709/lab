import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { TranslationKey } from '@/i18n/translations';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Constants } from '@/integrations/supabase/types';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { lowStock } from '@/lib/schedule';

const CATEGORIES = Constants.public.Enums.item_category;
const OWN = '__own__';
const PUBLIC = '__public__';

interface FreezerItem {
  id: string;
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
  lab_id: string | null;
  storage_unit_id?: string | null;
  quantity?: number | null;
  is_used_up?: boolean | null;
  low_stock_threshold?: number | null;
  is_private?: boolean | null;
}

interface ItemCardListProps {
  items: FreezerItem[];
  freezerType: string;
  layer: number;
  zone?: number;
  storageUnitId?: string;
  labId?: string | null;
  currentDisplayName?: string;
  defaultCategory?: string;
  onRefresh: () => void;
}

const ItemCardList = ({
  items,
  freezerType,
  layer,
  zone,
  storageUnitId,
  labId,
  currentDisplayName,
  defaultCategory,
  onRefresh,
}: ItemCardListProps) => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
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
  const [stockThreshold, setStockThreshold] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const soonDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  }, []);

  useEffect(() => {
    if (defaultCategory && !existingItem) setCategory(defaultCategory);
  }, [defaultCategory, existingItem]);

  const resolveLabId = async () => {
    if (labId) return labId;
    if (!user) return null;
    const { data } = await supabase.rpc('get_user_lab_ids', { _user_id: user.id });
    return data?.[0] || null;
  };

  const resetForm = () => {
    setItemName('');
    setCategory(defaultCategory || 'other');
    setOwnership(OWN);
    setPurchaseDate('');
    setOpenDate('');
    setExpiryDate('');
    setPrimerSequence('');
    setSpecies('');
    setSource('');
    setDescription('');
    setStockThreshold('');
    setIsPrivate(false);
  };

  const openAdd = () => {
    setExistingItem(null);
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (item: FreezerItem) => {
    setExistingItem(item);
    setItemName(item.item_name);
    setCategory(item.category || defaultCategory || 'other');
    setOwnership(item.is_public ? PUBLIC : OWN);
    setPurchaseDate(item.purchase_date || '');
    setOpenDate(item.open_date || '');
    setExpiryDate(item.expiry_date || '');
    setPrimerSequence(item.primer_sequence || '');
    setSpecies(item.species || '');
    setSource(item.source || '');
    setDescription(item.description || '');
    setStockThreshold(item.low_stock_threshold == null ? '' : String(item.low_stock_threshold));
    setIsPrivate(Boolean(item.is_private));
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!user || !itemName.trim()) return;
    if (stockThreshold && (!Number.isInteger(Number(stockThreshold)) || Number(stockThreshold) < 0)) {
      toast.error(lang === 'zh' ? '補貨門檻需為非負整數' : 'Threshold must be a nonnegative integer');
      return;
    }

    const resolvedLabId = await resolveLabId();
    if (!resolvedLabId) {
      toast.error('No lab assigned');
      return;
    }

    try {
      const payload = {
        item_name: itemName.trim(),
        description: description.trim() || null,
        category: category as any,
        purchase_date: purchaseDate || null,
        open_date: openDate || null,
        expiry_date: expiryDate || null,
        primer_sequence: category === 'primer' ? primerSequence.trim() || null : null,
        species: category === 'primer' ? species || null : null,
        source: source.trim() || null,
        low_stock_threshold: stockThreshold === '' ? null : Number(stockThreshold),
        owner: ownership === PUBLIC ? t('public') : (currentDisplayName || t('owner')),
        is_public: ownership === PUBLIC,
        is_private: isPrivate,
        lab_id: resolvedLabId,
        storage_unit_id: storageUnitId || null,
      };

      let error: any = null;
      if (existingItem) {
        const res = await supabase.from('freezer_items').update(payload as any).eq('id', existingItem.id);
        error = res.error;
      } else {
        const res = await supabase.from('freezer_items').insert({
          ...payload,
          user_id: user.id,
          freezer_type: freezerType,
          layer,
          zone: zone ?? null,
          box_row: '_',
          box_col: 0,
        } as any);
        error = res.error;
      }

      if (error) throw error;

      toast.success(existingItem ? t('editItem') : t('addItem'));
      onRefresh();
      setDialogOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Error saving item');
    }
  };

  const handleDelete = async (target?: FreezerItem) => {
    const item = target || existingItem;
    if (!item) return;
    const { error } = await supabase.from('freezer_items').delete().eq('id', item.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t('deleteItem'));
    onRefresh();
    setDialogOpen(false);
  };

  const categoryLabel = (cat: string) => {
    try {
      return t(cat as TranslationKey);
    } catch {
      return cat;
    }
  };

  const getExpiryState = (item: FreezerItem) => {
    if (!item.expiry_date) return null;
    if (item.expiry_date < today) return 'expired';
    if (item.expiry_date <= soonDate) return 'soon';
    return null;
  };

  return (
    <>
      <div className="space-y-2">
        <Button size="sm" variant="outline" onClick={openAdd} className="gap-1.5 mb-2">
          <Plus className="h-4 w-4" /> {t('addItem')}
        </Button>
        {items.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">{t('empty')}</p>}

        {items.map(item => {
          const expiryState = getExpiryState(item);
          const isLow = lowStock({
            quantity: item.quantity ?? 1,
            low_stock_threshold: item.low_stock_threshold ?? null,
            is_used_up: item.is_used_up ?? false,
          });
          return (
            <Card key={item.id} className="group">
              <CardContent className="p-3 flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm text-foreground">{item.item_name}</span>
                    {item.category && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        {categoryLabel(item.category)}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                      {item.is_public ? t('public') : (item.owner || t('owner'))}
                    </Badge>
                    {item.is_private && <Badge variant="secondary" className="text-[10px]">🔒 {lang === 'zh' ? '私人' : 'Private'}</Badge>}
                    {expiryState === 'expired' && (
                      <Badge variant="destructive" className="text-[10px] px-1.5 py-0">{t('expired')}</Badge>
                    )}
                    {expiryState === 'soon' && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-accent text-accent">
                        {t('expiringSoon')}
                      </Badge>
                    )}
                    {isLow && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-destructive text-destructive">
                        {lang === 'zh' ? '補貨' : 'Low stock'}
                      </Badge>
                    )}
                  </div>

                  {item.description && <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>}
                  {item.source && <p className="text-xs text-muted-foreground">📦 {item.source}</p>}
                  {item.primer_sequence && (
                    <p className="text-xs font-mono text-muted-foreground mt-0.5">
                      5'→3': {item.primer_sequence} {item.species && `(${item.species})`}
                    </p>
                  )}
                  <div className="flex gap-3 mt-1 text-[10px] text-muted-foreground">
                    {item.purchase_date && <span>{t('purchaseDate')}: {item.purchase_date}</span>}
                    {item.expiry_date && <span>{t('expiryDate')}: {item.expiry_date}</span>}
                  </div>
                </div>

                {item.user_id === user?.id && (
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(item)} className="h-7 w-7 p-0">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(item)} className="h-7 w-7 p-0 text-destructive">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[calc(100vw-1rem)] max-w-none h-[calc(100dvh-1rem)] max-h-none overflow-y-auto sm:w-[calc(100vw-1.5rem)] rounded-xl">
          <DialogHeader>
            <DialogTitle>{existingItem ? t('editItem') : t('addItem')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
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

            <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
              <div>
                <Label>{lang === 'zh' ? '私人項目' : 'Private item'}</Label>
                <p className="text-xs text-muted-foreground">{lang === 'zh' ? '勾選後，其他實驗室成員搜尋時不會看到；匯出 Excel 仍會列出。' : 'Hidden from other lab members in search; still included in Excel exports.'}</p>
              </div>
              <input aria-label={lang === 'zh' ? '私人項目' : 'Private item'} type="checkbox" className="h-5 w-5 accent-primary" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} />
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
            <div><Label>{t('source')}</Label><Input value={source} onChange={e => setSource(e.target.value)} /></div>
            <div><Label>{t('description')}</Label><Input value={description} onChange={e => setDescription(e.target.value)} /></div>
            <div>
              <Label>{lang === 'zh' ? '補貨門檻（空白＝不提醒）' : 'Low-stock threshold (blank = off)'}</Label>
              <Input type="number" min={0} value={stockThreshold} onChange={e => setStockThreshold(e.target.value)} />
            </div>
          </div>

          <DialogFooter className="flex gap-2">
            {existingItem && existingItem.user_id === user?.id && (
              <Button variant="destructive" size="sm" onClick={() => handleDelete()}>{t('deleteItem')}</Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>{t('cancel')}</Button>
            <Button size="sm" onClick={handleSave} disabled={!itemName.trim()}>{t('save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ItemCardList;