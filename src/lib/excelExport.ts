import * as XLSX from 'xlsx';

export interface VisualItem {
  item_name: string;
  category?: string | null;
  owner?: string | null;
  description?: string | null;
  expiry_date?: string | null;
  is_public?: boolean | null;
  is_private?: boolean | null;
  is_used_up?: boolean | null;
  layer: number;
  zone?: number | null;
  rack?: number | null;
  rack_row?: number | null;
  rack_col?: number | null;
  box_row: string;
  box_col: number;
  storage_unit_id?: string | null;
}

interface BoxMeta {
  unitName: string;
  /** Optional per-unit names when exporting across multiple units */
  unitNames?: Record<string, string>;
  boxNames?: Record<string, string>;
  rowLabels: string[];
  colLabels: number[];
  lang?: 'zh' | 'en';
}


const boxKey = (i: VisualItem) =>
  [i.storage_unit_id ?? '', i.layer, i.zone ?? '', i.rack ?? '', i.rack_row ?? '', i.rack_col ?? ''].join('|');

const boxTitle = (i: VisualItem, unitName: string, lang: 'zh' | 'en') => {
  const parts: string[] = [unitName];
  parts.push(lang === 'zh' ? `第${i.layer}層` : `Layer ${i.layer}`);
  if (i.zone) parts.push(lang === 'zh' ? `區域${i.zone}` : `Zone ${i.zone}`);
  if (i.rack) parts.push(lang === 'zh' ? `鐵架${i.rack}` : `Rack ${i.rack}`);
  if (i.rack_row && i.rack_col) parts.push(lang === 'zh' ? `盒(${i.rack_row},${i.rack_col})` : `Box(${i.rack_row},${i.rack_col})`);
  return parts.join(' / ');
};

const safeSheetName = (raw: string, used: Set<string>) => {
  let name = raw.replace(/[\\/?*[\]:]/g, '-').slice(0, 28) || 'Sheet';
  let n = 1;
  let candidate = name;
  while (used.has(candidate)) candidate = `${name.slice(0, 25)}_${++n}`;
  used.add(candidate);
  return candidate;
};

/**
 * Export a visual workbook: one sheet per box, laid out as the physical grid
 * so you can see at a glance what is inside each box.
 */
export function downloadVisualExcel(items: VisualItem[], filename: string, meta: BoxMeta) {
  const lang = meta.lang || 'zh';
  const active = items.filter(i => !i.is_used_up);
  const wb = XLSX.utils.book_new();
  const used = new Set<string>();

  const groups = new Map<string, VisualItem[]>();
  active.forEach(i => {
    const k = boxKey(i);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(i);
  });

  const overview: (string | number)[][] = [[
    lang === 'zh' ? '盒子' : 'Box',
    lang === 'zh' ? '格位' : 'Position',
    lang === 'zh' ? '品名' : 'Item',
    lang === 'zh' ? '類別' : 'Category',
    lang === 'zh' ? '擁有者' : 'Owner',
    lang === 'zh' ? '私人' : 'Private',
    lang === 'zh' ? '到期日' : 'Expiry',
    lang === 'zh' ? '備註' : 'Description',
  ]];

  const sortedGroups = Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  sortedGroups.forEach(([key, groupItems]) => {
    const first = groupItems[0];
    const unitName = (first.storage_unit_id && meta.unitNames?.[first.storage_unit_id]) || meta.unitName;
    const title = boxTitle(first, unitName, lang);

    const label = meta.boxNames?.[key];

    const aoa: (string | number)[][] = [];
    aoa.push([label ? `${title} — ${label}` : title]);
    aoa.push([
      lang === 'zh' ? `共 ${groupItems.length} 項` : `${groupItems.length} item(s)`,
    ]);
    aoa.push([]);
    aoa.push(['', ...meta.colLabels.map(String)]);

    meta.rowLabels.forEach(row => {
      const cells = meta.colLabels.map(col => {
        const inCell = groupItems.filter(i => i.box_row === row && i.box_col === col);
        if (inCell.length === 0) return '';
        const names = inCell.map(i => `${i.is_private ? '🔒' : ''}${i.is_public ? '★' : ''}${i.item_name}`);
        return inCell.length > 1 ? `${names.join(' / ')} (${inCell.length})` : names[0];
      });
      aoa.push([row, ...cells]);
    });

    aoa.push([]);
    aoa.push([
      lang === 'zh' ? '格位' : 'Position',
      lang === 'zh' ? '品名' : 'Item',
      lang === 'zh' ? '類別' : 'Category',
      lang === 'zh' ? '擁有者' : 'Owner',
      lang === 'zh' ? '私人' : 'Private',
      lang === 'zh' ? '到期日' : 'Expiry',
      lang === 'zh' ? '備註' : 'Description',
    ]);

    groupItems
      .slice()
      .sort((a, b) => (a.box_row + String(a.box_col).padStart(2, '0')).localeCompare(b.box_row + String(b.box_col).padStart(2, '0')))
      .forEach(i => {
        const pos = `${i.box_row}${i.box_col}`;
        aoa.push([pos, i.item_name, i.category || '', i.owner || '', i.is_private ? (lang === 'zh' ? '是' : 'Yes') : (lang === 'zh' ? '否' : 'No'), i.expiry_date || '', i.description || '']);
        overview.push([title, pos, i.item_name, i.category || '', i.owner || '', i.is_private ? (lang === 'zh' ? '是' : 'Yes') : (lang === 'zh' ? '否' : 'No'), i.expiry_date || '', i.description || '']);
      });

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 8 }, ...meta.colLabels.map(() => ({ wch: 18 }))];
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: meta.colLabels.length } }];
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName(label || title, used));
  });

  if (groups.size === 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[lang === 'zh' ? '沒有物品' : 'No items']]), 'Empty');
  } else {
    const ows = XLSX.utils.aoa_to_sheet(overview);
    ows['!cols'] = [{ wch: 34 }, { wch: 10 }, { wch: 24 }, { wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 12 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(wb, ows, safeSheetName(lang === 'zh' ? '總覽' : 'Overview', used));
  }

  XLSX.writeFile(wb, `${filename}.xlsx`);
}
