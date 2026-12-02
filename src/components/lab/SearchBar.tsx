import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { TranslationKey } from '@/i18n/translations';
import { Input } from '@/components/ui/input';
import { Search, X, ExternalLink, SlidersHorizontal } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface SearchResult {
  id: string;
  item_name: string;
  freezer_type: string;
  layer: number;
  zone: number | null;
  rack: number | null;
  rack_row: number | null;
  rack_col: number | null;
  box_row: string;
  box_col: number;
  owner: string | null;
  category: string | null;
  species: string | null;
  primer_sequence: string | null;
  source: string | null;
  storage_unit_id: string | null;
  is_used_up: boolean;
}

const SearchBar = () => {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [unitNames, setUnitNames] = useState<Record<string, string>>({});
  const [searched, setSearched] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [vis, setVis] = useState<'all' | 'public' | 'private'>('all');
  const [cat, setCat] = useState('');
  const [dateField, setDateField] = useState<'expiry_date' | 'purchase_date' | 'created_at'>('expiry_date');
  const [dFrom, setDFrom] = useState('');
  const [dTo, setDTo] = useState('');
  const [hideUsed, setHideUsed] = useState(false);
  const CATS = ['primer', 'antibody', 'kit', 'reagent', 'cells', 'sample', 'DNA', 'RNA', 'cDNA', 'protein', 'other'];

  const handleSearch = async () => {
    const hasFilter = vis !== 'all' || cat || dFrom || dTo || hideUsed;
    if (!query.trim() && !hasFilter) return;
    let q: any = supabase.from('freezer_items').select('*');
    if (query.trim()) q = q.ilike('item_name', `%${query.trim()}%`);
    if (vis === 'public') q = q.eq('is_public', true);
    if (vis === 'private') q = q.or('is_public.is.null,is_public.eq.false');
    if (cat) q = q.eq('category', cat);
    if (dFrom) q = q.gte(dateField, dFrom);
    if (dTo) q = q.lte(dateField, dateField === 'created_at' ? dTo + 'T23:59:59' : dTo);
    if (hideUsed) q = q.eq('is_used_up', false);
    const { data } = await q.order('updated_at', { ascending: false }).limit(100);
    const items = (data as SearchResult[]) || [];
    setResults(items);

    // Load unit names
    const unitIds = Array.from(new Set(items.map(i => i.storage_unit_id).filter(Boolean))) as string[];
    if (unitIds.length > 0) {
      const { data: units } = await supabase.from('storage_units').select('id, name').in('id', unitIds);
      const map: Record<string, string> = {};
      (units || []).forEach((u: any) => { map[u.id] = u.name; });
      setUnitNames(map);
    }
    setSearched(true);
  };

  const clear = () => { setQuery(''); setResults([]); setSearched(false); };

  const formatLocation = (r: SearchResult) => {
    const parts: string[] = [];
    if (r.storage_unit_id && unitNames[r.storage_unit_id]) {
      parts.push(unitNames[r.storage_unit_id]);
    }
    parts.push(`${t('layer')} ${r.layer}`);
    if (r.zone) parts.push(`${t('zone')} ${r.zone}`);
    if (r.rack && r.rack !== 0) parts.push(`${t('rack')} ${r.rack}`);
    if (r.box_row && r.box_row !== '_') parts.push(`${r.box_row}${r.box_col}`);
    return parts.join(' → ');
  };

  const goToItem = (r: SearchResult) => {
    if (!r.storage_unit_id) return;
    const params = new URLSearchParams({ layer: String(r.layer) });
    if (r.zone) params.set('zone', String(r.zone));
    if (r.rack) params.set('rack', String(r.rack));
    if (r.rack_row) params.set('rr', String(r.rack_row));
    if (r.rack_col) params.set('rc', String(r.rack_col));
    navigate(`/storage/${r.storage_unit_id}?${params.toString()}`);
    clear();
  };

  const categoryLabel = (cat: string | null) => {
    if (!cat) return '';
    try { return t(cat as TranslationKey); } catch { return cat; }
  };

  return (
    <div className="w-full max-w-xl mx-auto">
      <div className="relative flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('search')}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearch()}
            className="pl-9 pr-8"
          />
          {query && (
            <button onClick={clear} className="absolute right-2 top-1/2 -translate-y-1/2">
              <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
            </button>
          )}
        </div>
        <Button size="sm" variant={showFilters ? 'secondary' : 'outline'} onClick={() => setShowFilters(v => !v)} className="shrink-0" aria-label="Filters">
          <SlidersHorizontal className="h-4 w-4" />
        </Button>
        <Button size="sm" onClick={handleSearch} className="shrink-0">
          <Search className="h-4 w-4" />
        </Button>
      </div>
      {showFilters && (() => {
        const zh = lang === 'zh';
        const sc = 'border border-input rounded-md bg-background px-2 py-1 text-sm';
        return (
          <div className="mt-2 rounded-lg border border-border bg-card p-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
            <select className={sc} value={vis} onChange={e => setVis(e.target.value as any)}>
              <option value="all">{zh ? '公用＋私人' : 'All'}</option>
              <option value="public">{zh ? '只看公用' : 'Public only'}</option>
              <option value="private">{zh ? '只看私人' : 'Private only'}</option>
            </select>
            <select className={sc} value={cat} onChange={e => setCat(e.target.value)}>
              <option value="">{zh ? '全部類別' : 'All categories'}</option>
              {CATS.map(c => <option key={c} value={c}>{categoryLabel(c)}</option>)}
            </select>
            <select className={sc} value={dateField} onChange={e => setDateField(e.target.value as any)}>
              <option value="expiry_date">{zh ? '到期日' : 'Expiry date'}</option>
              <option value="purchase_date">{zh ? '購買日' : 'Purchase date'}</option>
              <option value="created_at">{zh ? '建立日' : 'Added date'}</option>
            </select>
            <Input type="date" value={dFrom} onChange={e => setDFrom(e.target.value)} aria-label="from" />
            <Input type="date" value={dTo} onChange={e => setDTo(e.target.value)} aria-label="to" />
            <label className="flex items-center gap-2"><input type="checkbox" checked={hideUsed} onChange={e => setHideUsed(e.target.checked)} />{zh ? '隱藏已用完' : 'Hide used up'}</label>
          </div>
        );
      })()}
      {searched && (
        <div className="mt-3 rounded-lg border border-border bg-card p-3 max-h-64 overflow-y-auto">
          <p className="text-sm font-medium text-muted-foreground mb-2">
            {t('searchResults')} ({results.length})
          </p>
          {results.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noResults')}</p>
          ) : (
            <div className="space-y-2">
              {results.map(r => (
                <button
                  key={r.id}
                  onClick={() => goToItem(r)}
                  className={`w-full text-left p-2 rounded-md bg-muted/50 text-sm hover:bg-muted transition-colors group ${r.is_used_up ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-center gap-2">
                    <p className={`font-medium text-foreground flex-1 ${r.is_used_up ? 'line-through' : ''}`}>{r.item_name}</p>
                    {r.category && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                        {categoryLabel(r.category)}
                      </span>
                    )}
                    {r.is_used_up && <Badge variant="secondary" className="text-[10px]">{t('usedUp')}</Badge>}
                    <ExternalLink className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <p className="text-muted-foreground text-xs mt-0.5">{formatLocation(r)}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchBar;
