export type StorageUnitType = 'freezer_4c' | 'freezer_20c' | 'freezer_80c' | 'ln2_large' | 'ln2_small';

export interface StorageUnit {
  id: string;
  lab_id: string;
  name: string;
  unit_type: StorageUnitType;
  rack_count: number;
  layer_count: number;
  grid_rows: number;
  grid_cols: number;
  created_at: string;
}

export const STORAGE_UNIT_META: Record<StorageUnitType, {
  zh: string;
  en: string;
  icon: string;
  defaultRackCount: number;
  defaultLayerCount: number;
  defaultGridRows: number;
  defaultGridCols: number;
  /** How many box rows per rack (vertical) */
  defaultRackBoxRows: number;
  /** How many box cols per rack (horizontal) */
  defaultRackBoxCols: number;
  legacyFreezerType: '4c' | '-20c' | '-80c';
  hasRackBoxes: boolean;
}> = {
  freezer_4c: {
    zh: '4°C 冰箱',
    en: '4°C Freezer',
    icon: '🧊',
    defaultRackCount: 1,
    defaultLayerCount: 5,
    defaultGridRows: 10,
    defaultGridCols: 10,
    defaultRackBoxRows: 1,
    defaultRackBoxCols: 1,
    legacyFreezerType: '4c',
    hasRackBoxes: false,
  },
  freezer_20c: {
    zh: '-20°C 冰箱',
    en: '-20°C Freezer',
    icon: '❄️',
    defaultRackCount: 4,
    defaultLayerCount: 4,
    defaultGridRows: 10,
    defaultGridCols: 10,
    defaultRackBoxRows: 3,
    defaultRackBoxCols: 4,
    legacyFreezerType: '-20c',
    hasRackBoxes: true,
  },
  freezer_80c: {
    zh: '-80°C 冰箱',
    en: '-80°C Freezer',
    icon: '🧬',
    defaultRackCount: 4,
    defaultLayerCount: 4,
    defaultGridRows: 10,
    defaultGridCols: 10,
    defaultRackBoxRows: 4,
    defaultRackBoxCols: 4,
    legacyFreezerType: '-80c',
    hasRackBoxes: true,
  },
  ln2_large: {
    zh: '液態氮桶（大）',
    en: 'LN2 Tank (Large)',
    icon: '🫧',
    defaultRackCount: 6,
    defaultLayerCount: 5,
    defaultGridRows: 10,
    defaultGridCols: 10,
    defaultRackBoxRows: 1,
    defaultRackBoxCols: 1,
    legacyFreezerType: '-80c',
    hasRackBoxes: false,
  },
  ln2_small: {
    zh: '液態氮桶（小）',
    en: 'LN2 Tank (Small)',
    icon: '🧫',
    defaultRackCount: 6,
    defaultLayerCount: 5,
    defaultGridRows: 5,
    defaultGridCols: 5,
    defaultRackBoxRows: 1,
    defaultRackBoxCols: 1,
    legacyFreezerType: '-80c',
    hasRackBoxes: false,
  },
};

export const STORAGE_UNIT_TYPES: StorageUnitType[] = Object.keys(STORAGE_UNIT_META) as StorageUnitType[];

export const getRowLabels = (type: StorageUnitType) => {
  if (type === 'ln2_small') return ['A', 'B', 'C', 'D', 'E'];
  return ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
};

export const getColLabels = (type: StorageUnitType) => {
  if (type === 'ln2_small') return [1, 2, 3, 4, 5];
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
};
