export function itemLocation(item: { storage_unit_id: string | null; layer: number; zone: number | null; rack: number | null; rack_row: number | null; rack_col: number | null; box_row?: string; box_col?: number }) {
  if (!item.storage_unit_id) return null;
  const p = new URLSearchParams({ layer: String(item.layer) });
  if (item.zone != null) p.set('zone', String(item.zone));
  if (item.rack != null) p.set('rack', String(item.rack));
  if (item.rack_row != null) p.set('rr', String(item.rack_row));
  if (item.rack_col != null) p.set('rc', String(item.rack_col));
  if (item.box_row && item.box_col) p.set('cell', `${item.box_row}${item.box_col}`);
  return `/storage/${item.storage_unit_id}?${p}`;
}