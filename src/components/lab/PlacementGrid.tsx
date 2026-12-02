import { Fragment } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Cell, cellKey } from '@/lib/placement';

interface Props {
  rows: string[]; cols: number[];
  items: { id: string; item_name: string; box_row: string; box_col: number; is_used_up?: boolean }[];
  selected: Cell[]; onSelect: (cell: Cell) => void; disabled?: boolean;
}
export default function PlacementGrid({ rows, cols, items, selected, onSelect, disabled }: Props) {
  return <div className="max-w-full overflow-x-auto pb-2">
    <div className="grid gap-1 w-max" style={{ gridTemplateColumns: `1.5rem repeat(${cols.length}, 4.5rem)` }}>
      <span />{cols.map(col => <span key={col} className="text-center text-xs text-muted-foreground">{col}</span>)}
      {rows.map(row => <Fragment key={row}>
        <span className="flex items-center text-xs text-muted-foreground">{row}</span>
        {cols.map(col => {
          const cell = { row, col }; const key = cellKey(cell);
          const content = items.filter(i => !i.is_used_up && i.box_row === row && i.box_col === col);
          const chosen = selected.some(c => cellKey(c) === key);
          return <Tooltip key={key}><TooltipTrigger asChild>
            <Button type="button" disabled={disabled} aria-label={`${key}${content.length ? `: ${content.map(i => i.item_name).join(', ')}` : ''}`} aria-pressed={chosen}
              variant={chosen ? 'default' : content.length ? 'secondary' : 'outline'}
              className={`h-16 w-full min-w-0 flex flex-col gap-0.5 px-1 text-xs ${chosen ? 'ring-2 ring-ring ring-offset-1' : ''}`}
              onClick={() => onSelect(cell)}>
              <span>{key}</span><span className="block w-full truncate text-[10px]">{content[0]?.item_name || '—'}</span>
              {content.length > 1 && <span className="text-[10px]">+{content.length - 1}</span>}
            </Button>
          </TooltipTrigger><TooltipContent><p>{key}</p>{content.map(i => <p key={i.id}>{i.item_name}</p>)}</TooltipContent></Tooltip>;
        })}
      </Fragment>)}
    </div>
  </div>;
}