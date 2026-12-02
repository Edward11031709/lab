export type Cell = { row: string; col: number };
export const cellKey = (cell: Cell) => `${cell.row}${cell.col}`;
export function toggleCell(cells: Cell[], cell: Cell): Cell[] {
  return cells.some(c => cellKey(c) === cellKey(cell))
    ? cells.filter(c => cellKey(c) !== cellKey(cell)) : [...cells, cell];
}
export function placementRows<T extends object>(metadata: T, cells: Cell[]) {
  return cells.map(cell => ({ ...metadata, box_row: cell.row, box_col: cell.col }));
}