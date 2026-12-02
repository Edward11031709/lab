import { STORAGE_UNIT_META, StorageUnitType } from '@/lib/storage';

export interface UnitConfig {
  id: string;
  name: string;
  unit_type: StorageUnitType;
  layer_count: number;
  rack_count: number;
  grid_rows?: number | null;
  grid_cols?: number | null;
  rack_box_rows?: number | null;
  rack_box_cols?: number | null;
}

export interface TargetPosition {
  layer?: number | null;
  zone?: number | null;
  rack?: number | null;
  rack_row?: number | null;
  rack_col?: number | null;
  box_row?: string | null;
  box_col?: number | null;
}

export const ZONE_TOTAL = 20;
export const ALL_ROWS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

export const isFourDegreeUnit = (t?: StorageUnitType) => t === 'freezer_4c';
export const isLN2Unit = (t?: StorageUnitType) => t === 'ln2_large' || t === 'ln2_small';
export const hasRackBoxesUnit = (t?: StorageUnitType) => !!t && STORAGE_UNIT_META[t].hasRackBoxes;

export const getUnitLayout = (unit: UnitConfig) => {
  const meta = STORAGE_UNIT_META[unit.unit_type];
  return {
    meta,
    layerCount: unit.layer_count || meta.defaultLayerCount,
    rackCount: unit.rack_count || meta.defaultRackCount,
    gridRows: unit.grid_rows || meta.defaultGridRows,
    gridCols: unit.grid_cols || meta.defaultGridCols,
    rackBoxRows: unit.rack_box_rows || meta.defaultRackBoxRows,
    rackBoxCols: unit.rack_box_cols || meta.defaultRackBoxCols,
  };
};

/** True when the layer is the shared/public bottom layer of a rack-box freezer */
export const isPublicLayerOf = (unit: UnitConfig, layer: number) =>
  hasRackBoxesUnit(unit.unit_type) && layer === getUnitLayout(unit).layerCount;

type Lang = 'zh' | 'en';
const msg = (lang: Lang, zh: string, en: string) => (lang === 'zh' ? zh : en);

/**
 * Validates a target position against the real configuration of the target unit.
 * Returns an error message (localized) or null when everything matches.
 */
export const validateTargetPosition = (
  unit: UnitConfig | undefined,
  pos: TargetPosition,
  lang: Lang,
  opts: { requireGridCell?: boolean } = {}
): string | null => {
  if (!unit) return msg(lang, '請選擇目標設備', 'Please select a target unit');

  const { layerCount, rackCount, gridRows, gridCols, rackBoxRows, rackBoxCols } = getUnitLayout(unit);
  const is4c = isFourDegreeUnit(unit.unit_type);
  const hasRackBoxes = hasRackBoxesUnit(unit.unit_type);
  const ln2 = isLN2Unit(unit.unit_type);

  // Layer
  const layer = Number(pos.layer);
  if (!layer || !Number.isInteger(layer) || layer < 1 || layer > layerCount) {
    return msg(lang, `層數必須介於 1 到 ${layerCount}`, `Layer must be between 1 and ${layerCount}`);
  }

  const publicLayer = hasRackBoxes && layer === layerCount;
  const standalone = pos.rack === 0;
  if (standalone) {
    if (!(is4c || publicLayer) || !Number.isInteger(pos.rack_col) || Number(pos.rack_col) < 1 ||
      (is4c ? !Number.isInteger(pos.rack_row) || Number(pos.rack_row) < 1 || Number(pos.rack_row) > ZONE_TOTAL || pos.zone !== pos.rack_row : pos.rack_row !== 0)) {
      return msg(lang, '獨立盒子位置不符合設備', 'Invalid standalone box position');
    }
  }

  // Rack
  const needsRack = !is4c && ((hasRackBoxes && !publicLayer) || ln2);
  if (!standalone && needsRack) {
    const rack = Number(pos.rack);
    if (!Number.isInteger(rack) || !rack || rack < 1 || rack > rackCount) {
      return msg(lang, `鐵架必須介於 1 到 ${rackCount}`, `Rack must be between 1 and ${rackCount}`);
    }
  } else if (!standalone && pos.rack != null) {
    return msg(lang, '此位置不適用鐵架', 'Rack is not applicable for this location');
  }

  // Box position inside a rack
  const needsRackBoxPos = hasRackBoxes && !publicLayer;
  if (!standalone && needsRackBoxPos) {
    const r = Number(pos.rack_row);
    const c = Number(pos.rack_col);
    if (!Number.isInteger(r) || !r || r < 1 || r > rackBoxRows) {
      return msg(lang, `盒子列必須介於 1 到 ${rackBoxRows}`, `Box row must be between 1 and ${rackBoxRows}`);
    }
    if (!Number.isInteger(c) || !c || c < 1 || c > rackBoxCols) {
      return msg(lang, `盒子欄必須介於 1 到 ${rackBoxCols}`, `Box column must be between 1 and ${rackBoxCols}`);
    }
  } else if (!standalone && (pos.rack_row != null || pos.rack_col != null)) {
    return msg(lang, '此位置不適用盒子列/欄', 'Box row/column is not applicable for this location');
  }

  // Zone (4°C only)
  if (pos.zone != null) {
    if (!is4c) return msg(lang, '此設備不適用區域', 'Zone is not applicable for this unit');
    const z = Number(pos.zone);
    if (!Number.isInteger(z) || !z || z < 1 || z > ZONE_TOTAL) {
      return msg(lang, `區域必須介於 1 到 ${ZONE_TOTAL}`, `Zone must be between 1 and ${ZONE_TOTAL}`);
    }
  }

  // Grid cell
  const maxRowLetter = ALL_ROWS[gridRows - 1];
  if (opts.requireGridCell && (!pos.box_row || pos.box_col == null)) {
    return msg(lang, '請選擇目標格子', 'Please select a target cell');
  }
  if (pos.box_row) {
    const idx = ALL_ROWS.indexOf(String(pos.box_row).toUpperCase());
    if (idx < 0 || idx >= gridRows) {
      return msg(lang, `格子列必須介於 A 到 ${maxRowLetter}`, `Cell row must be between A and ${maxRowLetter}`);
    }
  }
  if (pos.box_col != null) {
    const col = Number(pos.box_col);
    if (!Number.isInteger(col) || !col || col < 1 || col > gridCols) {
      return msg(lang, `格子欄必須介於 1 到 ${gridCols}`, `Cell column must be between 1 and ${gridCols}`);
    }
  }

  return null;
};
