export interface CsvItem {
  item_name: string;
  category: string | null;
  owner: string | null;
  description: string | null;
  source: string | null;
  purchase_date: string | null;
  open_date: string | null;
  expiry_date: string | null;
  primer_sequence: string | null;
  species: string | null;
  is_public: boolean | null;
  is_private?: boolean | null;
  is_used_up?: boolean;
  layer: number;
  zone: number | null;
  rack: number | null;
  rack_row: number | null;
  rack_col: number | null;
  box_row: string;
  box_col: number;
  freezer_type: string;
  storage_unit_id: string | null;
}

export const escapeCsvCell = (v: string | null | undefined) => {
  if (v == null) return '';
  const raw = String(v);
  const s = /^[\s\u0000-\u001f]*[=+@-]/.test(raw) || /^[\t\r\n]/.test(raw) ? `'${raw}` : raw;
  return s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')
    ? `"${s.replace(/"/g, '""')}"`
    : s;
};
const esc = escapeCsvCell;

export function downloadItemsCsv(
  items: CsvItem[],
  filename: string,
  unitNames?: Record<string, string>,
) {
  const headers = [
    'Item Name', 'Category', 'Owner', 'Public', 'Private', 'Used Up', 'Description', 'Source',
    'Purchase Date', 'Open Date', 'Expiry Date',
    'Primer Sequence', 'Species',
    'Storage Unit', 'Freezer Type', 'Layer', 'Zone', 'Rack',
    'Rack Row', 'Rack Col', 'Box Row', 'Box Col',
  ];

  const rows = items.map(i => [
    esc(i.item_name),
    esc(i.category),
    esc(i.owner),
    i.is_public ? 'Yes' : 'No',
    i.is_private ? 'Yes' : 'No',
    i.is_used_up ? 'Yes' : 'No',
    esc(i.description),
    esc(i.source),
    esc(i.purchase_date),
    esc(i.open_date),
    esc(i.expiry_date),
    esc(i.primer_sequence),
    esc(i.species),
    esc(i.storage_unit_id && unitNames ? unitNames[i.storage_unit_id] : i.storage_unit_id),
    esc(i.freezer_type),
    i.layer,
    i.zone ?? '',
    i.rack ?? '',
    i.rack_row ?? '',
    i.rack_col ?? '',
    esc(i.box_row),
    i.box_col,
  ].join(','));

  const csv = [headers.join(','), ...rows].join('\n');
  downloadCsv(csv, filename);
}

/** Export items as a location grid CSV (rows=A-J, cols=1-10 with item names in cells) */
export function downloadLocationCsv(
  items: CsvItem[],
  filename: string,
  rowLabels: string[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'],
  colLabels: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
) {
  const header = ['', ...colLabels.map(String)].join(',');
  const activeItems = items.filter(i => !i.is_used_up);
  const bodyRows = rowLabels.map(row => {
    const cells = colLabels.map(col => {
      const matching = activeItems.filter(i => i.box_row === row && i.box_col === col);
      if (matching.length === 0) return '';
      return esc(matching.map(i => i.item_name).join(' / '));
    });
    return [row, ...cells].join(',');
  });

  const csv = [header, ...bodyRows].join('\n');
  downloadCsv(csv, filename);
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
