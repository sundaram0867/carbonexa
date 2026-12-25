import { serializeCsvRows } from '../utils/csvExport.js';

export const GIS_QUERY_PRESETS_STORAGE_KEY = 'carbonexa-gis-query-presets';
export const GIS_PRESET_CATEGORIES = ['Geology', 'Boreholes', 'Minerals', 'Boundaries', 'Environmental', 'Custom'];

const isPreset = (item) => item
  && typeof item.id === 'string'
  && typeof item.name === 'string'
  && typeof item.query === 'string'
  && GIS_PRESET_CATEGORIES.includes(item.category)
  && item.name.trim()
  && item.query.trim();

export function loadGISQueryPresets(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(GIS_QUERY_PRESETS_STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) {
      return { presets: [], error: 'Saved GIS presets have an invalid format. Save a new preset to replace them.' };
    }
    const presets = saved.filter(isPreset).slice(0, 100);
    return {
      presets,
      error: presets.length === saved.length ? '' : 'Some invalid GIS presets were skipped.',
    };
  } catch {
    return { presets: [], error: 'Saved GIS presets could not be read. Check browser storage and try again.' };
  }
}

export function persistGISQueryPresets(presets, storage = globalThis.localStorage) {
  try {
    storage.setItem(GIS_QUERY_PRESETS_STORAGE_KEY, JSON.stringify(presets));
    return '';
  } catch {
    return 'GIS presets could not be saved in this browser. Check available storage and try again.';
  }
}

export function buildGISQueryResultsCsv({ dataset, query, result, sectors, boreholes }) {
  const headers = [
    'record_type', 'record_id', 'sector_id', 'name', 'grade_percent',
    'water_risk_percent', 'borehole_depth_m', 'strata', 'query',
    'criteria', 'dataset', 'source_provenance',
  ];
  const rows = [
    ...sectors.map((sector) => [
      'sector',
      sector.id,
      sector.id,
      sector.properties.name,
      sector.properties.grade,
      sector.properties.waterRisk,
      '',
      '',
      query,
      JSON.stringify(result.criteria),
      dataset.name,
      dataset.provenance,
    ]),
    ...boreholes.map((hole) => [
      'borehole',
      hole.id,
      hole.sectorId,
      hole.name,
      hole.grade,
      '',
      hole.depth,
      hole.strata,
      query,
      JSON.stringify(result.criteria),
      dataset.name,
      dataset.provenance,
    ]),
  ];
  return serializeCsvRows([headers, ...rows]);
}
