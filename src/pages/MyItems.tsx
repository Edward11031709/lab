import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import TopBar from '@/components/lab/TopBar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TranslationKey } from '@/i18n/translations';
import { lowStock } from '@/lib/schedule';

const MyItems = () => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<any[]>([]);
  const [unitNames, setUnitNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<'active' | 'used' | 'all' | 'low'>('active');
  const [query, setQuery] = useState('');
  const [unitFilter, setUnitFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [sortBy, setSortBy] = useState('created_desc');

  const L = (zh: string, en: string) => (lang === 'en' ? en : zh);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.from('freezer_items').select('*').order('created_at', { ascending: false });
    setItems(data || []);

    const unitIds = Array.from(new Set((data || []).map((i: any) => i.storage_unit_id).filter(Boolean)));
    if (unitIds.length > 0) {
      const { data: units } = await supabase.from('storage_units').select('id, name').in('id', unitIds);
      const map: Record<string, string> = {};
      (units || []).forEach((u: any) => { map[u.id] = u.name; });
      setUnitNames(map);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const goToItem = (item: any) => {
    if (!item.storage_unit_id) return;
    const params = new URLSearchParams({ layer: String(item.layer) });
    if (item.zone) params.set('zone', String(item.zone));
    if (item.rack) params.set('rack', String(item.rack));
    if (item.rack_row) params.set('rr', String(item.rack_row));
    if (item.rack_col) params.set('rc', String(item.rack_col));
    navigate(`/storage/${item.storage_unit_id}?${params.toString()}`);
  };

  const categoryLabel = (cat: string) => {
    try { return t(cat as TranslationKey); } catch { return cat; }
  };

  const searchableItems = useMemo(() => items.filter(i => !i.is_private || i.user_id === user?.id), [items, user]);

  const categories = useMemo(
    () => Array.from(new Set(searchableItems.map(i => i.category).filter(Boolean))).sort(),
    [searchableItems]
  );
  const owners = useMemo(() => Array.from(new Set(searchableItems.map(i => i.owner).filter(Boolean))).sort((a, b) => String(a).localeCompare(String(b))), [searchableItems]);

  const units = useMemo(
    () => Array.from(new Set(searchableItems.map(i => i.storage_unit_id).filter(Boolean))),
    [searchableItems]
  );

  const counts = useMemo(() => ({
    active: searchableItems.filter(i => !i.is_used_up).length,
    used: searchableItems.filter(i => i.is_used_up).length,
    all: searchableItems.length,
  }), [searchableItems]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = searchableItems.filter(i => {
      if (tab === 'active' && i.is_used_up) return false;
      if (tab === 'used' && !i.is_used_up) return false;
      if (tab === 'low' && !lowStock(i)) return false;
      if (unitFilter !== 'all' && i.storage_unit_id !== unitFilter) return false;
      if (categoryFilter !== 'all' && i.category !== categoryFilter) return false;
      if (ownerFilter !== 'all' && i.owner !== ownerFilter) return false;
      if (q) {
        const location = [unitNames[i.storage_unit_id], i.layer, i.zone, i.rack, i.rack_row, i.rack_col, i.box_row, i.box_col].filter(v => v !== null && v !== undefined && v !== '').join(' ');
        const hay = [i.item_name, i.category, i.description, i.owner, i.species, i.source, i.primer_sequence, location]
          .filter(Boolean).join(' ').toLocaleLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const ts = (v: any) => (v ? new Date(v).getTime() : 0);
    list = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'created_asc': return ts(a.created_at) - ts(b.created_at);
        case 'name_asc': return String(a.item_name).localeCompare(String(b.item_name));
        case 'expiry_asc': return (ts(a.expiry_date) || Infinity) - (ts(b.expiry_date) || Infinity);
        case 'usedup_desc': return ts(b.used_up_at) - ts(a.used_up_at);
        case 'location': {
          const key = (i: any) => `${unitNames[i.storage_unit_id] || ''}-${i.layer}-${i.rack ?? 0}-${i.box_row}-${String(i.box_col).padStart(3, '0')}`;
          return key(a).localeCompare(key(b));
        }
        default: return ts(b.created_at) - ts(a.created_at);
      }
    });
    return list;
  }, [searchableItems, tab, query, unitFilter, categoryFilter, ownerFilter, sortBy, unitNames]);

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="max-w-4xl mx-auto px-4 py-6">
        <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="mb-4 gap-1">
          <ArrowLeft className="h-4 w-4" /> {t('back')}
        </Button>
        <h2 className="text-xl font-bold text-foreground mb-4">{t('allMyItems')}</h2>

        <Tabs value={tab} onValueChange={(v) => setTab(v as any)} className="mb-3">
          <TabsList>
            <TabsTrigger value="active">{L('使用中', 'In use')} ({counts.active})</TabsTrigger>
            <TabsTrigger value="used">{L('已用完紀錄', 'Used-up history')} ({counts.used})</TabsTrigger>
            <TabsTrigger value="all">{L('全部', 'All')} ({counts.all})</TabsTrigger>
            <TabsTrigger value="low">{L('補貨', 'Low stock')} ({searchableItems.filter(lowStock).length})</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5 mb-4">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input className="pl-8" placeholder={L('搜尋名稱/描述...', 'Search name/description...')} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>

          <Select value={unitFilter} onValueChange={setUnitFilter}>
            <SelectTrigger><SelectValue placeholder={L('設備', 'Unit')} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{L('所有設備', 'All units')}</SelectItem>
              {units.map(id => (
                <SelectItem key={id} value={id}>{unitNames[id] || id.slice(0, 8)}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger><SelectValue placeholder={L('類別', 'Category')} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{L('所有類別', 'All categories')}</SelectItem>
              {categories.map(c => (
                <SelectItem key={c} value={c}>{categoryLabel(c)}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={ownerFilter} onValueChange={setOwnerFilter}>
            <SelectTrigger><SelectValue placeholder={L('擁有者', 'Owner')} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{L('所有擁有者', 'All owners')}</SelectItem>
              {owners.map(owner => <SelectItem key={owner} value={owner}>{owner}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="created_desc">{L('建立時間（新→舊）', 'Created (newest)')}</SelectItem>
              <SelectItem value="created_asc">{L('建立時間（舊→新）', 'Created (oldest)')}</SelectItem>
              <SelectItem value="name_asc">{L('名稱 A→Z', 'Name A→Z')}</SelectItem>
              <SelectItem value="expiry_asc">{L('到期日（近→遠）', 'Expiry (soonest)')}</SelectItem>
              <SelectItem value="location">{L('存放位置', 'Location')}</SelectItem>
              <SelectItem value="usedup_desc">{L('用完時間（新→舊）', 'Used up (newest)')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {(query || unitFilter !== 'all' || categoryFilter !== 'all' || ownerFilter !== 'all' || sortBy !== 'created_desc') && (
          <div className="flex items-center justify-between gap-2 mb-3 text-sm text-muted-foreground">
            <span>{L('已套用搜尋條件', 'Search filters applied')}</span>
            <Button variant="ghost" size="sm" onClick={() => { setQuery(''); setUnitFilter('all'); setCategoryFilter('all'); setOwnerFilter('all'); setSortBy('created_desc'); }} className="gap-1"><X className="h-4 w-4" />{L('清除條件', 'Clear filters')}</Button>
          </div>
        )}

        {loading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : visible.length === 0 ? (
          <p className="text-muted-foreground">{t('noResults')}</p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">{L('符合條件', 'Matching results')}：{visible.length} / {searchableItems.length} {L('筆', 'items')}</p>
            {visible.map(item => (
              <Card key={item.id} className={`cursor-pointer hover:bg-muted/50 transition-colors ${item.is_used_up ? 'opacity-60' : ''}`} onClick={() => goToItem(item)}>
                <CardContent className="py-3 px-4 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`font-medium text-sm text-foreground ${item.is_used_up ? 'line-through' : ''}`}>{item.item_name}</span>
                    {item.category && <Badge variant="outline" className="text-[10px]">{categoryLabel(item.category)}</Badge>}
                    {item.is_public && <Badge variant="outline" className="text-[10px]">{L('公用', 'Public')}</Badge>}
                    {item.is_private && <Badge variant="secondary" className="text-[10px]">🔒 {L('私人', 'Private')}</Badge>}
                    {item.is_used_up && <Badge variant="secondary" className="text-[10px]">{t('usedUp')}</Badge>}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {item.storage_unit_id && unitNames[item.storage_unit_id] && (
                      <span>{unitNames[item.storage_unit_id]}</span>
                    )}
                    <span>{t('layer')} {item.layer} · {item.box_row}{item.box_col}</span>
                    {item.is_used_up && item.used_up_at && (
                      <span>{t('usedUpAt')} {new Date(item.used_up_at).toLocaleDateString()}</span>
                    )}
                    {!item.is_used_up && item.expiry_date && (
                      <span className={new Date(item.expiry_date) < new Date() ? 'text-destructive' : ''}>
                        {item.expiry_date}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default MyItems;
